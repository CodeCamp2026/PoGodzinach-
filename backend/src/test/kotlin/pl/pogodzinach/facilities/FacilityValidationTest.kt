package pl.pogodzinach.facilities

import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull

class FacilityValidationTest {

    @Test
    fun `poprawne dane obiektu przechodza walidacje`() {
        val request = CreateFacilityRequest(
            name = "Boisko Orlik",
            type = "PITCH",
            capacity = 20
        )

        assertNull(FacilityValidation.validateCreate(request))
    }

    @Test
    fun `nazwa obiektu nie moze byc pusta`() {
        val error = FacilityValidation.validateCreate(CreateFacilityRequest(name = "   "))

        assertNotNull(error)
        assertEquals("INVALID_REQUEST", error.code)
        assertEquals("Nazwa obiektu jest wymagana", error.message)
    }

    @Test
    fun `typ obiektu musi byc jednym z dozwolonych`() {
        val error = FacilityValidation.validateCreate(CreateFacilityRequest(name = "Obiekt", type = "UNKNOWN"))

        assertNotNull(error)
        assertEquals("INVALID_REQUEST", error.code)
        assertEquals("Nieprawidłowy typ obiektu", error.message)
    }

    @Test
    fun `pojemnosc obiektu musi byc dodatnia`() {
        val error = FacilityValidation.validateCreate(CreateFacilityRequest(name = "Obiekt", capacity = 0))

        assertNotNull(error)
        assertEquals("INVALID_REQUEST", error.code)
        assertEquals("Pojemność obiektu musi być dodatnia", error.message)
    }
}
