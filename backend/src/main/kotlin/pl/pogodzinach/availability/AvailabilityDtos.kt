package pl.pogodzinach.availability

import kotlinx.serialization.Serializable

/**
 * B-025: kontrakt odczytu dostępności dopasowany do aplikacji mobilnej.
 * `slots` = jawne przedziały z availability_slots, `busy` = potwierdzone rezerwacje.
 */
@Serializable
data class AvailabilitySlotResponse(
    val id: String,
    val startsAt: String,
    val endsAt: String,
    val status: String,
    val note: String?
) {
    companion object {
        fun from(slot: AvailabilitySlot): AvailabilitySlotResponse = AvailabilitySlotResponse(
            id = slot.id!!.toString(),
            startsAt = slot.startsAt.toString(),
            endsAt = slot.endsAt.toString(),
            status = slot.status,
            note = slot.note
        )
    }
}

@Serializable
data class BusyWindowResponse(
    val startsAt: String,
    val endsAt: String
)

@Serializable
data class AvailabilityResponse(
    val slots: List<AvailabilitySlotResponse>,
    val busy: List<BusyWindowResponse>
)

// B-026: zapis przedziałów dostępności/niedostępności.

@Serializable
data class AvailabilitySlotRequest(
    val startsAt: String,
    val endsAt: String,
    val status: String? = null,
    val note: String? = null
)

@Serializable
data class AvailabilitySlotsRequest(
    // Opcjonalny zakres: gdy podany, PUT zastępuje wszystkie przedziały obiektu w [from, to)
    // (potrzebne, żeby wyczyścić dzień, w którym nie ma już żadnych przedziałów).
    val from: String? = null,
    val to: String? = null,
    val slots: List<AvailabilitySlotRequest>
)

@Serializable
data class UnavailabilityRequest(
    val startsAt: String,
    val endsAt: String,
    val note: String? = null
)

@Serializable
data class AvailabilityWriteResponse(
    val slots: List<AvailabilitySlotResponse>
)
