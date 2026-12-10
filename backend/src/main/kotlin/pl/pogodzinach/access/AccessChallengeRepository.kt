package pl.pogodzinach.access

import java.sql.ResultSet
import java.sql.Timestamp
import java.time.Duration
import java.time.Instant
import java.util.UUID
import javax.sql.DataSource

class AccessChallengeRepository(private val dataSource: DataSource) {

    fun deleteExpired(): Int {
        dataSource.connection.use { conn ->
            conn.prepareStatement("DELETE FROM access_challenges WHERE expires_at < NOW() - INTERVAL '5 minutes'").use {
                return it.executeUpdate()
            }
        }
    }

    fun create(challenge: AccessChallenge): AccessChallenge {
        dataSource.connection.use { conn ->
            conn.prepareStatement("DELETE FROM access_challenges WHERE expires_at < NOW() - INTERVAL '5 minutes'").use {
                it.executeUpdate()
            }
            conn.prepareStatement(
                """
                INSERT INTO access_challenges (code_hash, facility_id, direction, created_by, expires_at)
                VALUES (?, ?, ?, ?, ?)
                RETURNING id, code_hash, facility_id, direction, created_by, created_at, expires_at,
                          consumed_at, status, reason
                """.trimIndent()
            ).use { ps ->
                ps.setString(1, challenge.codeHash)
                ps.setObject(2, challenge.facilityId)
                ps.setString(3, challenge.direction)
                ps.setObject(4, challenge.createdBy)
                ps.setTimestamp(5, Timestamp.from(challenge.expiresAt))
                ps.executeQuery().use { rs ->
                    check(rs.next()) { "Nie udało się utworzyć challenge dostępu" }
                    return mapRow(rs)
                }
            }
        }
    }

    fun findById(id: UUID, createdBy: UUID, now: Instant): AccessChallenge? {
        dataSource.connection.use { conn ->
            conn.prepareStatement(
                """
                SELECT id, code_hash, facility_id, direction, created_by, created_at, expires_at,
                       consumed_at, status, reason
                FROM access_challenges WHERE id = ? AND created_by = ?
                """.trimIndent()
            ).use { ps ->
                ps.setObject(1, id)
                ps.setObject(2, createdBy)
                ps.executeQuery().use { rs ->
                    if (!rs.next()) return null
                    val challenge = mapRow(rs)
                    if (challenge.status == AccessChallenge.PENDING && !now.isBefore(challenge.expiresAt)) {
                        return challenge.copy(status = AccessChallenge.EXPIRED)
                    }
                    return challenge
                }
            }
        }
    }

    fun submit(
        codeHash: String,
        credentialHash: String,
        requesterUserId: UUID,
        now: Instant,
        accessBuffer: Duration
    ): ChallengeSubmissionResult {
        dataSource.connection.use { conn ->
            conn.autoCommit = false
            try {
                val challenge = conn.prepareStatement(
                    """
                    SELECT id, code_hash, facility_id, direction, created_by, created_at, expires_at,
                           consumed_at, status, reason
                    FROM access_challenges WHERE code_hash = ? FOR UPDATE
                    """.trimIndent()
                ).use { ps ->
                    ps.setString(1, codeHash)
                    ps.executeQuery().use { rs -> if (rs.next()) mapRow(rs) else null }
                } ?: run {
                    conn.rollback()
                    return ChallengeSubmissionResult.Invalid
                }

                if (challenge.status != AccessChallenge.PENDING) {
                    conn.commit()
                    return if (challenge.status == AccessChallenge.EXPIRED) {
                        ChallengeSubmissionResult.Expired
                    } else ChallengeSubmissionResult.Used
                }
                if (!now.isBefore(challenge.expiresAt)) {
                    conn.prepareStatement("UPDATE access_challenges SET status = 'EXPIRED', consumed_at = ? WHERE id = ?").use { ps ->
                        ps.setTimestamp(1, Timestamp.from(now))
                        ps.setObject(2, challenge.id)
                        ps.executeUpdate()
                    }
                    conn.commit()
                    return ChallengeSubmissionResult.Expired
                }

                val token = conn.prepareStatement(
                    """
                    SELECT id, reservation_id, user_id, token_hash, valid_from, valid_until,
                           revoked_at, entry_used_at, exit_used_at, created_at
                    FROM access_tokens WHERE token_hash = ? FOR UPDATE
                    """.trimIndent()
                ).use { ps ->
                    ps.setString(1, credentialHash)
                    ps.executeQuery().use { rs -> if (rs.next()) mapToken(rs) else null }
                }
                val context = token?.let { findReservationContext(conn, it.reservationId) }
                val decision = evaluateChallengeCredential(
                    token = token,
                    context = context,
                    requesterUserId = requesterUserId,
                    facilityId = challenge.facilityId,
                    direction = challenge.direction,
                    now = now,
                    accessBuffer = accessBuffer
                )

                if (decision.granted && token?.id != null) {
                    val column = if (challenge.direction == "ENTRY") "entry_used_at" else "exit_used_at"
                    val previousCondition = if (challenge.direction == "ENTRY") "entry_used_at IS NULL AND exit_used_at IS NULL" else "entry_used_at IS NOT NULL AND exit_used_at IS NULL"
                    conn.prepareStatement("UPDATE access_tokens SET $column = ? WHERE id = ? AND $previousCondition").use { ps ->
                        ps.setTimestamp(1, Timestamp.from(now))
                        ps.setObject(2, token.id)
                        if (ps.executeUpdate() != 1) throw IllegalStateException("Nie udało się zużyć tokenu dostępu")
                    }
                    conn.prepareStatement(
                        """
                        INSERT INTO access_events (facility_id, reservation_id, user_id, direction, method, result, created_at)
                        VALUES (?, ?, ?, ?, 'QR', 'GRANTED', ?)
                        """.trimIndent()
                    ).use { ps ->
                        ps.setObject(1, challenge.facilityId)
                        ps.setObject(2, token.reservationId)
                        ps.setObject(3, requesterUserId)
                        ps.setString(4, challenge.direction)
                        ps.setTimestamp(5, Timestamp.from(now))
                        ps.executeUpdate()
                    }
                }

                val status = if (decision.granted) AccessChallenge.GRANTED else AccessChallenge.DENIED
                conn.prepareStatement(
                    """
                    UPDATE access_challenges
                    SET status = ?, reason = ?, consumed_at = ?
                    WHERE id = ? AND status = 'PENDING'
                    """.trimIndent()
                ).use { ps ->
                    ps.setString(1, status)
                    ps.setString(2, decision.reason)
                    ps.setTimestamp(3, Timestamp.from(now))
                    ps.setObject(4, challenge.id)
                    if (ps.executeUpdate() != 1) throw IllegalStateException("Challenge został już wykorzystany")
                }
                conn.commit()

                val response = if (decision.granted) {
                    CheckInResponse(
                        granted = true,
                        result = "ACCESS_GRANTED",
                        reservationId = token?.reservationId?.toString(),
                        facilityName = decision.context?.facilityName,
                        validUntil = token?.validUntil?.toString()
                    )
                } else {
                    CheckInResponse(granted = false, result = "ACCESS_DENIED", reason = decision.reason)
                }
                return ChallengeSubmissionResult.Completed(response)
            } catch (e: Exception) {
                conn.rollback()
                throw e
            } finally {
                conn.autoCommit = true
            }
        }
    }

    private fun findReservationContext(conn: java.sql.Connection, reservationId: UUID): ReservationAccessContext? {
        conn.prepareStatement(
            """
            SELECT r.id AS reservation_id, r.facility_id, f.name AS facility_name, r.user_id,
                   r.status, r.starts_at, r.ends_at
            FROM reservations r JOIN facilities f ON f.id = r.facility_id WHERE r.id = ? FOR UPDATE OF r
            """.trimIndent()
        ).use { ps ->
            ps.setObject(1, reservationId)
            ps.executeQuery().use { rs ->
                if (!rs.next()) return null
                return ReservationAccessContext(
                    reservationId = rs.getObject("reservation_id", UUID::class.java),
                    facilityId = rs.getObject("facility_id", UUID::class.java),
                    facilityName = rs.getString("facility_name"),
                    userId = rs.getObject("user_id", UUID::class.java),
                    status = rs.getString("status"),
                    startsAt = rs.getTimestamp("starts_at").toInstant(),
                    endsAt = rs.getTimestamp("ends_at").toInstant()
                )
            }
        }
    }

    private fun mapRow(rs: ResultSet) = AccessChallenge(
        id = rs.getObject("id", UUID::class.java),
        codeHash = rs.getString("code_hash").trim(),
        facilityId = rs.getObject("facility_id", UUID::class.java),
        direction = rs.getString("direction"),
        createdBy = rs.getObject("created_by", UUID::class.java),
        createdAt = rs.getTimestamp("created_at")?.toInstant(),
        expiresAt = rs.getTimestamp("expires_at").toInstant(),
        consumedAt = rs.getTimestamp("consumed_at")?.toInstant(),
        status = rs.getString("status"),
        reason = rs.getString("reason")
    )

    private fun mapToken(rs: ResultSet) = AccessToken(
        id = rs.getObject("id", UUID::class.java),
        reservationId = rs.getObject("reservation_id", UUID::class.java),
        userId = rs.getObject("user_id", UUID::class.java),
        tokenHash = rs.getString("token_hash"),
        validFrom = rs.getTimestamp("valid_from").toInstant(),
        validUntil = rs.getTimestamp("valid_until").toInstant(),
        revokedAt = rs.getTimestamp("revoked_at")?.toInstant(),
        entryUsedAt = rs.getTimestamp("entry_used_at")?.toInstant(),
        exitUsedAt = rs.getTimestamp("exit_used_at")?.toInstant(),
        createdAt = rs.getTimestamp("created_at")?.toInstant()
    )
}
