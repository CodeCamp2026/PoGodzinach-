package pl.pogodzinach.schools

import java.time.Instant
import java.util.UUID

/**
 * Członkostwo użytkownika w placówce (ARCHITECTURE 5.3).
 * Role placówkowe: DIRECTOR lub OPERATOR.
 */
data class SchoolMembership(
    val id: UUID? = null,
    val schoolId: UUID,
    val userId: UUID,
    val role: String,
    val createdAt: Instant? = null
) {
    companion object {
        const val DIRECTOR = "DIRECTOR"
        const val OPERATOR = "OPERATOR"
    }
}
