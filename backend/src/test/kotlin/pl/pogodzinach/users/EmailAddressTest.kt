package pl.pogodzinach.users

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class EmailAddressTest {
    @Test
    fun `normalizacja usuwa spacje i zmniejsza litery`() {
        assertEquals("jan.kowalski@szkola.lublin.pl", EmailAddress.normalize("  Jan.Kowalski@Szkola.Lublin.PL "))
    }

    @Test
    fun `poprawne adresy`() {
        listOf("anna@demo.pl", "a.b+test@sub.example.com", "x_y-z@o2.pl").forEach {
            assertTrue(EmailAddress.isValid(it), it)
        }
    }

    @Test
    fun `odrzuca adresy bez domeny lub z bledami`() {
        listOf("", "zly-email", "a@b", "@demo.pl", "anna@", "an na@demo.pl", "anna@demo", "anna@@demo.pl",
            "anna..x@demo.pl", "anna@-demo.pl", "anna@demo.p").forEach {
            assertFalse(EmailAddress.isValid(it), it)
        }
    }

    @Test
    fun `odrzuca zbyt dlugi adres`() {
        assertFalse(EmailAddress.isValid("a".repeat(250) + "@x.pl"))
    }
}
