package pl.pogodzinach.error

import io.ktor.application.*
import io.ktor.http.*
import io.ktor.request.*
import io.ktor.response.*
import io.ktor.server.plugins.exception.*
import io.ktor.util.pipeline.*

data class ApiError(
    val code: String,
    val message: String
)

fun Application.installErrorHandler() {
    install(StatusPages) {
        exception<Exception> { cause ->
            val code = when (cause) {
                is IllegalArgumentException -> "INVALID_REQUEST"
                is IllegalStateException -> "INVALID_STATE"
                else -> "INTERNAL_ERROR"
            }
            call.response.status(HttpStatusCode.InternalServerError)
            call.response.headers["Content-Type"] = "application/json; charset=utf-8"
            call.respond(ApiError(code, cause.message ?: "Błąd serwera"))
        }
    }
}
