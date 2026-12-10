package pl.pogodzinach.availability

import java.sql.Timestamp
import java.time.Instant
import java.util.UUID
import javax.sql.DataSource

data class BusyWindow(
    val startsAt: Instant,
    val endsAt: Instant
)

/**
 * B-025: potwierdzone rezerwacje obiektu jako proste przedziały `busy`.
 * Rezerwacje anulowane/wygasłe nie blokują terminu.
 */
class BusyReservationRepository(private val dataSource: DataSource) {

    fun findConfirmedByFacilityAndRange(facilityId: UUID, from: Instant, to: Instant): List<BusyWindow> {
        val conn = dataSource.connection
        try {
            val ps = conn.prepareStatement(
                "SELECT starts_at, ends_at FROM reservations " +
                    "WHERE facility_id = ? AND status = 'CONFIRMED' AND starts_at < ? AND ends_at > ? " +
                    "ORDER BY starts_at"
            )
            ps.setObject(1, facilityId)
            ps.setTimestamp(2, Timestamp.from(to))
            ps.setTimestamp(3, Timestamp.from(from))
            val rs = ps.executeQuery()
            val result = mutableListOf<BusyWindow>()
            while (rs.next()) {
                result.add(
                    BusyWindow(
                        startsAt = rs.getTimestamp("starts_at").toInstant(),
                        endsAt = rs.getTimestamp("ends_at").toInstant()
                    )
                )
            }
            return result
        } finally {
            conn.close()
        }
    }
}
