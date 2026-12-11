package pl.pogodzinach.series

import io.ktor.http.HttpStatusCode
import io.ktor.server.application.ApplicationCall
import io.ktor.server.application.call
import io.ktor.server.request.receive
import io.ktor.server.response.respond
import io.ktor.server.routing.Route
import io.ktor.server.routing.get
import io.ktor.server.routing.patch
import io.ktor.server.routing.post
import io.ktor.server.routing.route
import pl.pogodzinach.auth.AuthService
import pl.pogodzinach.error.ApiError
import pl.pogodzinach.facilities.FacilityRepository
import pl.pogodzinach.schools.SchoolMembershipRepository
import pl.pogodzinach.schools.SchoolMembership
import pl.pogodzinach.users.UserRepository
import java.util.UUID

class ReservationSeriesRouter(
    private val service: ReservationSeriesService,
    private val authService: AuthService,
    private val userRepository: UserRepository,
    private val facilityRepository: FacilityRepository,
    private val membershipRepository: SchoolMembershipRepository,
) {
    private val BEARER = "Bearer "

    fun Route.companyReservationSeriesRoutes() {
        route("/api/v1/company-reservation-series") {
            post {
                val userId = requireDirectorOrAdmin(call) ?: return@post
                val req = call.receive<ReservationSeriesCreateRequest>()
                val facilityId = runCatching { UUID.fromString(req.facilityId) }.getOrNull()
                if (facilityId == null || !canManageFacility(userId, facilityId)) {
                    call.respond(HttpStatusCode.Forbidden, ApiError("FORBIDDEN", "Brak uprawnień do obiektu."))
                    return@post
                }
                try {
                    val result = service.createSeries(userId, req)
                    call.respond(HttpStatusCode.Created, result)
                } catch (e: SeriesConflictException) {
                    call.respond(HttpStatusCode.Conflict, SeriesConflictsResponse(conflicts = e.conflicts))
                } catch (e: SeriesValidationException) {
                    call.respond(HttpStatusCode.BadRequest, ApiError(e.code, e.message))
                }
            }

            get {
                val userId = requireDirectorOrAdmin(call) ?: return@get
                val facilityId = call.request.queryParameters["facilityId"]?.let {
                    runCatching { UUID.fromString(it) }.getOrNull() ?: run {
                        call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_UUID", "facilityId musi być poprawnym UUID."))
                        return@get
                    }
                }
                val user = userRepository.findById(userId)
                val visibleFacilityIds = if (user?.systemRole == "MOSIR_ADMIN") null else
                    membershipRepository.findByUserId(userId).filter { it.role == SchoolMembership.DIRECTOR }
                        .flatMap { facilityRepository.findBySchoolId(it.schoolId) }.mapNotNull { it.id }.toSet()
                if (facilityId != null && visibleFacilityIds != null && facilityId !in visibleFacilityIds) {
                    call.respond(HttpStatusCode.OK, emptyList<ReservationSeries>())
                    return@get
                }
                call.respond(HttpStatusCode.OK, service.listSeries(facilityId).filter { series ->
                    visibleFacilityIds == null || runCatching { UUID.fromString(series.facilityId) }.getOrNull() in visibleFacilityIds
                })
            }

            get("/{seriesId}") {
                val userId = requireDirectorOrAdmin(call) ?: return@get
                val seriesId = parseSeriesId(call) ?: return@get
                val details = service.getSeries(seriesId)
                if (details == null) {
                    call.respond(HttpStatusCode.NotFound, ApiError("SERIES_NOT_FOUND", "Seria rezerwacji nie istnieje."))
                    return@get
                }
                if (!canManageFacility(userId, UUID.fromString(details.series.facilityId))) {
                    call.respond(HttpStatusCode.Forbidden, ApiError("FORBIDDEN", "Brak uprawnień do obiektu."))
                    return@get
                }
                call.respond(HttpStatusCode.OK, details)
            }

            patch("/{seriesId}") {
                val userId = requireDirectorOrAdmin(call) ?: return@patch
                val seriesId = parseSeriesId(call) ?: return@patch
                val existing = service.getSeries(seriesId)
                if (existing == null) {
                    call.respond(HttpStatusCode.NotFound, ApiError("SERIES_NOT_FOUND", "Seria rezerwacji nie istnieje."))
                    return@patch
                }
                if (!canManageFacility(userId, UUID.fromString(existing.series.facilityId))) {
                    call.respond(HttpStatusCode.Forbidden, ApiError("FORBIDDEN", "Brak uprawnień do obiektu."))
                    return@patch
                }
                val patch = call.receive<ReservationSeriesPatchRequest>()
                try {
                    val updated = service.patchSeries(seriesId, patch)
                    if (updated == null) {
                        call.respond(HttpStatusCode.NotFound, ApiError("SERIES_NOT_FOUND", "Seria rezerwacji nie istnieje."))
                        return@patch
                    }
                    call.respond(HttpStatusCode.OK, updated)
                } catch (e: SeriesValidationException) {
                    call.respond(HttpStatusCode.BadRequest, ApiError(e.code, e.message))
                }
            }

            post("/{seriesId}/cancel") {
                val userId = requireDirectorOrAdmin(call) ?: return@post
                val seriesId = parseSeriesId(call) ?: return@post
                val existing = service.getSeries(seriesId)
                if (existing == null) {
                    call.respond(HttpStatusCode.NotFound, ApiError("SERIES_NOT_FOUND", "Seria rezerwacji nie istnieje."))
                    return@post
                }
                if (!canManageFacility(userId, UUID.fromString(existing.series.facilityId))) {
                    call.respond(HttpStatusCode.Forbidden, ApiError("FORBIDDEN", "Brak uprawnień do obiektu."))
                    return@post
                }
                val body = runCatching { call.receive<CancelSeriesRequest>() }.getOrDefault(CancelSeriesRequest())
                try {
                    val result = service.cancelSeries(seriesId, body.scope)
                    call.respond(HttpStatusCode.OK, result)
                } catch (e: SeriesValidationException) {
                    val status = if (e.code == "SERIES_NOT_FOUND") HttpStatusCode.NotFound else HttpStatusCode.BadRequest
                    call.respond(status, ApiError(e.code, e.message))
                }
            }
        }
    }

    private suspend fun requireDirectorOrAdmin(call: ApplicationCall): UUID? {
        val token = extractToken(call)
        if (token == null) {
            call.respond(HttpStatusCode.Unauthorized, ApiError("UNAUTHORIZED", "Brak sesji lub wygasły token."))
            return null
        }
        val userId = authService.getUserId(token)
        if (userId == null) {
            call.respond(HttpStatusCode.Unauthorized, ApiError("UNAUTHORIZED", "Brak sesji lub wygasły token."))
            return null
        }
        val user = userRepository.findById(userId)
        if (user == null) {
            call.respond(HttpStatusCode.Unauthorized, ApiError("UNAUTHORIZED", "Użytkownik nie istnieje."))
            return null
        }
        val role = user.systemRole
        if (role != "MOSIR_ADMIN" && role != "SCHOOL_DIRECTOR") {
            call.respond(HttpStatusCode.Forbidden, ApiError("FORBIDDEN", "Brak uprawnień do zarządzania seriami rezerwacji."))
            return null
        }
        return userId
    }

    private fun canManageFacility(userId: UUID, facilityId: UUID): Boolean {
        val user = userRepository.findById(userId) ?: return false
        if (user.systemRole == "MOSIR_ADMIN") return true
        if (user.systemRole != "SCHOOL_DIRECTOR") return false
        val facility = facilityRepository.findById(facilityId) ?: return false
        return membershipRepository.findBySchoolAndUser(facility.schoolId, userId)?.role == SchoolMembership.DIRECTOR
    }

    private fun extractToken(call: ApplicationCall): String? {
        val auth = call.request.headers["Authorization"] ?: return null
        return if (auth.startsWith(BEARER)) auth.substring(BEARER.length) else null
    }

    private suspend fun parseSeriesId(call: ApplicationCall): UUID? {
        val raw = call.parameters["seriesId"] ?: return null
        return runCatching { UUID.fromString(raw) }.getOrElse {
            call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_UUID", "seriesId musi być poprawnym UUID."))
            null
        }
    }
}
