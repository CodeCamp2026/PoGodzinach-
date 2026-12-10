package pl.pogodzinach.reservations.verification

import pl.pogodzinach.reservations.AvailabilityCoverage
import pl.pogodzinach.reservations.Reservation
import pl.pogodzinach.reservations.ReservationPolicy
import pl.pogodzinach.reservations.ReservationPricing
import pl.pogodzinach.reservations.ReservationResponse
import pl.pogodzinach.reservations.ReservationStatus
import pl.pogodzinach.reservations.ReservationType
import pl.pogodzinach.reservations.ReservationValidation
import java.math.BigDecimal
import java.time.Instant
import java.util.UUID

/**
 * B-037: testy jednostkowe walidacji czasu, dostępności, typów i ceny.
 *
 * W projekcie nie ma skonfigurowanego frameworka testowego (JUnit nie jest
 * zadeklarowany w build.gradle.kts), dlatego testy są samodzielnym harnessem
 * uruchamianym przez `main`. Nie wymagają bazy ani żadnych zależności zewnętrznych.
 */
private var passed = 0

private fun check(name: String, condition: Boolean) {
    if (!condition) throw AssertionError("FAILED: $name")
    passed++
}

private fun checkThrows(name: String, block: () -> Unit) {
    try {
        block()
    } catch (e: IllegalArgumentException) {
        passed++
        return
    }
    throw AssertionError("FAILED (expected IllegalArgumentException): $name")
}

private fun instant(value: String): Instant = Instant.parse(value)

fun main() {
    validateTimeRange()
    validateGridInWarsawZone()
    parseTimes()
    validateTypesAndParticipants()
    validateCoverage()
    validateZeroPriceAndFacilityName()

    println("Reservation validation checks passed: $passed")
}

private fun validateTimeRange() {
    // 16:00-17:00 czasu Warszawy zimą = 15:00-16:00Z.
    val okStart = instant("2027-01-12T15:00:00Z")
    val okEnd = instant("2027-01-12T16:00:00Z")
    ReservationValidation.validateTimeRange(okStart, okEnd)
    check("60 minut na siatce jest poprawne", true)

    ReservationValidation.validateTimeRange(okStart, instant("2027-01-12T16:30:00Z"))
    check("90 minut na siatce jest poprawne", true)

    checkThrows("30 minut jest zbyt krótko") {
        ReservationValidation.validateTimeRange(okStart, instant("2027-01-12T15:30:00Z"))
    }
    checkThrows("start poza siatką 30 minut") {
        ReservationValidation.validateTimeRange(instant("2027-01-12T15:15:00Z"), okEnd)
    }
    checkThrows("koniec poza siatką 30 minut") {
        ReservationValidation.validateTimeRange(okStart, instant("2027-01-12T16:15:00Z"))
    }
    checkThrows("start równy końcowi") {
        ReservationValidation.validateTimeRange(okStart, okStart)
    }
    checkThrows("koniec przed startem") {
        ReservationValidation.validateTimeRange(okEnd, okStart)
    }
}

private fun validateGridInWarsawZone() {
    // 15:30Z = 16:30 w Warszawie (zimą, UTC+1).
    check("16:30 czasu Warszawy jest na siatce", ReservationValidation.isOnGrid(instant("2027-01-12T15:30:00Z")))
    check("16:45 czasu Warszawy nie jest na siatce", !ReservationValidation.isOnGrid(instant("2027-01-12T15:45:00Z")))
}

private fun parseTimes() {
    val withOffset = ReservationValidation.parseInstant("2027-01-12T16:00:00+01:00", "startsAt")
    check("offset +01:00 jest parsowany", withOffset == instant("2027-01-12T15:00:00Z"))
    val withZ = ReservationValidation.parseInstant("2027-01-12T15:00:00Z", "startsAt")
    check("znacznik Z jest parsowany", withZ == withOffset)
    checkThrows("nieprawidłowy czas jest odrzucany") {
        ReservationValidation.parseInstant("2027-01-12 16:00", "startsAt")
    }
}

private fun validateTypesAndParticipants() {
    check("typ individual", ReservationPolicy.parseType("individual") == ReservationType.INDIVIDUAL)
    check("typ GROUP", ReservationPolicy.parseType("GROUP") == ReservationType.GROUP)
    checkThrows("typ COMPANY jest odrzucany w tym endpointcie") {
        ReservationPolicy.parseType("COMPANY")
    }
    checkThrows("nieznany typ jest odrzucany") {
        ReservationPolicy.parseType("UNKNOWN")
    }

    check("indywidualna zawsze ma 1 uczestnika", ReservationPolicy.participantsCount(ReservationType.INDIVIDUAL, 5) == 1)
    check("grupowa zachowuje liczbę uczestników", ReservationPolicy.participantsCount(ReservationType.GROUP, 8) == 8)
    checkThrows("grupowa wymaga min. 2 uczestników") {
        ReservationPolicy.participantsCount(ReservationType.GROUP, 1)
    }
}

private fun validateCoverage() {
    val start = instant("2027-01-12T15:00:00Z")
    val end = instant("2027-01-12T16:00:00Z")

    check(
        "pojedynczy slot pokrywa zakres",
        AvailabilityCoverage.isFullyCovered(listOf(start to end), start, end)
    )
    check(
        "dwa stykające się sloty pokrywają zakres",
        AvailabilityCoverage.isFullyCovered(
            listOf(start to instant("2027-01-12T15:30:00Z"), instant("2027-01-12T15:30:00Z") to end),
            start,
            end
        )
    )
    check(
        "luka w dostępności nie pokrywa zakresu",
        !AvailabilityCoverage.isFullyCovered(
            listOf(start to instant("2027-01-12T15:30:00Z"), instant("2027-01-12T15:45:00Z") to end),
            start,
            end
        )
    )
    check(
        "zakres wychodzący poza slot nie jest pokryty",
        !AvailabilityCoverage.isFullyCovered(listOf(start to instant("2027-01-12T15:30:00Z")), start, end)
    )
    check(
        "brak slotów oznacza niedostępność",
        !AvailabilityCoverage.isFullyCovered(emptyList(), start, end)
    )
}

private fun validateZeroPriceAndFacilityName() {
    check("cena zawsze 0.00", ReservationPricing.ZERO.compareTo(BigDecimal("0.00")) == 0)
    check("cena formatowana jako 0.00", ReservationPricing.ZERO.setScale(2).toPlainString() == "0.00")

    val reservation = Reservation(
        id = UUID.randomUUID(),
        facilityId = UUID.randomUUID(),
        facilityName = "Hala sportowa",
        userId = UUID.randomUUID(),
        type = ReservationType.INDIVIDUAL,
        startsAt = instant("2027-01-12T15:00:00Z"),
        endsAt = instant("2027-01-12T16:00:00Z"),
        participantsCount = 1,
        price = ReservationPricing.ZERO,
        status = ReservationStatus.CONFIRMED,
        createdBy = UUID.randomUUID()
    )
    val response = ReservationResponse.from(reservation)
    check("odpowiedź zawiera facilityName", response.facilityName == "Hala sportowa")
    check("odpowiedź zawiera cenę 0.00", response.price == "0.00")
    check("odpowiedź zawiera status CONFIRMED", response.status == "CONFIRMED")
    check("odpowiedź zawiera typ INDIVIDUAL", response.type == "INDIVIDUAL")
}
