package pl.pogodzinach.reservations

import io.ktor.http.HttpStatusCode
import io.ktor.server.application.call
import io.ktor.server.request.receive
import io.ktor.server.response.respond
import io.ktor.server.routing.Route
import io.ktor.server.routing.get
import io.ktor.server.routing.post
import io.ktor.server.routing.route
import pl.pogodzinach.auth.AuthService
import pl.pogodzinach.auth.sessionUserId
import pl.pogodzinach.error.ApiError
import pl.pogodzinach.users.UserRepository

class ReservationRouter(
    private val authService: AuthService,
    private val userRepository: UserRepository,
    private val reservationService: ReservationService
) {
    fun Route.reservationRoutes() {
        route("/api/v1/reservations") {
            post {
                val userId = call.sessionUserId(authService)
                if (userId == null) {
                    call.respond(HttpStatusCode.Unauthorized, ApiError("UNAUTHORIZED", "Brak sesji lub wygasły token"))
                    return@post
                }
                val user = userRepository.findById(userId)
                if (user == null || user.systemRole != "USER") {
                    call.respond(
                        HttpStatusCode.Forbidden,
                        ApiError("FORBIDDEN", "Rezerwację może utworzyć tylko użytkownik")
                    )
                    return@post
                }

                val request = call.receive<CreateReservationRequest>()
                val created = reservationService.createReservation(userId, request)
                call.respond(HttpStatusCode.Created, ReservationResponse.from(created))
            }

            get("/me") {
                val userId = call.sessionUserId(authService)
                if (userId == null) {
                    call.respond(HttpStatusCode.Unauthorized, ApiError("UNAUTHORIZED", "Brak sesji lub wygasły token"))
                    return@get
                }
                val reservations = reservationService.listMyReservations(userId)
                call.respond(HttpStatusCode.OK, reservations.map(ReservationResponse::from))
            }

            get("/{reservationId}") {
                val userId = call.sessionUserId(authService)
                if (userId == null) {
                    call.respond(HttpStatusCode.Unauthorized, ApiError("UNAUTHORIZED", "Brak sesji lub wygasły token"))
                    return@get
                }
                val user = userRepository.findById(userId)
                if (user == null) {
                    call.respond(HttpStatusCode.Unauthorized, ApiError("UNAUTHORIZED", "Użytkownik nie istnieje"))
                    return@get
                }

                val reservationId = ReservationValidation.parseUuid(
                    call.parameters["reservationId"],
                    "reservationId"
                )
                val reservation = reservationService.findById(reservationId)
                if (reservation == null) {
                    call.respond(
                        HttpStatusCode.NotFound,
                        ApiError("RESERVATION_NOT_FOUND", "Rezerwacja nie znaleziona")
                    )
                    return@get
                }
                if (!reservationService.canManage(user, reservation)) {
                    call.respond(
                        HttpStatusCode.Forbidden,
                        ApiError("FORBIDDEN", "Brak uprawnień do podglądu tej rezerwacji")
                    )
                    return@get
                }
                call.respond(HttpStatusCode.OK, ReservationResponse.from(reservation))
            }

            post("/{reservationId}/cancel") {
                val userId = call.sessionUserId(authService)
                if (userId == null) {
                    call.respond(HttpStatusCode.Unauthorized, ApiError("UNAUTHORIZED", "Brak sesji lub wygasły token"))
                    return@post
                }
                val user = userRepository.findById(userId)
                if (user == null) {
                    call.respond(HttpStatusCode.Unauthorized, ApiError("UNAUTHORIZED", "Użytkownik nie istnieje"))
                    return@post
                }

                val reservationId = ReservationValidation.parseUuid(
                    call.parameters["reservationId"],
                    "reservationId"
                )
                val reservation = reservationService.findById(reservationId)
                if (reservation == null) {
                    call.respond(
                        HttpStatusCode.NotFound,
                        ApiError("RESERVATION_NOT_FOUND", "Rezerwacja nie znaleziona")
                    )
                    return@post
                }
                if (!reservationService.canManage(user, reservation)) {
                    call.respond(
                        HttpStatusCode.Forbidden,
                        ApiError("FORBIDDEN", "Brak uprawnień do anulowania tej rezerwacji")
                    )
                    return@post
                }

                val cancelled = reservationService.cancelReservation(reservation)
                call.respond(HttpStatusCode.OK, ReservationResponse.from(cancelled))
            }
        }
    }
}
