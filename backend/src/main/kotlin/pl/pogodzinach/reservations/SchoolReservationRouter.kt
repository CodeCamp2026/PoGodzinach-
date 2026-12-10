package pl.pogodzinach.reservations

import io.ktor.http.HttpStatusCode
import io.ktor.server.application.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import pl.pogodzinach.auth.AuthService
import pl.pogodzinach.error.ApiError
import pl.pogodzinach.schools.SchoolAuthorizationResult
import pl.pogodzinach.schools.SchoolMembershipRepository
import pl.pogodzinach.schools.authorizeSchoolManagement
import pl.pogodzinach.users.UserRepository
import java.time.Instant
import java.time.OffsetDateTime
import java.util.UUID

/**
 * W-006: dyrektor (lub MOSiR) przegląda rezerwacje obiektów swojej placówki.
 * Filtry: opcjonalny `facilityId` oraz zakres `from`/`to` (ISO-8601).
 */
class SchoolReservationRouter(
    private val authService: AuthService,
    private val userRepository: UserRepository,
    private val membershipRepository: SchoolMembershipRepository,
    private val reservationRepository: ReservationRepository
) {
    fun Route.schoolReservationRoutes() {
        get("/api/v1/schools/{schoolId}/reservations") {
            val schoolId = parseUuid(call.parameters["schoolId"])
            if (schoolId == null) {
                call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Nieprawidłowy identyfikator placówki"))
                return@get
            }
            when (val auth = authorizeSchoolManagement(call, schoolId, authService, userRepository, membershipRepository)) {
                is SchoolAuthorizationResult.Denied -> {
                    call.respond(auth.status, auth.error)
                    return@get
                }
                is SchoolAuthorizationResult.Allowed -> Unit
            }

            val facilityId = call.request.queryParameters["facilityId"]?.let { raw ->
                parseUuid(raw) ?: run {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Nieprawidłowy identyfikator obiektu"))
                    return@get
                }
            }
            val fromRaw = call.request.queryParameters["from"]
            val toRaw = call.request.queryParameters["to"]
            val from = fromRaw?.let(::parseInstant)
            val to = toRaw?.let(::parseInstant)
            if ((fromRaw != null && from == null) || (toRaw != null && to == null)) {
                call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_TIME_FORMAT", "Czas musi być w formacie ISO-8601"))
                return@get
            }
            if (from != null && to != null && !to.isAfter(from)) {
                call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_TIME_RANGE", "Parametr to musi być późniejszy niż from"))
                return@get
            }

            val reservations = reservationRepository.findBySchoolId(schoolId, facilityId, from, to)
            call.respond(reservations.map { SchoolReservationResponse.from(it) })
        }
    }

    private fun parseUuid(raw: String?): UUID? =
        try {
            raw?.let { UUID.fromString(it) }
        } catch (e: IllegalArgumentException) {
            null
        }

    private fun parseInstant(raw: String): Instant? =
        try {
            OffsetDateTime.parse(raw).toInstant()
        } catch (e: Exception) {
            null
        }
}
