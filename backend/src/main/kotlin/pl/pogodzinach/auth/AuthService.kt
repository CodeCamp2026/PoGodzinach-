package pl.pogodzinach.auth

import pl.pogodzinach.users.User
import pl.pogodzinach.users.UserRepository
import java.security.SecureRandom
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec
import java.util.concurrent.ConcurrentHashMap

class AuthService(private val userRepository: UserRepository) {

    private val iterations = 10000
    private val keyLength = 256
    private val random = SecureRandom()

    // Sesje w pamięci: token -> userId (na MVP wystarczy; w produkcji baza/Redis)
    private val sessions = ConcurrentHashMap<String, UUID>()

    fun hashPassword(password: String): String {
        val salt = ByteArray(16)
        random.nextBytes(salt)
        val spec = PBEKeySpec(password.toCharArray(), salt, iterations, keyLength)
        val skf = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
        val hash = skf.generateSecret(spec).encoded
        return "$iterations:${salt.joinToString("") { "%02x".format(it) }}:${hash.joinToString("") { "%02x".format(it) } }".trimEnd()
    }

    fun verifyPassword(password: String, stored: String): Boolean {
        val parts = stored.split(":")
        if (parts.size != 3) return false
        val iter = parts[0].toInt()
        val salt = parts[1].decodeHex()
        val hash = parts[2].decodeHex()
        val spec = PBEKeySpec(password.toCharArray(), salt, iter, keyLength * 8)
        val skf = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
        val testHash = skf.generateSecret(spec).encoded
        return messageDigestEqual(hash, testHash)
    }

    fun createSession(userId: java.util.UUID): String {
        val token = java.util.UUID.randomUUID().toString() + java.util.UUID.randomUUID().toString()
        sessions[token] = userId
        return token
    }

    fun getUserId(token: String): java.util.UUID? = sessions[token]

    fun removeSession(token: String) {
        sessions.remove(token)
    }

    private fun messageDigestEqual(a: ByteArray, b: ByteArray): Boolean {
        if (a.size != b.size) return false
        var result = 0
        for (i in a.indices) result or= a[i] xor b[i]
        return result == 0
    }

    private fun String.decodeHex(): ByteArray {
        val bytes = ByteArray(length / 2)
        for (i in indices step 2) {
            bytes[i / 2] = ((substring(i, i + 2).toInt(16) and 0xFF).toByte())
        }
        return bytes
    }
}
