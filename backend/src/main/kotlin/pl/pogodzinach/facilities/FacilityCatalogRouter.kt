package pl.pogodzinach.facilities

import io.ktor.http.HttpStatusCode
import io.ktor.server.application.*
import io.ktor.server.request.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import pl.pogodzinach.error.ApiError
import java.util.UUID

/**
 * B-025 (korekta kontraktu mobilki): publiczna lista aktywnych obiektów.
 * Obsługuje filtr `?schoolId=` i zwraca pole `schoolName`.
 */
class FacilityCatalogRouter(private val facilityCatalogRepository: FacilityCatalogRepository) {
    fun Route.facilityCatalogRoutes() {
        get("/api/v1/facilities") {
            val schoolIdRaw = call.request.queryParameters["schoolId"]
            val schoolId = if (schoolIdRaw == null) null else parseUuid(schoolIdRaw)
            if (schoolIdRaw != null && schoolId == null) {
                call.respond(HttpStatusCode.BadRequest, ApiError("INVALID_REQUEST", "Nieprawidłowy identyfikator placówki"))
                return@get
            }

            val facilities = facilityCatalogRepository.findActive(schoolId)
            call.respond(
                facilities.map {
                    FacilityResponse(
                        id = it.id.toString(),
                        schoolId = it.schoolId.toString(),
                        schoolName = it.schoolName,
                        name = it.name,
                        type = it.type,
                        description = it.description,
                        address = it.address,
                        latitude = it.latitude,
                        longitude = it.longitude,
                        capacity = it.capacity,
                        isActive = it.isActive
                    )
                }
            )
        }
    }

    private fun parseUuid(raw: String): UUID? =
        try {
            UUID.fromString(raw)
        } catch (e: IllegalArgumentException) {
            null
        }
}
