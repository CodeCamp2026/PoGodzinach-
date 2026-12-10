package pl.pogodzinach.series

import java.time.OffsetDateTime
import java.time.ZoneOffset

object SeriesConflictCheckerTest {

    fun runAll() {
        noConflictsWhenNoBusy()
        detectsOverlap()
        ignoresAdjacentIntervals()
        returnsOnlyConflictingOccurrences()
    }

    private fun occ(startHour: Int, endHour: Int, day: Int = 6): SeriesOccurrence {
        val date = OffsetDateTime.of(2027, 1, day, startHour, 0, 0, 0, ZoneOffset.ofHours(1))
        return SeriesOccurrence(date, date.withHour(endHour))
    }

    private fun busy(startHour: Int, endHour: Int, day: Int = 6): BusyInterval {
        val date = OffsetDateTime.of(2027, 1, day, startHour, 0, 0, 0, ZoneOffset.ofHours(1))
        return BusyInterval(date, date.withHour(endHour))
    }

    private fun noConflictsWhenNoBusy() {
        val conflicts = findConflictingOccurrences(listOf(occ(10, 11)), emptyList())
        check(conflicts.isEmpty())
    }

    private fun detectsOverlap() {
        val conflicts = findConflictingOccurrences(listOf(occ(10, 12)), listOf(busy(11, 13)))
        check(conflicts.size == 1)
    }

    private fun ignoresAdjacentIntervals() {
        // existing ends exactly when new starts - no conflict
        val conflicts = findConflictingOccurrences(listOf(occ(12, 13)), listOf(busy(10, 12)))
        check(conflicts.isEmpty())
    }

    private fun returnsOnlyConflictingOccurrences() {
        val occurrences = listOf(occ(10, 11, day = 6), occ(10, 11, day = 13), occ(10, 11, day = 20))
        val busy = listOf(busy(10, 11, day = 13))
        val conflicts = findConflictingOccurrences(occurrences, busy)
        check(conflicts.size == 1)
        check(conflicts.single().startsAt.contains("2027-01-13"))
    }
}

fun main() {
    SeriesConflictCheckerTest.runAll()
    println("SeriesConflictCheckerTest: OK")
}
