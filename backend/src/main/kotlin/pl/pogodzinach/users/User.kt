package pl.pogodzinach.users

data class User(
    val id: java.util.UUID? = null,
    val email: String,
    val passwordHash: String,
    val firstName: String? = null,
    val lastName: String? = null,
    val systemRole: String = "USER",
    val createdAt: java.time.Instant? = null,
    val updatedAt: java.time.Instant? = null
)

data class UserCredentials(
    val email: String,
    val password: String
)

data class LoginResponse(
    val token: String,
    val user: UserInfo
)

data class UserInfo(
    val id: java.util.UUID,
    val email: String,
    val firstName: String?,
    val lastName: String?,
    val systemRole: String
)
