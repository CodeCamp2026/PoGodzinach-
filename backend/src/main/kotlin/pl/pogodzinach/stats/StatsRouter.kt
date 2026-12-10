package pl.pogodzinach.stats

import io.ktor.http.HttpStatusCode
import io.ktor.server.application.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import pl.pogodzinach.auth.AuthRouter
import pl.pogodzinach.auth.AuthService
import pl.pogodzinach.error.ApiError
import pl.pogodzinach.schools.SchoolAuthorizationResult
import pl.pogodzinach.schools.SchoolMembershipRepository
import pl.pogodzinach.schools.authorizeSchoolManagement
import pl.pogodzinach.users.UserRepository
import java.time.LocalDate
import java.util.UUID

/**
 * N-001: statystyki wykorzystania — dla MOSiR ze wszystkich placówek,
 * dla dyrektora tylko z jego placówki.
 */
class StatsRouter(
    private val authRouter: AuthRouter,
    private val authService: AuthService,
    private val userRepository: UserRepository,
    private val membershipRepository: SchoolMembershipRepository,
    private val statsService: StatsService
) {
    fun Route.statsRoutes() {
        get("/api/v1/admin/stats") {
            if (authRouter.requireSystemRole(call, "MOSIR_ADMIN") == null) return@get
            respondStats(call, null) ?: return@get
        }

        get("/api/v1/schools/{schoolId}/stats") {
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
            respondStats(call, schoolId) ?: return@get
        }
    }

    private suspend fun respondStats(call: ApplicationCall, schoolId: UUID?): Unit? {
        val from = call.request.queryParameters["from"]
        val to = call.request.queryParameters["to"]
        val bucket = call.request.queryParameters["bucket"] ?: "day"
        if (from == null || to == null) {
            call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_RANGE", "Parametry from i to są wymagane"))
            return null
        }
        val validDates = runCatching { LocalDate.parse(from); LocalDate.parse(to) }.isSuccess
        if (!validDates) {
            call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_RANGE", "Daty muszą mieć format YYYY-MM-DD"))
            return null
        }
        if (bucket != "day" && bucket != "month") {
            call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_BUCKET", "bucket musi być day lub month"))
            return null
        }
        val result = try {
            statsService.compute(schoolId, from, to, bucket)
        } catch (e: IllegalArgumentException) {
            call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_RANGE", e.message ?: "Nieprawidłowy zakres"))
            return null
        }
        call.respond(result)
        return Unit
    }

    private fun parseUuid(raw: String?): UUID? =
        try {
            raw?.let { UUID.fromString(it) }
        } catch (e: IllegalArgumentException) {
            null
        }
}
