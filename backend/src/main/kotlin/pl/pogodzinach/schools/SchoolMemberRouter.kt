package pl.pogodzinach.schools

import io.ktor.http.HttpStatusCode
import pl.pogodzinach.users.EmailAddress
import io.ktor.server.application.*
import io.ktor.server.request.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import pl.pogodzinach.auth.AuthService
import pl.pogodzinach.error.ApiError
import pl.pogodzinach.users.UserRepository
import java.util.UUID

/**
 * B-021: dodawanie i usuwanie operatora wejścia przez dyrektora placówki.
 * Decyzja MVP: wymagamy istniejącego konta użytkownika (wskazanego adresem email).
 * Backend nie tworzy konta z tymczasowym hasłem — upraszcza to proces i unika
 * generowania sekretów, których nie ma jak bezpiecznie przekazać.
 */
class SchoolMemberRouter(
    private val authService: AuthService,
    private val userRepository: UserRepository,
    private val membershipRepository: SchoolMembershipRepository
) {
    fun Route.schoolMemberRoutes() {
        route("/api/v1/schools/{schoolId}/members") {

            get {
                val schoolId = parseUuid(call.parameters["schoolId"])
                if (schoolId == null) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Nieprawidłowy identyfikator placówki"))
                    return@get
                }
                when (val auth = authorizeSchoolManagement(call, schoolId, authService, userRepository, membershipRepository)) {
                    is SchoolAuthorizationResult.Denied -> {
                        call.respond(auth.status, auth.error)
                        return@get
                    }
                    is SchoolAuthorizationResult.Allowed -> Unit
                }
                call.respond(
                    membershipRepository.findMembersWithUsers(schoolId).map { member ->
                        SchoolMemberResponse(
                            id = member.id.toString(),
                            schoolId = member.schoolId.toString(),
                            userId = member.userId.toString(),
                            email = member.email,
                            firstName = member.firstName,
                            lastName = member.lastName,
                            role = member.role
                        )
                    }
                )
            }

            post {
                val schoolId = parseUuid(call.parameters["schoolId"])
                if (schoolId == null) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Nieprawidłowy identyfikator placówki"))
                    return@post
                }
                when (val auth = authorizeSchoolManagement(call, schoolId, authService, userRepository, membershipRepository)) {
                    is SchoolAuthorizationResult.Denied -> {
                        call.respond(auth.status, auth.error)
                        return@post
                    }
                    is SchoolAuthorizationResult.Allowed -> Unit
                }

                val request = call.receive<AddSchoolMemberRequest>()
                val target = userRepository.findByEmail(EmailAddress.normalize(request.email))
                val targetId = target?.id
                if (target == null || targetId == null) {
                    call.respond(HttpStatusCode.NotFound, ApiError("USER_NOT_FOUND", "Nie znaleziono użytkownika o podanym adresie email"))
                    return@post
                }
                if (membershipRepository.findBySchoolAndUser(schoolId, targetId) != null) {
                    call.respond(HttpStatusCode.Conflict, ApiError("MEMBER_ALREADY_EXISTS", "Użytkownik należy już do tej placówki"))
                    return@post
                }

                val newSystemRole =
                    if (target.systemRole == SchoolAccess.USER) SchoolAccess.SCHOOL_OPERATOR else target.systemRole
                val created = membershipRepository.create(
                    SchoolMembership(schoolId = schoolId, userId = targetId, role = SchoolMembership.OPERATOR),
                    newSystemRole.takeIf { it != target.systemRole }
                )

                call.respond(
                    HttpStatusCode.Created,
                    SchoolMemberResponse(
                        id = created.id!!.toString(),
                        schoolId = schoolId.toString(),
                        userId = targetId.toString(),
                        email = target.email,
                        firstName = target.firstName,
                        lastName = target.lastName,
                        role = created.role
                    )
                )
            }

            delete("/{userId}") {
                val schoolId = parseUuid(call.parameters["schoolId"])
                val userId = parseUuid(call.parameters["userId"])
                if (schoolId == null || userId == null) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Nieprawidłowy identyfikator"))
                    return@delete
                }
                when (val auth = authorizeSchoolManagement(call, schoolId, authService, userRepository, membershipRepository)) {
                    is SchoolAuthorizationResult.Denied -> {
                        call.respond(auth.status, auth.error)
                        return@delete
                    }
                    is SchoolAuthorizationResult.Allowed -> Unit
                }

                val deleted = membershipRepository.deleteBySchoolAndUser(
                    schoolId = schoolId,
                    userId = userId,
                    revertSystemRoleTo = SchoolAccess.USER
                )
                if (!deleted) {
                    call.respond(HttpStatusCode.NotFound, ApiError("MEMBER_NOT_FOUND", "Użytkownik nie należy do tej placówki"))
                    return@delete
                }
                call.respond(HttpStatusCode.NoContent)
            }
        }
    }

    private fun parseUuid(raw: String?): UUID? =
        try {
            raw?.let { UUID.fromString(it) }
        } catch (e: IllegalArgumentException) {
            null
        }
}
