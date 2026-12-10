package pl.pogodzinach.access

import kotlinx.serialization.Serializable
import java.time.Instant
import java.util.UUID

data class AccessChallenge(
    val id: UUID? = null,
    val codeHash: String,
    val facilityId: UUID,
    val direction: String,
    val createdBy: UUID,
    val createdAt: Instant? = null,
    val expiresAt: Instant,
    val consumedAt: Instant? = null,
    val status: String = PENDING,
    val reason: String? = null
) {
    companion object {
        const val PENDING = "PENDING"
        const val GRANTED = "GRANTED"
        const val DENIED = "DENIED"
        const val EXPIRED = "EXPIRED"
    }
}

@Serializable
data class CreateChallengeRequest(val facilityId: String, val direction: String)

@Serializable
data class CreateChallengeResponse(val challengeId: String, val code: String, val expiresAt: String)

@Serializable
data class ChallengeStatusResponse(val challengeId: String, val status: String, val reason: String? = null)

@Serializable
data class CheckInRequest(val challengeCode: String, val credential: String)

@Serializable
data class CheckInResponse(
    val granted: Boolean,
    val result: String,
    val reservationId: String? = null,
    val facilityName: String? = null,
    val validUntil: String? = null,
    val reason: String? = null
)

sealed class ChallengeSubmissionResult {
    data object Invalid : ChallengeSubmissionResult()
    data object Expired : ChallengeSubmissionResult()
    data object Used : ChallengeSubmissionResult()
    data class Completed(val response: CheckInResponse) : ChallengeSubmissionResult()
}

data class ChallengeCredentialDecision(
    val granted: Boolean,
    val reason: String? = null,
    val context: ReservationAccessContext? = null
)

/** Pure check shared with unit tests; no client-supplied identity or facility is trusted. */
fun evaluateChallengeCredential(
    token: AccessToken?,
    context: ReservationAccessContext?,
    requesterUserId: UUID,
    facilityId: UUID,
    direction: String,
    now: Instant,
    accessBuffer: java.time.Duration
): ChallengeCredentialDecision {
    if (token == null) return ChallengeCredentialDecision(false, "TOKEN_INVALID")
    if (token.userId == null || token.userId != requesterUserId) {
        return ChallengeCredentialDecision(false, "NOT_TOKEN_OWNER")
    }
    val access = AccessTokenService.evaluateAccess(token, context, facilityId, now, accessBuffer)
    if (access is AccessDecision.Denied) return ChallengeCredentialDecision(false, access.reason)
    val grantedContext = (access as AccessDecision.Granted).context
    val directionMatches = when (direction) {
        "ENTRY" -> token.entryUsedAt == null && token.exitUsedAt == null
        "EXIT" -> token.entryUsedAt != null && token.exitUsedAt == null
        else -> false
    }
    if (!directionMatches) {
        val reason = if (direction == "EXIT" && token.entryUsedAt == null) "ENTRY_REQUIRED" else "DIRECTION_MISMATCH"
        return ChallengeCredentialDecision(false, reason)
    }
    return ChallengeCredentialDecision(true, context = grantedContext)
}
