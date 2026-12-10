package pl.pogodzinach.schools

import org.junit.jupiter.api.Test
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class SchoolAccessTest {

    @Test
    fun `operator wejscia nie ma dostepu do zarzadzania placowka`() {
        assertFalse(SchoolAccess.canManageSchool(SchoolAccess.SCHOOL_OPERATOR, SchoolMembership.OPERATOR))
        assertFalse(SchoolAccess.canManageSchool(SchoolAccess.SCHOOL_OPERATOR, null))
    }

    @Test
    fun `zwykly uzytkownik nie ma dostepu do zarzadzania`() {
        assertFalse(SchoolAccess.canManageSchool(SchoolAccess.USER, null))
        assertFalse(SchoolAccess.canManageSchool(SchoolAccess.USER, SchoolMembership.OPERATOR))
    }

    @Test
    fun `dyrektor moze zarzadzac tylko swoja placowka`() {
        assertTrue(SchoolAccess.canManageSchool(SchoolAccess.SCHOOL_DIRECTOR, SchoolMembership.DIRECTOR))
        assertFalse(SchoolAccess.canManageSchool(SchoolAccess.SCHOOL_DIRECTOR, null))
        assertFalse(SchoolAccess.canManageSchool(SchoolAccess.SCHOOL_DIRECTOR, SchoolMembership.OPERATOR))
    }

    @Test
    fun `MOSIR_ADMIN ma dostep do kazdej placowki`() {
        assertTrue(SchoolAccess.canManageSchool(SchoolAccess.MOSIR_ADMIN, null))
        assertTrue(SchoolAccess.canManageSchool(SchoolAccess.MOSIR_ADMIN, SchoolMembership.DIRECTOR))
        assertTrue(SchoolAccess.canManageSchool(SchoolAccess.MOSIR_ADMIN, SchoolMembership.OPERATOR))
    }

    @Test
    fun `isEntryOperator rozpoznaje tylko operatora wejscia`() {
        assertTrue(SchoolAccess.isEntryOperator(SchoolAccess.SCHOOL_OPERATOR))
        assertFalse(SchoolAccess.isEntryOperator(SchoolAccess.USER))
        assertFalse(SchoolAccess.isEntryOperator(SchoolAccess.SCHOOL_DIRECTOR))
        assertFalse(SchoolAccess.isEntryOperator(SchoolAccess.MOSIR_ADMIN))
    }
}
