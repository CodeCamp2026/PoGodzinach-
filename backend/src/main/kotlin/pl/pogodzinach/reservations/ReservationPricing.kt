package pl.pogodzinach.reservations

import java.math.BigDecimal

/**
 * B-033: w MVP wszystkie rezerwacje są bezpłatne. Cena jest zawsze ustawiana
 * przez backend i nie jest przyjmowana od klienta.
 */
object ReservationPricing {
    val ZERO: BigDecimal = BigDecimal.ZERO.setScale(2)
}
