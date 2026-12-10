package pl.pogodzinach.schools

import java.sql.ResultSet
import java.time.Instant
import java.util.UUID
import javax.sql.DataSource

class SchoolRepository(private val dataSource: DataSource) {

    private val columns =
        "id, name, address, latitude, longitude, activation_token_hash, activation_token_expires_at, created_at, updated_at"

    fun findAll(): List<School> {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement("SELECT $columns FROM schools ORDER BY created_at")
            val rs = ps.executeQuery()
            val result = mutableListOf<School>()
            while (rs.next()) result.add(mapRow(rs))
            return result
        } finally {
            conn.close()
        }
    }

    fun findById(id: UUID): School? {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement("SELECT $columns FROM schools WHERE id = ?")
            ps.setObject(1, id)
            val rs = ps.executeQuery()
            return if (rs.next()) mapRow(rs) else null
        } finally {
            conn.close()
        }
    }

    fun create(school: School): School {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement(
                "INSERT INTO schools (name, address, latitude, longitude) VALUES (?, ?, ?, ?) RETURNING $columns"
            )
            ps.setString(1, school.name)
            ps.setString(2, school.address)
            setNullableDouble(ps, 3, school.latitude)
            setNullableDouble(ps, 4, school.longitude)
            val rs = ps.executeQuery()
            if (rs.next()) return mapRow(rs)
            throw IllegalStateException("Nie udało się utworzyć placówki")
        } finally {
            conn.close()
        }
    }

    fun update(school: School): School {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement(
                "UPDATE schools SET name = ?, address = ?, latitude = ?, longitude = ?, updated_at = NOW() " +
                    "WHERE id = ? RETURNING $columns"
            )
            ps.setString(1, school.name)
            ps.setString(2, school.address)
            setNullableDouble(ps, 3, school.latitude)
            setNullableDouble(ps, 4, school.longitude)
            ps.setObject(5, school.id)
            val rs = ps.executeQuery()
            if (rs.next()) return mapRow(rs)
            throw NoSuchElementException("Nie znaleziono placówki")
        } finally {
            conn.close()
        }
    }

    fun setActivationToken(schoolId: UUID, tokenHash: String, expiresAt: Instant): School? {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement(
                "UPDATE schools SET activation_token_hash = ?, activation_token_expires_at = ?, updated_at = NOW() " +
                    "WHERE id = ? RETURNING $columns"
            )
            ps.setString(1, tokenHash)
            ps.setTimestamp(2, java.sql.Timestamp.from(expiresAt))
            ps.setObject(3, schoolId)
            val rs = ps.executeQuery()
            return if (rs.next()) mapRow(rs) else null
        } finally {
            conn.close()
        }
    }

    fun findByActivationTokenHash(tokenHash: String): School? {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement("SELECT $columns FROM schools WHERE activation_token_hash = ?")
            ps.setString(1, tokenHash)
            val rs = ps.executeQuery()
            return if (rs.next()) mapRow(rs) else null
        } finally {
            conn.close()
        }
    }

    /**
     * Atomowo zużywa token aktywacyjny. Zwraca id placówki tylko wtedy, gdy token
     * istnieje i nie wygasł. Dzięki temu równoczesne żądania nie aktywują konta dwa razy.
     */
    fun claimActivationToken(tokenHash: String, now: Instant): UUID? {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement(
                "UPDATE schools SET activation_token_hash = NULL, activation_token_expires_at = NULL, updated_at = NOW() " +
                    "WHERE activation_token_hash = ? AND activation_token_expires_at > ? RETURNING id"
            )
            ps.setString(1, tokenHash)
            ps.setTimestamp(2, java.sql.Timestamp.from(now))
            val rs = ps.executeQuery()
            return if (rs.next()) rs.getObject("id", UUID::class.java) else null
        } finally {
            conn.close()
        }
    }

    private fun setNullableDouble(ps: java.sql.PreparedStatement, index: Int, value: Double?) {
        if (value != null) ps.setDouble(index, value) else ps.setNull(index, java.sql.Types.DOUBLE)
    }

    private fun mapRow(rs: ResultSet): School {
        return School(
            id = rs.getObject("id", UUID::class.java),
            name = rs.getString("name"),
            address = rs.getString("address"),
            latitude = rs.getObject("latitude") as? Double,
            longitude = rs.getObject("longitude") as? Double,
            activationTokenHash = rs.getString("activation_token_hash"),
            activationTokenExpiresAt = rs.getTimestamp("activation_token_expires_at")?.toInstant(),
            createdAt = rs.getTimestamp("created_at")?.toInstant(),
            updatedAt = rs.getTimestamp("updated_at")?.toInstant()
        )
    }
}
