package pl.pogodzinach.schools

import io.ktor.http.HttpStatusCode
import io.ktor.server.application.*
import io.ktor.server.request.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import kotlinx.serialization.Serializable
import pl.pogodzinach.auth.AuthRouter
import pl.pogodzinach.error.ApiError
import java.util.UUID

private const val MOSIR_ADMIN = "MOSIR_ADMIN"

@Serializable
data class CreateSchoolRequest(
    val name: String,
    val address: String,
    val latitude: Double? = null,
    val longitude: Double? = null
)

@Serializable
data class UpdateSchoolRequest(
    val name: String? = null,
    val address: String? = null,
    val latitude: Double? = null,
    val longitude: Double? = null
)

@Serializable
data class SchoolResponse(
    val id: String,
    val name: String,
    val address: String,
    val latitude: Double?,
    val longitude: Double?,
    val createdAt: String?,
    val updatedAt: String?
)

@Serializable
data class ActivationTokenResponse(
    val activationToken: String,
    val expiresAt: String
)

fun School.toResponse(): SchoolResponse = SchoolResponse(
    id = id!!.toString(),
    name = name,
    address = address,
    latitude = latitude,
    longitude = longitude,
    createdAt = createdAt?.toString(),
    updatedAt = updatedAt?.toString()
)

class AdminSchoolRouter(
    private val authRouter: AuthRouter,
    private val schoolRepository: SchoolRepository,
    private val schoolService: SchoolService
) {
    fun Route.adminSchoolRoutes() {
        route("/api/v1/admin/schools") {
            get {
                if (authRouter.requireSystemRole(call, MOSIR_ADMIN) == null) return@get
                call.respond(schoolRepository.findAll().map { it.toResponse() })
            }

            post {
                if (authRouter.requireSystemRole(call, MOSIR_ADMIN) == null) return@post
                val request = call.receive<CreateSchoolRequest>()
                val name = request.name.trim()
                val address = request.address.trim()
                if (name.isBlank()) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Nazwa placówki jest wymagana"))
                    return@post
                }
                if (address.isBlank()) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Adres placówki jest wymagany"))
                    return@post
                }
                val created = schoolRepository.create(
                    School(
                        name = name,
                        address = address,
                        latitude = request.latitude,
                        longitude = request.longitude
                    )
                )
                call.respond(HttpStatusCode.Created, created.toResponse())
            }

            get("/{schoolId}") {
                if (authRouter.requireSystemRole(call, MOSIR_ADMIN) == null) return@get
                val schoolId = parseUuid(call.parameters["schoolId"])
                if (schoolId == null) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Nieprawidłowy identyfikator placówki"))
                    return@get
                }
                val school = schoolRepository.findById(schoolId)
                if (school == null) {
                    call.respond(HttpStatusCode.NotFound, ApiError("SCHOOL_NOT_FOUND", "Nie znaleziono placówki"))
                    return@get
                }
                call.respond(school.toResponse())
            }

            patch("/{schoolId}") {
                if (authRouter.requireSystemRole(call, MOSIR_ADMIN) == null) return@patch
                val schoolId = parseUuid(call.parameters["schoolId"])
                if (schoolId == null) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Nieprawidłowy identyfikator placówki"))
                    return@patch
                }
                val existing = schoolRepository.findById(schoolId)
                if (existing == null) {
                    call.respond(HttpStatusCode.NotFound, ApiError("SCHOOL_NOT_FOUND", "Nie znaleziono placówki"))
                    return@patch
                }
                val request = call.receive<UpdateSchoolRequest>()
                if (request.name != null && request.name.isBlank()) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Nazwa placówki nie może być pusta"))
                    return@patch
                }
                if (request.address != null && request.address.isBlank()) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Adres placówki nie może być pusty"))
                    return@patch
                }
                val updated = existing.copy(
                    name = request.name?.trim() ?: existing.name,
                    address = request.address?.trim() ?: existing.address,
                    latitude = request.latitude ?: existing.latitude,
                    longitude = request.longitude ?: existing.longitude
                )
                call.respond(schoolRepository.update(updated).toResponse())
            }

            post("/{schoolId}/activation-token") {
                if (authRouter.requireSystemRole(call, MOSIR_ADMIN) == null) return@post
                val schoolId = parseUuid(call.parameters["schoolId"])
                if (schoolId == null) {
                    call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Nieprawidłowy identyfikator placówki"))
                    return@post
                }
                val generated = schoolService.generateActivationToken(schoolId)
                if (generated == null) {
                    call.respond(HttpStatusCode.NotFound, ApiError("SCHOOL_NOT_FOUND", "Nie znaleziono placówki"))
                    return@post
                }
                call.respond(ActivationTokenResponse(generated.token, generated.expiresAt.toString()))
            }
        }
    }

    private fun parseUuid(value: String?): UUID? =
        value?.let { runCatching { UUID.fromString(it) }.getOrNull() }
}
