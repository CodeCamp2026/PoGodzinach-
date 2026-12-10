package pl.pogodzinach.access

import io.ktor.http.*
import io.ktor.server.application.*
import io.ktor.server.request.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import pl.pogodzinach.auth.AuthRouter
import pl.pogodzinach.error.ApiError
import pl.pogodzinach.users.UserRepository
import java.util.UUID

class AccessRouter(
    private val accessService: AccessTokenService,
    private val authRouter: AuthRouter,
    private val userRepository: UserRepository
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

            post("/access/verify") {
                val auth = requireAuthenticatedUser(call) ?: return@post
                if (auth.role !in ALLOWED_VERIFY_ROLES) {
                    call.respond(HttpStatusCode.Forbidden, ApiError("FORBIDDEN", "Brak uprawnień do weryfikacji dostępu"))
                    return@post
                }
                val request = call.receive<VerifyAccessRequest>()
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

    private data class AuthenticatedUser(val userId: UUID, val role: String)

    companion object {
        private val ALLOWED_VERIFY_ROLES = setOf("SCHOOL_OPERATOR", "SCHOOL_DIRECTOR", "MOSIR_ADMIN")
    }
}
