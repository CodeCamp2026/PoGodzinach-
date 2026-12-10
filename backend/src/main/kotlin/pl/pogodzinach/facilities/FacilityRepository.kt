package pl.pogodzinach.facilities

import java.sql.ResultSet
import java.util.UUID
import javax.sql.DataSource

class FacilityRepository(private val dataSource: DataSource) {

    private val columns =
        "id, school_id, name, type, description, address, latitude, longitude, capacity, is_active, created_at, updated_at"

    fun findAll(): List<Facility> {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement("SELECT $columns FROM facilities ORDER BY created_at")
            val rs = ps.executeQuery()
            val result = mutableListOf<Facility>()
            while (rs.next()) result.add(mapRow(rs))
            return result
        } finally {
            conn.close()
        }
    }

    fun findBySchoolId(schoolId: UUID): List<Facility> {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement("SELECT $columns FROM facilities WHERE school_id = ? ORDER BY created_at")
            ps.setObject(1, schoolId)
            val rs = ps.executeQuery()
            val result = mutableListOf<Facility>()
            while (rs.next()) result.add(mapRow(rs))
            return result
        } finally {
            conn.close()
        }
    }

    fun findById(id: UUID): Facility? {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement("SELECT $columns FROM facilities WHERE id = ?")
            ps.setObject(1, id)
            val rs = ps.executeQuery()
            return if (rs.next()) mapRow(rs) else null
        } finally {
            conn.close()
        }
    }

    fun create(facility: Facility): Facility {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement(
                "INSERT INTO facilities (school_id, name, type, description, address, latitude, longitude, capacity, is_active) " +
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING $columns"
            )
            ps.setObject(1, facility.schoolId)
            ps.setString(2, facility.name)
            ps.setString(3, facility.type)
            ps.setString(4, facility.description)
            ps.setString(5, facility.address)
            setNullableDouble(ps, 6, facility.latitude)
            setNullableDouble(ps, 7, facility.longitude)
            setNullableInt(ps, 8, facility.capacity)
            ps.setBoolean(9, facility.isActive)
            val rs = ps.executeQuery()
            if (rs.next()) return mapRow(rs)
            throw IllegalStateException("Nie udało się utworzyć obiektu")
        } finally {
            conn.close()
        }
    }

    fun update(facility: Facility): Facility {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement(
                "UPDATE facilities SET name = ?, type = ?, description = ?, address = ?, latitude = ?, longitude = ?, " +
                    "capacity = ?, is_active = ?, updated_at = NOW() WHERE id = ? RETURNING $columns"
            )
            ps.setString(1, facility.name)
            ps.setString(2, facility.type)
            ps.setString(3, facility.description)
            ps.setString(4, facility.address)
            setNullableDouble(ps, 5, facility.latitude)
            setNullableDouble(ps, 6, facility.longitude)
            setNullableInt(ps, 7, facility.capacity)
            ps.setBoolean(8, facility.isActive)
            ps.setObject(9, facility.id)
            val rs = ps.executeQuery()
            if (rs.next()) return mapRow(rs)
            throw NoSuchElementException("Nie znaleziono obiektu")
        } finally {
            conn.close()
        }
    }

    private fun setNullableDouble(ps: java.sql.PreparedStatement, index: Int, value: Double?) {
        if (value != null) ps.setDouble(index, value) else ps.setNull(index, java.sql.Types.DOUBLE)
    }

    private fun setNullableInt(ps: java.sql.PreparedStatement, index: Int, value: Int?) {
        if (value != null) ps.setInt(index, value) else ps.setNull(index, java.sql.Types.INTEGER)
    }

    private fun mapRow(rs: ResultSet): Facility {
        return Facility(
            id = rs.getObject("id", UUID::class.java),
            schoolId = rs.getObject("school_id", UUID::class.java),
            name = rs.getString("name"),
            type = rs.getString("type"),
            description = rs.getString("description"),
            address = rs.getString("address"),
            latitude = rs.getObject("latitude") as? Double,
            longitude = rs.getObject("longitude") as? Double,
            capacity = (rs.getObject("capacity") as? Number)?.toInt(),
            isActive = rs.getBoolean("is_active"),
            createdAt = rs.getTimestamp("created_at")?.toInstant(),
            updatedAt = rs.getTimestamp("updated_at")?.toInstant()
        )
    }
}
