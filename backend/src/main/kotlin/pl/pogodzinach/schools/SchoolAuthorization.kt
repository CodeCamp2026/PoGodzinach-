package pl.pogodzinach.schools

import io.ktor.http.HttpStatusCode
import io.ktor.server.application.ApplicationCall
import pl.pogodzinach.auth.AuthService
import pl.pogodzinach.auth.sessionUserId
import pl.pogodzinach.error.ApiError
import pl.pogodzinach.users.UserRepository
import java.util.UUID

sealed class SchoolAuthorizationResult {
    data class Allowed(val userId: UUID) : SchoolAuthorizationResult()
    data class Denied(val status: HttpStatusCode, val error: ApiError) : SchoolAuthorizationResult()
}

/**
 * Wspólna weryfikacja prawa do zarządzania placówką dla endpointów administracyjnych szkoły.
 * Backend zawsze sprawdza sesję, rolę systemową i członkostwo w placówce.
 */
fun authorizeSchoolManagement(
    call: ApplicationCall,
    schoolId: UUID,
    authService: AuthService,
    userRepository: UserRepository,
    membershipRepository: SchoolMembershipRepository
): SchoolAuthorizationResult {
    val userId = call.sessionUserId(authService)
        ?: return SchoolAuthorizationResult.Denied(
            HttpStatusCode.Unauthorized,
            ApiError("UNAUTHORIZED", "Brak sesji lub wygasły token")
        )
    val user = userRepository.findById(userId)
        ?: return SchoolAuthorizationResult.Denied(
            HttpStatusCode.Unauthorized,
            ApiError("UNAUTHORIZED", "Użytkownik nie istnieje")
        )
    val membership = membershipRepository.findBySchoolAndUser(schoolId, userId)
    return if (SchoolAccess.canManageSchool(user.systemRole, membership?.role)) {
        SchoolAuthorizationResult.Allowed(userId)
    } else {
        SchoolAuthorizationResult.Denied(
            HttpStatusCode.Forbidden,
            ApiError("FORBIDDEN", "Brak uprawnień do zarządzania placówką")
        )
    }
}
