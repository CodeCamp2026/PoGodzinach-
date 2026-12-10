package pl.pogodzinach.reservations

import java.sql.Connection
import java.sql.PreparedStatement
import java.sql.ResultSet
import java.sql.Types
import java.time.Instant
import java.time.OffsetDateTime
import java.time.ZoneOffset
import java.util.UUID
import javax.sql.DataSource

class ReservationRepository(private val dataSource: DataSource) {

    fun create(reservation: Reservation): Reservation {
        val conn = dataSource.connection
        try {
            conn.autoCommit = false
            try {
                lockFacility(conn, reservation.facilityId)
                ensureAvailable(conn, reservation.facilityId, reservation.startsAt, reservation.endsAt)
                ensureNoConflict(conn, reservation.facilityId, reservation.startsAt, reservation.endsAt)
                val saved = insert(conn, reservation)
                conn.commit()
                return saved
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

    /**
     * B-035: blokada doradcza PostgreSQL trzymana do końca transakcji. Serializuje
     * równoległe próby rezerwacji tego samego obiektu, dzięki czemu sprawdzenie
     * dostępności/kolizji i INSERT są jedną atomową operacją odporną na wyścig.
     * Dwa różne obiekty mogą być rezerwowane równolegle.
     */
    private fun lockFacility(conn: Connection, facilityId: UUID) {
        val lockKey = facilityId.mostSignificantBits xor facilityId.leastSignificantBits
        conn.prepareStatement("SELECT pg_advisory_xact_lock(?)").use { ps ->
            ps.setLong(1, lockKey)
            ps.execute()
        }
    }

    fun findById(id: UUID): Reservation? {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement(
                "SELECT $COLUMNS FROM reservations r " +
                    "LEFT JOIN facilities f ON f.id = r.facility_id WHERE r.id = ?"
            )
            ps.setObject(1, id)
            val rs = ps.executeQuery()
            return if (rs.next()) mapRow(rs) else null
        } finally {
            conn.close()
        }
    }

    fun findByUserId(userId: UUID): List<Reservation> {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement(
                "SELECT $COLUMNS FROM reservations r " +
                    "LEFT JOIN facilities f ON f.id = r.facility_id " +
                    "WHERE r.user_id = ? ORDER BY r.starts_at DESC"
            )
            ps.setObject(1, userId)
            val rs = ps.executeQuery()
            val result = mutableListOf<Reservation>()
            while (rs.next()) result += mapRow(rs)
            return result
        } finally {
            conn.close()
        }
    }

    /**
     * Lista rezerwacji obiektów placówki z opcjonalnym filtrem obiektu i zakresu czasu.
     * Zakres jest domknięty po [from, to) — zwracamy rezerwacje przecinające ten przedział.
     */
    fun findBySchoolId(
        schoolId: UUID,
        facilityId: UUID?,
        from: Instant?,
        to: Instant?
    ): List<ReservationWithPeople> {
        val conn = dataSource.connection
        try {
            val sql = StringBuilder(
                "SELECT $COLUMNS, " +
                    "NULLIF(TRIM(CONCAT(u.first_name, ' ', u.last_name)), '') AS owner_name, " +
                    "c.name AS company_name " +
                    "FROM reservations r " +
                    "JOIN facilities f ON f.id = r.facility_id " +
                    "LEFT JOIN users u ON u.id = r.user_id " +
                    "LEFT JOIN companies c ON c.id = r.company_id " +
                    "WHERE f.school_id = ?"
            )
            val params = mutableListOf<Any>()
            params.add(schoolId)
            if (facilityId != null) {
                sql.append(" AND r.facility_id = ?")
                params.add(facilityId)
            }
            if (from != null && to != null) {
                sql.append(" AND r.starts_at < ? AND r.ends_at > ?")
                params.add(to)
                params.add(from)
            }
            sql.append(" ORDER BY r.starts_at")
            val ps = conn.prepareStatement(sql.toString())
            params.forEachIndexed { index, value ->
                when (value) {
                    is Instant -> ps.setObject(index + 1, OffsetDateTime.ofInstant(value, ZoneOffset.UTC))
                    else -> ps.setObject(index + 1, value)
                }
            }
            val rs = ps.executeQuery()
            val result = mutableListOf<ReservationWithPeople>()
            while (rs.next()) {
                result.add(
                    ReservationWithPeople(
                        reservation = mapRow(rs),
                        ownerName = rs.getString("owner_name"),
                        companyName = rs.getString("company_name")
                    )
                )
            }
            return result
        } finally {
            conn.close()
        }
    }

    fun cancel(id: UUID): Reservation? {        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement(
                "WITH cancelled AS (" +
                    "UPDATE reservations SET status = 'CANCELLED', updated_at = NOW() " +
                    "WHERE id = ? RETURNING *) " +
                    "SELECT $COLUMNS FROM cancelled r " +
                    "LEFT JOIN facilities f ON f.id = r.facility_id"
            )
            ps.setObject(1, id)
            val rs = ps.executeQuery()
            return if (rs.next()) mapRow(rs) else null
        } finally {
            conn.close()
        }
    }

    /**
     * Dyrektor może zarządzać rezerwacjami tylko w obrębie swojej placówki.
     */
    fun isDirectorOfFacility(userId: UUID, facilityId: UUID): Boolean {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement(
                "SELECT 1 FROM facilities f " +
                    "JOIN school_memberships m ON m.school_id = f.school_id " +
                    "WHERE f.id = ? AND m.user_id = ? AND m.role = 'DIRECTOR' LIMIT 1"
            )
            ps.setObject(1, facilityId)
            ps.setObject(2, userId)
            val rs = ps.executeQuery()
            return rs.next()
        } finally {
            conn.close()
        }
    }

    /**
     * Rezerwacja musi mieścić się w przedziałach AVAILABLE i nie może przecinać
     * żadnego przedziału UNAVAILABLE. Brak slotu oznacza domyślnie niedostępność.
     */
    private fun ensureAvailable(conn: Connection, facilityId: UUID, startsAt: Instant, endsAt: Instant) {
        val ps = conn.prepareStatement(
            "SELECT status, starts_at, ends_at FROM availability_slots " +
                "WHERE facility_id = ? AND starts_at < ? AND ends_at > ?"
        )
        ps.setObject(1, facilityId)
        ps.setObject(2, OffsetDateTime.ofInstant(endsAt, ZoneOffset.UTC))
        ps.setObject(3, OffsetDateTime.ofInstant(startsAt, ZoneOffset.UTC))
        val rs = ps.executeQuery()
        val available = mutableListOf<Pair<Instant, Instant>>()
        while (rs.next()) {
            val status = rs.getString("status")
            val slotStart = rs.getTimestamp("starts_at").toInstant()
            val slotEnd = rs.getTimestamp("ends_at").toInstant()
            if (status == "UNAVAILABLE") {
                throw IllegalStateException("Wybrany termin jest niedostępny")
            }
            if (status == "AVAILABLE") available += slotStart to slotEnd
        }
        if (!AvailabilityCoverage.isFullyCovered(available, startsAt, endsAt)) {
            throw IllegalStateException("Wybrany termin nie jest dostępny")
        }
    }

    private fun ensureNoConflict(conn: Connection, facilityId: UUID, startsAt: Instant, endsAt: Instant) {
        val ps = conn.prepareStatement(
            "SELECT 1 FROM reservations " +
                "WHERE facility_id = ? AND status = 'CONFIRMED' AND starts_at < ? AND ends_at > ? LIMIT 1"
        )
        ps.setObject(1, facilityId)
        ps.setObject(2, OffsetDateTime.ofInstant(endsAt, ZoneOffset.UTC))
        ps.setObject(3, OffsetDateTime.ofInstant(startsAt, ZoneOffset.UTC))
        val rs = ps.executeQuery()
        if (rs.next()) {
            throw IllegalStateException("Termin jest już zarezerwowany")
        }
    }

    private fun insert(conn: Connection, reservation: Reservation): Reservation {
        val ps = conn.prepareStatement(
            "WITH inserted AS (INSERT INTO reservations " +
                "(facility_id, user_id, company_id, series_id, type, starts_at, ends_at, " +
                "participants_count, price, status, created_by) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *) " +
                "SELECT $COLUMNS FROM inserted r " +
                "LEFT JOIN facilities f ON f.id = r.facility_id"
        )
        ps.setUuid(1, reservation.facilityId)
        ps.setUuid(2, reservation.userId)
        ps.setUuid(3, reservation.companyId)
        ps.setUuid(4, reservation.seriesId)
        ps.setString(5, reservation.type.name)
        ps.setObject(6, OffsetDateTime.ofInstant(reservation.startsAt, ZoneOffset.UTC))
        ps.setObject(7, OffsetDateTime.ofInstant(reservation.endsAt, ZoneOffset.UTC))
        ps.setInt(8, reservation.participantsCount)
        ps.setBigDecimal(9, reservation.price)
        ps.setString(10, reservation.status.name)
        ps.setUuid(11, reservation.createdBy)
        val rs = ps.executeQuery()
        if (rs.next()) return mapRow(rs)
        throw IllegalStateException("Nie udało się utworzyć rezerwacji")
    }

    private fun PreparedStatement.setUuid(index: Int, value: UUID?) {
        if (value == null) setNull(index, Types.OTHER) else setObject(index, value)
    }

    private fun mapRow(rs: ResultSet): Reservation = Reservation(
        id = rs.getObject("id", UUID::class.java),
        facilityId = rs.getObject("facility_id", UUID::class.java),
        facilityName = rs.getString("facility_name"),
        userId = rs.getObject("user_id", UUID::class.java),
        companyId = rs.getObject("company_id", UUID::class.java),
        seriesId = rs.getObject("series_id", UUID::class.java),
        type = ReservationType.valueOf(rs.getString("type")),
        startsAt = rs.getTimestamp("starts_at").toInstant(),
        endsAt = rs.getTimestamp("ends_at").toInstant(),
        participantsCount = rs.getInt("participants_count"),
        price = rs.getBigDecimal("price"),
        status = ReservationStatus.valueOf(rs.getString("status")),
        createdBy = rs.getObject("created_by", UUID::class.java),
        createdAt = rs.getTimestamp("created_at")?.toInstant(),
        updatedAt = rs.getTimestamp("updated_at")?.toInstant()
    )

    private companion object {
        const val COLUMNS =
            "r.id, r.facility_id, r.user_id, r.company_id, r.series_id, r.type, r.starts_at, r.ends_at, " +
                "r.participants_count, r.price, r.status, r.created_by, r.created_at, r.updated_at, " +
                "f.name AS facility_name"
    }
}
