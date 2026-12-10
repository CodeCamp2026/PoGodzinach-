package pl.pogodzinach.reservations

import kotlinx.serialization.Serializable
import java.math.BigDecimal
import java.time.Instant
import java.util.UUID

enum class ReservationType { INDIVIDUAL, GROUP, COMPANY }

enum class ReservationStatus { CONFIRMED, CANCELLED, EXPIRED }

data class Reservation(
    val id: UUID? = null,
    val facilityId: UUID,
    val facilityName: String? = null,
    val userId: UUID? = null,
    val companyId: UUID? = null,
    val seriesId: UUID? = null,
    val type: ReservationType,
    val startsAt: Instant,
    val endsAt: Instant,
    val participantsCount: Int = 1,
    val price: BigDecimal = ReservationPricing.ZERO,
    val status: ReservationStatus = ReservationStatus.CONFIRMED,
    val createdBy: UUID,
    val createdAt: Instant? = null,
    val updatedAt: Instant? = null,
    val ownerName: String? = null,
    val companyName: String? = null
)

@Serializable
data class CreateReservationRequest(
    val facilityId: String,
    val type: String = "INDIVIDUAL",
    val startsAt: String,
    val endsAt: String,
    val participantsCount: Int = 1
    // Celowo brak pola `price`: cena jest zawsze ustawiana przez backend na 0.00.
)

@Serializable
data class ReservationResponse(
    val id: String,
    val facilityId: String,
    val facilityName: String?,
    val userId: String?,
    val type: String,
    val startsAt: String,
    val endsAt: String,
    val participantsCount: Int,
    val price: String,
    val status: String,
    val createdAt: String?,
    val ownerName: String? = null,
    val companyName: String? = null
) {
    companion object {
        fun from(reservation: Reservation): ReservationResponse = ReservationResponse(
            id = reservation.id!!.toString(),
            facilityId = reservation.facilityId.toString(),
            facilityName = reservation.facilityName,
            userId = reservation.userId?.toString(),
            type = reservation.type.name,
            startsAt = reservation.startsAt.toString(),
            endsAt = reservation.endsAt.toString(),
            participantsCount = reservation.participantsCount,
            price = reservation.price.setScale(2).toPlainString(),
            status = reservation.status.name,
            createdAt = reservation.createdAt?.toString(),
            ownerName = reservation.ownerName,
            companyName = reservation.companyName
        )
    }
}

/** Rezerwacja wzbogacona o dane właściciela i firmy (lista rezerwacji placówki). */
data class ReservationWithPeople(
    val reservation: Reservation,
    val ownerName: String?,
    val companyName: String?
)

/**
 * Rezerwacja widoczna w panelu szkoły. Pola `ownerName`/`companyName` pozwalają
 * pokazać, kto stoi za rezerwacją, bez dodatkowych zapytań po stronie klienta.
 */
@Serializable
data class SchoolReservationResponse(
    val id: String,
    val facilityId: String,
    val facilityName: String?,
    val type: String,
    val startsAt: String,
    val endsAt: String,
    val participantsCount: Int,
    val price: String,
    val status: String,
    val ownerName: String?,
    val companyName: String?
) {
    companion object {
        fun from(row: ReservationWithPeople): SchoolReservationResponse {
            val reservation = row.reservation
            return SchoolReservationResponse(
                id = reservation.id!!.toString(),
                facilityId = reservation.facilityId.toString(),
                facilityName = reservation.facilityName,
                type = reservation.type.name,
                startsAt = reservation.startsAt.toString(),
                endsAt = reservation.endsAt.toString(),
                participantsCount = reservation.participantsCount,
                price = reservation.price.setScale(2).toPlainString(),
                status = reservation.status.name,
                ownerName = row.ownerName,
                companyName = row.companyName
            )
        }
    }
}
