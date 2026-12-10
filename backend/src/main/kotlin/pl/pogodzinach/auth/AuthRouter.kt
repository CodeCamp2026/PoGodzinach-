package pl.pogodzinach.auth

import io.ktor.server.application.*
import io.ktor.server.request.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import io.ktor.http.HttpStatusCode
import pl.pogodzinach.error.ApiError
import pl.pogodzinach.users.User
import pl.pogodzinach.users.UserCredentials
import pl.pogodzinach.users.UserInfo
import pl.pogodzinach.users.UserRepository
import java.util.UUID

class AuthRouter(
    private val authService: AuthService,
    private val userRepository: UserRepository
) {
    private val BEARER = "Bearer "

    fun Route.authRoutes() {
        route("/api/v1/auth") {
            post("/login") {
                val credentials = call.receive<UserCredentials>()
                val user = userRepository.findByEmail(credentials.email)
                if (user == null || !authService.verifyPassword(credentials.password, user.passwordHash)) {
                    call.respond(HttpStatusCode.Unauthorized, ApiError("INVALID_CREDENTIALS", "Nieprawidłowy email lub hasło"))
                    return@post
                }
                val token = authService.createSession(user.id!!)
                call.respond(
                    HttpStatusCode.OK,
                    mapOf(
                        "token" to token,
                        "user" to UserInfo(user.id!!.toString(), user.email, user.firstName, user.lastName, user.systemRole)
                    )
                )
            }

            post("/logout") {
                val token = extractToken(call)
                if (token == null) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("MISSING_TOKEN", "Brak tokena sesji"))
                    return@post
                }
                authService.removeSession(token)
                call.respond(HttpStatusCode.OK, mapOf("status" to "logged out"))
            }

            get("/me") {
                val userId = requireAuth(call) ?: run {
                    call.respond(HttpStatusCode.Unauthorized, ApiError("UNAUTHORIZED", "Brak sesji lub wygasły token"))
                    return@get
                }
                val user = userRepository.findById(userId) ?: run {
                    call.respond(HttpStatusCode.NotFound, ApiError("USER_NOT_FOUND", "Użytkownik nie znaleziony"))
                    return@get
                }
                call.respond(HttpStatusCode.OK, UserInfo(user.id!!.toString(), user.email, user.firstName, user.lastName, user.systemRole))
            }
        }
    }

    private fun extractToken(call: ApplicationCall): String? {
        val auth = call.request.headers["Authorization"] ?: return null
        return if (auth.startsWith(BEARER)) auth.substring(BEARER.length) else null
    }

    fun requireAuth(call: ApplicationCall): UUID? {
        return extractToken(call)?.let { authService.getUserId(it) }
    }

    /**
     * Weryfikuje sesję i rolę systemową. Przy braku sesji lub roli odpowiada błędem
     * i zwraca null, więc wywołujący powinien przerwać obsługę żądania.
     */
    suspend fun requireSystemRole(call: ApplicationCall, vararg allowedRoles: String): User? {
        val userId = requireAuth(call)
        if (userId == null) {
            call.respond(HttpStatusCode.Unauthorized, ApiError("UNAUTHORIZED", "Brak sesji lub wygasły token"))
            return null
        }
        val user = userRepository.findById(userId)
        if (user == null) {
            call.respond(HttpStatusCode.Unauthorized, ApiError("UNAUTHORIZED", "Użytkownik nie znaleziony"))
            return null
        }
        if (user.systemRole !in allowedRoles) {
            call.respond(HttpStatusCode.Forbidden, ApiError("FORBIDDEN", "Brak wymaganych uprawnień"))
            return null
        }
        return user
    }
}
