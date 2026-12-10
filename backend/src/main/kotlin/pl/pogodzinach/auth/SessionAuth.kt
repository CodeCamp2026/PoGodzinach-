package pl.pogodzinach.auth

import io.ktor.server.application.ApplicationCall
import java.util.UUID

private const val BEARER_PREFIX = "Bearer "

fun ApplicationCall.sessionToken(): String? {
    val header = request.headers["Authorization"] ?: return null
    return if (header.startsWith(BEARER_PREFIX)) header.substring(BEARER_PREFIX.length) else null
}

fun ApplicationCall.sessionUserId(authService: AuthService): UUID? =
    sessionToken()?.let { authService.getUserId(it) }
