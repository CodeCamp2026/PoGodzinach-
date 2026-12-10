package pl.pogodzinach.auth

import io.ktor.server.application.ApplicationCall
import java.util.UUID

private const val BEARER = "Bearer "

fun ApplicationCall.sessionUserId(authService: AuthService): UUID? {
    val authorization = request.headers["Authorization"] ?: return null
    if (!authorization.startsWith(BEARER)) return null
    return authService.getUserId(authorization.substring(BEARER.length))
}
