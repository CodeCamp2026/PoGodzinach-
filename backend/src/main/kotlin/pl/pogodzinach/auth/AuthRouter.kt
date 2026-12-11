package pl.pogodzinach.auth

import io.ktor.server.application.*
import pl.pogodzinach.users.EmailAddress
import io.ktor.server.request.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import io.ktor.http.HttpStatusCode
import pl.pogodzinach.error.ApiError
import pl.pogodzinach.schools.SchoolMembershipRepository
import pl.pogodzinach.users.AuthResponse
import pl.pogodzinach.users.StatusResponse
import pl.pogodzinach.users.User
import pl.pogodzinach.users.UserCredentials
import pl.pogodzinach.users.UserInfo
import pl.pogodzinach.users.UserRepository
import java.util.UUID

class AuthRouter(
    private val authService: AuthService,
    private val userRepository: UserRepository,
    private val membershipRepository: SchoolMembershipRepository
) {
    private val BEARER = "Bearer "

    fun Route.authRoutes() {
        route("/api/v1/auth") {
            post("/register") {
                val req = call.receive<RegisterRequest>()
                val email = EmailAddress.normalize(req.email)
                if (!EmailAddress.isValid(email)) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_EMAIL", "Nieprawidłowy adres email."))
                    return@post
                }
                if (req.password.length < 8) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("PASSWORD_TOO_SHORT", "Hasło musi mieć co najmniej 8 znaków."))
                    return@post
                }
                if (userRepository.findByEmail(email) != null) {
                    call.respond(HttpStatusCode.Conflict, ApiError("EMAIL_TAKEN", "Użytkownik z tym adresem email już istnieje."))
                    return@post
                }
                val created = userRepository.create(
                    User(
                        email = email,
                        passwordHash = authService.hashPassword(req.password),
                        firstName = req.firstName?.trim(),
                        lastName = req.lastName?.trim(),
                        systemRole = "USER"
                    )
                )
                val token = authService.createSession(created.id!!)
                call.respond(HttpStatusCode.Created, AuthResponse(token = token, user = toUserInfo(created)))
            }

            post("/login") {
                val credentials = call.receive<UserCredentials>()
                val user = userRepository.findByEmail(EmailAddress.normalize(credentials.email))
                if (user == null || !authService.verifyPassword(credentials.password, user.passwordHash)) {
                    call.respond(HttpStatusCode.Unauthorized, ApiError("INVALID_CREDENTIALS", "Nieprawidłowy email lub hasło"))
                    return@post
                }
                val token = authService.createSession(user.id!!)
                call.respond(HttpStatusCode.OK, AuthResponse(token = token, user = toUserInfo(user)))
            }

            post("/logout") {
                val token = extractToken(call)
                if (token == null) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("MISSING_TOKEN", "Brak tokena sesji"))
                    return@post
                }
                authService.removeSession(token)
                call.respond(HttpStatusCode.OK, StatusResponse(status = "logged out"))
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
                call.respond(HttpStatusCode.OK, toUserInfo(user))
            }
        }
    }

    fun toUserInfo(user: User): UserInfo {
        val membership = user.id?.let { membershipRepository.findByUserId(it).firstOrNull() }
        return UserInfo(
            id = user.id!!.toString(),
            email = user.email,
            firstName = user.firstName,
            lastName = user.lastName,
            role = user.systemRole,
            schoolId = membership?.schoolId?.toString()
        )
    }

    private fun extractToken(call: ApplicationCall): String? {
        val auth = call.request.headers["Authorization"] ?: return null
        return if (auth.startsWith(BEARER)) auth.substring(BEARER.length) else null
    }

    fun requireAuth(call: ApplicationCall): UUID? {
        return extractToken(call)?.let { authService.getUserId(it) }
    }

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

@kotlinx.serialization.Serializable
data class RegisterRequest(
    val email: String,
    val password: String,
    val firstName: String? = null,
    val lastName: String? = null
)
