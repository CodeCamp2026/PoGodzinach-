package pl.pogodzinach.nfc

import android.nfc.cardemulation.HostApduService
import android.os.Bundle

class AccessCardService : HostApduService() {
  override fun processCommandApdu(commandApdu: ByteArray?, extras: Bundle?): ByteArray {
    if (commandApdu == null || !AccessProtocol.isSelect(commandApdu)) return AccessProtocol.UNKNOWN_COMMAND
    val credential = CardSession.take() ?: return AccessProtocol.NOT_ACTIVE
    return AccessProtocol.response(credential)
  }

  override fun onDeactivated(reason: Int) = Unit
}
