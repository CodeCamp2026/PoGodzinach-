package pl.pogodzinach.users

import java.time.Instant
import java.util.UUID

data class SchoolMembership(
    val id: UUID? = null,
    val schoolId: UUID,
    val userId: UUID,
    val role: String,
    val createdAt: Instant? = null
)
