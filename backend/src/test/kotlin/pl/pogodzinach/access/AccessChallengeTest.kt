package pl.pogodzinach.access

import org.junit.jupiter.api.Test
import java.time.Duration
import java.time.Instant
import java.util.UUID
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class AccessChallengeTest {
    private val now = Instant.parse("2027-01-12T16:30:00Z")
    private val userId = UUID.fromString("00000000-0000-0000-0000-000000000020")
    private val otherUserId = UUID.fromString("00000000-0000-0000-0000-000000000021")
    private val facilityId = UUID.fromString("00000000-0000-0000-0000-000000000001")
    private val reservationId = UUID.fromString("00000000-0000-0000-0000-000000000010")
    private val buffer = Duration.ofMinutes(15)

    private fun token(
        ownerId: UUID? = userId,
        entryUsedAt: Instant? = null,
        exitUsedAt: Instant? = null
    ) = AccessToken(
        id = UUID.fromString("00000000-0000-0000-0000-0000000000aa"),
        reservationId = reservationId,
        userId = ownerId,
        tokenHash = "hash",
        validFrom = now.minusSeconds(1800),
        validUntil = now.plusSeconds(1800),
        entryUsedAt = entryUsedAt,
        exitUsedAt = exitUsedAt
    )

    private fun context() = ReservationAccessContext(
        reservationId = reservationId,
        facilityId = facilityId,
        facilityName = "Boisko Orlik",
        userId = userId,
        status = "CONFIRMED",
        startsAt = now.minusSeconds(1800),
        endsAt = now.plusSeconds(1800)
    )

    @Test
    fun `przyznaje wejscie wlascicielowi waznego tokenu`() {
        val result = evaluateChallengeCredential(token(), context(), userId, facilityId, "ENTRY", now, buffer)

        assertTrue(result.granted)
        assertEquals("Boisko Orlik", result.context?.facilityName)
    }

    @Test
    fun `odrzuca token nalezacy do innego uzytkownika`() {
        val result = evaluateChallengeCredential(token(), context(), otherUserId, facilityId, "ENTRY", now, buffer)

        assertFalse(result.granted)
        assertEquals("NOT_TOKEN_OWNER", result.reason)
    }

    @Test
    fun `wymaga wejscia przed wyjsciem`() {
        val result = evaluateChallengeCredential(token(), context(), userId, facilityId, "EXIT", now, buffer)

        assertFalse(result.granted)
        assertEquals("ENTRY_REQUIRED", result.reason)
    }

    @Test
    fun `zezwala na wyjscie po wejsciu`() {
        val result = evaluateChallengeCredential(
            token(entryUsedAt = now.minusSeconds(60)), context(), userId, facilityId, "EXIT", now, buffer
        )

        assertTrue(result.granted)
    }

    @Test
    fun `challenge code ma 256 bitow losowosci`() {
        val code = AccessChallengeService.generateCode()

        assertTrue(code.length >= 40)
        assertEquals(code, code.filter { it.isLetterOrDigit() || it == '-' || it == '_' })
    }
}
