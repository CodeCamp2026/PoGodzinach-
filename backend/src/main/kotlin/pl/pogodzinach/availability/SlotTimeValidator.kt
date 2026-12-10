package pl.pogodzinach.availability

import java.time.Duration
import java.time.Instant

data class SlotValidationError(val code: String, val message: String)

/**
 * B-023: walidacja siatki czasu o kroku 30 minut (ARCHITECTURE 6).
 * Wszystkie czasy API przychodzą jako ISO-8601 z offsetem lub Z, więc porównanie
 * modulo 30 minut na epoce jest jednoznaczne (offsety Europe/Warsaw są pełnymi godzinami).
 */
object SlotTimeValidator {
    const val GRID_MINUTES: Long = 30
    const val MIN_RESERVATION_MINUTES: Long = 60
    private const val GRID_MILLIS: Long = GRID_MINUTES * 60 * 1000

    fun isOnGrid(time: Instant): Boolean = Math.floorMod(time.toEpochMilli(), GRID_MILLIS) == 0L

    fun validateGrid(startsAt: Instant, endsAt: Instant): SlotValidationError? {
        if (!isOnGrid(startsAt) || !isOnGrid(endsAt)) {
            return SlotValidationError("INVALID_TIME_GRID", "Czas musi być zgodny z krokiem 30 minut")
        }
        if (!endsAt.isAfter(startsAt)) {
            return SlotValidationError("INVALID_TIME_RANGE", "Koniec musi być późniejszy niż początek")
        }
        return null
    }

    /**
     * B-024: minimalna długość rezerwacji to 60 minut (ARCHITECTURE 6).
     * Funkcja jest wspólna dla rezerwacji i innych miejsc, które muszą wymusić ten limit.
     */
    fun validateReservationDuration(startsAt: Instant, endsAt: Instant): SlotValidationError? {
        val minutes = Duration.between(startsAt, endsAt).toMinutes()
        if (minutes < MIN_RESERVATION_MINUTES) {
            return SlotValidationError("MIN_DURATION_NOT_MET", "Rezerwacja musi trwać co najmniej 60 minut")
        }
        return null
    }
}
