package pl.pogodzinach.access

import java.security.SecureRandom
import java.time.Duration
import java.time.Instant
import java.util.Base64
import java.util.UUID

class AccessChallengeService(private val repository: AccessChallengeRepository) {
    companion object {
        const val TTL_SECONDS = 60L
        private const val CODE_BYTES = 32
        private val random = SecureRandom()

        fun generateCode(): String {
            val bytes = ByteArray(CODE_BYTES)
            random.nextBytes(bytes)
            return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)
        }
    }

    fun create(facilityId: UUID, direction: String, createdBy: UUID, now: Instant = Instant.now()): CreateChallengeResponse {
        require(direction == "ENTRY" || direction == "EXIT") { "direction musi być ENTRY lub EXIT" }
        val code = generateCode()
        val created = repository.create(
            AccessChallenge(
                codeHash = AccessTokenService.hashToken(code),
                facilityId = facilityId,
                direction = direction,
                createdBy = createdBy,
                expiresAt = now.plusSeconds(TTL_SECONDS)
            )
        )
        return CreateChallengeResponse(created.id!!.toString(), code, created.expiresAt.toString())
    }

    fun getStatus(challengeId: UUID, createdBy: UUID, now: Instant = Instant.now()): ChallengeStatusResponse? =
        repository.findById(challengeId, createdBy, now)?.let {
            ChallengeStatusResponse(it.id!!.toString(), it.status, it.reason)
        }

    fun submit(code: String, credential: String, userId: UUID, now: Instant = Instant.now()): ChallengeSubmissionResult =
        repository.submit(
            codeHash = AccessTokenService.hashToken(code),
            credentialHash = AccessTokenService.hashToken(credential),
            requesterUserId = userId,
            now = now,
            accessBuffer = AccessTokenService.DEFAULT_ACCESS_BUFFER
        )
}
