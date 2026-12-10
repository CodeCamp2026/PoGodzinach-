package pl.pogodzinach

import io.ktor.server.application.*
import io.ktor.server.engine.*
import io.ktor.server.netty.*
import io.ktor.server.plugins.contentnegotiation.*
import io.ktor.server.plugins.contentnegotiation.json
import io.ktor.server.response.*
import io.ktor.server.routing.*
import pl.pogodzinach.auth.AuthRouter
import pl.pogodzinach.auth.AuthService
import pl.pogodzinach.db.DatabaseConfig
import pl.pogodzinach.db.installDatabase
import pl.pogodzinach.error.installErrorHandler
import pl.pogodzinach.users.UserRepository

fun main() {
    embeddedServer(Netty, port = 8080, module = Application::module).start(wait = true)
}

fun Application.module() {
    install(ContentNegotiation) {
        json()
    }
    installErrorHandler()

    val dbConfig = DatabaseConfig(
        url = System.getenv("DATABASE_URL") ?: "jdbc:postgresql://localhost:5432/pogodzinach",
        username = System.getenv("DATABASE_USERNAME") ?: "pogodzinach",
        password = System.getenv("DATABASE_PASSWORD") ?: "pogodzinach"
    )
    val dataSource = installDatabase(dbConfig)

    val userRepository = UserRepository(dataSource)
    val authService = AuthService(userRepository)
    val authRouter = AuthRouter(authService, userRepository)

    routing {
        authRouter.authRoutes()
        get("/health") {
            call.respondText("OK")
        }
        get("/api/v1/ping") {
            call.respondText("pong")
        }
    }
}
