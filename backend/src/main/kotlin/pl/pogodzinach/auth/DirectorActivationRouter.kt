package pl.pogodzinach.auth

import io.ktor.http.HttpStatusCode
import pl.pogodzinach.users.EmailAddress
import io.ktor.server.application.*
import io.ktor.server.request.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import kotlinx.serialization.Serializable
import pl.pogodzinach.error.ApiError
import pl.pogodzinach.schools.ActivationResult
import pl.pogodzinach.schools.SchoolService
import pl.pogodzinach.users.UserInfo

@Serializable
data class ActivateDirectorRequest(
    val activationToken: String,
    val email: String,
    val password: String,
    val firstName: String,
    val lastName: String
)

class DirectorActivationRouter(private val schoolService: SchoolService) {

    fun Route.directorActivationRoutes() {
        post("/api/v1/auth/activate-director") {
            val request = call.receive<ActivateDirectorRequest>()

            if (request.activationToken.isBlank()) {
                call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Token aktywacyjny jest wymagany"))
                return@post
            }
            if (!EmailAddress.isValid(EmailAddress.normalize(request.email))) {
                call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Nieprawidłowy adres email"))
                return@post
            }
            if (request.password.length < 8) {
                call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Hasło musi mieć co najmniej 8 znaków"))
                return@post
            }
            if (request.firstName.isBlank() || request.lastName.isBlank()) {
                call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Imię i nazwisko są wymagane"))
                return@post
            }

            when (
                val result = schoolService.activateDirector(
                    activationToken = request.activationToken,
                    email = request.email,
                    password = request.password,
                    firstName = request.firstName,
                    lastName = request.lastName
                )
            ) {
                is ActivationResult.Success -> {
                    val user = result.user
                    call.respond(
                        HttpStatusCode.Created,
                        UserInfo(user.id!!.toString(), user.email, user.firstName, user.lastName, user.systemRole)
                    )
                }
                ActivationResult.InvalidToken ->
                    call.respond(
                        HttpStatusCode.BadRequest,
                        ApiError("ACTIVATION_TOKEN_INVALID", "Token aktywacyjny jest nieprawidłowy")
                    )
                ActivationResult.ExpiredToken ->
                    call.respond(
                        HttpStatusCode.BadRequest,
                        ApiError("ACTIVATION_TOKEN_EXPIRED", "Token aktywacyjny wygasł")
                    )
                ActivationResult.EmailTaken ->
                    call.respond(
                        HttpStatusCode.Conflict,
                        ApiError("EMAIL_ALREADY_EXISTS", "Konto z tym adresem email już istnieje")
                    )
            }
        }
    }
}
