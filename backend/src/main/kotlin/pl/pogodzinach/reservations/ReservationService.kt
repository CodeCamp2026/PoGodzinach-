package pl.pogodzinach.reservations

import java.util.UUID

class ReservationService(private val reservationRepository: ReservationRepository) {

    fun createReservation(userId: UUID, request: CreateReservationRequest): Reservation {
        if (request.type.uppercase() != ReservationType.INDIVIDUAL.name) {
            throw IllegalArgumentException("Obsługiwany jest tylko typ INDIVIDUAL")
        }

        val facilityId = ReservationValidation.parseUuid(request.facilityId, "facilityId")
        val startsAt = ReservationValidation.parseInstant(request.startsAt, "startsAt")
        val endsAt = ReservationValidation.parseInstant(request.endsAt, "endsAt")
        ReservationValidation.validateTimeRange(startsAt, endsAt)

        val reservation = Reservation(
            facilityId = facilityId,
            userId = userId,
            type = ReservationType.INDIVIDUAL,
            startsAt = startsAt,
            endsAt = endsAt,
            participantsCount = 1,
            price = java.math.BigDecimal("0.00"),
            status = ReservationStatus.CONFIRMED,
            createdBy = userId
        )
        return reservationRepository.create(reservation)
    }
}
