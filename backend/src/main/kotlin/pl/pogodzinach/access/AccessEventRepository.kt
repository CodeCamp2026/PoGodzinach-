package pl.pogodzinach.access

import java.sql.Connection
import java.sql.ResultSet
import java.sql.Timestamp
import java.time.Instant
import java.util.UUID
import javax.sql.DataSource

class AccessEventRepository(private val dataSource: DataSource) {

    fun record(event: AccessEvent, now: Instant = Instant.now()) {
        dataSource.connection.use { conn ->
            insert(conn, event, now)
        }
    }

    fun insert(conn: Connection, event: AccessEvent, now: Instant = Instant.now()) {
        conn.prepareStatement(
            """
            INSERT INTO access_events (facility_id, reservation_id, user_id, direction, method, result, reason, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """.trimIndent()
        ).use { ps ->
            ps.setObject(1, event.facilityId)
            ps.setObject(2, event.reservationId)
            ps.setObject(3, event.userId)
            ps.setString(4, event.direction)
            ps.setString(5, event.method)
            ps.setString(6, event.result)
            ps.setString(7, event.reason)
            ps.setTimestamp(8, Timestamp.from(now))
            ps.executeUpdate()
        }
    }

    fun listByFacility(facilityId: UUID, limit: Int = 50): List<AccessEventDto> {
        dataSource.connection.use { conn ->
            conn.prepareStatement(
                """
                SELECT e.id, e.facility_id, f.name AS facility_name, e.reservation_id, e.user_id,
                       u.first_name, u.last_name, u.email,
                       e.direction, e.method, e.result, e.reason, e.created_at
                FROM access_events e
                JOIN facilities f ON f.id = e.facility_id
                LEFT JOIN users u ON u.id = e.user_id
                WHERE e.facility_id = ?
                ORDER BY e.created_at DESC
                LIMIT ?
                """.trimIndent()
            ).use { ps ->
                ps.setObject(1, facilityId)
                ps.setInt(2, limit)
                ps.executeQuery().use { rs ->
                    val out = mutableListOf<AccessEventDto>()
                    while (rs.next()) out.add(mapRow(rs))
                    return out
                }
            }
        }
    }

    fun listByUser(userId: UUID, limit: Int = 50): List<AccessEventDto> {
        dataSource.connection.use { conn ->
            conn.prepareStatement(
                """
                SELECT e.id, e.facility_id, f.name AS facility_name, e.reservation_id, e.user_id,
                       u.first_name, u.last_name, u.email,
                       e.direction, e.method, e.result, e.reason, e.created_at
                FROM access_events e
                JOIN facilities f ON f.id = e.facility_id
                LEFT JOIN users u ON u.id = e.user_id
                WHERE e.user_id = ?
                ORDER BY e.created_at DESC
                LIMIT ?
                """.trimIndent()
            ).use { ps ->
                ps.setObject(1, userId)
                ps.setInt(2, limit)
                ps.executeQuery().use { rs ->
                    val out = mutableListOf<AccessEventDto>()
                    while (rs.next()) out.add(mapRow(rs))
                    return out
                }
            }
        }
    }

    private fun mapRow(rs: ResultSet): AccessEventDto {
        return AccessEventDto(
            id = rs.getObject("id", UUID::class.java).toString(),
            facilityId = rs.getObject("facility_id", UUID::class.java).toString(),
            facilityName = rs.getString("facility_name"),
            reservationId = rs.getObject("reservation_id", UUID::class.java)?.toString(),
            userId = rs.getObject("user_id", UUID::class.java)?.toString(),
            userFirstName = rs.getString("first_name"),
            userLastName = rs.getString("last_name"),
            userEmail = rs.getString("email"),
            direction = rs.getString("direction"),
            method = rs.getString("method"),
            result = rs.getString("result"),
            reason = rs.getString("reason"),
            createdAt = rs.getTimestamp("created_at").toInstant().toString()
        )
    }
}
