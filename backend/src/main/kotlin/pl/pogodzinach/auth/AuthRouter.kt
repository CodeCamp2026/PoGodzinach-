package pl.pogodzinach.auth

import io.ktor.application.*
import io.ktor.http.*
import io.ktor.request.*
import io.ktor.response.*
import io.ktor.routing.*
import pl.pogodzinach.users.*
import java.util.UUID

class AuthRouter(
    private val authService: AuthService,
    private val userRepository: UserRepository
) {

    private val BEARER = "Bearer "

    fun Route.authRoutes() {
        post("/login") {
            val credentials = call.receive<UserCredentials>()
            val user = userRepository.findByEmail(credentials.email) ?: run {
                call.respond(HttpStatusCode.Unauthorized, ApiError("INVALID_CREDENTIALS", "Nieprawidłowy email lub hasło"))
                return@post
            }
            if (!authService.verifyPassword(credentials.password, user.passwordHash)) {
                call.respond(HttpStatusCode.Unauthorized, ApiError("INVALID_CREDENTIALS", "Nieprawidłowy email lub hasło"))
                return@post
            }
            val token = authService.createSession(user.id!!)
            call.respond(HttpStatusCode.OK, LoginResponse(
                token = token,
                user = UserInfo(user.id!!, user.email, user.firstName, user.lastName, user.systemRole)
            ))
        }

        post("/logout") {
            val token = extractToken(call) ?: run {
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
            call.respond(HttpStatusCode.OK, UserInfo(user.id!!, user.email, user.firstName, user.lastName, user.systemRole))
        }
    }

    private fun extractToken(call: ApplicationCall): String? {
        val auth = call.request.headers["Authorization"] ?: return null
        return if (auth.startsWith(BEARER)) auth.substring(BEARER.length) else null
    }

    fun requireAuth(call: ApplicationCall): UUID? {
        return extractToken(call)?.let { authService.getUserId(it) }
    }

    fun requireRole(call: ApplicationCall, vararg allowedRoles: String): UUID? {
        val userId = requireAuth(call) ?: return null
        val user = userRepository.findById(userId) ?: return null
        if (!user.systemRole.let { it in allowedRoles.toList() }) {
            call.respond(HttpStatusCode.Forbidden, ApiError("FORBIDDEN", "Brak uprawnień"))
            return null
        }
        return userId
    }
}

data class UserCredentials(val email: String, val password: String)
