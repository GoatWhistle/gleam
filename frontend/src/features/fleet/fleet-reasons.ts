import { checkState, orderedReasons, urgencyReasonText, type Vehicle } from "@/entities/vehicle"
import type { MessageKey } from "@/shared/i18n"

export function fleetReasons(vehicle: Vehicle): MessageKey[] {
  const state = checkState(vehicle.latest_check)
  if (state === "check_failed") return ["fleet:reason.recording_failed"]
  if (state === "fault_mismatch") return ["fleet:reason.fault_mismatch"]
  if (state === "pending") return ["fleet:reason.no_check"]
  return orderedReasons(vehicle.fleet_reasons).flatMap((reason) => {
    const text = urgencyReasonText(reason)
    return text === null ? [] : [text]
  })
}
