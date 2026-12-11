package pl.pogodzinach.users

/**
 * Jedno miejsce normalizacji i walidacji formatu adresu email.
 * Wszystkie ścieżki (rejestracja, logowanie, aktywacja dyrektora, dodanie członka)
 * muszą używać tej samej normalizacji — inaczej konto zapisane z wielką literą
 * nie da się zalogować, bo logowanie porównuje adres małymi literami.
 *
 * To tylko kontrola formatu; potwierdzenie własności skrzynki wymaga wysyłki maila.
 */
object EmailAddress {
    private const val MAX_LENGTH = 254

    // lokalna@domena.tld — bez spacji, domena z kropką i TLD min. 2 znaki.
    private val FORMAT = Regex("^[a-z0-9.!#\$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\\.[a-z]{2,}$")

    fun normalize(raw: String): String = raw.trim().lowercase()

    fun isValid(normalized: String): Boolean =
        normalized.length <= MAX_LENGTH &&
            !normalized.contains("..") &&
            FORMAT.matches(normalized)
}
