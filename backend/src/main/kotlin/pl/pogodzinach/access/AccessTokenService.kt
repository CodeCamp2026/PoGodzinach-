package pl.pogodzinach.access

import java.security.MessageDigest
import java.security.SecureRandom
import java.time.Duration
import java.time.Instant
import java.util.Base64
import java.util.UUID

class AccessTokenService(
    private val repo: AccessTokenRepository,
    private val accessBuffer: Duration = DEFAULT_ACCESS_BUFFER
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
    }

    /**
     * B-051: wydaje nowy token dostępu dla rezerwacji.
     * Zwraca surowy credential tylko w odpowiedzi - w DB przechowywany jest wyłącznie hash.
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

        val raw = generateRawToken()
        val token = AccessToken(
            reservationId = reservationId,
            userId = ctx.userId ?: requesterUserId,
            tokenHash = hashToken(raw),
            validFrom = ctx.startsAt.minus(accessBuffer),
            validUntil = ctx.endsAt.plus(accessBuffer)
        )
        val saved = repo.create(token)
        return IssueAccessTokenResponse(
            tokenId = saved.id!!.toString(),
            reservationId = reservationId.toString(),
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
}

class AccessDeniedException(message: String) : RuntimeException(message)
