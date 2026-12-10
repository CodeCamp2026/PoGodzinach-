package pl.pogodzinach.reservations

import org.junit.jupiter.api.Test
import java.math.BigDecimal
import java.time.Instant
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class ReservationValidationTest {

    private fun instant(value: String): Instant = Instant.parse(value)

    // --- siatka 30 minut / czas ---

    @Test
    fun `akceptuje poprawny zakres 60 minut na siatce`() {
        // 16:00-17:00 Warszawa (zima, UTC+1) = 15:00-16:00Z
        ReservationValidation.validateTimeRange(instant("2027-01-12T15:00:00Z"), instant("2027-01-12T16:00:00Z"))
    }

    @Test
    fun `akceptuje zakres 90 minut na siatce`() {
        ReservationValidation.validateTimeRange(instant("2027-01-12T15:00:00Z"), instant("2027-01-12T16:30:00Z"))
    }

    @Test
    fun `odrzuca czas krotszy niz 60 minut`() {
        val ex = assertFailsWith<IllegalArgumentException> {
            ReservationValidation.validateTimeRange(instant("2027-01-12T15:00:00Z"), instant("2027-01-12T15:30:00Z"))
        }
        assertTrue(ex.message!!.contains("60 minut"))
    }

    @Test
    fun `odrzuca start poza siatka 30 minut`() {
        // 16:15 Warszawa = 15:15Z
        val ex = assertFailsWith<IllegalArgumentException> {
            ReservationValidation.validateTimeRange(instant("2027-01-12T15:15:00Z"), instant("2027-01-12T16:15:00Z"))
        }
        assertTrue(ex.message!!.contains("30 minut"))
    }

    @Test
    fun `odrzuca koniec poza siatka 30 minut`() {
        val ex = assertFailsWith<IllegalArgumentException> {
            ReservationValidation.validateTimeRange(instant("2027-01-12T15:00:00Z"), instant("2027-01-12T16:15:00Z"))
        }
        assertTrue(ex.message!!.contains("30 minut"))
    }

    @Test
    fun `odrzuca gdy start nie jest wczesniejszy niz koniec`() {
        val t = instant("2027-01-12T15:00:00Z")
        assertFailsWith<IllegalArgumentException> {
            ReservationValidation.validateTimeRange(t, t)
        }
        assertFailsWith<IllegalArgumentException> {
            ReservationValidation.validateTimeRange(instant("2027-01-12T16:00:00Z"), t)
        }
    }

    @Test
    fun `isOnGrid uwzglednia strefe Warszawy`() {
        // 15:30Z = 16:30 w Warszawie (zima) - na siatce
        assertTrue(ReservationValidation.isOnGrid(instant("2027-01-12T15:30:00Z")))
        // 15:45Z = 16:45 w Warszawie - poza siatka
        assertFalse(ReservationValidation.isOnGrid(instant("2027-01-12T15:45:00Z")))
    }

    @Test
    fun `parseInstant akceptuje offset i Z`() {
        val withOffset = ReservationValidation.parseInstant("2027-01-12T16:00:00+01:00", "startsAt")
        val withZ = ReservationValidation.parseInstant("2027-01-12T15:00:00Z", "startsAt")
        assertEquals(withOffset, withZ)
    }

    @Test
    fun `parseInstant odrzuca niepoprawny format`() {
        assertFailsWith<IllegalArgumentException> {
            ReservationValidation.parseInstant("2027-01-12 16:00", "startsAt")
        }
    }
}

class ReservationPolicyTest {

    @Test
    fun `parsuje typ INDIVIDUAL i GROUP`() {
        assertEquals(ReservationType.INDIVIDUAL, ReservationPolicy.parseType("individual"))
        assertEquals(ReservationType.GROUP, ReservationPolicy.parseType("GROUP"))
    }

    @Test
    fun `odrzuca typ COMPANY w publicznym endpoincie`() {
        val ex = assertFailsWith<IllegalArgumentException> {
            ReservationPolicy.parseType("COMPANY")
        }
        assertTrue(ex.message!!.contains("firmowe"))
    }

    @Test
    fun `odrzuca nieznany typ`() {
        assertFailsWith<IllegalArgumentException> {
            ReservationPolicy.parseType("UNKNOWN")
        }
    }

    @Test
    fun `INDIVIDUAL ignoruje participantsCount i zwraca 1`() {
        assertEquals(1, ReservationPolicy.participantsCount(ReservationType.INDIVIDUAL, 5))
        assertEquals(1, ReservationPolicy.participantsCount(ReservationType.INDIVIDUAL, 0))
    }

    @Test
    fun `GROUP wymaga co najmniej 2 uczestnikow`() {
        assertEquals(2, ReservationPolicy.participantsCount(ReservationType.GROUP, 2))
        assertEquals(8, ReservationPolicy.participantsCount(ReservationType.GROUP, 8))
        val ex = assertFailsWith<IllegalArgumentException> {
            ReservationPolicy.participantsCount(ReservationType.GROUP, 1)
        }
        assertTrue(ex.message!!.contains("2 uczestników"))
    }

    @Test
    fun `GROUP odrzuca 0 uczestnikow`() {
        assertFailsWith<IllegalArgumentException> {
            ReservationPolicy.participantsCount(ReservationType.GROUP, 0)
        }
    }
}

class ReservationPricingTest {

    @Test
    fun `cena jest zawsze 0_00`() {
        assertEquals(BigDecimal("0.00"), ReservationPricing.ZERO)
        assertEquals("0.00", ReservationPricing.ZERO.setScale(2).toPlainString())
        assertEquals(0, ReservationPricing.ZERO.compareTo(BigDecimal.ZERO))
    }
}

class AvailabilityCoverageTest {

    private fun instant(value: String): Instant = Instant.parse(value)

    @Test
    fun `pojedynczy slot pokrywa zakres`() {
        val start = instant("2027-01-12T15:00:00Z")
        val end = instant("2027-01-12T16:00:00Z")
        assertTrue(AvailabilityCoverage.isFullyCovered(listOf(start to end), start, end))
    }

    @Test
    fun `stykajace sie sloty pokrywaja zakres`() {
        val start = instant("2027-01-12T15:00:00Z")
        val mid = instant("2027-01-12T15:30:00Z")
        val end = instant("2027-01-12T16:00:00Z")
        assertTrue(AvailabilityCoverage.isFullyCovered(listOf(start to mid, mid to end), start, end))
    }

    @Test
    fun `luka w dostepnosci oznacza brak pokrycia`() {
        val start = instant("2027-01-12T15:00:00Z")
        val end = instant("2027-01-12T16:00:00Z")
        assertFalse(
            AvailabilityCoverage.isFullyCovered(
                listOf(start to instant("2027-01-12T15:30:00Z"), instant("2027-01-12T15:45:00Z") to end),
                start,
                end
            )
        )
    }

    @Test
    fun `brak slotow oznacza brak pokrycia`() {
        val start = instant("2027-01-12T15:00:00Z")
        val end = instant("2027-01-12T16:00:00Z")
        assertFalse(AvailabilityCoverage.isFullyCovered(emptyList(), start, end))
    }

    @Test
    fun `zakres wychodzacy poza slot nie jest pokryty`() {
        val start = instant("2027-01-12T15:00:00Z")
        val end = instant("2027-01-12T16:00:00Z")
        assertFalse(AvailabilityCoverage.isFullyCovered(listOf(start to instant("2027-01-12T15:30:00Z")), start, end))
    }
}
