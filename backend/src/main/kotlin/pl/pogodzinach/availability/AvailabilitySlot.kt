package pl.pogodzinach.availability

import java.time.Instant
import java.util.UUID

/**
 * Jawny przedział dostępności/niedostępności obiektu (ARCHITECTURE 5.5).
 * Dozwolone są wyłącznie dwa statusy: AVAILABLE i UNAVAILABLE.
 */
data class AvailabilitySlot(
    val id: UUID? = null,
    val facilityId: UUID,
    val startsAt: Instant,
    val endsAt: Instant,
    val status: String,
    val note: String? = null,
    val createdBy: UUID? = null,
    val createdAt: Instant? = null
) {
    companion object {
        const val AVAILABLE = "AVAILABLE"
        const val UNAVAILABLE = "UNAVAILABLE"
        val STATUSES = setOf(AVAILABLE, UNAVAILABLE)
    }
}
