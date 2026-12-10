package pl.pogodzinach.schools

/**
 * B-027: weryfikacja uprawnień operatora wejścia — brak dostępu do zarządzania.
 *
 * W projekcie nie ma skonfigurowanego frameworka testowego (a build.gradle.kts jest
 * poza zakresem tego zadania), dlatego reguły ról sprawdzamy uruchamialnym harnessem.
 * Uruchomienie:
 * java -cp build/classes/kotlin/main:<kotlin-stdlib> pl.pogodzinach.schools.OperatorAccessChecks
 */
object OperatorAccessChecks {
    @JvmStatic
    fun main(args: Array<String>) {
        // Operator wejścia nie ma dostępu do zarządzania placówką.
        check(!SchoolAccess.canManageSchool(SchoolAccess.SCHOOL_OPERATOR, SchoolMembership.OPERATOR)) {
            "operator wejścia nie może zarządzać placówką"
        }
        check(!SchoolAccess.canManageSchool(SchoolAccess.SCHOOL_OPERATOR, null)) {
            "operator bez członkostwa nie może zarządzać placówką"
        }

        // Zwykły użytkownik nie ma dostępu do zarządzania.
        check(!SchoolAccess.canManageSchool(SchoolAccess.USER, null)) {
            "użytkownik nie może zarządzać placówką"
        }

        // Dyrektor może zarządzać tylko placówką, w której ma członkostwo DIRECTOR.
        check(SchoolAccess.canManageSchool(SchoolAccess.SCHOOL_DIRECTOR, SchoolMembership.DIRECTOR)) {
            "dyrektor placówki powinien móc zarządzać"
        }
        check(!SchoolAccess.canManageSchool(SchoolAccess.SCHOOL_DIRECTOR, null)) {
            "dyrektor bez członkostwa w danej placówce nie może nią zarządzać"
        }
        check(!SchoolAccess.canManageSchool(SchoolAccess.SCHOOL_DIRECTOR, SchoolMembership.OPERATOR)) {
            "dyrektor z członkostwem OPERATOR nie może zarządzać"
        }

        // MOSIR_ADMIN ma uprawnienia nadrzędne.
        check(SchoolAccess.canManageSchool(SchoolAccess.MOSIR_ADMIN, null)) {
            "MOSIR_ADMIN powinien móc zarządzać każdą placówką"
        }

        // Rozpoznawanie roli operatora wejścia.
        check(SchoolAccess.isEntryOperator(SchoolAccess.SCHOOL_OPERATOR)) {
            "SCHOOL_OPERATOR powinien być rozpoznany jako operator wejścia"
        }
        check(!SchoolAccess.isEntryOperator(SchoolAccess.USER)) {
            "USER nie jest operatorem wejścia"
        }

        println("B-027 operator access checks: OK")
    }
}
