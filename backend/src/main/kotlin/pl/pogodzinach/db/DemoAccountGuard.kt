package pl.pogodzinach.db

import javax.sql.DataSource

/**
 * Konta demo z lublin-demo-accounts.sql mają publiczne hasło (demo1234).
 * Przy APP_ENV=production backend odmawia startu, jeśli któreś z nich jest w bazie.
 */
object DemoAccountGuard {
    val DEMO_EMAILS = listOf("mosir@demo.pl", "dyrektor@demo.pl", "operator@demo.pl", "anna@demo.pl")

    fun isProduction(appEnv: String?): Boolean =
        appEnv?.trim()?.lowercase() in setOf("prod", "production")

    /** Zwraca komunikat błędu albo null, gdy start jest dozwolony. */
    fun violation(appEnv: String?, demoAccountsFound: Int): String? =
        if (isProduction(appEnv) && demoAccountsFound > 0) {
            "APP_ENV=production, a w bazie są konta demo ($demoAccountsFound) z publicznym hasłem. " +
                "Usuń je lub uruchom backend poza produkcją."
        } else {
            null
        }

    fun check(dataSource: DataSource, appEnv: String? = System.getenv("APP_ENV")) {
        if (!isProduction(appEnv)) return
        val found = dataSource.connection.use { conn ->
            conn.prepareStatement("SELECT count(*) FROM users WHERE lower(email) = ANY (?)").use { ps ->
                ps.setArray(1, conn.createArrayOf("text", DEMO_EMAILS.toTypedArray()))
                ps.executeQuery().use { rs -> rs.next(); rs.getInt(1) }
            }
        }
        violation(appEnv, found)?.let { throw IllegalStateException(it) }
    }
}
