package pl.pogodzinach.nfc

import android.os.SystemClock

/**
 * Jedyne miejsce, w którym karta trzyma poświadczenie: pamięć procesu, na czas
 * otwartego ekranu, jeden odczyt. Po ubiciu aplikacji karta jest nieaktywna.
 */
object CardSession {
  private var credential: String? = null
  private var expiresAt = 0L
  private var onRead: (() -> Unit)? = null

  @Synchronized
  fun start(value: String, ttlMs: Long, listener: () -> Unit) {
    credential = value
    expiresAt = SystemClock.elapsedRealtime() + ttlMs
    onRead = listener
  }

  @Synchronized
  fun stop() {
    credential = null
    onRead = null
  }

  /** Oddaje poświadczenie najwyżej raz. */
  @Synchronized
  fun take(): String? {
    val value = credential?.takeIf { SystemClock.elapsedRealtime() < expiresAt }
    val listener = onRead
    stop()
    if (value != null) listener?.invoke()
    return value
  }
}
