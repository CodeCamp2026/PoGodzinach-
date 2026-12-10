package pl.pogodzinach.series

import org.junit.jupiter.api.Test
import java.time.OffsetDateTime
import java.time.ZoneOffset
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class SeriesConflictCheckerTest {

    private fun occ(startHour: Int, endHour: Int, day: Int = 6): SeriesOccurrence {
        val date = OffsetDateTime.of(2027, 1, day, startHour, 0, 0, 0, ZoneOffset.ofHours(1))
        return SeriesOccurrence(date, date.withHour(endHour))
    }

    private fun busy(startHour: Int, endHour: Int, day: Int = 6): BusyInterval {
        val date = OffsetDateTime.of(2027, 1, day, startHour, 0, 0, 0, ZoneOffset.ofHours(1))
        return BusyInterval(date, date.withHour(endHour))
    }

    @Test
    fun `brak konfliktow gdy brak zajetych terminow`() {
        val conflicts = findConflictingOccurrences(listOf(occ(10, 11)), emptyList())
        assertTrue(conflicts.isEmpty())
    }

    @Test
    fun `wykrywa nakladajacy sie termin`() {
        val conflicts = findConflictingOccurrences(listOf(occ(10, 12)), listOf(busy(11, 13)))
        assertEquals(1, conflicts.size)
    }

    @Test
    fun `ignoruje styczne przedzialy`() {
        // existing ends exactly when new starts - no conflict
        val conflicts = findConflictingOccurrences(listOf(occ(12, 13)), listOf(busy(10, 12)))
        assertTrue(conflicts.isEmpty())
    }

    @Test
    fun `zwraca tylko konfliktujace wystapienia`() {
        val occurrences = listOf(occ(10, 11, day = 6), occ(10, 11, day = 13), occ(10, 11, day = 20))
        val busy = listOf(busy(10, 11, day = 13))
        val conflicts = findConflictingOccurrences(occurrences, busy)
        assertEquals(1, conflicts.size)
        assertTrue(conflicts.single().startsAt.contains("2027-01-13"))
    }
}
