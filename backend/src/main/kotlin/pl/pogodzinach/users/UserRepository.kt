package pl.pogodzinach.users

import javax.sql.DataSource
import java.util.UUID

class UserRepository(private val dataSource: javax.sql.DataSource) {

    fun findByEmail(email: String): User? {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement("SELECT id, email, password_hash, first_name, last_name, system_role, created_at, updated_at FROM users WHERE email = ?")
            ps.setString(1, email)
            val rs = ps.executeQuery()
            return if (rs.next()) mapRow(rs) else null
        } finally {
            conn.close()
        }
    }

    fun findById(id: UUID): User? {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement("SELECT id, email, password_hash, first_name, last_name, system_role, created_at, updated_at FROM users WHERE id = ?")
            ps.setObject(1, id)
            val rs = ps.executeQuery()
            return if (rs.next()) mapRow(rs) else null
        } finally {
            conn.close()
        }
    }

    fun create(user: User): User {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement(
                "INSERT INTO users (email, password_hash, first_name, last_name, system_role) VALUES (?, ?, ?, ?, ?) RETURNING id, email, password_hash, first_name, last_name, system_role, created_at, updated_at",
                java.sql.Statement.RETURN_GENERATED_KEYS
            )
            ps.setString(1, user.email)
            ps.setString(2, user.passwordHash)
            ps.setString(3, user.firstName)
            ps.setString(4, user.lastName)
            ps.setString(5, user.systemRole)
            val rs = ps.executeQuery()
            if (rs.next()) return mapRow(rs)
            throw RuntimeException("Failed to create user")
        } finally {
            conn.close()
        }
    }

    private fun mapRow(rs: java.sql.ResultSet): User {
        return User(
            id = rs.getObject("id", UUID::class.java),
            email = rs.getString("email"),
            passwordHash = rs.getString("password_hash"),
            firstName = rs.getString("first_name"),
            lastName = rs.getString("last_name"),
            systemRole = rs.getString("system_role"),
            createdAt = rs.getTimestamp("created_at")?.toInstant(),
            updatedAt = rs.getTimestamp("updated_at")?.toInstant()
        )
    }
}
