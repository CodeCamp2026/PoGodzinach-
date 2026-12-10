package pl.pogodzinach.series

import org.junit.jupiter.api.Test
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertTrue

class SeriesOccurrenceGeneratorTest {

    @Test
    fun `generuje tygodniowe wystapienia w strefie Warszawy`() {
        val occurrences = generateSeriesOccurrences(
            weekday = 2, // Tuesday
            startsAtLocal = LocalTime.of(18, 0),
            endsAtLocal = LocalTime.of(20, 0),
            validFrom = LocalDate.of(2027, 1, 1), // Friday
            validUntil = LocalDate.of(2027, 1, 31),
            zone = ZoneId.of("Europe/Warsaw"),
        )

        assertEquals(4, occurrences.size, "Expected 4 Tuesdays in Jan 2027")
        assertEquals("2027-01-05", occurrences.first().startsAt.toLocalDate().toString())
        assertEquals("2027-01-26", occurrences.last().startsAt.toLocalDate().toString())
        assertTrue(occurrences.all {
            it.endsAt.toInstant().toEpochMilli() - it.startsAt.toInstant().toEpochMilli() == 2 * 60 * 60 * 1000L
        })
        assertTrue(occurrences.all { it.startsAt.offset == it.endsAt.offset })
    }

    @Test
    fun `zwraca pusta liste gdy zakres dat jest niepoprawny`() {
        val occurrences = generateSeriesOccurrences(
            weekday = 1,
            startsAtLocal = LocalTime.of(10, 0),
            endsAtLocal = LocalTime.of(11, 0),
            validFrom = LocalDate.of(2027, 2, 10),
            validUntil = LocalDate.of(2027, 2, 1),
        )
        assertTrue(occurrences.isEmpty())
    }

    @Test
    fun `obejmuje oba konce zakresu gdy pasuja do dnia tygodnia`() {
        val occurrences = generateSeriesOccurrences(
            weekday = 3, // Wednesday
            startsAtLocal = LocalTime.of(8, 0),
            endsAtLocal = LocalTime.of(9, 0),
            validFrom = LocalDate.of(2027, 1, 6), // Wednesday
            validUntil = LocalDate.of(2027, 1, 13), // Wednesday
        )
        assertEquals(2, occurrences.size)
        assertEquals(LocalDate.of(2027, 1, 6), occurrences[0].startsAt.toLocalDate())
        assertEquals(LocalDate.of(2027, 1, 13), occurrences[1].startsAt.toLocalDate())
    }

    @Test
    fun `odrzuca niepoprawny dzien tygodnia`() {
        assertFailsWith<IllegalArgumentException> {
            generateSeriesOccurrences(
                0,
                LocalTime.of(10, 0),
                LocalTime.of(11, 0),
                LocalDate.of(2027, 1, 1),
                LocalDate.of(2027, 1, 2)
            )
        }
    }

    @Test
    fun `odrzuca niepoprawny zakres godzin`() {
        assertFailsWith<IllegalArgumentException> {
            generateSeriesOccurrences(
                1,
                LocalTime.of(11, 0),
                LocalTime.of(10, 0),
                LocalDate.of(2027, 1, 1),
                LocalDate.of(2027, 1, 2)
            )
        }
    }
}
