package pl.pogodzinach.facilities

import io.ktor.http.HttpStatusCode
import io.ktor.server.application.*
import io.ktor.server.request.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import kotlinx.serialization.Serializable
import pl.pogodzinach.auth.AuthRouter
import pl.pogodzinach.error.ApiError
import pl.pogodzinach.schools.SchoolRepository
import java.util.UUID

private const val MOSIR_ADMIN = "MOSIR_ADMIN"
private val FACILITY_TYPES = setOf("PITCH", "POOL", "GYM", "COURT", "OTHER")

@Serializable
data class CreateFacilityRequest(
    val name: String,
    val type: String = "OTHER",
    val description: String? = null,
    val address: String? = null,
    val latitude: Double? = null,
    val longitude: Double? = null,
    val capacity: Int? = null
)

@Serializable
data class UpdateFacilityRequest(
    val name: String? = null,
    val type: String? = null,
    val description: String? = null,
    val address: String? = null,
    val latitude: Double? = null,
    val longitude: Double? = null,
    val capacity: Int? = null
)

@Serializable
data class FacilityResponse(
    val id: String,
    val schoolId: String,
    val schoolName: String? = null,
    val name: String,
    val type: String,
    val description: String?,
    val address: String?,
    val latitude: Double?,
    val longitude: Double?,
    val capacity: Int?,
    val isActive: Boolean,
    val createdAt: String? = null,
    val updatedAt: String? = null
)

fun Facility.toResponse(): FacilityResponse = FacilityResponse(
    id = id!!.toString(),
    schoolId = schoolId.toString(),
    name = name,
    type = type,
    description = description,
    address = address,
    latitude = latitude,
    longitude = longitude,
    capacity = capacity,
    isActive = isActive,
    createdAt = createdAt?.toString(),
    updatedAt = updatedAt?.toString()
)

class AdminFacilityRouter(
    private val authRouter: AuthRouter,
    private val schoolRepository: SchoolRepository,
    private val facilityRepository: FacilityRepository
) {
    fun Route.adminFacilityRoutes() {
        route("/api/v1/admin") {
            get("/facilities") {
                if (authRouter.requireSystemRole(call, MOSIR_ADMIN) == null) return@get
                call.respond(facilityRepository.findAll().map { it.toResponse() })
            }

            post("/schools/{schoolId}/facilities") {
                if (authRouter.requireSystemRole(call, MOSIR_ADMIN) == null) return@post
                val schoolId = parseUuid(call.parameters["schoolId"])
                if (schoolId == null) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Nieprawidłowy identyfikator placówki"))
                    return@post
                }
                if (schoolRepository.findById(schoolId) == null) {
                    call.respond(HttpStatusCode.NotFound, ApiError("SCHOOL_NOT_FOUND", "Nie znaleziono placówki"))
                    return@post
                }
                val request = call.receive<CreateFacilityRequest>()
                val name = request.name.trim()
                if (name.isBlank()) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Nazwa obiektu jest wymagana"))
                    return@post
                }
                if (request.type !in FACILITY_TYPES) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Nieprawidłowy typ obiektu"))
                    return@post
                }
                if (request.capacity != null && request.capacity < 1) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Pojemność obiektu musi być dodatnia"))
                    return@post
                }
                val created = facilityRepository.create(
                    Facility(
                        schoolId = schoolId,
                        name = name,
                        type = request.type,
                        description = request.description,
                        address = request.address,
                        latitude = request.latitude,
                        longitude = request.longitude,
                        capacity = request.capacity
                    )
                )
                call.respond(HttpStatusCode.Created, created.toResponse())
            }

            patch("/facilities/{facilityId}") {
                if (authRouter.requireSystemRole(call, MOSIR_ADMIN) == null) return@patch
                val facilityId = parseUuid(call.parameters["facilityId"])
                if (facilityId == null) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Nieprawidłowy identyfikator obiektu"))
                    return@patch
                }
                val existing = facilityRepository.findById(facilityId)
                if (existing == null) {
                    call.respond(HttpStatusCode.NotFound, ApiError("FACILITY_NOT_FOUND", "Nie znaleziono obiektu"))
                    return@patch
                }
                val request = call.receive<UpdateFacilityRequest>()
                if (request.name != null && request.name.isBlank()) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Nazwa obiektu nie może być pusta"))
                    return@patch
                }
                if (request.type != null && request.type !in FACILITY_TYPES) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Nieprawidłowy typ obiektu"))
                    return@patch
                }
                if (request.capacity != null && request.capacity < 1) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Pojemność obiektu musi być dodatnia"))
                    return@patch
                }
                val updated = existing.copy(
                    name = request.name?.trim() ?: existing.name,
                    type = request.type ?: existing.type,
                    description = request.description ?: existing.description,
                    address = request.address ?: existing.address,
                    latitude = request.latitude ?: existing.latitude,
                    longitude = request.longitude ?: existing.longitude,
                    capacity = request.capacity ?: existing.capacity
                )
                call.respond(facilityRepository.update(updated).toResponse())
            }

            delete("/facilities/{facilityId}") {
                if (authRouter.requireSystemRole(call, MOSIR_ADMIN) == null) return@delete
                val facilityId = parseUuid(call.parameters["facilityId"])
                if (facilityId == null) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Nieprawidłowy identyfikator obiektu"))
                    return@delete
                }
                val existing = facilityRepository.findById(facilityId)
                if (existing == null) {
                    call.respond(HttpStatusCode.NotFound, ApiError("FACILITY_NOT_FOUND", "Nie znaleziono obiektu"))
                    return@delete
                }
                call.respond(facilityRepository.update(existing.copy(isActive = false)).toResponse())
            }
        }
    }

    private fun parseUuid(value: String?): UUID? =
        value?.let { runCatching { UUID.fromString(it) }.getOrNull() }
}
