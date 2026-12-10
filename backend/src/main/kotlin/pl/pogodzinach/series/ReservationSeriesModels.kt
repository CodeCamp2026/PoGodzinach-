package pl.pogodzinach.series

import kotlinx.serialization.Serializable

@Serializable
data class ReservationSeries(
    val id: String,
    val companyId: String,
    val companyName: String? = null,
    val facilityId: String,
    val facilityName: String? = null,
    val createdBy: String,
    val weekday: Int,
    val startsAtLocal: String,
    val endsAtLocal: String,
    val validFrom: String,
    val validUntil: String,
    val participantsCount: Int? = null,
    val status: String,
    val createdAt: String? = null,
)

@Serializable
data class ReservationSeriesCreateRequest(
    val company: CompanyInput,
    val facilityId: String,
    val weekday: Int,
    val startsAtLocal: String,
    val endsAtLocal: String,
    val validFrom: String,
    val validUntil: String,
    val participantsCount: Int? = null,
)

@Serializable
data class ReservationSeriesPatchRequest(
    val startsAtLocal: String? = null,
    val endsAtLocal: String? = null,
    val validFrom: String? = null,
    val validUntil: String? = null,
    val participantsCount: Int? = null,
    val status: String? = null,
)

@Serializable
data class ReservationSeriesDetails(
    val series: ReservationSeries,
    val company: Company?,
    val occurrences: List<ReservationOccurrenceDto> = emptyList(),
)

@Serializable
data class ReservationOccurrenceDto(
    val id: String,
    val startsAt: String,
    val endsAt: String,
    val status: String,
)

@Serializable
data class SeriesConflict(
    val startsAt: String,
    val endsAt: String,
    val reason: String = "RESERVATION_CONFLICT",
)

@Serializable
data class SeriesCreateResponse(
    val series: ReservationSeries,
    val createdOccurrences: Int,
)

@Serializable
data class SeriesConflictsResponse(
    val code: String = "SERIES_CONFLICTS",
    val message: String = "Co najmniej jedno wystąpienie koliduje z istniejącą rezerwacją.",
    val conflicts: List<SeriesConflict>,
)

@Serializable
data class CancelSeriesRequest(
    val scope: String? = null, // "future" or null/"all"
)

@Serializable
data class CancelSeriesResponse(
    val seriesId: String,
    val cancelledReservations: Int,
    val seriesStatus: String,
)
