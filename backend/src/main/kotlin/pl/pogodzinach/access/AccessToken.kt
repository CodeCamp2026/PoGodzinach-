package pl.pogodzinach.access

import kotlinx.serialization.Serializable
import java.time.Instant
import java.util.UUID

data class AccessToken(
    val id: UUID? = null,
    val reservationId: UUID,
    val userId: UUID?,
    val tokenHash: String,
    val validFrom: Instant,
    val validUntil: Instant,
    val revokedAt: Instant? = null,
    val createdAt: Instant? = null
)

@Serializable
data class IssueAccessTokenResponse(
    val tokenId: String,
    val reservationId: String,
    val credential: String,
    val validFrom: String,
    val validUntil: String
)

@Serializable
data class AccessTokenInfo(
    val tokenId: String,
    val reservationId: String,
    val validFrom: String,
    val validUntil: String,
    val revokedAt: String? = null
)

@Serializable
data class VerifyAccessRequest(
    val credential: String,
    val method: String,
    val facilityId: String,
    val action: String = "ENTRY"
)

@Serializable
data class VerifyAccessResponse(
    val granted: Boolean,
    val result: String,
    val reason: String? = null,
    val reservationId: String? = null,
    val facilityName: String? = null,
    val validUntil: String? = null,
    val action: String? = null
)
