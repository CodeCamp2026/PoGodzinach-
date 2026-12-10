package pl.pogodzinach.availability

import io.ktor.http.HttpStatusCode
import io.ktor.server.application.*
import io.ktor.server.request.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import pl.pogodzinach.error.ApiError
import pl.pogodzinach.facilities.FacilityRepository
import java.time.Instant
import java.time.OffsetDateTime
import java.util.UUID

/**
 * B-025: publiczny odczyt dostępności obiektu w zakresie [from, to].
 * Odpowiedź zawiera jawne sloty oraz zajęte przedziały z potwierdzonych rezerwacji.
 */
class AvailabilityRouter(
    private val facilityRepository: FacilityRepository,
    private val availabilitySlotRepository: AvailabilitySlotRepository,
    private val busyReservationRepository: BusyReservationRepository
) {
    fun Route.availabilityRoutes() {
        get("/api/v1/facilities/{facilityId}/availability") {
            val facilityId = parseUuid(call.parameters["facilityId"])
            if (facilityId == null) {
                call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Nieprawidłowy identyfikator obiektu"))
                return@get
            }

            val fromRaw = call.request.queryParameters["from"]
            val toRaw = call.request.queryParameters["to"]
            if (fromRaw == null || toRaw == null) {
                call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Parametry from i to są wymagane"))
                return@get
            }
            val from = parseInstant(fromRaw)
            val to = parseInstant(toRaw)
            if (from == null || to == null) {
                call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_TIME_FORMAT", "Czas musi być w formacie ISO-8601"))
                return@get
            }
            if (!to.isAfter(from)) {
                call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_TIME_RANGE", "Parametr to musi być późniejszy niż from"))
                return@get
            }

            val facility = facilityRepository.findById(facilityId)
            if (facility == null) {
                call.respond(HttpStatusCode.NotFound, ApiError("FACILITY_NOT_FOUND", "Nie znaleziono obiektu"))
                return@get
            }

            val slots = availabilitySlotRepository.findByFacilityAndRange(facilityId, from, to)
            val busy = busyReservationRepository.findConfirmedByFacilityAndRange(facilityId, from, to)

            call.respond(
                AvailabilityResponse(
                    slots = slots.map { AvailabilitySlotResponse.from(it) },
                    busy = busy.map { BusyWindowResponse(it.startsAt.toString(), it.endsAt.toString()) }
                )
            )
        }
    }

    companion object {
        fun parseUuid(raw: String?): UUID? =
            try {
                raw?.let { UUID.fromString(it) }
            } catch (e: IllegalArgumentException) {
                null
            }

        fun parseInstant(raw: String): Instant? =
            try {
                OffsetDateTime.parse(raw).toInstant()
            } catch (e: Exception) {
                null
            }
    }
}
