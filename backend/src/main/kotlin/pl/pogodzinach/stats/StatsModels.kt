package pl.pogodzinach.stats

import kotlinx.serialization.Serializable

/**
 * Statystyki wykorzystania obiektów (N-001). Kontrakt odpowiada typowi `UsageStats`
 * w panelu webowym; liczby opisuje referencyjna implementacja `computeUsageStats`.
 */
@Serializable
data class StatsBucketDto(
    val key: String,
    val availableMinutes: Int,
    val reservedMinutes: Int
)

@Serializable
data class StatsTotalsDto(
    val availableMinutes: Int,
    val reservedMinutes: Int,
    val reservations: Int,
    val participants: Int,
    val cancelled: Int
)

@Serializable
data class FacilityUsageDto(
    val facilityId: String,
    val facilityName: String,
    val facilityType: String,
    val isActive: Boolean,
    val schoolId: String,
    val schoolName: String,
    val availableMinutes: Int,
    val reservedMinutes: Int,
    val reservations: Int
)

@Serializable
data class UsageStatsResponse(
    val from: String,
    val to: String,
    val bucket: String,
    val totals: StatsTotalsDto,
    val byType: Map<String, Int>,
    val buckets: List<StatsBucketDto>,
    val facilities: List<FacilityUsageDto>
)
