package pl.pogodzinach.series

import java.sql.Connection
import java.sql.ResultSet
import java.util.UUID
import javax.sql.DataSource

class CompanyRepository(private val dataSource: DataSource) {

    fun create(input: CompanyInput): Company {
        dataSource.connection.use { conn ->
            return create(conn, input)
        }
    }

    fun create(conn: Connection, input: CompanyInput): Company {
        val ps = conn.prepareStatement(
            """
            INSERT INTO companies (name, contact_name, contact_email, contact_phone, notes)
            VALUES (?, ?, ?, ?, ?)
            RETURNING id, name, contact_name, contact_email, contact_phone, notes, created_at
            """.trimIndent()
        )
        ps.setString(1, input.name)
        ps.setString(2, input.contactName)
        ps.setString(3, input.contactEmail)
        ps.setString(4, input.contactPhone)
        ps.setString(5, input.notes)
        val rs = ps.executeQuery()
        rs.next()
        return mapRow(rs)
    }

    fun findById(id: UUID): Company? {
        dataSource.connection.use { conn ->
            val ps = conn.prepareStatement(
                "SELECT id, name, contact_name, contact_email, contact_phone, notes, created_at FROM companies WHERE id = ?"
            )
            ps.setObject(1, id)
            val rs = ps.executeQuery()
            return if (rs.next()) mapRow(rs) else null
        }
    }

    fun list(): List<Company> {
        dataSource.connection.use { conn ->
            val ps = conn.prepareStatement(
                "SELECT id, name, contact_name, contact_email, contact_phone, notes, created_at FROM companies ORDER BY created_at DESC"
            )
            val rs = ps.executeQuery()
            val out = mutableListOf<Company>()
            while (rs.next()) out.add(mapRow(rs))
            return out
        }
    }

    private fun mapRow(rs: ResultSet): Company = Company(
        id = rs.getObject("id", UUID::class.java).toString(),
        name = rs.getString("name"),
        contactName = rs.getString("contact_name"),
        contactEmail = rs.getString("contact_email"),
        contactPhone = rs.getString("contact_phone"),
        notes = rs.getString("notes"),
        createdAt = rs.getTimestamp("created_at")?.toInstant()?.toString(),
    )
}
