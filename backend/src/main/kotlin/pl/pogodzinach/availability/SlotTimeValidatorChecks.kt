package pl.pogodzinach.availability

import java.time.Instant

/**
 * B-023: uruchamialne sprawdzenie walidacji kroku 30 minut.
 *
 * W projekcie nie ma skonfigurowanego frameworka testowego (a build.gradle.kts jest
 * poza zakresem tego zadania), dlatego logikę weryfikujemy lekkim harnessem bez
 * zależności. Uruchomienie:
 * java -cp build/classes/kotlin/main:<kotlin-stdlib> pl.pogodzinach.availability.SlotTimeValidatorChecks
 */
object SlotTimeValidatorChecks {
    @JvmStatic
    fun main(args: Array<String>) {
        val aligned = Instant.parse("2027-01-12T16:00:00Z")
        val alignedHalf = Instant.parse("2027-01-12T16:30:00Z")
        val misaligned = Instant.parse("2027-01-12T16:15:00Z")

        check(SlotTimeValidator.isOnGrid(aligned)) { "16:00 powinno być na siatce" }
        check(SlotTimeValidator.isOnGrid(alignedHalf)) { "16:30 powinno być na siatce" }
        check(!SlotTimeValidator.isOnGrid(misaligned)) { "16:15 nie powinno być na siatce" }

        check(SlotTimeValidator.validateGrid(aligned, aligned.plusSeconds(3600)) == null) {
            "poprawny przedział 16:00-17:00 powinien przejść"
        }
        check(SlotTimeValidator.validateGrid(aligned, misaligned)?.code == "INVALID_TIME_GRID") {
            "przedział poza siatką powinien zwrócić INVALID_TIME_GRID"
        }
        check(SlotTimeValidator.validateGrid(aligned, aligned)?.code == "INVALID_TIME_RANGE") {
            "pusty przedział powinien zwrócić INVALID_TIME_RANGE"
        }

        println("B-023 time grid checks: OK")
    }
}
