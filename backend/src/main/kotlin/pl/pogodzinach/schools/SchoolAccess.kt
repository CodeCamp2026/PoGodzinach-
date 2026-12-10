package pl.pogodzinach.schools

/**
 * B-027: reguły uprawnień do zarządzania placówką.
 *
 * Zarządzanie placówką (obiekty, dostępność, pracownicy) jest dozwolone wyłącznie
 * dla MOSIR_ADMIN oraz dyrektora danej placówki. Operator wejścia ma dostęp tylko
 * do weryfikacji QR/NFC i nie może zarządzać placówką.
 */
object SchoolAccess {
    const val MOSIR_ADMIN = "MOSIR_ADMIN"
    const val SCHOOL_DIRECTOR = "SCHOOL_DIRECTOR"
    const val SCHOOL_OPERATOR = "SCHOOL_OPERATOR"
    const val USER = "USER"

    /**
     * @param systemRole globalna rola użytkownika
     * @param membershipRole rola użytkownika w konkretnej placówce (DIRECTOR/OPERATOR/null)
     */
    fun canManageSchool(systemRole: String, membershipRole: String?): Boolean =
        systemRole == MOSIR_ADMIN || membershipRole == SchoolMembership.DIRECTOR

    fun isEntryOperator(systemRole: String): Boolean = systemRole == SCHOOL_OPERATOR
}
