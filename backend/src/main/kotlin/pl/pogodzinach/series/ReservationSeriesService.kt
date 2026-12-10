package pl.pogodzinach.series

import java.sql.Connection
import java.time.Duration
import java.time.LocalDate
import java.time.LocalTime
import java.time.OffsetDateTime
import java.time.ZoneId
import java.util.UUID
import javax.sql.DataSource

class SeriesValidationException(val code: String, override val message: String) : RuntimeException(message)

class SeriesConflictException(val conflicts: List<SeriesConflict>) :
    RuntimeException("Co najmniej jedno wystąpienie koliduje z istniejącą rezerwacją.")

class ReservationSeriesService(
    private val dataSource: DataSource,
    private val companyRepository: CompanyRepository = CompanyRepository(dataSource),
    private val seriesRepository: ReservationSeriesRepository = ReservationSeriesRepository(dataSource),
    private val conflictChecker: SeriesConflictChecker = SeriesConflictChecker(dataSource),
) {
    private val zone: ZoneId = ZoneId.of("Europe/Warsaw")

    fun createSeries(createdBy: UUID, req: ReservationSeriesCreateRequest): SeriesCreateResponse {
        validateRequest(req)
        val occurrences = generateSeriesOccurrences(
            weekday = req.weekday,
            startsAtLocal = LocalTime.parse(req.startsAtLocal),
            endsAtLocal = LocalTime.parse(req.endsAtLocal),
            validFrom = LocalDate.parse(req.validFrom),
            validUntil = LocalDate.parse(req.validUntil),
            zone = zone,
        )
        if (occurrences.isEmpty()) {
            throw SeriesValidationException("NO_OCCURRENCES", "Brak wystąpień serii w podanym zakresie dat.")
        }

        val facilityId = parseUuid(req.facilityId, "facilityId")

        dataSource.connection.use { conn ->
            conn.autoCommit = false
            try {
                val conflicts = conflictChecker.findConflicts(conn, facilityId, occurrences)
                if (conflicts.isNotEmpty()) {
                    conn.rollback()
                    throw SeriesConflictException(conflicts)
                }

                val company = companyRepository.create(conn, req.company)
                val series = seriesRepository.create(
                    conn = conn,
                    companyId = UUID.fromString(company.id),
                    facilityId = facilityId,
                    createdBy = createdBy,
                    req = req,
                ).copy(companyName = req.company.name)
                insertOccurrences(conn, UUID.fromString(series.id), facilityId, UUID.fromString(company.id), createdBy, req, occurrences)

                conn.commit()
                return SeriesCreateResponse(series = series, createdOccurrences = occurrences.size)
            } catch (e: Throwable) {
                try { conn.rollback() } catch (_: Throwable) {}
                throw e
            } finally {
                conn.autoCommit = true
            }
        }
    }

    fun getSeries(seriesId: UUID): ReservationSeriesDetails? {
        val series = seriesRepository.findById(seriesId) ?: return null
        val company = companyRepository.findById(UUID.fromString(series.companyId))
        val occurrences = seriesRepository.listOccurrences(seriesId)
        return ReservationSeriesDetails(series = series, company = company, occurrences = occurrences)
    }

    fun listSeries(facilityId: UUID?): List<ReservationSeries> = seriesRepository.list(facilityId)

    fun patchSeries(seriesId: UUID, patch: ReservationSeriesPatchRequest): ReservationSeries? {
        validatePatch(patch)
        return seriesRepository.update(seriesId, patch)
    }

    fun cancelSeries(seriesId: UUID, scope: String?): CancelSeriesResponse {
        val normalizedScope = scope?.lowercase()?.trim().takeUnless { it.isNullOrEmpty() } ?: "all"
        if (normalizedScope !in setOf("all", "future")) {
            throw SeriesValidationException("INVALID_SCOPE", "Dozwolone wartości scope: all, future.")
        }
        dataSource.connection.use { conn ->
            conn.autoCommit = false
            try {
                val series = seriesRepository.findById(conn, seriesId)
                    ?: throw SeriesValidationException("SERIES_NOT_FOUND", "Seria rezerwacji nie istnieje.")
                val cancelled = when (normalizedScope) {
                    "future" -> cancelFutureOccurrences(conn, seriesId)
                    else -> cancelAllOccurrences(conn, seriesId)
                }
                val newStatus = if (normalizedScope == "all") "CANCELLED" else series.status
                if (newStatus != series.status) {
                    seriesRepository.setStatus(conn, seriesId, newStatus)
                }
                conn.commit()
                return CancelSeriesResponse(seriesId = seriesId.toString(), cancelledReservations = cancelled, seriesStatus = newStatus)
            } catch (e: Throwable) {
                try { conn.rollback() } catch (_: Throwable) {}
                throw e
            } finally {
                conn.autoCommit = true
            }
        }
    }

    private fun insertOccurrences(
        conn: Connection,
        seriesId: UUID,
        facilityId: UUID,
        companyId: UUID,
        createdBy: UUID,
        req: ReservationSeriesCreateRequest,
        occurrences: List<SeriesOccurrence>,
    ) {
        val ps = conn.prepareStatement(
            """
            INSERT INTO reservations
                (facility_id, user_id, company_id, series_id, type, starts_at, ends_at, participants_count, price, status, created_by)
            VALUES (?, NULL, ?, ?, 'COMPANY', ?, ?, ?, 0.00, 'CONFIRMED', ?)
            """.trimIndent()
        )
        val participants = req.participantsCount ?: 1
        for (occ in occurrences) {
            ps.setObject(1, facilityId)
            ps.setObject(2, companyId)
            ps.setObject(3, seriesId)
            ps.setObject(4, occ.startsAt)
            ps.setObject(5, occ.endsAt)
            ps.setInt(6, participants)
            ps.setObject(7, createdBy)
            ps.addBatch()
        }
        ps.executeBatch()
    }

    private fun cancelAllOccurrences(conn: Connection, seriesId: UUID): Int {
        val ps = conn.prepareStatement(
            "UPDATE reservations SET status = 'CANCELLED', updated_at = NOW() WHERE series_id = ? AND status = 'CONFIRMED'"
        )
        ps.setObject(1, seriesId)
        return ps.executeUpdate()
    }

    private fun cancelFutureOccurrences(conn: Connection, seriesId: UUID): Int {
        val ps = conn.prepareStatement(
            "UPDATE reservations SET status = 'CANCELLED', updated_at = NOW() WHERE series_id = ? AND status = 'CONFIRMED' AND starts_at >= NOW()"
        )
        ps.setObject(1, seriesId)
        return ps.executeUpdate()
    }

    private fun validateRequest(req: ReservationSeriesCreateRequest) {
        if (req.company.name.isBlank()) {
            throw SeriesValidationException("INVALID_COMPANY", "Nazwa firmy jest wymagana.")
        }
        parseUuid(req.facilityId, "facilityId")
        if (req.weekday !in 1..7) {
            throw SeriesValidationException("INVALID_WEEKDAY", "weekday musi być w zakresie 1..7.")
        }
        val start = parseTime(req.startsAtLocal, "startsAtLocal")
        val end = parseTime(req.endsAtLocal, "endsAtLocal")
        if (!end.isAfter(start)) {
            throw SeriesValidationException("INVALID_TIME_RANGE", "endsAtLocal musi być późniejsze niż startsAtLocal.")
        }
        validateHalfHourGrid(start, "startsAtLocal")
        validateHalfHourGrid(end, "endsAtLocal")
        val durationMinutes = Duration.between(start, end).toMinutes()
        if (durationMinutes < 60) {
            throw SeriesValidationException("MIN_DURATION", "Minimalny czas rezerwacji to 60 minut.")
        }
        val from = parseDate(req.validFrom, "validFrom")
        val until = parseDate(req.validUntil, "validUntil")
        if (until.isBefore(from)) {
            throw SeriesValidationException("INVALID_DATE_RANGE", "validUntil nie może być wcześniejsze niż validFrom.")
        }
        if ((req.participantsCount ?: 1) < 1) {
            throw SeriesValidationException("INVALID_PARTICIPANTS", "participantsCount musi być >= 1.")
        }
    }

    private fun validatePatch(patch: ReservationSeriesPatchRequest) {
        patch.startsAtLocal?.let { parseTime(it, "startsAtLocal"); validateHalfHourGrid(LocalTime.parse(it), "startsAtLocal") }
        patch.endsAtLocal?.let { parseTime(it, "endsAtLocal"); validateHalfHourGrid(LocalTime.parse(it), "endsAtLocal") }
        if (patch.startsAtLocal != null && patch.endsAtLocal != null) {
            val s = LocalTime.parse(patch.startsAtLocal)
            val e = LocalTime.parse(patch.endsAtLocal)
            if (!e.isAfter(s)) throw SeriesValidationException("INVALID_TIME_RANGE", "endsAtLocal musi być późniejsze niż startsAtLocal.")
            if (Duration.between(s, e).toMinutes() < 60) throw SeriesValidationException("MIN_DURATION", "Minimalny czas rezerwacji to 60 minut.")
        }
        patch.validFrom?.let { parseDate(it, "validFrom") }
        patch.validUntil?.let { parseDate(it, "validUntil") }
        if (patch.validFrom != null && patch.validUntil != null) {
            if (LocalDate.parse(patch.validUntil).isBefore(LocalDate.parse(patch.validFrom))) {
                throw SeriesValidationException("INVALID_DATE_RANGE", "validUntil nie może być wcześniejsze niż validFrom.")
            }
        }
        patch.status?.let {
            if (it !in setOf("ACTIVE", "CANCELLED")) throw SeriesValidationException("INVALID_STATUS", "Niedozwolony status serii.")
        }
        if ((patch.participantsCount ?: 1) < 1) throw SeriesValidationException("INVALID_PARTICIPANTS", "participantsCount musi być >= 1.")
    }

    private fun validateHalfHourGrid(time: LocalTime, field: String) {
        val minute = time.minute
        if (minute % 30 != 0 || time.second != 0 || time.nano != 0) {
            throw SeriesValidationException("INVALID_TIME_GRID", "$field musi być na siatce 30 minut.")
        }
    }

    private fun parseUuid(value: String, field: String): UUID = try {
        UUID.fromString(value)
    } catch (_: Exception) {
        throw SeriesValidationException("INVALID_UUID", "Pole $field musi być poprawnym UUID.")
    }

    private fun parseTime(value: String, field: String): LocalTime = try {
        LocalTime.parse(value)
    } catch (_: Exception) {
        throw SeriesValidationException("INVALID_TIME", "Pole $field musi mieć format HH:mm.")
    }

    private fun parseDate(value: String, field: String): LocalDate = try {
        LocalDate.parse(value)
    } catch (_: Exception) {
        throw SeriesValidationException("INVALID_DATE", "Pole $field musi mieć format YYYY-MM-DD.")
    }
}
