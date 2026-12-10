package pl.pogodzinach.nfc

/**
 * Protokół ISO 7816-4 między telefonem mieszkańca (karta) i operatora (czytnik):
 * SELECT AID → [wersja][credential ASCII] 90 00. Nie ma w nim danych osobowych,
 * identyfikatorów rezerwacji ani obiektu.
 */
object AccessProtocol {
  /** Musi być zgodny z res/xml/pgd_apdu_service.xml. */
  private val AID = byteArrayOf(0xF0.toByte(), 0x50, 0x47, 0x44, 0x5A, 0x41, 0x43, 0x43)
  private const val VERSION: Byte = 0x01

  val SELECT: ByteArray = byteArrayOf(0x00, 0xA4.toByte(), 0x04, 0x00, AID.size.toByte()) + AID + byteArrayOf(0x00)

  private val OK = byteArrayOf(0x90.toByte(), 0x00)
  val NOT_ACTIVE = byteArrayOf(0x69, 0x85.toByte())
  val UNKNOWN_COMMAND = byteArrayOf(0x6A, 0x82.toByte())

  /** Najwyżej tyle znaków, żeby odpowiedź mieściła się w krótkim APDU. */
  private const val MAX_CREDENTIAL = 200
  private val CREDENTIAL = Regex("[A-Za-z0-9_-]{16,$MAX_CREDENTIAL}")

  fun isValidCredential(value: String): Boolean = CREDENTIAL.matches(value)

  /** Le może się różnić między czytnikami, więc porównujemy nagłówek i AID. */
  fun isSelect(command: ByteArray): Boolean {
    val length = SELECT.size - 1
    return command.size >= length && command.copyOf(length).contentEquals(SELECT.copyOf(length))
  }

  fun response(credential: String): ByteArray =
    byteArrayOf(VERSION) + credential.toByteArray(Charsets.US_ASCII) + OK

  /** Zwraca credential albo null, gdy to nie jest poprawna odpowiedź tej aplikacji. */
  fun parse(response: ByteArray): String? {
    if (response.size < 4 || response[0] != VERSION) return null
    if (response[response.size - 2] != OK[0] || response[response.size - 1] != OK[1]) return null
    val credential = String(response, 1, response.size - 3, Charsets.US_ASCII)
    return credential.takeIf(::isValidCredential)
  }
}
