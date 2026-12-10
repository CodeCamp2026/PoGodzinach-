package pl.pogodzinach.reservations

import pl.pogodzinach.users.User
import java.util.UUID

class ReservationService(
    private val reservationRepository: ReservationRepository,
    private val onCancelled: (UUID) -> Unit = {}
) {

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
            price = ReservationPricing.ZERO,
            status = ReservationStatus.CONFIRMED,
            createdBy = userId
        )
        return reservationRepository.create(reservation)
    }

    fun findById(id: UUID): Reservation? = reservationRepository.findById(id)

    fun listMyReservations(userId: UUID): List<Reservation> = reservationRepository.findByUserId(userId)

    fun canManage(user: User, reservation: Reservation): Boolean {
        if (reservation.userId != null && reservation.userId == user.id) return true
        if (user.systemRole == "MOSIR_ADMIN") return true
        if (user.systemRole == "SCHOOL_DIRECTOR") {
            return reservationRepository.isDirectorOfFacility(user.id!!, reservation.facilityId)
        }
        return false
    }

    fun cancelReservation(reservation: Reservation): Reservation {
        if (reservation.status == ReservationStatus.CANCELLED) return reservation
        if (reservation.status != ReservationStatus.CONFIRMED) {
            throw IllegalStateException("Anulować można tylko potwierdzoną rezerwację")
        }
        val reservationId = reservation.id!!
        val cancelled = reservationRepository.cancel(reservationId)
            ?: throw IllegalStateException("Rezerwacja nie istnieje")
        // B-053: anulowanie rezerwacji unieważnia wydane dla niej tokeny dostępu.
        onCancelled(reservationId)
        return cancelled
    }
}
