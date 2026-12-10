package pl.pogodzinach.schools

import kotlinx.serialization.Serializable

@Serializable
data class AddSchoolMemberRequest(
    val email: String
)

@Serializable
data class SchoolMemberResponse(
    val id: String,
    val schoolId: String,
    val userId: String,
    val email: String,
    val firstName: String? = null,
    val lastName: String? = null,
    val role: String
)
