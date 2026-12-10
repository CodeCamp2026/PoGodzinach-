package pl.pogodzinach.nfc

import android.nfc.Tag
import android.nfc.tech.IsoDep
import java.io.IOException

object AccessReader {
  sealed class Result {
    data class Read(val credential: String) : Result()
    data class Failed(val reason: String) : Result()
  }

  /** Wywoływane na wątku NFC. */
  fun read(tag: Tag): Result {
    val card = IsoDep.get(tag) ?: return Result.Failed("UNSUPPORTED")
    return try {
      card.connect()
      val response = card.transceive(AccessProtocol.SELECT)
      val credential = AccessProtocol.parse(response)
      when {
        credential != null -> Result.Read(credential)
        response.contentEquals(AccessProtocol.NOT_ACTIVE) -> Result.Failed("NOT_ACTIVE")
        else -> Result.Failed("UNSUPPORTED")
      }
    } catch (e: IOException) {
      Result.Failed("LOST")
    } finally {
      try {
        card.close()
      } catch (_: IOException) {
        // Telefon już odsunięty.
      }
    }
  }
}
