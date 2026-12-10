package pl.pogodzinach.users

import java.sql.ResultSet
import java.util.UUID
import javax.sql.DataSource

class SchoolMembershipRepository(private val dataSource: DataSource) {

    fun create(schoolId: UUID, userId: UUID, role: String): SchoolMembership {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement(
                "INSERT INTO school_memberships (school_id, user_id, role) VALUES (?, ?, ?) " +
                    "RETURNING id, school_id, user_id, role, created_at"
            )
            ps.setObject(1, schoolId)
            ps.setObject(2, userId)
            ps.setString(3, role)
            val rs = ps.executeQuery()
            if (rs.next()) return mapRow(rs)
            throw IllegalStateException("Nie udało się utworzyć członkostwa w placówce")
        } finally {
            conn.close()
        }
    }

    fun findByUserId(userId: UUID): SchoolMembership? {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement(
                "SELECT id, school_id, user_id, role, created_at FROM school_memberships WHERE user_id = ? LIMIT 1"
            )
            ps.setObject(1, userId)
            val rs = ps.executeQuery()
            return if (rs.next()) mapRow(rs) else null
        } finally {
            conn.close()
        }
    }

    private fun mapRow(rs: ResultSet): SchoolMembership {
        return SchoolMembership(
            id = rs.getObject("id", UUID::class.java),
            schoolId = rs.getObject("school_id", UUID::class.java),
            userId = rs.getObject("user_id", UUID::class.java),
            role = rs.getString("role"),
            createdAt = rs.getTimestamp("created_at")?.toInstant()
        )
    }
}
