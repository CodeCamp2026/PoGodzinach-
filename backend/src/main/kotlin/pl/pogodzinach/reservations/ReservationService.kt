package pl.pogodzinach.reservations

import java.util.UUID

class ReservationService(private val reservationRepository: ReservationRepository) {

    fun createReservation(userId: UUID, request: CreateReservationRequest): Reservation {
        val type = ReservationPolicy.parseType(request.type)
        val participantsCount = ReservationPolicy.participantsCount(type, request.participantsCount)

        val facilityId = ReservationValidation.parseUuid(request.facilityId, "facilityId")
        val startsAt = ReservationValidation.parseInstant(request.startsAt, "startsAt")
        val endsAt = ReservationValidation.parseInstant(request.endsAt, "endsAt")
        ReservationValidation.validateTimeRange(startsAt, endsAt)

        val reservation = Reservation(
            facilityId = facilityId,
            userId = userId,
            type = type,
            startsAt = startsAt,
            endsAt = endsAt,
            participantsCount = participantsCount,
            price = java.math.BigDecimal("0.00"),
            status = ReservationStatus.CONFIRMED,
            createdBy = userId
        )
        return reservationRepository.create(reservation)
    }
}
