import type { ReactNode } from "react"
import { useMediaQuery } from "@/shared/hooks"
import { useTranslation } from "@/shared/i18n"
import { DataText, Icon, type IconName } from "@/shared/ui"
import { SceneCard } from "../scene-card/scene-card"
import { EngineCanvas } from "./engine-canvas"
import { faultPart } from "./engine-parts"
import styles from "./engine-scene.module.css"

const WIDE = "(min-width: 64rem)"

export type EngineState = "normal" | "anomaly" | "fault_mismatch" | "check_failed" | "pending"

const CALM_TEXT = {
  normal: "vehicle:engine.healthy",
  check_failed: "vehicle:engine.failed",
  fault_mismatch: "vehicle:engine.mismatch",
  pending: "vehicle:engine.pending",
} as const

const CALM_ICON: Readonly<Record<keyof typeof CALM_TEXT, IconName>> = {
  normal: "success",
  check_failed: "failed",
  fault_mismatch: "mismatch",
  pending: "waiting",
}

function Caption({ state, unit }: { readonly state: EngineState; readonly unit: string | null }) {
  const { t } = useTranslation()
  if (state === "anomaly")
    return (
      <figcaption className={styles.caption} data-tone="danger">
        <Icon name="alert" size="sm" />
        <span className={styles.term}>{t("vehicle:engine.fault")}</span>
        {unit === null ? null : <DataText tagged={false}>{unit}</DataText>}
      </figcaption>
    )
  return (
    <figcaption className={styles.caption} data-tone={state === "normal" ? "success" : "neutral"}>
      <Icon name={CALM_ICON[state]} size="sm" />
      <span>{t(CALM_TEXT[state])}</span>
    </figcaption>
  )
}

interface EngineSceneProps {
  readonly label: string
  readonly header: ReactNode
  readonly state: EngineState
  readonly faultCode: string | null
  readonly unit: string | null
  readonly className?: string | undefined
}

export function EngineScene({
  label,
  header,
  state,
  faultCode,
  unit,
  className,
}: EngineSceneProps) {
  const wide = useMediaQuery(WIDE)
  const broken = state === "anomaly" ? faultPart(faultCode) : null
  if (!wide) return null
  return (
    <SceneCard
      header={header}
      label={label}
      shape="tall"
      className={className}
      footer={<Caption state={state} unit={unit} />}
    >
      <EngineCanvas broken={broken} />
    </SceneCard>
  )
}
