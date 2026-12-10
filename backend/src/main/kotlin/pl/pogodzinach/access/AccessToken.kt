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
    val entryUsedAt: Instant? = null,
    val exitUsedAt: Instant? = null,
    val createdAt: Instant? = null
)

@Serializable
data class IssueAccessTokenResponse(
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
data class AccessTokenListResponse(
    val items: List<AccessTokenInfo>
)

@Serializable
data class VerifyAccessRequest(
    val credential: String,
    val method: String,
    val facilityId: String
)

@Serializable
data class VerifyAccessResponse(
    val granted: Boolean,
    val result: String,
    val direction: String? = null,
    val reason: String? = null,
    val facilityName: String? = null,
    val validUntil: String? = null
)
