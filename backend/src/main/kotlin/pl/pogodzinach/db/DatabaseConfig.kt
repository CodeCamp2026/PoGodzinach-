package pl.pogodzinach.db

import com.zaxxer.hikari.HikariConfig
import com.zaxxer.hikari.HikariDataSource
import io.ktor.server.application.*
import org.flywaydb.core.Flyway
import javax.sql.DataSource

data class DatabaseConfig(
    val url: String,
    val username: String,
    val password: String,
    val poolSize: Int = 10
)

private fun DataSource.initFlyway() {
    Flyway.configure()
        .dataSource(this)
        .locations("classpath:db/migration")
        .load()
        .migrate()
}

fun configureDatabase(config: DatabaseConfig): DataSource {
    val hikariConfig = HikariConfig().apply {
        jdbcUrl = config.url
        username = config.username
        password = config.password
        maximumPoolSize = config.poolSize
        driverClassName = "org.postgresql.Driver"
    }
    val dataSource = HikariDataSource(hikariConfig)
    dataSource.initFlyway()
    return dataSource
}

fun Application.installDatabase(config: DatabaseConfig): DataSource {
    val dataSource = configureDatabase(config)
    install {
        // DataSource jest dostępny przez atrybut aplikacji, jeśli potrzebny w modułach.
    }
    return dataSource
}
