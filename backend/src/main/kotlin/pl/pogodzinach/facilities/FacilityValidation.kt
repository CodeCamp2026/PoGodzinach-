package pl.pogodzinach.facilities

import pl.pogodzinach.error.ApiError

/**
 * Wspólna walidacja danych obiektu sportowego dla endpointów MOSiR i panelu szkoły.
 * Nie ufamy danym klienta — nazwa, typ i pojemność są sprawdzane po stronie backendu.
 */
object FacilityValidation {
    val TYPES = setOf("PITCH", "POOL", "GYM", "COURT", "OTHER")

    fun validateCreate(request: CreateFacilityRequest): ApiError? =
        validateName(request.name)
            ?: validateType(request.type)
            ?: validateCapacity(request.capacity)

    fun validateName(name: String): ApiError? =
        if (name.trim().isBlank()) {
            ApiError("INVALID_REQUEST", "Nazwa obiektu jest wymagana")
        } else {
            null
        }

    fun validateType(type: String): ApiError? =
        if (type !in TYPES) {
            ApiError("INVALID_REQUEST", "Nieprawidłowy typ obiektu")
        } else {
            null
        }

    fun validateCapacity(capacity: Int?): ApiError? =
        if (capacity != null && capacity < 1) {
            ApiError("INVALID_REQUEST", "Pojemność obiektu musi być dodatnia")
        } else {
            null
        }
}
