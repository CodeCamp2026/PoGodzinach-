package pl.pogodzinach.schools

import java.time.Instant
import java.util.UUID

data class School(
    val id: UUID? = null,
    val name: String,
    val address: String,
    val latitude: Double? = null,
    val longitude: Double? = null,
    val activationTokenHash: String? = null,
    val activationTokenExpiresAt: Instant? = null,
    val createdAt: Instant? = null,
    val updatedAt: Instant? = null
)
