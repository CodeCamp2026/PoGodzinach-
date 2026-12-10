package pl.pogodzinach.series

import java.sql.Connection
import java.sql.ResultSet
import java.sql.Time
import java.time.LocalDate
import java.time.LocalTime
import java.util.UUID
import javax.sql.DataSource

class ReservationSeriesRepository(private val dataSource: DataSource) {

    fun create(
        conn: Connection,
        companyId: UUID,
        facilityId: UUID,
        createdBy: UUID,
        req: ReservationSeriesCreateRequest,
    ): ReservationSeries {
        val ps = conn.prepareStatement(
            """
            INSERT INTO reservation_series
                (company_id, facility_id, created_by, weekday, starts_at_local, ends_at_local, valid_from, valid_until, participants_count, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')
            RETURNING id, company_id, facility_id, created_by, weekday, starts_at_local, ends_at_local, valid_from, valid_until, participants_count, status, created_at
            """.trimIndent()
        )
        ps.setObject(1, companyId)
        ps.setObject(2, facilityId)
        ps.setObject(3, createdBy)
        ps.setInt(4, req.weekday)
        ps.setTime(5, Time.valueOf(LocalTime.parse(req.startsAtLocal)))
        ps.setTime(6, Time.valueOf(LocalTime.parse(req.endsAtLocal)))
        ps.setObject(7, LocalDate.parse(req.validFrom))
        ps.setObject(8, LocalDate.parse(req.validUntil))
        if (req.participantsCount != null) ps.setInt(9, req.participantsCount) else ps.setNull(9, java.sql.Types.INTEGER)
        val rs = ps.executeQuery()
        rs.next()
        return mapRow(rs)
    }

    fun findById(id: UUID): ReservationSeries? {
        dataSource.connection.use { conn ->
            val ps = conn.prepareStatement(SELECT + " WHERE id = ?")
            ps.setObject(1, id)
            val rs = ps.executeQuery()
            return if (rs.next()) mapRow(rs) else null
        }
    }

    fun list(facilityId: UUID? = null): List<ReservationSeries> {
        dataSource.connection.use { conn ->
            val sql = if (facilityId != null) {
                "$SELECT_WITH_NAMES WHERE s.facility_id = ? ORDER BY s.created_at DESC"
            } else {
                "$SELECT_WITH_NAMES ORDER BY s.created_at DESC"
            }
            val ps = conn.prepareStatement(sql)
            if (facilityId != null) ps.setObject(1, facilityId)
            val rs = ps.executeQuery()
            val out = mutableListOf<ReservationSeries>()
            while (rs.next()) {
                out.add(
                    mapRow(rs).copy(
                        companyName = rs.getString("company_name"),
                        facilityName = rs.getString("facility_name")
                    )
                )
            }
            return out
        }
    }

    fun update(id: UUID, patch: ReservationSeriesPatchRequest): ReservationSeries? {
        dataSource.connection.use { conn ->
            val existing = findById(conn, id) ?: return null
            val starts = patch.startsAtLocal ?: existing.startsAtLocal
            val ends = patch.endsAtLocal ?: existing.endsAtLocal
            val from = patch.validFrom ?: existing.validFrom
            val until = patch.validUntil ?: existing.validUntil
            val participants = patch.participantsCount ?: existing.participantsCount
            val status = patch.status ?: existing.status
            val ps = conn.prepareStatement(
                """
                UPDATE reservation_series
                SET starts_at_local = ?, ends_at_local = ?, valid_from = ?, valid_until = ?, participants_count = ?, status = ?
                WHERE id = ?
                RETURNING id, company_id, facility_id, created_by, weekday, starts_at_local, ends_at_local, valid_from, valid_until, participants_count, status, created_at
                """.trimIndent()
            )
            ps.setTime(1, Time.valueOf(LocalTime.parse(starts)))
            ps.setTime(2, Time.valueOf(LocalTime.parse(ends)))
            ps.setObject(3, LocalDate.parse(from))
            ps.setObject(4, LocalDate.parse(until))
            if (participants != null) ps.setInt(5, participants) else ps.setNull(5, java.sql.Types.INTEGER)
            ps.setString(6, status)
            ps.setObject(7, id)
            val rs = ps.executeQuery()
            return if (rs.next()) mapRow(rs) else null
        }
    }

    fun setStatus(conn: Connection, id: UUID, status: String) {
        val ps = conn.prepareStatement("UPDATE reservation_series SET status = ? WHERE id = ?")
        ps.setString(1, status)
        ps.setObject(2, id)
        ps.executeUpdate()
    }

    fun findById(conn: Connection, id: UUID): ReservationSeries? {
        val ps = conn.prepareStatement("$SELECT WHERE id = ?")
        ps.setObject(1, id)
        val rs = ps.executeQuery()
        return if (rs.next()) mapRow(rs) else null
    }

    fun listOccurrences(seriesId: UUID): List<ReservationOccurrenceDto> {
        dataSource.connection.use { conn ->
            val ps = conn.prepareStatement(
                """
                SELECT id, starts_at, ends_at, status
                FROM reservations
                WHERE series_id = ?
                ORDER BY starts_at ASC
                """.trimIndent()
            )
            ps.setObject(1, seriesId)
            val rs = ps.executeQuery()
            val out = mutableListOf<ReservationOccurrenceDto>()
            while (rs.next()) {
                out.add(
                    ReservationOccurrenceDto(
                        id = rs.getObject("id", UUID::class.java).toString(),
                        startsAt = rs.getTimestamp("starts_at").toInstant().toString(),
                        endsAt = rs.getTimestamp("ends_at").toInstant().toString(),
                        status = rs.getString("status"),
                    )
                )
            }
            return out
        }
    }

    private fun mapRow(rs: ResultSet): ReservationSeries = ReservationSeries(
        id = rs.getObject("id", UUID::class.java).toString(),
        companyId = rs.getObject("company_id", UUID::class.java).toString(),
        facilityId = rs.getObject("facility_id", UUID::class.java).toString(),
        createdBy = rs.getObject("created_by", UUID::class.java).toString(),
        weekday = rs.getInt("weekday"),
        startsAtLocal = rs.getTime("starts_at_local").toLocalTime().toString(),
        endsAtLocal = rs.getTime("ends_at_local").toLocalTime().toString(),
        validFrom = rs.getDate("valid_from").toLocalDate().toString(),
        validUntil = rs.getDate("valid_until").toLocalDate().toString(),
        participantsCount = (rs.getObject("participants_count") as? Number)?.toInt(),
        status = rs.getString("status"),
        createdAt = rs.getTimestamp("created_at")?.toInstant()?.toString(),
    )

    companion object {
        private const val SELECT = """
            SELECT id, company_id, facility_id, created_by, weekday, starts_at_local, ends_at_local, valid_from, valid_until, participants_count, status, created_at
            FROM reservation_series
        """

        private const val SELECT_WITH_NAMES = """
            SELECT s.id, s.company_id, s.facility_id, s.created_by, s.weekday, s.starts_at_local, s.ends_at_local,
                   s.valid_from, s.valid_until, s.participants_count, s.status, s.created_at,
                   c.name AS company_name, f.name AS facility_name
            FROM reservation_series s
            LEFT JOIN companies c ON c.id = s.company_id
            LEFT JOIN facilities f ON f.id = s.facility_id
        """
    }
}
