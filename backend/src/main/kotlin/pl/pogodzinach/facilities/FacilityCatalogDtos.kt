package pl.pogodzinach.facilities

import kotlinx.serialization.Serializable

/**
 * B-025 (korekta kontraktu mobilki): obiekt katalogowy z nazwą placówki.
 */
@Serializable
data class FacilityResponse(
    val id: String,
    val schoolId: String,
    val schoolName: String,
    val name: String,
    val type: String,
    val description: String?,
    val address: String?,
    val latitude: Double?,
    val longitude: Double?,
    val capacity: Int?,
    val isActive: Boolean
)
