package pl.pogodzinach

import io.ktor.serialization.kotlinx.json.*
import io.ktor.server.application.*
import io.ktor.server.engine.*
import io.ktor.server.netty.*
import io.ktor.server.plugins.contentnegotiation.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import kotlinx.serialization.json.Json
import pl.pogodzinach.auth.AuthRouter
import pl.pogodzinach.auth.AuthService
import pl.pogodzinach.auth.DirectorActivationRouter
import pl.pogodzinach.db.DatabaseConfig
import pl.pogodzinach.db.configureDatabase
import pl.pogodzinach.error.installErrorHandler
import pl.pogodzinach.facilities.AdminFacilityRouter
import pl.pogodzinach.facilities.FacilityRepository
import pl.pogodzinach.schools.AdminSchoolRouter
import pl.pogodzinach.schools.SchoolRepository
import pl.pogodzinach.schools.SchoolService
import pl.pogodzinach.users.SchoolMembershipRepository
import pl.pogodzinach.users.UserRepository

fun main() {
    embeddedServer(Netty, port = 8080, module = Application::module).start(wait = true)
}

fun Application.module() {
    install(ContentNegotiation) {
        json(Json { ignoreUnknownKeys = true })
    }
    installErrorHandler()

    val dbConfig = DatabaseConfig(
        url = System.getenv("DATABASE_URL") ?: "jdbc:postgresql://localhost:5432/pogodzinach",
        username = System.getenv("DATABASE_USERNAME") ?: "pogodzinach",
        password = System.getenv("DATABASE_PASSWORD") ?: "pogodzinach"
    )
    val dataSource = configureDatabase(dbConfig)

    val userRepository = UserRepository(dataSource)
    val membershipRepository = SchoolMembershipRepository(dataSource)
    val authService = AuthService(userRepository)
    val authRouter = AuthRouter(authService, userRepository, membershipRepository)

    val schoolRepository = SchoolRepository(dataSource)
    val facilityRepository = FacilityRepository(dataSource)
    val schoolService = SchoolService(schoolRepository, userRepository, membershipRepository, authService)
    val adminSchoolRouter = AdminSchoolRouter(authRouter, schoolRepository, schoolService)
    val adminFacilityRouter = AdminFacilityRouter(authRouter, schoolRepository, facilityRepository)
    val directorActivationRouter = DirectorActivationRouter(schoolService)

    routing {
        with(authRouter) { authRoutes() }
        with(directorActivationRouter) { directorActivationRoutes() }
        with(adminSchoolRouter) { adminSchoolRoutes() }
        with(adminFacilityRouter) { adminFacilityRoutes() }
        get("/health") {
            call.respondText("OK")
        }
        get("/api/v1/ping") {
            call.respondText("pong")
        }
    }
}
