package pl.pogodzinach.access

import java.time.Duration
import java.time.Instant
import java.util.UUID

/**
 * B-055: testy logiki weryfikacji tokenu (bez DB).
 * Uruchamiane jako prosty runner (brak zależności testowych w build.gradle.kts).
 */
object AccessTokenServiceTest {

    private val buffer: Duration = Duration.ofMinutes(15)
    private val now: Instant = Instant.parse("2027-01-12T16:30:00Z")
    private val facilityId: UUID = UUID.fromString("00000000-0000-0000-0000-000000000001")
    private val otherFacilityId: UUID = UUID.fromString("00000000-0000-0000-0000-000000000099")
    private val reservationId: UUID = UUID.fromString("00000000-0000-0000-0000-000000000010")
    private val userId: UUID = UUID.fromString("00000000-0000-0000-0000-000000000020")

    @JvmStatic
    fun main(args: Array<String>) {
        val tests = listOf(
            ::`odrzuca token wygasly`,
            ::`odrzuca token uniewazniony`,
            ::`odrzuca token niepasujacy do obiektu`,
            ::`odrzuca token spoza okna rezerwacji`,
            ::`odrzuca token gdy rezerwacja nie jest potwierdzona`,
            ::`przepuszcza poprawny token w oknie`
        )

        var failed = 0
        for (test in tests) {
            try {
                test()
                println("OK: ${test.name}")
            } catch (e: Throwable) {
                failed++
                System.err.println("FAIL: ${test.name}: ${e.message}")
                e.printStackTrace(System.err)
            }
        }
        if (failed > 0) {
            System.err.println("$failed test(s) failed")
            kotlin.system.exitProcess(1)
        }
        println("All ${tests.size} tests passed")
    }

    private fun baseToken(
        validFrom: Instant = now.minusSeconds(30 * 60),
        validUntil: Instant = now.plusSeconds(30 * 60),
        revokedAt: Instant? = null
    ): AccessToken = AccessToken(
        id = UUID.fromString("00000000-0000-0000-0000-0000000000aa"),
        reservationId = reservationId,
        userId = userId,
        tokenHash = "hash",
        validFrom = validFrom,
        validUntil = validUntil,
        revokedAt = revokedAt
    )

    private fun baseContext(
        facilityId: UUID = this.facilityId,
        status: String = "CONFIRMED",
        startsAt: Instant = now.minusSeconds(30 * 60),
        endsAt: Instant = now.plusSeconds(30 * 60)
    ): ReservationAccessContext = ReservationAccessContext(
        reservationId = reservationId,
        facilityId = facilityId,
        facilityName = "Boisko Orlik",
        userId = userId,
        status = status,
        startsAt = startsAt,
        endsAt = endsAt
    )

    private fun assertDenied(reason: String, decision: AccessDecision) {
        require(decision is AccessDecision.Denied) { "Expected Denied($reason), got $decision" }
        require(decision.reason == reason) { "Expected reason=$reason, got ${decision.reason}" }
    }

    private fun `odrzuca token wygasly`() {
        val token = baseToken(validUntil = now.minusSeconds(1))
        val decision = AccessTokenService.evaluateAccess(token, baseContext(), facilityId, now, buffer)
        assertDenied("TOKEN_EXPIRED", decision)
    }

    private fun `odrzuca token uniewazniony`() {
        val token = baseToken(revokedAt = now.minusSeconds(60))
        val decision = AccessTokenService.evaluateAccess(token, baseContext(), facilityId, now, buffer)
        assertDenied("TOKEN_REVOKED", decision)
    }

    private fun `odrzuca token niepasujacy do obiektu`() {
        val token = baseToken()
        val decision = AccessTokenService.evaluateAccess(token, baseContext(), otherFacilityId, now, buffer)
        assertDenied("FACILITY_MISMATCH", decision)
    }

    private fun `odrzuca token spoza okna rezerwacji`() {
        // Token ważny, ale "now" jest poza oknem rezerwacji z buforem.
        val startsAt = now.plusSeconds(2 * 60 * 60)
        val endsAt = startsAt.plusSeconds(60 * 60)
        val token = baseToken(validFrom = startsAt.minus(buffer), validUntil = endsAt.plus(buffer))
        val decision = AccessTokenService.evaluateAccess(
            token,
            baseContext(startsAt = startsAt, endsAt = endsAt),
            facilityId,
            now,
            buffer
        )
        assertDenied("TOKEN_NOT_YET_VALID", decision)
    }

    private fun `odrzuca token gdy rezerwacja nie jest potwierdzona`() {
        val token = baseToken()
        val decision = AccessTokenService.evaluateAccess(token, baseContext(status = "CANCELLED"), facilityId, now, buffer)
        assertDenied("RESERVATION_NOT_CONFIRMED", decision)
    }

    private fun `przepuszcza poprawny token w oknie`() {
        val token = baseToken()
        val decision = AccessTokenService.evaluateAccess(token, baseContext(), facilityId, now, buffer)
        require(decision is AccessDecision.Granted) { "Expected Granted, got $decision" }
        require(decision.context.reservationId == reservationId)
    }
}
