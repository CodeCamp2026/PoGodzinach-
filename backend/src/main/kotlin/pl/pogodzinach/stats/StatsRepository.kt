package pl.pogodzinach.stats

import java.time.Instant
import java.time.OffsetDateTime
import java.time.ZoneOffset
import java.util.UUID
import javax.sql.DataSource

class StatsRepository(private val dataSource: DataSource) {

    data class SlotRow(val facilityId: UUID, val startsAt: Instant, val endsAt: Instant)

    data class ReservationRow(
        val facilityId: UUID,
        val startsAt: Instant,
        val endsAt: Instant,
        val status: String,
        val type: String,
        val participants: Int
    )

    fun findAvailableSlots(facilityIds: Collection<UUID>, from: Instant, to: Instant): List<SlotRow> {
        if (facilityIds.isEmpty()) return emptyList()
        val conn = dataSource.connection
        try {
            val placeholders = facilityIds.joinToString(",") { "?" }
            val ps = conn.prepareStatement(
                "SELECT facility_id, starts_at, ends_at FROM availability_slots " +
                    "WHERE status = 'AVAILABLE' AND starts_at < ? AND ends_at > ? AND facility_id IN ($placeholders)"
            )
            ps.setObject(1, OffsetDateTime.ofInstant(to, ZoneOffset.UTC))
            ps.setObject(2, OffsetDateTime.ofInstant(from, ZoneOffset.UTC))
            var index = 3
            for (id in facilityIds) ps.setObject(index++, id)
            val rs = ps.executeQuery()
            val out = mutableListOf<SlotRow>()
            while (rs.next()) {
                out.add(
                    SlotRow(
                        facilityId = rs.getObject("facility_id", UUID::class.java),
                        startsAt = rs.getTimestamp("starts_at").toInstant(),
                        endsAt = rs.getTimestamp("ends_at").toInstant()
                    )
                )
            }
            return out
        } finally {
            conn.close()
        }
    }

    fun findReservations(facilityIds: Collection<UUID>, from: Instant, to: Instant): List<ReservationRow> {
        if (facilityIds.isEmpty()) return emptyList()
        val conn = dataSource.connection
        try {
            val placeholders = facilityIds.joinToString(",") { "?" }
            val ps = conn.prepareStatement(
                "SELECT facility_id, starts_at, ends_at, status, type, participants_count FROM reservations " +
                    "WHERE starts_at >= ? AND starts_at < ? AND facility_id IN ($placeholders)"
            )
            ps.setObject(1, OffsetDateTime.ofInstant(from, ZoneOffset.UTC))
            ps.setObject(2, OffsetDateTime.ofInstant(to, ZoneOffset.UTC))
            var index = 3
            for (id in facilityIds) ps.setObject(index++, id)
            val rs = ps.executeQuery()
            val out = mutableListOf<ReservationRow>()
            while (rs.next()) {
                out.add(
                    ReservationRow(
                        facilityId = rs.getObject("facility_id", UUID::class.java),
                        startsAt = rs.getTimestamp("starts_at").toInstant(),
                        endsAt = rs.getTimestamp("ends_at").toInstant(),
                        status = rs.getString("status"),
                        type = rs.getString("type"),
                        participants = rs.getInt("participants_count")
                    )
                )
            }
            return out
        } finally {
            conn.close()
        }
    }
}
