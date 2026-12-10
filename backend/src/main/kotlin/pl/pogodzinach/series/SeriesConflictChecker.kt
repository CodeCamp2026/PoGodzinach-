package pl.pogodzinach.series

import java.sql.Connection
import java.time.OffsetDateTime
import java.util.UUID
import javax.sql.DataSource

data class BusyInterval(
    val startsAt: OffsetDateTime,
    val endsAt: OffsetDateTime,
)

/**
 * Pure conflict detection: returns occurrences that overlap any busy interval.
 * Overlap rule: NOT (busy.ends <= occ.starts OR busy.starts >= occ.ends).
 */
fun findConflictingOccurrences(
    occurrences: List<SeriesOccurrence>,
    busyIntervals: List<BusyInterval>,
): List<SeriesConflict> {
    val conflicts = mutableListOf<SeriesConflict>()
    for (occ in occurrences) {
        val overlaps = busyIntervals.any { busy ->
            busy.startsAt.isBefore(occ.endsAt) && busy.endsAt.isAfter(occ.startsAt)
        }
        if (overlaps) {
            conflicts.add(
                SeriesConflict(
                    startsAt = occ.startsAt.toString(),
                    endsAt = occ.endsAt.toString(),
                )
            )
        }
    }
    return conflicts
}

class SeriesConflictChecker(private val dataSource: DataSource) {

    fun findConflicts(facilityId: UUID, occurrences: List<SeriesOccurrence>): List<SeriesConflict> {
        if (occurrences.isEmpty()) return emptyList()
        dataSource.connection.use { conn ->
            return findConflicts(conn, facilityId, occurrences)
        }
    }

    fun findConflicts(conn: Connection, facilityId: UUID, occurrences: List<SeriesOccurrence>): List<SeriesConflict> {
        if (occurrences.isEmpty()) return emptyList()
        val minStart = occurrences.minOf { it.startsAt }
        val maxEnd = occurrences.maxOf { it.endsAt }
        val busy = loadBusyIntervals(conn, facilityId, minStart, maxEnd)
        return findConflictingOccurrences(occurrences, busy)
    }

    private fun loadBusyIntervals(
        conn: Connection,
        facilityId: UUID,
        rangeStart: OffsetDateTime,
        rangeEnd: OffsetDateTime,
    ): List<BusyInterval> {
        val ps = conn.prepareStatement(
            """
            SELECT starts_at, ends_at
            FROM reservations
            WHERE facility_id = ?
              AND status = 'CONFIRMED'
              AND starts_at < ?
              AND ends_at > ?
            ORDER BY starts_at
            """.trimIndent()
        )
        ps.setObject(1, facilityId)
        ps.setObject(2, rangeEnd)
        ps.setObject(3, rangeStart)
        val rs = ps.executeQuery()
        val out = mutableListOf<BusyInterval>()
        while (rs.next()) {
            out.add(
                BusyInterval(
                    startsAt = rs.getObject("starts_at", OffsetDateTime::class.java),
                    endsAt = rs.getObject("ends_at", OffsetDateTime::class.java),
                )
            )
        }
        return out
    }
}
