package pl.pogodzinach.nfc

import android.content.Context
import android.content.pm.PackageManager
import android.nfc.NfcAdapter
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class PogodzinachNfcModule : Module() {
  private var reading = false

  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "Brak kontekstu aplikacji" }

  private val adapter: NfcAdapter?
    get() = NfcAdapter.getDefaultAdapter(context)

  override fun definition() = ModuleDefinition {
    Name("PogodzinachNfc")

    Events("onCardRead", "onCredential", "onReadError")

    Function("getStatus") {
      val nfc = adapter
      mapOf(
        "available" to (nfc != null),
        "enabled" to (nfc?.isEnabled == true),
        "hce" to context.packageManager.hasSystemFeature(PackageManager.FEATURE_NFC_HOST_CARD_EMULATION)
      )
    }

    Function("startCard") { credential: String, ttlMs: Int ->
      if (adapter?.isEnabled != true) throw CodedException("NFC jest wyłączone.")
      if (!AccessProtocol.isValidCredential(credential)) {
        throw CodedException("Poświadczenie nie nadaje się do NFC.")
      }
      CardSession.start(credential, ttlMs.toLong()) { sendEvent("onCardRead", emptyMap<String, Any>()) }
    }

    Function("stopCard") { CardSession.stop() }

    AsyncFunction("startReader") {
      val nfc = adapter ?: throw CodedException("To urządzenie nie ma NFC.")
      if (!nfc.isEnabled) throw CodedException("NFC jest wyłączone.")
      val activity = appContext.currentActivity ?: throw CodedException("Brak aktywnego ekranu.")
      activity.runOnUiThread {
        nfc.enableReaderMode(
          activity,
          { tag ->
            when (val result = AccessReader.read(tag)) {
              is AccessReader.Result.Read -> sendEvent("onCredential", mapOf("credential" to result.credential))
              is AccessReader.Result.Failed -> sendEvent("onReadError", mapOf("reason" to result.reason))
            }
          },
          NfcAdapter.FLAG_READER_NFC_A or NfcAdapter.FLAG_READER_NFC_B or NfcAdapter.FLAG_READER_SKIP_NDEF_CHECK,
          null
        )
      }
      reading = true
    }

    Function("stopReader") { stopReader() }

    OnActivityEntersBackground {
      CardSession.stop()
      stopReader()
    }

    OnDestroy {
      CardSession.stop()
      stopReader()
    }
  }

  private fun stopReader() {
    if (!reading) return
    reading = false
    val activity = appContext.currentActivity ?: return
    activity.runOnUiThread { adapter?.disableReaderMode(activity) }
  }
}
