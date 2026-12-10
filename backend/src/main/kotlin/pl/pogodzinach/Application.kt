package pl.pogodzinach

import io.ktor.server.application.*
import io.ktor.server.engine.*
import io.ktor.server.netty.*
import io.ktor.server.response.*
import io.ktor.server.routing.*
import pl.pogodzinach.db.DatabaseConfig
import pl.pogodzinach.db.installDatabase

fun main() {
    embeddedServer(Netty, port = 8080, module = Application::module).start(wait = true)
}

fun Application.module() {
    val dbConfig = DatabaseConfig(
        url = System.getenv("DATABASE_URL") ?: "jdbc:postgresql://localhost:5432/pogodzinach",
        username = System.getenv("DATABASE_USERNAME") ?: "pogodzinach",
        password = System.getenv("DATABASE_PASSWORD") ?: "pogodzinach"
    )
    installDatabase(dbConfig)

    routing {
        get("/health") {
            call.respondText("OK")
        }
        get("/api/v1/ping") {
            call.respondText("pong")
        }
    }
}
