package pl.pogodzinach.facilities

import io.ktor.http.HttpStatusCode
import io.ktor.server.application.*
import io.ktor.server.request.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import pl.pogodzinach.auth.AuthService
import pl.pogodzinach.error.ApiError
import pl.pogodzinach.schools.SchoolAuthorizationResult
import pl.pogodzinach.schools.SchoolMembershipRepository
import pl.pogodzinach.schools.SchoolRepository
import pl.pogodzinach.schools.authorizeSchoolManagement
import pl.pogodzinach.users.UserRepository
import java.util.UUID

/**
 * Panel szkoły: lista obiektów placówki (również nieaktywnych — dyrektor widzi je
 * w pełnym widoku, a UI filtruje aktywne tam, gdzie trzeba) oraz dodawanie nowych
 * obiektów wyłącznie w obrębie szkoły, którą zarządza zalogowany użytkownik.
 */
class SchoolFacilityRouter(
    private val authService: AuthService,
    private val userRepository: UserRepository,
    private val membershipRepository: SchoolMembershipRepository,
    private val schoolRepository: SchoolRepository,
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

        post("/api/v1/schools/{schoolId}/facilities") {
            val schoolId = parseUuid(call.parameters["schoolId"])
            if (schoolId == null) {
                call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Nieprawidłowy identyfikator placówki"))
                return@post
            }
            when (val auth = authorizeSchoolManagement(call, schoolId, authService, userRepository, membershipRepository)) {
                is SchoolAuthorizationResult.Denied -> {
                    call.respond(auth.status, auth.error)
                    return@post
                }
                is SchoolAuthorizationResult.Allowed -> Unit
            }
            if (schoolRepository.findById(schoolId) == null) {
                call.respond(HttpStatusCode.NotFound, ApiError("SCHOOL_NOT_FOUND", "Nie znaleziono placówki"))
                return@post
            }
            val request = call.receive<CreateFacilityRequest>()
            FacilityValidation.validateCreate(request)?.let { error ->
                call.respond(HttpStatusCode.BadRequest, error)
                return@post
            }
            val created = facilityRepository.create(
                Facility(
                    schoolId = schoolId,
                    name = request.name.trim(),
                    type = request.type,
                    description = request.description,
                    address = request.address,
                    latitude = request.latitude,
                    longitude = request.longitude,
                    capacity = request.capacity
                )
            )
            call.respond(HttpStatusCode.Created, created.toResponse())
        }
    }

    private fun parseUuid(raw: String?): UUID? =
        try {
            raw?.let { UUID.fromString(it) }
        } catch (e: IllegalArgumentException) {
            null
        }
}
