package pl.pogodzinach.stats

import pl.pogodzinach.facilities.Facility
import pl.pogodzinach.facilities.FacilityRepository
import pl.pogodzinach.schools.SchoolRepository
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.util.UUID

/**
 * Liczy statystyki wykorzystania tak samo jak referencyjna funkcja `computeUsageStats`
 * w panelu webowym. „Zarezerwowane” minuty to tylko część rezerwacji pokryta
 * przedziałami AVAILABLE, więc wykorzystanie nie przekracza 100%.
 */
class StatsService(
    private val facilityRepository: FacilityRepository,
    private val schoolRepository: SchoolRepository,
    private val statsRepository: StatsRepository
) {
    private val zone: ZoneId = ZoneId.of("Europe/Warsaw")
    private val countedStatuses = setOf("CONFIRMED", "EXPIRED")
    private val reservationTypes = listOf("INDIVIDUAL", "GROUP", "COMPANY")

    private class MutableRow(val facility: Facility, val schoolName: String) {
        var availableMinutes: Double = 0.0
        var reservedMinutes: Double = 0.0
        var reservations: Int = 0
    }

    private data class Interval(val start: Long, val end: Long, val bucket: String)

    fun compute(schoolId: UUID?, from: String, to: String, bucket: String): UsageStatsResponse {
        val fromDate = LocalDate.parse(from)
        val toDate = LocalDate.parse(to)
        require(!toDate.isBefore(fromDate)) { "from musi być wcześniejsze lub równe to" }
        require(bucket == "day" || bucket == "month") { "bucket musi być day lub month" }

        val startMs = fromDate.atStartOfDay(zone).toInstant().toEpochMilli()
        val endMs = toDate.plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli()

        val facilities = if (schoolId != null) facilityRepository.findBySchoolId(schoolId) else facilityRepository.findAll()
        val schoolNames = schoolRepository.findAll().associate { it.id to it.name }

        // LinkedHashMap zachowuje kolejność obiektów z repozytorium (jak w referencji).
        val rows = LinkedHashMap<UUID, MutableRow>()
        for (facility in facilities) {
            val id = facility.id ?: continue
            rows[id] = MutableRow(facility, schoolNames[facility.schoolId] ?: "—")
        }

        val bucketKey = { ms: Long ->
            val date = Instant.ofEpochMilli(ms).atZone(zone).toLocalDate()
            if (bucket == "month") "${date.year}-${date.monthValue.toString().padStart(2, '0')}" else date.toString()
        }

        val buckets = mutableMapOf<String, DoubleArray>() // [available, reserved]
        fun addToBucket(key: String, field: Int, minutes: Double) {
            val b = buckets.getOrPut(key) { DoubleArray(2) }
            b[field] += minutes
        }

        val intervals = mutableMapOf<UUID, MutableList<Interval>>()
        val facilityIds = rows.keys.toList()

        for (slot in statsRepository.findAvailableSlots(facilityIds, Instant.ofEpochMilli(startMs), Instant.ofEpochMilli(endMs))) {
            val row = rows[slot.facilityId] ?: continue
            val start = maxOf(slot.startsAt.toEpochMilli(), startMs)
            val end = minOf(slot.endsAt.toEpochMilli(), endMs)
            if (end <= start) continue
            val minutes = (end - start) / 60000.0
            val key = bucketKey(start)
            row.availableMinutes += minutes
            addToBucket(key, 0, minutes)
            intervals.getOrPut(slot.facilityId) { mutableListOf() }.add(Interval(start, end, key))
        }
        for (list in intervals.values) list.sortBy { it.start }

        var totalReservations = 0
        var totalParticipants = 0
        var totalCancelled = 0
        val byType = reservationTypes.associateWith { 0 }.toMutableMap()

        for (reservation in statsRepository.findReservations(facilityIds, Instant.ofEpochMilli(startMs), Instant.ofEpochMilli(endMs))) {
            val row = rows[reservation.facilityId] ?: continue
            val rStart = reservation.startsAt.toEpochMilli()
            if (rStart < startMs || rStart >= endMs) continue
            if (reservation.status !in countedStatuses) {
                totalCancelled++
                continue
            }
            totalReservations++
            totalParticipants += reservation.participants
            byType[reservation.type] = (byType[reservation.type] ?: 0) + 1
            row.reservations++

            val rEnd = reservation.endsAt.toEpochMilli()
            for (interval in intervals[reservation.facilityId] ?: emptyList()) {
                if (interval.end <= rStart) continue
                if (interval.start >= rEnd) break
                val minutes = (minOf(rEnd, interval.end) - maxOf(rStart, interval.start)) / 60000.0
                if (minutes <= 0) continue
                row.reservedMinutes += minutes
                addToBucket(interval.bucket, 1, minutes)
            }
        }

        var totalAvailable = 0.0
        var totalReserved = 0.0
        for (row in rows.values) {
            totalAvailable += row.availableMinutes
            totalReserved += row.reservedMinutes
        }

        return UsageStatsResponse(
            from = from,
            to = to,
            bucket = bucket,
            totals = StatsTotalsDto(
                availableMinutes = round(totalAvailable),
                reservedMinutes = round(totalReserved),
                reservations = totalReservations,
                participants = totalParticipants,
                cancelled = totalCancelled
            ),
            byType = reservationTypes.associateWith { byType[it] ?: 0 },
            buckets = buckets.entries
                .sortedBy { it.key }
                .map { StatsBucketDto(it.key, round(it.value[0]), round(it.value[1])) },
            facilities = rows.values.map { row ->
                FacilityUsageDto(
                    facilityId = row.facility.id!!.toString(),
                    facilityName = row.facility.name,
                    facilityType = row.facility.type,
                    isActive = row.facility.isActive,
                    schoolId = row.facility.schoolId.toString(),
                    schoolName = row.schoolName,
                    availableMinutes = round(row.availableMinutes),
                    reservedMinutes = round(row.reservedMinutes),
                    reservations = row.reservations
                )
            }
        )
    }

    private fun round(value: Double): Int = Math.round(value).toInt()
}
