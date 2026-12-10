package pl.pogodzinach.error

import io.ktor.http.*
import io.ktor.server.application.*
import io.ktor.server.plugins.statuspages.*
import io.ktor.server.response.*
import kotlinx.serialization.Serializable

@Serializable
data class ApiError(
    val code: String,
    val message: String
)

fun Application.installErrorHandler() {
    install(StatusPages) {
        exception<Throwable> { call, cause ->
            val code = when (cause) {
                is IllegalArgumentException -> "INVALID_REQUEST"
                is IllegalStateException -> "INVALID_STATE"
                else -> "INTERNAL_ERROR"
            }
            val status = when (cause) {
                is IllegalArgumentException -> HttpStatusCode.BadRequest
                is IllegalStateException -> HttpStatusCode.Conflict
                else -> HttpStatusCode.InternalServerError
            }
            call.respond(status, ApiError(code, cause.message ?: "Błąd serwera"))
        }
    }
}
