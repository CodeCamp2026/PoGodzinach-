package pl.pogodzinach.users

import kotlinx.serialization.Serializable
import java.time.Instant
import java.util.UUID

data class User(
    val id: UUID? = null,
    val email: String,
    val passwordHash: String,
    val firstName: String? = null,
    val lastName: String? = null,
    val systemRole: String = "USER",
    val createdAt: Instant? = null,
    val updatedAt: Instant? = null
)

@Serializable
data class UserCredentials(
    val email: String,
    val password: String
)

@Serializable
data class UserInfo(
    val id: String,
    val email: String,
    val firstName: String?,
    val lastName: String?,
    val role: String,
    val schoolId: String? = null
)

@Serializable
data class AuthResponse(
    val token: String,
    val user: UserInfo
)

@Serializable
data class StatusResponse(
    val status: String
)
