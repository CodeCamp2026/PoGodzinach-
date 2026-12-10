package pl.pogodzinach.access

import java.sql.ResultSet
import java.sql.Timestamp
import java.time.Instant
import java.util.UUID
import javax.sql.DataSource

data class ReservationAccessContext(
    val reservationId: UUID,
    val facilityId: UUID,
    val facilityName: String,
    val userId: UUID?,
    val status: String,
    val startsAt: Instant,
    val endsAt: Instant
)

class AccessTokenRepository(private val dataSource: DataSource) {

    fun create(token: AccessToken): AccessToken {
        dataSource.connection.use { conn ->
            val ps = conn.prepareStatement(
                """
                INSERT INTO access_tokens (reservation_id, user_id, token_hash, valid_from, valid_until)
                VALUES (?, ?, ?, ?, ?)
                RETURNING id, reservation_id, user_id, token_hash, valid_from, valid_until, revoked_at, created_at
                """.trimIndent()
            )
            ps.setObject(1, token.reservationId)
            ps.setObject(2, token.userId)
            ps.setString(3, token.tokenHash)
            ps.setTimestamp(4, Timestamp.from(token.validFrom))
            ps.setTimestamp(5, Timestamp.from(token.validUntil))
            val rs = ps.executeQuery()
            if (rs.next()) return mapRow(rs)
            throw RuntimeException("Failed to create access token")
        }
    }

    fun findByTokenHash(tokenHash: String): AccessToken? {
        dataSource.connection.use { conn ->
            val ps = conn.prepareStatement(
                """
                SELECT id, reservation_id, user_id, token_hash, valid_from, valid_until, revoked_at, created_at
                FROM access_tokens
                WHERE token_hash = ?
                """.trimIndent()
            )
            ps.setString(1, tokenHash)
            val rs = ps.executeQuery()
            return if (rs.next()) mapRow(rs) else null
        }
    }

    fun findByUserId(userId: UUID): List<AccessToken> {
        dataSource.connection.use { conn ->
            val ps = conn.prepareStatement(
                """
                SELECT id, reservation_id, user_id, token_hash, valid_from, valid_until, revoked_at, created_at
                FROM access_tokens
                WHERE user_id = ?
                ORDER BY created_at DESC
                """.trimIndent()
            )
            ps.setObject(1, userId)
            val rs = ps.executeQuery()
            val out = mutableListOf<AccessToken>()
            while (rs.next()) out.add(mapRow(rs))
            return out
        }
    }

    /** B-053: unieważnia aktywne tokeny dla anulowanej rezerwacji. Idempotentne. */
    fun revokeActiveByReservationId(reservationId: UUID, revokedAt: Instant = Instant.now()): Int {
        dataSource.connection.use { conn ->
            val ps = conn.prepareStatement(
                """
                UPDATE access_tokens
                SET revoked_at = ?
                WHERE reservation_id = ? AND revoked_at IS NULL
                """.trimIndent()
            )
            ps.setTimestamp(1, Timestamp.from(revokedAt))
            ps.setObject(2, reservationId)
            return ps.executeUpdate()
        }
    }

    /**
     * Pobiera kontekst rezerwacji potrzebny do wydania/weryfikacji tokenu.
     * Zakłada istnienie tabel reservations i facilities (z wcześniejszych modułów).
     */
    fun findReservationContext(reservationId: UUID): ReservationAccessContext? {
        dataSource.connection.use { conn ->
            val ps = conn.prepareStatement(
                """
                SELECT r.id AS reservation_id,
                       r.facility_id,
                       f.name AS facility_name,
                       r.user_id,
                       r.status,
                       r.starts_at,
                       r.ends_at
                FROM reservations r
                JOIN facilities f ON f.id = r.facility_id
                WHERE r.id = ?
                """.trimIndent()
            )
            ps.setObject(1, reservationId)
            val rs = ps.executeQuery()
            return if (rs.next()) {
                ReservationAccessContext(
                    reservationId = rs.getObject("reservation_id", UUID::class.java),
                    facilityId = rs.getObject("facility_id", UUID::class.java),
                    facilityName = rs.getString("facility_name"),
                    userId = rs.getObject("user_id", UUID::class.java),
                    status = rs.getString("status"),
                    startsAt = rs.getTimestamp("starts_at").toInstant(),
                    endsAt = rs.getTimestamp("ends_at").toInstant()
                )
            } else null
        }
    }

    private fun mapRow(rs: ResultSet): AccessToken {
        return AccessToken(
            id = rs.getObject("id", UUID::class.java),
            reservationId = rs.getObject("reservation_id", UUID::class.java),
            userId = rs.getObject("user_id", UUID::class.java),
            tokenHash = rs.getString("token_hash"),
            validFrom = rs.getTimestamp("valid_from").toInstant(),
            validUntil = rs.getTimestamp("valid_until").toInstant(),
            revokedAt = rs.getTimestamp("revoked_at")?.toInstant(),
            createdAt = rs.getTimestamp("created_at")?.toInstant()
        )
    }
}
