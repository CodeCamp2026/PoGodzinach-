package pl.pogodzinach.series

import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalTime
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.temporal.TemporalAdjusters

data class SeriesOccurrence(
    val startsAt: OffsetDateTime,
    val endsAt: OffsetDateTime,
)

/**
 * Generates concrete occurrences for a weekly series.
 *
 * @param weekday ISO-8601 day of week: 1=Monday .. 7=Sunday
 * @param startsAtLocal local start time
 * @param endsAtLocal local end time
 * @param validFrom first day of validity (inclusive)
 * @param validUntil last day of validity (inclusive)
 * @param zone timezone for local times (default Europe/Warsaw)
 */
fun generateSeriesOccurrences(
    weekday: Int,
    startsAtLocal: LocalTime,
    endsAtLocal: LocalTime,
    validFrom: LocalDate,
    validUntil: LocalDate,
    zone: ZoneId = ZoneId.of("Europe/Warsaw"),
): List<SeriesOccurrence> {
    require(weekday in 1..7) { "weekday must be 1..7 (ISO-8601)" }
    require(endsAtLocal.isAfter(startsAtLocal)) { "endsAtLocal must be after startsAtLocal" }
    if (validUntil.isBefore(validFrom)) return emptyList()

    val targetDay = DayOfWeek.of(weekday)
    var current = validFrom.with(TemporalAdjusters.nextOrSame(targetDay))
    val result = mutableListOf<SeriesOccurrence>()

    while (!current.isAfter(validUntil)) {
        val startZdt: ZonedDateTime = current.atTime(startsAtLocal).atZone(zone)
        val endZdt: ZonedDateTime = current.atTime(endsAtLocal).atZone(zone)
        result.add(
            SeriesOccurrence(
                startsAt = startZdt.toOffsetDateTime(),
                endsAt = endZdt.toOffsetDateTime(),
            )
        )
        current = current.plusWeeks(1)
    }
    return result
}
