package pl.pogodzinach.access

import kotlinx.serialization.Serializable
import java.time.Instant
import java.util.UUID

data class AccessEvent(
    val id: UUID? = null,
    val facilityId: UUID,
    val reservationId: UUID? = null,
    val userId: UUID? = null,
    val direction: String,
    val method: String,
    val result: String,
    val reason: String? = null,
    val createdAt: Instant? = null
)

@Serializable
data class AccessEventDto(
    val id: String,
    val facilityId: String,
    val facilityName: String,
    val reservationId: String? = null,
    val userId: String? = null,
    val userFirstName: String? = null,
    val userLastName: String? = null,
    val userEmail: String? = null,
    val direction: String,
    val method: String,
    val result: String,
    val reason: String? = null,
    val createdAt: String
)

@Serializable
data class AccessEventListResponse(
    val items: List<AccessEventDto>
)
