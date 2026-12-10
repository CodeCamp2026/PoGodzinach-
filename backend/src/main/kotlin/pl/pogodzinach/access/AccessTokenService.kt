package pl.pogodzinach.access

import java.security.MessageDigest
import java.security.SecureRandom
import java.time.Duration
import java.time.Instant
import java.util.Base64
import java.util.UUID

class AccessTokenService(
    private val repo: AccessTokenRepository,
    private val accessBuffer: Duration = DEFAULT_ACCESS_BUFFER,
    private val eventRepository: AccessEventRepository? = null
) {
    companion object {
        private const val TOKEN_BYTES = 32
        private val SECURE_RANDOM = SecureRandom()

        /**
         * Bufor okna czasowego przy weryfikacji (B-052).
         * Pozwala zweryfikować wejście 15 min przed startem i 15 min po końcu rezerwacji.
         * Wartość domyślna jest świadomym założeniem MVP (patrz T-004).
         */
        val DEFAULT_ACCESS_BUFFER: Duration = Duration.ofMinutes(15)

        fun generateRawToken(): String {
            val bytes = ByteArray(TOKEN_BYTES)
            SECURE_RANDOM.nextBytes(bytes)
            return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)
        }

        fun hashToken(rawToken: String): String {
            val digest = MessageDigest.getInstance("SHA-256").digest(rawToken.toByteArray(Charsets.UTF_8))
            return digest.joinToString("") { "%02x".format(it) }
        }

        /**
         * Czysta decyzja dostępu - testowalna bez bazy (B-055).
         * Sprawdza: unieważnienie, okno ważności tokenu, istnienie/pasowanie kontekstu rezerwacji,
         * status CONFIRMED, zgodność obiektu, okno czasowe rezerwacji z buforem.
         * Kierunek (ENTRY/EXIT) jest rozstrzygany osobno po pozytywnej walidacji.
         */
        fun evaluateAccess(
            token: AccessToken,
            context: ReservationAccessContext?,
            requestedFacilityId: UUID,
            now: Instant,
            accessBuffer: Duration = DEFAULT_ACCESS_BUFFER
        ): AccessDecision {
            if (token.revokedAt != null) return AccessDecision.Denied("TOKEN_REVOKED")
            if (now.isBefore(token.validFrom)) return AccessDecision.Denied("TOKEN_NOT_YET_VALID")
            if (now.isAfter(token.validUntil)) return AccessDecision.Denied("TOKEN_EXPIRED")

            val ctx = context ?: return AccessDecision.Denied("RESERVATION_NOT_FOUND")
            if (ctx.reservationId != token.reservationId) return AccessDecision.Denied("RESERVATION_NOT_FOUND")

            if (ctx.status != "CONFIRMED") return AccessDecision.Denied("RESERVATION_NOT_CONFIRMED")
            if (ctx.facilityId != requestedFacilityId) return AccessDecision.Denied("FACILITY_MISMATCH")

            // Czas rezerwacji musi pasować z buforem (domyślnie 15 min przed/po).
            val windowStart = ctx.startsAt.minus(accessBuffer)
            val windowEnd = ctx.endsAt.plus(accessBuffer)
            if (now.isBefore(windowStart) || now.isAfter(windowEnd)) {
                return AccessDecision.Denied("OUTSIDE_RESERVATION_WINDOW")
            }

            return AccessDecision.Granted(ctx)
        }
    }

    /**
     * B-051: wydaje nowy token dostępu dla rezerwacji.
     * Zwraca surowy credential tylko w odpowiedzi - w DB przechowywany jest wyłącznie hash.
     * Każde wywołanie unieważnia stare aktywne tokeny dla tej rezerwacji/użytkownika.
     */
    fun issueToken(
        reservationId: UUID,
        requesterUserId: UUID,
        requesterRole: String,
        now: Instant = Instant.now()
    ): IssueAccessTokenResponse {
        val ctx = repo.findReservationContext(reservationId)
            ?: throw NoSuchElementException("Rezerwacja nie istnieje.")

        val isOwner = ctx.userId == requesterUserId
        val isPrivileged = requesterRole == "MOSIR_ADMIN" || requesterRole == "SCHOOL_DIRECTOR"
        if (!isOwner && !isPrivileged) {
            throw AccessDeniedException("Brak uprawnień do wydania tokenu dla tej rezerwacji.")
        }
        if (ctx.status != "CONFIRMED") {
            throw IllegalStateException("Token można wydać tylko dla potwierdzonej rezerwacji.")
        }
        if (ctx.endsAt.isBefore(now)) {
            throw IllegalStateException("Nie można wydać tokenu dla zakończonej rezerwacji.")
        }

        val tokenOwnerId = ctx.userId ?: requesterUserId
        repo.revokeActiveByReservationAndUser(reservationId, tokenOwnerId, now)

        val raw = generateRawToken()
        val token = AccessToken(
            reservationId = reservationId,
            userId = tokenOwnerId,
            tokenHash = hashToken(raw),
            validFrom = ctx.startsAt.minus(accessBuffer),
            validUntil = ctx.endsAt.plus(accessBuffer)
        )
        val saved = repo.create(token)
        return IssueAccessTokenResponse(
            credential = raw,
            validFrom = saved.validFrom.toString(),
            validUntil = saved.validUntil.toString()
        )
    }

    fun listMyTokens(userId: UUID): List<AccessTokenInfo> {
        return repo.findByUserId(userId).map {
            AccessTokenInfo(
                tokenId = it.id!!.toString(),
                reservationId = it.reservationId.toString(),
                validFrom = it.validFrom.toString(),
                validUntil = it.validUntil.toString(),
                revokedAt = it.revokedAt?.toString()
            )
        }
    }

    /**
     * B-053: hook do wywołania przy anulowaniu rezerwacji.
     * Unieważnia aktywne tokeny (idempotentne), dzięki czemu QR/NFC nie przejdzie po cancel.
     */
    fun invalidateForReservation(reservationId: UUID, revokedAt: Instant = Instant.now()): Int {
        return repo.revokeActiveByReservationId(reservationId, revokedAt)
    }

    /**
     * B-052/B-054: wspólna weryfikacja QR/NFC.
     * Backend jest jedynym źródłem decyzji. `method` rozróżnia tylko kanał odczytu.
     * Kierunek bez access_logs: 1. poprawne skanowanie=ENTRY, 2.=EXIT, 3.+ = TOKEN_ALREADY_USED.
     */
    fun verify(request: VerifyAccessRequest, now: Instant = Instant.now()): VerifyAccessResponse {
        val method = request.method.trim().uppercase()
        if (method != "QR" && method != "NFC") {
            return deny("INVALID_METHOD")
        }

        val facilityId = try {
            UUID.fromString(request.facilityId)
        } catch (_: Exception) {
            return deny("INVALID_FACILITY_ID")
        }

        if (request.credential.isBlank()) {
            return deny("TOKEN_INVALID")
        }

        val token = repo.findByTokenHash(hashToken(request.credential))
            ?: return deny("TOKEN_INVALID")

        val ctx = repo.findReservationContext(token.reservationId)
        val decision = evaluateAccess(token, ctx, facilityId, now, accessBuffer)
        if (decision is AccessDecision.Denied) {
            return deny(decision.reason)
        }
        val grantedCtx = (decision as AccessDecision.Granted).context

        // Tylko poprawne skanowanie zużywa kierunek (ENTRY/EXIT).
        return when (val consumed = repo.consumeScan(token.id!!, now)) {
            is ScanConsumeResult.Consumed -> {
                eventRepository?.record(
                    AccessEvent(
                        facilityId = facilityId,
                        reservationId = token.reservationId,
                        userId = token.userId,
                        direction = consumed.direction,
                        method = method,
                        result = "GRANTED"
                    ),
                    now = now
                )
                VerifyAccessResponse(
                    granted = true,
                    result = "ACCESS_GRANTED",
                    direction = consumed.direction,
                    reason = null,
                    facilityName = grantedCtx.facilityName,
                    validUntil = token.validUntil.toString()
                )
            }
            ScanConsumeResult.AlreadyUsed -> deny("TOKEN_ALREADY_USED")
            ScanConsumeResult.NotFound -> deny("TOKEN_INVALID")
        }
    }

    private fun deny(reason: String): VerifyAccessResponse {
        return VerifyAccessResponse(
            granted = false,
            result = "ACCESS_DENIED",
            direction = null,
            reason = reason
        )
    }
}

sealed class AccessDecision {
    data class Granted(val context: ReservationAccessContext) : AccessDecision()
    data class Denied(val reason: String) : AccessDecision()
}

class AccessDeniedException(message: String) : RuntimeException(message)
