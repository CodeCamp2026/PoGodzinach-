package pl.pogodzinach.facilities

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
import java.util.UUID

/**
 * Panel szkoły: lista obiektów placówki (również nieaktywnych — dyrektor widzi je
 * w pełnym widoku, a UI filtruje aktywne tam, gdzie trzeba).
 */
class SchoolFacilityRouter(
    private val authService: AuthService,
    private val userRepository: UserRepository,
    private val membershipRepository: SchoolMembershipRepository,
    private val facilityRepository: FacilityRepository
) {
    fun Route.schoolFacilityRoutes() {
        get("/api/v1/schools/{schoolId}/facilities") {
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
            call.respond(facilityRepository.findBySchoolId(schoolId).map { it.toResponse() })
        }
    }

    private fun parseUuid(raw: String?): UUID? =
        try {
            raw?.let { UUID.fromString(it) }
        } catch (e: IllegalArgumentException) {
            null
        }
}
