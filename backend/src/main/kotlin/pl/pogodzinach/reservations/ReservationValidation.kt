package pl.pogodzinach.reservations

import java.time.Duration
import java.time.Instant
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeParseException
import java.util.UUID

object ReservationValidation {
    val ZONE: ZoneId = ZoneId.of("Europe/Warsaw")
    private const val GRID_MINUTES = 30
    private const val MIN_DURATION_MINUTES = 60L

    fun parseInstant(value: String, field: String): Instant {
        return try {
            OffsetDateTime.parse(value).toInstant()
        } catch (e: DateTimeParseException) {
            throw IllegalArgumentException(
                "Nieprawidłowy format $field; oczekiwano ISO-8601 z offsetem lub Z"
            )
        }
    }

    fun parseUuid(value: String?, field: String): UUID {
        if (value.isNullOrBlank()) throw IllegalArgumentException("Brak pola $field")
        return try {
            UUID.fromString(value)
        } catch (e: IllegalArgumentException) {
            throw IllegalArgumentException("Nieprawidłowy $field")
        }
    }

    fun validateTimeRange(startsAt: Instant, endsAt: Instant) {
        if (!startsAt.isBefore(endsAt)) {
            throw IllegalArgumentException("startsAt musi być wcześniejsze niż endsAt")
        }
        if (!isOnGrid(startsAt)) {
            throw IllegalArgumentException("startsAt musi wypadać na granicy 30 minut")
        }
        if (!isOnGrid(endsAt)) {
            throw IllegalArgumentException("endsAt musi wypadać na granicy 30 minut")
        }
        if (Duration.between(startsAt, endsAt).toMinutes() < MIN_DURATION_MINUTES) {
            throw IllegalArgumentException("Minimalny czas rezerwacji to 60 minut")
        }
    }

    fun isOnGrid(instant: Instant): Boolean {
        val local = instant.atZone(ZONE)
        return local.second == 0 && local.nano == 0 && local.minute % GRID_MINUTES == 0
    }
}

object ReservationPolicy {
    fun parseType(raw: String): ReservationType {
        val type = try {
            ReservationType.valueOf(raw.trim().uppercase())
        } catch (e: IllegalArgumentException) {
            throw IllegalArgumentException("Nieprawidłowy typ rezerwacji")
        }
        if (type == ReservationType.COMPANY) {
            throw IllegalArgumentException("Rezerwacje firmowe tworzy dyrektor w osobnym endpointcie")
        }
        return type
    }

    fun participantsCount(type: ReservationType, requested: Int): Int = when (type) {
        ReservationType.INDIVIDUAL -> 1
        ReservationType.GROUP -> {
            if (requested < 2) {
                throw IllegalArgumentException("Rezerwacja grupowa wymaga co najmniej 2 uczestników")
            }
            requested
        }
        ReservationType.COMPANY -> throw IllegalArgumentException("Nieobsługiwany typ rezerwacji")
    }
}

object AvailabilityCoverage {
    /**
     * Sprawdza, czy suma przedziałów AVAILABLE w pełni pokrywa [start, end).
     */
    fun isFullyCovered(available: List<Pair<Instant, Instant>>, start: Instant, end: Instant): Boolean {
        var cursor = start
        for ((slotStart, slotEnd) in available.sortedBy { it.first }) {
            if (!slotEnd.isAfter(cursor)) continue
            if (slotStart.isAfter(cursor)) return false
            if (slotEnd.isAfter(cursor)) cursor = slotEnd
            if (!cursor.isBefore(end)) return true
        }
        return !cursor.isBefore(end)
    }
}
