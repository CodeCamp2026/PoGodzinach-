package pl.pogodzinach.schools

import pl.pogodzinach.auth.AuthService
import pl.pogodzinach.users.EmailAddress
import pl.pogodzinach.users.User
import pl.pogodzinach.users.UserRepository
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

sealed class ActivationResult {
    data class Success(val user: User) : ActivationResult()
    object InvalidToken : ActivationResult()
    object ExpiredToken : ActivationResult()
    object EmailTaken : ActivationResult()
}

class SchoolService(
    private val schoolRepository: SchoolRepository,
    private val userRepository: UserRepository,
    private val membershipRepository: SchoolMembershipRepository,
    private val authService: AuthService
) {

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

    /**
     * Aktywuje konto dyrektora na podstawie jednorazowego tokenu. Token jest
     * weryfikowany przez hash, sprawdzana jest jego ważność, a następnie jest
     * atomowo zużywany. Konto dostaje rolę SCHOOL_DIRECTOR i członkostwo DIRECTOR.
     */
    fun activateDirector(
        activationToken: String,
        email: String,
        password: String,
        firstName: String,
        lastName: String
    ): ActivationResult {
        val tokenHash = sha256Hex(activationToken)
        val school = schoolRepository.findByActivationTokenHash(tokenHash) ?: return ActivationResult.InvalidToken

        val expiresAt = school.activationTokenExpiresAt
        if (expiresAt == null || !expiresAt.isAfter(Instant.now())) {
            return ActivationResult.ExpiredToken
        }

        val normalizedEmail = EmailAddress.normalize(email)
        if (userRepository.findByEmail(normalizedEmail) != null) {
            return ActivationResult.EmailTaken
        }

        val claimedSchoolId = schoolRepository.claimActivationToken(tokenHash, Instant.now())
            ?: return ActivationResult.InvalidToken

        val user = userRepository.create(
            User(
                email = normalizedEmail,
                passwordHash = authService.hashPassword(password),
                firstName = firstName.trim(),
                lastName = lastName.trim(),
                systemRole = "SCHOOL_DIRECTOR"
            )
        )
        membershipRepository.create(
            SchoolMembership(schoolId = claimedSchoolId, userId = user.id!!, role = SchoolMembership.DIRECTOR)
        )
        return ActivationResult.Success(user)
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
