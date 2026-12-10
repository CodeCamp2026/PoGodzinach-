package pl.pogodzinach.facilities

import java.sql.ResultSet
import java.util.UUID
import javax.sql.DataSource

data class FacilityWithSchool(
    val id: UUID,
    val schoolId: UUID,
    val schoolName: String,
    val name: String,
    val type: String,
    val description: String?,
    val address: String?,
    val latitude: Double?,
    val longitude: Double?,
    val capacity: Int?,
    val isActive: Boolean
)

/**
 * B-025 (korekta kontraktu mobilki): publiczny katalog aktywnych obiektów,
 * opcjonalnie filtrowany po placówce, z nazwą placówki.
 */
class FacilityCatalogRepository(private val dataSource: DataSource) {

    fun findActive(schoolId: UUID?): List<FacilityWithSchool> {
        val sql = buildString {
            append(
                "SELECT f.id, f.school_id, s.name AS school_name, f.name, f.type, f.description, f.address, " +
                    "f.latitude, f.longitude, f.capacity, f.is_active " +
                    "FROM facilities f JOIN schools s ON s.id = f.school_id WHERE f.is_active = TRUE "
            )
            if (schoolId != null) append("AND f.school_id = ? ")
            append("ORDER BY s.name, f.name")
        }
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement(sql)
            if (schoolId != null) ps.setObject(1, schoolId)
            val rs = ps.executeQuery()
            val result = mutableListOf<FacilityWithSchool>()
            while (rs.next()) result.add(mapRow(rs))
            return result
        } finally {
            conn.close()
        }
    }

    private fun mapRow(rs: ResultSet): FacilityWithSchool {
        return FacilityWithSchool(
            id = rs.getObject("id", UUID::class.java),
            schoolId = rs.getObject("school_id", UUID::class.java),
            schoolName = rs.getString("school_name"),
            name = rs.getString("name"),
            type = rs.getString("type"),
            description = rs.getString("description"),
            address = rs.getString("address"),
            latitude = rs.getObject("latitude") as? Double,
            longitude = rs.getObject("longitude") as? Double,
            capacity = (rs.getObject("capacity") as? Number)?.toInt(),
            isActive = rs.getBoolean("is_active")
        )
    }
}
