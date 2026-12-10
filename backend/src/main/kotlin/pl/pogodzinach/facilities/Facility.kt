package pl.pogodzinach.facilities

import java.time.Instant
import java.util.UUID

data class Facility(
    val id: UUID? = null,
    val schoolId: UUID,
    val name: String,
    val type: String = "OTHER",
    val description: String? = null,
    val address: String? = null,
    val latitude: Double? = null,
    val longitude: Double? = null,
    val capacity: Int? = null,
    val isActive: Boolean = true,
    val createdAt: Instant? = null,
    val updatedAt: Instant? = null
)
