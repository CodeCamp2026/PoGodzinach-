package pl.pogodzinach.schools

import java.sql.ResultSet
import java.util.UUID
import javax.sql.DataSource

class SchoolMembershipRepository(private val dataSource: DataSource) {

    private val columns = "id, school_id, user_id, role, created_at"

    fun findById(id: UUID): SchoolMembership? {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement("SELECT $columns FROM school_memberships WHERE id = ?")
            ps.setObject(1, id)
            val rs = ps.executeQuery()
            return if (rs.next()) mapRow(rs) else null
        } finally {
            conn.close()
        }
    }

    fun findBySchoolId(schoolId: UUID): List<SchoolMembership> {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement("SELECT $columns FROM school_memberships WHERE school_id = ? ORDER BY created_at")
            ps.setObject(1, schoolId)
            val rs = ps.executeQuery()
            val result = mutableListOf<SchoolMembership>()
            while (rs.next()) result.add(mapRow(rs))
            return result
        } finally {
            conn.close()
        }
    }

    /**
     * Członkowie placówki wraz z danymi konta (do listy operatorów w panelu).
     */
    fun findMembersWithUsers(schoolId: UUID): List<SchoolMemberWithUser> {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement(
                "SELECT m.id, m.school_id, m.user_id, m.role, u.email, u.first_name, u.last_name " +
                    "FROM school_memberships m JOIN users u ON u.id = m.user_id " +
                    "WHERE m.school_id = ? ORDER BY m.created_at"
            )
            ps.setObject(1, schoolId)
            val rs = ps.executeQuery()
            val result = mutableListOf<SchoolMemberWithUser>()
            while (rs.next()) {
                result.add(
                    SchoolMemberWithUser(
                        id = rs.getObject("id", UUID::class.java),
                        schoolId = rs.getObject("school_id", UUID::class.java),
                        userId = rs.getObject("user_id", UUID::class.java),
                        email = rs.getString("email"),
                        firstName = rs.getString("first_name"),
                        lastName = rs.getString("last_name"),
                        role = rs.getString("role")
                    )
                )
            }
            return result
        } finally {
            conn.close()
        }
    }

    fun findBySchoolAndUser(schoolId: UUID, userId: UUID): SchoolMembership? {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement("SELECT $columns FROM school_memberships WHERE school_id = ? AND user_id = ?")
            ps.setObject(1, schoolId)
            ps.setObject(2, userId)
            val rs = ps.executeQuery()
            return if (rs.next()) mapRow(rs) else null
        } finally {
            conn.close()
        }
    }

    fun findByUserId(userId: UUID): List<SchoolMembership> {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement("SELECT $columns FROM school_memberships WHERE user_id = ? ORDER BY created_at")
            ps.setObject(1, userId)
            val rs = ps.executeQuery()
            val result = mutableListOf<SchoolMembership>()
            while (rs.next()) result.add(mapRow(rs))
            return result
        } finally {
            conn.close()
        }
    }

    /**
     * Dodaje członkostwo. Opcjonalnie aktualizuje rolę systemową użytkownika
     * w tej samej transakcji (np. USER -> SCHOOL_OPERATOR przy nadaniu dostępu operatora).
     */
    fun create(membership: SchoolMembership, newSystemRole: String? = null): SchoolMembership {
        val conn = dataSource.connection
        try {
            conn.autoCommit = false
            try {
                val ps = conn.prepareStatement(
                    "INSERT INTO school_memberships (school_id, user_id, role) VALUES (?, ?, ?) RETURNING $columns"
                )
                ps.setObject(1, membership.schoolId)
                ps.setObject(2, membership.userId)
                ps.setString(3, membership.role)
                val rs = ps.executeQuery()
                val created = if (rs.next()) mapRow(rs) else {
                    throw IllegalStateException("Nie udało się dodać członka placówki")
                }
                if (newSystemRole != null) {
                    conn.prepareStatement("UPDATE users SET system_role = ?, updated_at = NOW() WHERE id = ?").use { up ->
                        up.setString(1, newSystemRole)
                        up.setObject(2, membership.userId)
                        up.executeUpdate()
                    }
                }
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

    /**
     * Usuwa członkostwo. Gdy [revertSystemRoleTo] jest ustawione, a użytkownik
     * nie należy już do żadnej placówki, przywraca jego rolę systemową.
     */
    fun deleteBySchoolAndUser(schoolId: UUID, userId: UUID, revertSystemRoleTo: String? = null): Boolean {
        val conn = dataSource.connection
        try {
            conn.autoCommit = false
            try {
                val ps = conn.prepareStatement("DELETE FROM school_memberships WHERE school_id = ? AND user_id = ?")
                ps.setObject(1, schoolId)
                ps.setObject(2, userId)
                val deleted = ps.executeUpdate() > 0

                if (deleted && revertSystemRoleTo != null) {
                    val countPs = conn.prepareStatement("SELECT COUNT(*) FROM school_memberships WHERE user_id = ?")
                    countPs.setObject(1, userId)
                    val rs = countPs.executeQuery()
                    val remaining = if (rs.next()) rs.getLong(1) else 0L
                    if (remaining == 0L) {
                        conn.prepareStatement(
                            "UPDATE users SET system_role = ?, updated_at = NOW() WHERE id = ? AND system_role = ?"
                        ).use { up ->
                            up.setString(1, revertSystemRoleTo)
                            up.setObject(2, userId)
                            up.setString(3, "SCHOOL_OPERATOR")
                            up.executeUpdate()
                        }
                    }
                }
                conn.commit()
                return deleted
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
