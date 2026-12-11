package pl.pogodzinach.availability

import java.sql.ResultSet
import java.sql.Timestamp
import java.time.Instant
import java.time.OffsetDateTime
import java.time.ZoneOffset
import java.util.UUID
import pl.pogodzinach.reservations.AvailabilityCoverage
import javax.sql.DataSource

class AvailabilitySlotRepository(private val dataSource: DataSource) {

    private val columns = "id, facility_id, starts_at, ends_at, status, note, created_by, created_at"

    fun findById(id: UUID): AvailabilitySlot? {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement("SELECT $columns FROM availability_slots WHERE id = ?")
            ps.setObject(1, id)
            val rs = ps.executeQuery()
            return if (rs.next()) mapRow(rs) else null
        } finally {
            conn.close()
        }
    }

    fun findByFacilityAndRange(facilityId: UUID, from: Instant, to: Instant): List<AvailabilitySlot> {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement(
                "SELECT $columns FROM availability_slots " +
                    "WHERE facility_id = ? AND starts_at < ? AND ends_at > ? ORDER BY starts_at"
            )
            ps.setObject(1, facilityId)
            ps.setTimestamp(2, Timestamp.from(to))
            ps.setTimestamp(3, Timestamp.from(from))
            val rs = ps.executeQuery()
            val result = mutableListOf<AvailabilitySlot>()
            while (rs.next()) result.add(mapRow(rs))
            return result
        } finally {
            conn.close()
        }
    }

    fun insert(slot: AvailabilitySlot): AvailabilitySlot {
        val conn = dataSource.connection
        try {
            return insertOn(conn, slot)
        } finally {
            conn.close()
        }
    }

    fun insertAll(slots: List<AvailabilitySlot>): List<AvailabilitySlot> {
        if (slots.isEmpty()) return emptyList()
        val conn = dataSource.connection
        try {
            conn.autoCommit = false
            try {
                val created = slots.map { insertOn(conn, it) }
                conn.commit()
                return created
            } catch (e: Exception) {
                conn.rollback()
                throw e
            } finally {
                conn.autoCommit = true
            }
        } finally {
            conn.close()
        }
    }

    /** Replaces a bounded range atomically, retaining slot portions outside it. */
    fun replaceForFacilityRange(
        facilityId: UUID,
        from: Instant,
        to: Instant,
        slots: List<AvailabilitySlot>
    ): List<AvailabilitySlot> {
        require(to.isAfter(from)) { "Zakres czasu musi być poprawny" }
        require(slots.all { it.facilityId == facilityId && !it.startsAt.isBefore(from) && !it.endsAt.isAfter(to) }) {
            "Przedziały muszą mieścić się w zapisywanym zakresie"
        }
        val ordered = slots.sortedBy { it.startsAt }
        require(ordered.zipWithNext().none { (left, right) -> right.startsAt.isBefore(left.endsAt) }) {
            "Przedziały nie mogą na siebie nachodzić"
        }

        val conn = dataSource.connection
        try {
            conn.autoCommit = false
            try {
                val lockKey = facilityId.mostSignificantBits xor facilityId.leastSignificantBits
                conn.prepareStatement("SELECT pg_advisory_xact_lock(?)").use { lock ->
                    lock.setLong(1, lockKey)
                    lock.execute()
                }

                val reservations = mutableListOf<Pair<Instant, Instant>>()
                conn.prepareStatement(
                    "SELECT starts_at, ends_at FROM reservations WHERE facility_id = ? AND status = 'CONFIRMED' AND starts_at < ? AND ends_at > ?"
                ).use { ps ->
                    ps.setObject(1, facilityId)
                    ps.setObject(2, OffsetDateTime.ofInstant(to, ZoneOffset.UTC))
                    ps.setObject(3, OffsetDateTime.ofInstant(from, ZoneOffset.UTC))
                    ps.executeQuery().use { rs ->
                        while (rs.next()) reservations += rs.getTimestamp("starts_at").toInstant() to rs.getTimestamp("ends_at").toInstant()
                    }
                }
                val available = ordered.filter { it.status == AvailabilitySlot.AVAILABLE }.map { it.startsAt to it.endsAt }
                for ((reservationStart, reservationEnd) in reservations) {
                    val overlapStart = maxOf(from, reservationStart)
                    val overlapEnd = minOf(to, reservationEnd)
                    if (!AvailabilityCoverage.isFullyCovered(available, overlapStart, overlapEnd)) {
                        throw IllegalStateException("Zmiana nie może usunąć dostępności potwierdzonej rezerwacji")
                    }
                }

                val overlapping = mutableListOf<AvailabilitySlot>()
                conn.prepareStatement(
                    "SELECT $columns FROM availability_slots WHERE facility_id = ? AND starts_at < ? AND ends_at > ? FOR UPDATE"
                ).use { ps ->
                    ps.setObject(1, facilityId)
                    ps.setObject(2, OffsetDateTime.ofInstant(to, ZoneOffset.UTC))
                    ps.setObject(3, OffsetDateTime.ofInstant(from, ZoneOffset.UTC))
                    ps.executeQuery().use { rs -> while (rs.next()) overlapping += mapRow(rs) }
                }
                conn.prepareStatement(
                    "DELETE FROM availability_slots WHERE facility_id = ? AND starts_at < ? AND ends_at > ?"
                ).use { ps ->
                    ps.setObject(1, facilityId)
                    ps.setObject(2, OffsetDateTime.ofInstant(to, ZoneOffset.UTC))
                    ps.setObject(3, OffsetDateTime.ofInstant(from, ZoneOffset.UTC))
                    ps.executeUpdate()
                }

                val created = mutableListOf<AvailabilitySlot>()
                for (old in overlapping) {
                    if (old.startsAt.isBefore(from)) created += insertOn(conn, old.copy(id = null, endsAt = from, createdAt = null))
                    if (old.endsAt.isAfter(to)) created += insertOn(conn, old.copy(id = null, startsAt = to, createdAt = null))
                }
                created += ordered.map { insertOn(conn, it) }
                conn.commit()
                return created
            } catch (e: Exception) {
                conn.rollback()
                throw e
            } finally {
                conn.autoCommit = true
            }
        } finally {
            conn.close()
        }
    }

    fun deleteById(id: UUID): Boolean {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement("DELETE FROM availability_slots WHERE id = ?")
            ps.setObject(1, id)
            return ps.executeUpdate() > 0
        } finally {
            conn.close()
        }
    }

    private fun insertOn(conn: java.sql.Connection, slot: AvailabilitySlot): AvailabilitySlot {
        val ps = conn.prepareStatement(
            "INSERT INTO availability_slots (facility_id, starts_at, ends_at, status, note, created_by) " +
                "VALUES (?, ?, ?, ?, ?, ?) RETURNING $columns"
        )
        ps.setObject(1, slot.facilityId)
        ps.setTimestamp(2, Timestamp.from(slot.startsAt))
        ps.setTimestamp(3, Timestamp.from(slot.endsAt))
        ps.setString(4, slot.status)
        ps.setString(5, slot.note)
        ps.setObject(6, slot.createdBy)
        val rs = ps.executeQuery()
        if (rs.next()) return mapRow(rs)
        throw IllegalStateException("Nie udało się zapisać przedziału dostępności")
    }

    private fun mapRow(rs: ResultSet): AvailabilitySlot {
        return AvailabilitySlot(
            id = rs.getObject("id", UUID::class.java),
            facilityId = rs.getObject("facility_id", UUID::class.java),
            startsAt = rs.getTimestamp("starts_at").toInstant(),
            endsAt = rs.getTimestamp("ends_at").toInstant(),
            status = rs.getString("status"),
            note = rs.getString("note"),
            createdBy = rs.getObject("created_by", UUID::class.java),
            createdAt = rs.getTimestamp("created_at")?.toInstant()
        )
    }
}
