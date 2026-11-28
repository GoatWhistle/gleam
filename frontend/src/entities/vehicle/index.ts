export { CheckFigures } from "./check-figures/check-figures"
export { FiguresLegend } from "./check-figures/figures-legend"
export {
  CHECK_STATE_ICON,
  CHECK_STATE_LABEL,
  CHECK_STATE_TONE,
  type CheckState,
  checkState,
  QUALITY_LABEL,
} from "./check-state"
export { CheckStatus } from "./check-status/check-status"
export { FaultCode } from "./fault-code/fault-code"
export {
  FLEET_STATUS_ICON,
  FLEET_STATUS_LABEL,
  FLEET_STATUS_MEANING,
  FLEET_STATUS_TONE,
  FLEET_STATUSES,
  type FleetStatus,
} from "./fleet-status"
export { FleetStatusBadge } from "./fleet-status-badge/fleet-status-badge"
export { FleetStatusIcon } from "./fleet-status-icon/fleet-status-icon"
export {
  scoresTrend,
  scoreTrend,
  TREND_ICON,
  TREND_LABEL,
  TREND_TONE,
  type Trend,
  trendChecks,
} from "./score-trend"
export {
  needsAcknowledgement,
  orderedReasons,
  type RefusalReason,
  refusalText,
  URGENCY_ICON,
  URGENCY_LABEL,
  URGENCY_LEVELS,
  URGENCY_MEANING,
  URGENCY_TONE,
  type Urgency,
  type UrgencyReason,
  urgencyReasonText,
} from "./ticket-terms"
export { UrgencyBasis, UrgencySummary } from "./urgency-summary/urgency-summary"
export { CHECK_PARAM, checkSearch, useSelectedCheck } from "./use-check-param"
export { type MutationProgress, useLatestMutation } from "./use-latest-mutation"
export {
  type QuestionInput,
  type TicketInput,
  useAskAgent,
  useDraftTicket,
  useRequestDiagnosis,
  useRequestExplanation,
  useSubmitTicket,
  vehicleMutationKeys,
} from "./vehicle.mutations"
export {
  useFleetTimeline,
  useVehicle,
  useVehicles,
  vehicleKeys,
  vehiclePath,
} from "./vehicle.queries"
export type {
  Answer,
  CheckStatus as CheckStatusCode,
  CheckSummary,
  Citation,
  Diagnosis,
  DraftResult,
  FleetWeek,
  Message,
  Outcome,
  Reference,
  SignalQuality,
  Ticket,
  TicketDraft,
  ToolCall,
  Vehicle,
  VehicleDetail,
  VerdictWarning,
} from "./vehicle.types"
export { VehicleIcon } from "./vehicle-icon/vehicle-icon"
export { VehicleList } from "./vehicle-list/vehicle-list"
export {
  FLEET_VEHICLE_PARAM,
  fleetSelectionSearch,
  ORIGIN_LABEL,
  ORIGIN_PATH,
  originHref,
  readVehicleOrigin,
  rememberVehicleOrigin,
  useVehicleOrigin,
  type VehicleOrigin,
} from "./vehicle-origin"
export { VehicleRow, vehicleHref } from "./vehicle-row/vehicle-row"
export {
  BODY_ICON,
  BODY_LABEL,
  FUEL_LABEL,
  type FuelKind,
  fuelKind,
  type VehicleBody,
  vehicleBody,
  vehicleName,
} from "./vehicle-terms"
export { VehicleTile } from "./vehicle-tile/vehicle-tile"
export {
  ANOMALY_SCORE_LINE,
  allowsTicket,
  answersQuestion,
  explanationOf,
  isAnomaly,
  OUTCOME_ADVICE,
  OUTCOME_ICON,
  OUTCOME_KIND,
  OUTCOME_LABEL,
  OUTCOME_TONE,
  type OutcomeKind,
  RECHECK_CONFIDENCE,
  verdictMessage,
  WARNING_ICON,
  WARNING_TEXT,
} from "./verdict"
export {
  CONFIDENCE_LABEL,
  CONFIDENCE_STEPS,
  CONFIDENCE_TONE,
  type ConfidenceLevel,
  confidenceLevel,
  confidenceSteps,
  type VerdictAction,
  verdictAction,
  verdictReasons,
} from "./verdict-action"
