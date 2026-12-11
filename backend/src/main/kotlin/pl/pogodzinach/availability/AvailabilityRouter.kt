package pl.pogodzinach.availability

import io.ktor.http.HttpStatusCode
import io.ktor.server.application.*
import io.ktor.server.request.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import pl.pogodzinach.auth.AuthService
import pl.pogodzinach.error.ApiError
import pl.pogodzinach.facilities.FacilityRepository
import pl.pogodzinach.schools.SchoolAuthorizationResult
import pl.pogodzinach.schools.SchoolMembershipRepository
import pl.pogodzinach.schools.authorizeSchoolManagement
import pl.pogodzinach.users.UserRepository
import java.time.Instant
import java.time.OffsetDateTime
import java.util.UUID

/**
 * B-025: publiczny odczyt dostępności obiektu w zakresie [from, to].
 * Odpowiedź zawiera jawne sloty oraz zajęte przedziały z potwierdzonych rezerwacji.
 *
 * B-026: zapis przedziałów (PUT) oraz dodanie blokady niedostępności (POST)
 * dostępne dla dyrektora placówki lub MOSIR_ADMIN.
 */
class AvailabilityRouter(
    private val authService: AuthService,
    private val userRepository: UserRepository,
    private val membershipRepository: SchoolMembershipRepository,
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

        put("/api/v1/schools/{schoolId}/facilities/{facilityId}/availability") {
            val schoolId = parseUuid(call.parameters["schoolId"])
            val facilityId = parseUuid(call.parameters["facilityId"])
            if (schoolId == null || facilityId == null) {
                call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Nieprawidłowy identyfikator"))
                return@put
            }
            val target = when (val result = authorizeAndCheckFacility(call, schoolId, facilityId)) {
                is ManageTargetResult.Denied -> {
                    call.respond(result.status, result.error)
                    return@put
                }
                is ManageTargetResult.Allowed -> result
            }

            val request = call.receive<AvailabilitySlotsRequest>()
            val toCreate = mutableListOf<AvailabilitySlot>()
            for (slotRequest in request.slots) {
                val startsAt = parseInstant(slotRequest.startsAt)
                val endsAt = parseInstant(slotRequest.endsAt)
                if (startsAt == null || endsAt == null) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_TIME_FORMAT", "Czas musi być w formacie ISO-8601"))
                    return@put
                }
                val status = slotRequest.status ?: AvailabilitySlot.AVAILABLE
                if (status !in AvailabilitySlot.STATUSES) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_STATUS", "Status musi być AVAILABLE lub UNAVAILABLE"))
                    return@put
                }
                val gridError = SlotTimeValidator.validateGrid(startsAt, endsAt)
                if (gridError != null) {
                    call.respond(HttpStatusCode.BadRequest, ApiError(gridError.code, gridError.message))
                    return@put
                }
                toCreate.add(
                    AvailabilitySlot(
                        facilityId = facilityId,
                        startsAt = startsAt,
                        endsAt = endsAt,
                        status = status,
                        note = slotRequest.note,
                        createdBy = target.userId
                    )
                )
            }

            val created = if (request.from != null && request.to != null) {
                val from = parseInstant(request.from)
                val to = parseInstant(request.to)
                if (from == null || to == null) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_TIME_FORMAT", "Czas musi być w formacie ISO-8601"))
                    return@put
                }
                if (!to.isAfter(from)) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_TIME_RANGE", "Parametr to musi być późniejszy niż from"))
                    return@put
                }
                    availabilitySlotRepository.replaceForFacilityRange(facilityId, from, to, toCreate)
            } else {
                availabilitySlotRepository.insertAll(toCreate)
            }
            call.respond(AvailabilityWriteResponse(created.map { AvailabilitySlotResponse.from(it) }))
        }

        post("/api/v1/schools/{schoolId}/facilities/{facilityId}/unavailability") {
            val schoolId = parseUuid(call.parameters["schoolId"])
            val facilityId = parseUuid(call.parameters["facilityId"])
            if (schoolId == null || facilityId == null) {
                call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Nieprawidłowy identyfikator"))
                return@post
            }
            val target = when (val result = authorizeAndCheckFacility(call, schoolId, facilityId)) {
                is ManageTargetResult.Denied -> {
                    call.respond(result.status, result.error)
                    return@post
                }
                is ManageTargetResult.Allowed -> result
            }

            val request = call.receive<UnavailabilityRequest>()
            val startsAt = parseInstant(request.startsAt)
            val endsAt = parseInstant(request.endsAt)
            if (startsAt == null || endsAt == null) {
                call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_TIME_FORMAT", "Czas musi być w formacie ISO-8601"))
                return@post
            }
            val gridError = SlotTimeValidator.validateGrid(startsAt, endsAt)
            if (gridError != null) {
                call.respond(HttpStatusCode.BadRequest, ApiError(gridError.code, gridError.message))
                return@post
            }

            val created = availabilitySlotRepository.insert(
                AvailabilitySlot(
                    facilityId = facilityId,
                    startsAt = startsAt,
                    endsAt = endsAt,
                    status = AvailabilitySlot.UNAVAILABLE,
                    note = request.note,
                    createdBy = target.userId
                )
            )
            call.respond(HttpStatusCode.Created, AvailabilitySlotResponse.from(created))
        }
    }

    /**
     * Sprawdza uprawnienia do zarządzania placówką oraz to, że obiekt należy do tej placówki.
     */
    private fun authorizeAndCheckFacility(
        call: ApplicationCall,
        schoolId: UUID,
        facilityId: UUID
    ): ManageTargetResult {
        when (val auth = authorizeSchoolManagement(call, schoolId, authService, userRepository, membershipRepository)) {
            is SchoolAuthorizationResult.Denied -> return ManageTargetResult.Denied(auth.status, auth.error)
            is SchoolAuthorizationResult.Allowed -> {
                val facility = facilityRepository.findById(facilityId)
                if (facility == null || facility.schoolId != schoolId) {
                    return ManageTargetResult.Denied(
                        HttpStatusCode.NotFound,
                        ApiError("FACILITY_NOT_FOUND", "Nie znaleziono obiektu w tej placówce")
                    )
                }
                return ManageTargetResult.Allowed(auth.userId)
            }
        }
    }

    private sealed class ManageTargetResult {
        data class Allowed(val userId: UUID) : ManageTargetResult()
        data class Denied(val status: HttpStatusCode, val error: ApiError) : ManageTargetResult()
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
