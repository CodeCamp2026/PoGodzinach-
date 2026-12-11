package pl.pogodzinach.db

import org.junit.jupiter.api.Test
import kotlin.test.assertNotNull
import kotlin.test.assertNull

class DemoAccountGuardTest {
    @Test
    fun `produkcja z kontami demo blokuje start`() {
        assertNotNull(DemoAccountGuard.violation("production", 4))
        assertNotNull(DemoAccountGuard.violation(" PROD ", 1))
    }

    @Test
    fun `produkcja bez kont demo startuje`() {
        assertNull(DemoAccountGuard.violation("production", 0))
    }

    @Test
    fun `dev i brak APP_ENV nie blokuja`() {
        assertNull(DemoAccountGuard.violation(null, 4))
        assertNull(DemoAccountGuard.violation("development", 4))
    }
}
