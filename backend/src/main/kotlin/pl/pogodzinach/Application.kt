package pl.pogodzinach

import io.ktor.serialization.kotlinx.json.*
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpMethod
import io.ktor.server.application.*
import io.ktor.server.application.ApplicationStopped
import io.ktor.server.engine.*
import io.ktor.server.netty.*
import io.ktor.server.plugins.contentnegotiation.*
import io.ktor.server.plugins.cors.routing.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import kotlinx.serialization.json.Json
import pl.pogodzinach.access.AccessRouter
import pl.pogodzinach.access.AccessChallengeRepository
import pl.pogodzinach.access.AccessChallengeService
import pl.pogodzinach.access.AccessEventRepository
import pl.pogodzinach.access.AccessTokenRepository
import pl.pogodzinach.access.AccessTokenService
import pl.pogodzinach.auth.AuthRouter
import pl.pogodzinach.auth.AuthService
import pl.pogodzinach.auth.DirectorActivationRouter
import pl.pogodzinach.availability.AvailabilityRouter
import pl.pogodzinach.availability.AvailabilitySlotRepository
import pl.pogodzinach.availability.BusyReservationRepository
import pl.pogodzinach.db.DatabaseConfig
import pl.pogodzinach.db.configureDatabase
import pl.pogodzinach.error.installErrorHandler
import pl.pogodzinach.facilities.AdminFacilityRouter
import pl.pogodzinach.facilities.FacilityCatalogRepository
import pl.pogodzinach.facilities.FacilityCatalogRouter
import pl.pogodzinach.facilities.FacilityRepository
import pl.pogodzinach.facilities.SchoolFacilityRouter
import pl.pogodzinach.reservations.ReservationRepository
import pl.pogodzinach.reservations.ReservationRouter
import pl.pogodzinach.reservations.ReservationService
import pl.pogodzinach.reservations.SchoolReservationRouter
import pl.pogodzinach.schools.AdminSchoolRouter
import pl.pogodzinach.schools.SchoolMemberRouter
import pl.pogodzinach.schools.SchoolMembershipRepository
import pl.pogodzinach.schools.SchoolRepository
import pl.pogodzinach.schools.SchoolService
import pl.pogodzinach.series.ReservationSeriesRouter
import pl.pogodzinach.series.ReservationSeriesService
import pl.pogodzinach.stats.StatsRepository
import pl.pogodzinach.stats.StatsRouter
import pl.pogodzinach.stats.StatsService
import pl.pogodzinach.users.UserRepository
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import com.zaxxer.hikari.HikariDataSource
import pl.pogodzinach.db.DemoAccountGuard

fun main() {
    if (System.getenv("DB_MIGRATE_ONLY").equals("true", ignoreCase = true)) {
        (configureDatabase(databaseConfig()) as? HikariDataSource)?.close()
        return
    }
    // PORT pozwala uruchomić drugi backend obok (np. testy), domyślnie 8080.
    val port = System.getenv("PORT")?.toIntOrNull() ?: 8080
    embeddedServer(Netty, port = port, module = Application::module).start(wait = true)
}

private fun databaseConfig() = DatabaseConfig(
    url = System.getenv("DATABASE_URL") ?: "jdbc:postgresql://localhost:5433/pogodzinach",
    username = System.getenv("DATABASE_USERNAME") ?: "pogodzinach",
    password = System.getenv("DATABASE_PASSWORD") ?: "pogodzinach"
)

fun Application.module() {
    install(CORS) {
        allowHost("localhost:8083")
        allowHost("127.0.0.1:8083")
        allowHeader(HttpHeaders.Authorization)
        allowHeader(HttpHeaders.ContentType)
        allowMethod(HttpMethod.Get)
        allowMethod(HttpMethod.Post)
        allowMethod(HttpMethod.Put)
        allowMethod(HttpMethod.Patch)
        allowMethod(HttpMethod.Delete)
        allowMethod(HttpMethod.Options)
        allowMethod(HttpMethod.Head)
    }
    install(ContentNegotiation) {
        json(Json {
            ignoreUnknownKeys = true
            // Domyślne wartości (np. code/message w odpowiedzi konfliktów serii) też muszą trafić do JSON-a.
            encodeDefaults = true
        })
    }
    installErrorHandler()

    val dataSource = configureDatabase(databaseConfig())
    DemoAccountGuard.check(dataSource)

    val userRepository = UserRepository(dataSource)
    val membershipRepository = SchoolMembershipRepository(dataSource)
    val authService = AuthService(userRepository)
    val authRouter = AuthRouter(authService, userRepository, membershipRepository)

    val schoolRepository = SchoolRepository(dataSource)
    val facilityRepository = FacilityRepository(dataSource)
    val schoolService = SchoolService(schoolRepository, userRepository, membershipRepository, authService)
    val adminSchoolRouter = AdminSchoolRouter(authRouter, schoolRepository, schoolService)
    val adminFacilityRouter = AdminFacilityRouter(authRouter, schoolRepository, facilityRepository)
    val schoolFacilityRouter = SchoolFacilityRouter(
        authService,
        userRepository,
        membershipRepository,
        schoolRepository,
        facilityRepository
    )
    val directorActivationRouter = DirectorActivationRouter(schoolService)

    // B-021: operator wejścia
    val schoolMemberRouter = SchoolMemberRouter(authService, userRepository, membershipRepository)

    // B-020–B-027: dostępność obiektów
    val availabilitySlotRepository = AvailabilitySlotRepository(dataSource)
    val busyReservationRepository = BusyReservationRepository(dataSource)
    val availabilityRouter = AvailabilityRouter(
        authService,
        userRepository,
        membershipRepository,
        facilityRepository,
        availabilitySlotRepository,
        busyReservationRepository
    )
    val facilityCatalogRouter = FacilityCatalogRouter(FacilityCatalogRepository(dataSource))

    // B-053: tokeny dostępu unieważniane przy anulowaniu rezerwacji
    val accessEventRepository = AccessEventRepository(dataSource)
    val accessTokenService = AccessTokenService(AccessTokenRepository(dataSource), eventRepository = accessEventRepository)

    // B-030–B-037: rezerwacje
    val reservationRepository = ReservationRepository(dataSource)
    val reservationService = ReservationService(reservationRepository) {
        accessTokenService.invalidateForReservation(it)
    }
    val reservationRouter = ReservationRouter(authService, userRepository, reservationService)
    val schoolReservationRouter = SchoolReservationRouter(
        authService,
        userRepository,
        membershipRepository,
        reservationRepository
    )

    // B-050–B-055: QR/NFC
    val accessChallengeRepository = AccessChallengeRepository(dataSource)
    val accessRouter = AccessRouter(
        accessTokenService,
        AccessChallengeService(accessChallengeRepository),
        authRouter,
        userRepository,
        facilityRepository,
        membershipRepository,
        accessEventRepository
    )

    val challengeCleanup = Executors.newSingleThreadScheduledExecutor { runnable ->
        Thread(runnable, "access-challenge-cleanup").apply { isDaemon = true }
    }
    challengeCleanup.scheduleWithFixedDelay(
        {
            try {
                accessChallengeRepository.deleteExpired()
            } catch (_: Exception) {
                environment.log.error("Nie udało się usunąć wygasłych challenge QR")
            }
        },
        0,
        1,
        TimeUnit.SECONDS
    )
    environment.monitor.subscribe(ApplicationStopped) { challengeCleanup.shutdown() }

    // B-040–B-045: firmy i serie rezerwacji
    val reservationSeriesRouter = ReservationSeriesRouter(
        ReservationSeriesService(dataSource),
        authService,
        userRepository,
        facilityRepository,
        membershipRepository
    )

    // N-001: statystyki wykorzystania (MOSiR i placówka)
    val statsRouter = StatsRouter(
        authRouter,
        authService,
        userRepository,
        membershipRepository,
        StatsService(facilityRepository, schoolRepository, StatsRepository(dataSource))
    )

    routing {
        with(authRouter) { authRoutes() }
        with(directorActivationRouter) { directorActivationRoutes() }
        with(adminSchoolRouter) { adminSchoolRoutes() }
        with(adminFacilityRouter) { adminFacilityRoutes() }
        with(schoolFacilityRouter) { schoolFacilityRoutes() }
        with(schoolMemberRouter) { schoolMemberRoutes() }
        with(facilityCatalogRouter) { facilityCatalogRoutes() }
        with(availabilityRouter) { availabilityRoutes() }
        with(reservationRouter) { reservationRoutes() }
        with(schoolReservationRouter) { schoolReservationRoutes() }
        with(statsRouter) { statsRoutes() }
        with(accessRouter) { accessRoutes() }
        with(reservationSeriesRouter) { companyReservationSeriesRoutes() }
        get("/health") {
            call.respondText("OK")
        }
        get("/api/v1/ping") {
            call.respondText("pong")
        }
    }
}
