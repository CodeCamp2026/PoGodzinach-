package pl.pogodzinach.series

import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId

/**
 * Proste testy bez zależności od frameworka testowego (projekt nie deklaruje junit w build.gradle.kts).
 * Uruchamiane ręcznie jako main; compileTestKotlin sprawdza poprawność typów.
 */
object SeriesOccurrenceGeneratorTest {

    fun runAll() {
        generatesWeeklyOccurrencesInWarsawZone()
        returnsEmptyWhenRangeIsInvalid()
        includesBothRangeEndsWhenMatching()
        throwsOnInvalidWeekday()
        throwsOnInvalidTimeRange()
    }

    private fun generatesWeeklyOccurrencesInWarsawZone() {
        val occurrences = generateSeriesOccurrences(
            weekday = 2, // Tuesday
            startsAtLocal = LocalTime.of(18, 0),
            endsAtLocal = LocalTime.of(20, 0),
            validFrom = LocalDate.of(2027, 1, 1), // Friday
            validUntil = LocalDate.of(2027, 1, 31),
            zone = ZoneId.of("Europe/Warsaw"),
        )

        check(occurrences.size == 4) { "Expected 4 Tuesdays in Jan 2027, got ${occurrences.size}" }
        check(occurrences.first().startsAt.toLocalDate().toString() == "2027-01-05")
        check(occurrences.last().startsAt.toLocalDate().toString() == "2027-01-26")
        check(occurrences.all { it.endsAt.toInstant().toEpochMilli() - it.startsAt.toInstant().toEpochMilli() == 2 * 60 * 60 * 1000L })
        check(occurrences.all { it.startsAt.offset == it.endsAt.offset })
    }

    private fun returnsEmptyWhenRangeIsInvalid() {
        val occurrences = generateSeriesOccurrences(
            weekday = 1,
            startsAtLocal = LocalTime.of(10, 0),
            endsAtLocal = LocalTime.of(11, 0),
            validFrom = LocalDate.of(2027, 2, 10),
            validUntil = LocalDate.of(2027, 2, 1),
        )
        check(occurrences.isEmpty())
    }

    private fun includesBothRangeEndsWhenMatching() {
        val occurrences = generateSeriesOccurrences(
            weekday = 3, // Wednesday
            startsAtLocal = LocalTime.of(8, 0),
            endsAtLocal = LocalTime.of(9, 0),
            validFrom = LocalDate.of(2027, 1, 6), // Wednesday
            validUntil = LocalDate.of(2027, 1, 13), // Wednesday
        )
        check(occurrences.size == 2)
        check(occurrences[0].startsAt.toLocalDate() == LocalDate.of(2027, 1, 6))
        check(occurrences[1].startsAt.toLocalDate() == LocalDate.of(2027, 1, 13))
    }

    private fun throwsOnInvalidWeekday() {
        val ex = runCatching {
            generateSeriesOccurrences(0, LocalTime.of(10, 0), LocalTime.of(11, 0), LocalDate.of(2027, 1, 1), LocalDate.of(2027, 1, 2))
        }.exceptionOrNull()
        check(ex is IllegalArgumentException)
    }

    private fun throwsOnInvalidTimeRange() {
        val ex = runCatching {
            generateSeriesOccurrences(1, LocalTime.of(11, 0), LocalTime.of(10, 0), LocalDate.of(2027, 1, 1), LocalDate.of(2027, 1, 2))
        }.exceptionOrNull()
        check(ex is IllegalArgumentException)
    }
}

fun main() {
    SeriesOccurrenceGeneratorTest.runAll()
    println("SeriesOccurrenceGeneratorTest: OK")
}
