package pl.pogodzinach.availability

import org.junit.jupiter.api.Test
import java.time.Instant
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

class SlotTimeValidatorTest {

    private val aligned = Instant.parse("2027-01-12T16:00:00Z")
    private val alignedHalf = Instant.parse("2027-01-12T16:30:00Z")
    private val misaligned = Instant.parse("2027-01-12T16:15:00Z")

    @Test
    fun `isOnGrid akceptuje wielokrotnosci 30 minut`() {
        assertTrue(SlotTimeValidator.isOnGrid(aligned))
        assertTrue(SlotTimeValidator.isOnGrid(alignedHalf))
        assertFalse(SlotTimeValidator.isOnGrid(misaligned))
    }

    @Test
    fun `validateGrid akceptuje poprawny przedzial na siatce`() {
        assertNull(SlotTimeValidator.validateGrid(aligned, aligned.plusSeconds(3600)))
        assertNull(SlotTimeValidator.validateGrid(aligned, alignedHalf))
    }

    @Test
    fun `validateGrid odrzuca czas poza siatka`() {
        val err = SlotTimeValidator.validateGrid(aligned, misaligned)
        assertEquals("INVALID_TIME_GRID", err?.code)
    }

    @Test
    fun `validateGrid odrzuca pusty lub odwrocony przedzial`() {
        assertEquals("INVALID_TIME_RANGE", SlotTimeValidator.validateGrid(aligned, aligned)?.code)
        assertEquals("INVALID_TIME_RANGE", SlotTimeValidator.validateGrid(alignedHalf, aligned)?.code)
    }

    @Test
    fun `validateReservationDuration wymaga minimum 60 minut`() {
        assertNull(SlotTimeValidator.validateReservationDuration(aligned, aligned.plusSeconds(3600)))
        assertNull(SlotTimeValidator.validateReservationDuration(aligned, aligned.plusSeconds(5400))) // 90 min
    }

    @Test
    fun `validateReservationDuration odrzuca krotsze niz 60 minut`() {
        val err30 = SlotTimeValidator.validateReservationDuration(aligned, aligned.plusSeconds(1800))
        assertEquals("MIN_DURATION_NOT_MET", err30?.code)

        val err59 = SlotTimeValidator.validateReservationDuration(aligned, aligned.plusSeconds(59 * 60))
        assertEquals("MIN_DURATION_NOT_MET", err59?.code)
    }
}
