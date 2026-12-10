package pl.pogodzinach.schools

import java.security.MessageDigest
import java.security.SecureRandom
import java.time.Instant
import java.time.temporal.ChronoUnit
import java.util.Base64
import java.util.UUID

data class GeneratedActivationToken(
    val token: String,
    val expiresAt: Instant
)

class SchoolService(private val schoolRepository: SchoolRepository) {

    private val secureRandom = SecureRandom()

    /**
     * Generuje jednorazowy token aktywacyjny. Surowy token jest zwracany tylko raz,
     * a w bazie przechowywany jest wyłącznie jego hash wraz z datą wygaśnięcia.
     */
    fun generateActivationToken(schoolId: UUID): GeneratedActivationToken? {
        val token = generateRawToken()
        val hash = sha256Hex(token)
        val expiresAt = Instant.now().plus(ACTIVATION_TOKEN_TTL_HOURS, ChronoUnit.HOURS)
        schoolRepository.setActivationToken(schoolId, hash, expiresAt) ?: return null
        return GeneratedActivationToken(token, expiresAt)
    }

    private fun generateRawToken(): String {
        val bytes = ByteArray(32)
        secureRandom.nextBytes(bytes)
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)
    }

    private fun sha256Hex(value: String): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(value.toByteArray(Charsets.UTF_8))
        return digest.joinToString("") { "%02x".format(it) }
    }

    companion object {
        private const val ACTIVATION_TOKEN_TTL_HOURS = 48L
    }
}
