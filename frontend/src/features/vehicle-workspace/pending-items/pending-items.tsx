import type { ReactNode } from "react"
import type { MutationProgress, QuestionInput, VehicleDetail } from "@/entities/vehicle"
import { useErrorText, useTranslation } from "@/shared/i18n"
import { Banner, Button, DataText, Icon } from "@/shared/ui"
import { MessageShell } from "../message-shell/message-shell"
import { PendingReply } from "../pending-reply/pending-reply"
import type { ChatActions } from "../use-chat-actions"
import styles from "./pending-items.module.css"

type Kind = "diagnosis" | "explanation" | "question"

interface PendingItemsProps {
  readonly vehicle: VehicleDetail
  readonly actions: ChatActions
}

interface FailureProps {
  readonly title: string
  readonly error: unknown
  readonly onRetry: () => void
}

function Failure({ title, error, onRetry }: FailureProps) {
  const { t } = useTranslation()
  const errorText = useErrorText()
  return (
    <li className={styles.failure}>
      <Banner
        tone="danger"
        icon="alert"
        title={title}
        live
        action={
          <Button variant="secondary" size="compact" icon="retry" onClick={onRetry}>
            {t("common:action.retry")}
          </Button>
        }
      >
        <p>{errorText(error)}</p>
      </Banner>
    </li>
  )
}

interface ProgressProps {
  readonly vehicle: VehicleDetail
  readonly actions: ChatActions
}

function DiagnosisProgress({ actions }: ProgressProps) {
  const { t } = useTranslation()
  const progress = actions.progress.diagnosis
  const session = progress?.variables ?? ""
  if (progress?.status === "pending")
    return (
      <PendingReply
        label={t("workspace:pending.diagnosis", { session })}
        since={progress.submittedAt}
      />
    )
  if (progress?.status !== "error") return null
  return (
    <Failure
      title={t("workspace:failed.diagnosis", { session })}
      error={progress.error}
      onRetry={() => actions.requestDiagnosis(session)}
    />
  )
}

function ExplanationProgress({ vehicle, actions }: ProgressProps) {
  const { t } = useTranslation()
  const progress = actions.progress.explanation
  const session = progress?.variables ?? ""
  if (progress?.status === "pending")
    return (
      <PendingReply
        label={t("workspace:pending.explanation", { engine: vehicle.engine_model })}
        hint={t("workspace:pending.slow")}
        since={progress.submittedAt}
      />
    )
  if (progress?.status !== "error") return null
  return (
    <Failure
      title={t("workspace:failed.explanation", { session })}
      error={progress.error}
      onRetry={() => actions.explain(session)}
    />
  )
}

function QuestionProgress({ actions }: ProgressProps) {
  const { t } = useTranslation()
  const progress = actions.progress.question
  const asked = progress?.variables
  if (asked === undefined || (progress?.status !== "pending" && progress?.status !== "error"))
    return null
  const failed = progress.status === "error"
  const status = (
    <span className={styles.delivery} data-failed={failed}>
      <Icon name={failed ? "alert" : "waiting"} size="sm" />
      {t(failed ? "workspace:delivery.failed" : "workspace:delivery.sending")}
    </span>
  )
  return (
    <>
      <MessageShell author="technician" status={status}>
        <DataText as="p" tagged={false} className={styles.question}>
          {asked.text}
        </DataText>
      </MessageShell>
      {failed ? (
        <Failure
          title={t("vehicle:chat.failed")}
          error={progress.error}
          onRetry={() => void actions.ask(asked).catch(() => undefined)}
        />
      ) : (
        <PendingReply
          label={t("workspace:pending.question")}
          hint={t("workspace:pending.slow")}
          since={progress.submittedAt}
        />
      )}
    </>
  )
}

const VIEWS: Readonly<Record<Kind, (props: ProgressProps) => ReactNode>> = {
  diagnosis: DiagnosisProgress,
  explanation: ExplanationProgress,
  question: QuestionProgress,
}

function submitted(progress: MutationProgress<string | QuestionInput> | undefined): number {
  return progress?.submittedAt ?? 0
}

export function PendingItems({ vehicle, actions }: PendingItemsProps) {
  const kinds: Kind[] = ["diagnosis", "explanation", "question"]
  const ordered = kinds.sort(
    (left, right) => submitted(actions.progress[left]) - submitted(actions.progress[right]),
  )
  return ordered.map((kind) => {
    const View = VIEWS[kind]
    return <View key={kind} vehicle={vehicle} actions={actions} />
  })
}
