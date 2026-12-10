package pl.pogodzinach.access

import io.ktor.http.*
import io.ktor.server.application.*
import io.ktor.server.request.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import pl.pogodzinach.auth.AuthRouter
import pl.pogodzinach.error.ApiError
import pl.pogodzinach.facilities.FacilityRepository
import pl.pogodzinach.schools.SchoolMembership
import pl.pogodzinach.schools.SchoolMembershipRepository
import pl.pogodzinach.users.UserRepository
import java.time.Instant
import java.util.UUID

class AccessRouter(
    private val accessService: AccessTokenService,
    private val challengeService: AccessChallengeService,
    private val authRouter: AuthRouter,
    private val userRepository: UserRepository,
    private val facilityRepository: FacilityRepository,
    private val membershipRepository: SchoolMembershipRepository,
    private val accessEventRepository: AccessEventRepository
) {
    fun Route.accessRoutes() {
        route("/api/v1") {
            post("/reservations/{reservationId}/access-token") {
                val auth = requireAuthenticatedUser(call) ?: return@post
                val reservationId = parseUuid(call.parameters["reservationId"], "reservationId") ?: run {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_ID", "Nieprawidłowe reservationId"))
                    return@post
                }
                try {
                    val issued = accessService.issueToken(
                        reservationId = reservationId,
                        requesterUserId = auth.userId,
                        requesterRole = auth.role
                    )
                    call.respond(HttpStatusCode.Created, issued)
                } catch (e: AccessDeniedException) {
                    call.respond(HttpStatusCode.Forbidden, ApiError("FORBIDDEN", e.message ?: "Brak uprawnień"))
                } catch (e: NoSuchElementException) {
                    call.respond(HttpStatusCode.NotFound, ApiError("NOT_FOUND", e.message ?: "Nie znaleziono"))
                } catch (e: IllegalStateException) {
                    call.respond(HttpStatusCode.Conflict, ApiError("INVALID_STATE", e.message ?: "Niedozwolony stan"))
                }
            }

            get("/access/my-tokens") {
                val auth = requireAuthenticatedUser(call) ?: return@get
                val tokens = accessService.listMyTokens(auth.userId)
                call.respond(HttpStatusCode.OK, AccessTokenListResponse(items = tokens))
            }

            get("/access/my-history") {
                val auth = requireAuthenticatedUser(call) ?: return@get
                val limit = parseLimit(call.request.queryParameters["limit"])
                val events = accessEventRepository.listByUser(auth.userId, limit)
                call.respond(HttpStatusCode.OK, AccessEventListResponse(items = events))
            }

            get("/facilities/{facilityId}/access-events") {
                val auth = requireAuthenticatedUser(call) ?: return@get
                if (auth.role !in FACILITY_EVENT_ROLES) {
                    call.respond(HttpStatusCode.Forbidden, ApiError("FORBIDDEN", "Brak uprawnień do podglądu logów dostępu"))
                    return@get
                }
                val facilityId = parseUuid(call.parameters["facilityId"], "facilityId") ?: run {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_ID", "Nieprawidłowe facilityId"))
                    return@get
                }
                val facility = facilityRepository.findById(facilityId)
                if (facility == null || !facility.isActive) {
                    call.respond(HttpStatusCode.NotFound, ApiError("FACILITY_NOT_FOUND", "Nie znaleziono aktywnego obiektu"))
                    return@get
                }
                val membership = membershipRepository.findBySchoolAndUser(facility.schoolId, auth.userId)
                val allowed = when (auth.role) {
                    "MOSIR_ADMIN" -> true
                    "SCHOOL_DIRECTOR" -> membership?.role == SchoolMembership.DIRECTOR
                    else -> false
                }
                if (!allowed) {
                    call.respond(HttpStatusCode.Forbidden, ApiError("FORBIDDEN", "Brak uprawnień do tego obiektu"))
                    return@get
                }
                val limit = parseLimit(call.request.queryParameters["limit"])
                val events = accessEventRepository.listByFacility(facilityId, limit)
                call.respond(HttpStatusCode.OK, AccessEventListResponse(items = events))
            }

            post("/access/challenges") {
                val auth = requireAuthenticatedUser(call) ?: return@post
                if (auth.role !in CHALLENGE_ROLES) {
                    call.respond(HttpStatusCode.Forbidden, ApiError("FORBIDDEN", "Brak uprawnień do utworzenia kodu dostępu"))
                    return@post
                }
                val request = call.receive<CreateChallengeRequest>()
                val facilityId = parseUuid(request.facilityId, "facilityId") ?: run {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_ID", "Nieprawidłowe facilityId"))
                    return@post
                }
                val facility = facilityRepository.findById(facilityId)
                if (facility == null || !facility.isActive) {
                    call.respond(HttpStatusCode.NotFound, ApiError("FACILITY_NOT_FOUND", "Nie znaleziono aktywnego obiektu"))
                    return@post
                }
                val membership = membershipRepository.findBySchoolAndUser(facility.schoolId, auth.userId)
                val allowed = when (auth.role) {
                    "MOSIR_ADMIN" -> true
                    "SCHOOL_DIRECTOR" -> membership?.role == SchoolMembership.DIRECTOR
                    "SCHOOL_OPERATOR" -> membership?.role == SchoolMembership.OPERATOR
                    else -> false
                }
                if (!allowed) {
                    call.respond(HttpStatusCode.Forbidden, ApiError("FORBIDDEN", "Brak uprawnień do tego obiektu"))
                    return@post
                }
                val direction = request.direction.trim().uppercase()
                if (direction !in DIRECTIONS) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_DIRECTION", "direction musi być ENTRY lub EXIT"))
                    return@post
                }
                call.respond(HttpStatusCode.Created, challengeService.create(facilityId, direction, auth.userId))
            }

            get("/access/challenges/{challengeId}") {
                val auth = requireAuthenticatedUser(call) ?: return@get
                val challengeId = parseUuid(call.parameters["challengeId"], "challengeId") ?: run {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_ID", "Nieprawidłowy challengeId"))
                    return@get
                }
                val result = challengeService.getStatus(challengeId, auth.userId, Instant.now())
                if (result == null) {
                    call.respond(HttpStatusCode.NotFound, ApiError("CHALLENGE_NOT_FOUND", "Challenge nie istnieje"))
                    return@get
                }
                call.respond(HttpStatusCode.OK, result)
            }

            post("/access/check-in") {
                val auth = requireAuthenticatedUser(call) ?: return@post
                if (auth.role != "USER") {
                    call.respond(HttpStatusCode.Forbidden, ApiError("FORBIDDEN", "Tylko użytkownik może zgłosić dostęp"))
                    return@post
                }
                val request = call.receive<CheckInRequest>()
                val code = request.challengeCode.removePrefix(QR_PREFIX).trim()
                if (code.isBlank() || request.credential.isBlank()) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "challengeCode i credential są wymagane"))
                    return@post
                }
                when (val result = challengeService.submit(code, request.credential, auth.userId)) {
                    ChallengeSubmissionResult.Invalid ->
                        call.respond(HttpStatusCode.NotFound, ApiError("CHALLENGE_INVALID", "Nie znaleziono challenge"))
                    ChallengeSubmissionResult.Expired ->
                        call.respond(HttpStatusCode.Gone, ApiError("CHALLENGE_EXPIRED", "Kod QR wygasł"))
                    ChallengeSubmissionResult.Used ->
                        call.respond(HttpStatusCode.Conflict, ApiError("CHALLENGE_USED", "Kod QR został już użyty"))
                    is ChallengeSubmissionResult.Completed -> call.respond(HttpStatusCode.OK, result.response)
                }
            }

            post("/access/verify") {
                val auth = requireAuthenticatedUser(call) ?: return@post
                if (auth.role !in ALLOWED_VERIFY_ROLES) {
                    call.respond(HttpStatusCode.Forbidden, ApiError("FORBIDDEN", "Brak uprawnień do weryfikacji dostępu"))
                    return@post
                }
                val request = call.receive<VerifyAccessRequest>()
                val facilityId = parseUuid(request.facilityId, "facilityId") ?: run {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_ID", "Nieprawidłowe facilityId"))
                    return@post
                }
                val facility = facilityRepository.findById(facilityId)
                if (facility == null || !facility.isActive) {
                    call.respond(HttpStatusCode.NotFound, ApiError("FACILITY_NOT_FOUND", "Nie znaleziono aktywnego obiektu"))
                    return@post
                }
                val membership = membershipRepository.findBySchoolAndUser(facility.schoolId, auth.userId)
                val allowed = when (auth.role) {
                    "MOSIR_ADMIN" -> true
                    "SCHOOL_DIRECTOR" -> membership?.role == SchoolMembership.DIRECTOR
                    "SCHOOL_OPERATOR" -> membership?.role == SchoolMembership.OPERATOR
                    else -> false
                }
                if (!allowed) {
                    call.respond(HttpStatusCode.Forbidden, ApiError("FORBIDDEN", "Brak uprawnień do tego obiektu"))
                    return@post
                }
                val result = accessService.verify(request)
                // Backend zwraca decyzję; 200 dla obu przypadków (granted/denied) - decyzja jest w body.
                call.respond(HttpStatusCode.OK, result)
            }
        }
    }

    private suspend fun requireAuthenticatedUser(call: ApplicationCall): AuthenticatedUser? {
        val userId = authRouter.requireAuth(call)
        if (userId == null) {
            call.respond(HttpStatusCode.Unauthorized, ApiError("UNAUTHORIZED", "Brak sesji lub wygasły token"))
            return null
        }
        val user = userRepository.findById(userId)
        if (user == null) {
            call.respond(HttpStatusCode.Unauthorized, ApiError("UNAUTHORIZED", "Użytkownik nie istnieje"))
            return null
        }
        return AuthenticatedUser(userId = userId, role = user.systemRole)
    }

    private fun parseUuid(value: String?, field: String): UUID? {
        if (value == null) return null
        return try {
            UUID.fromString(value)
        } catch (_: Exception) {
            null
        }
    }

    private fun parseLimit(value: String?): Int {
        val parsed = value?.toIntOrNull() ?: 50
        return parsed.coerceIn(1, 200)
    }

    private data class AuthenticatedUser(val userId: UUID, val role: String)

    companion object {
        private val CHALLENGE_ROLES = setOf("SCHOOL_OPERATOR", "SCHOOL_DIRECTOR", "MOSIR_ADMIN")
        private val DIRECTIONS = setOf("ENTRY", "EXIT")
        private const val QR_PREFIX = "pgd-access:v1:"
        private val ALLOWED_VERIFY_ROLES = setOf("SCHOOL_OPERATOR", "SCHOOL_DIRECTOR", "MOSIR_ADMIN")
        private val FACILITY_EVENT_ROLES = setOf("SCHOOL_DIRECTOR", "MOSIR_ADMIN")
    }
}
