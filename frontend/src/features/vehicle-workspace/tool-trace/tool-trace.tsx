import { Fragment } from "react"
import type { Message, ToolCall } from "@/entities/vehicle"
import { type MessageKey, useTranslation } from "@/shared/i18n"
import { DataText, Disclosure, Icon, type IconName } from "@/shared/ui"
import { statusKey, toolSummary } from "./tool-summary"
import styles from "./tool-trace.module.css"

type KnownTool = "get_diagnosis" | "search_manual" | "create_ticket_draft"

const TOOL_LABEL: Readonly<Record<KnownTool, MessageKey>> = {
  get_diagnosis: "workspace:tools.get_diagnosis",
  search_manual: "workspace:tools.search_manual",
  create_ticket_draft: "workspace:tools.create_ticket_draft",
}

const TOOL_ICON: Readonly<Record<KnownTool, IconName>> = {
  get_diagnosis: "diagnosis",
  search_manual: "manual",
  create_ticket_draft: "order",
}

const MODE_LABEL: Readonly<Record<NonNullable<Message["mode"]>, MessageKey>> = {
  deepseek: "workspace:mode.deepseek",
  ollama: "workspace:mode.ollama",
  none: "workspace:mode.none",
}

function isKnown(tool: string): tool is KnownTool {
  return tool in TOOL_LABEL
}

function SummaryLine({ call }: { readonly call: ToolCall }) {
  const { t } = useTranslation()
  const text = toolSummary(call.tool, call.summary)
  if (text === null)
    return (
      <DataText tagged={false} className={styles.summary}>
        {call.summary}
      </DataText>
    )
  const status = typeof text.values.status === "string" ? statusKey(text.values.status) : null
  const values = status === null ? text.values : { ...text.values, status: t(status) }
  return <span className={styles.summary}>{t(text.key, values)}</span>
}

interface ToolTraceProps {
  readonly tools: readonly ToolCall[]
  readonly mode: Message["mode"]
}

export function ToolTrace({ tools, mode }: ToolTraceProps) {
  const { t } = useTranslation()
  const label = (call: ToolCall) => (isKnown(call.tool) ? t(TOOL_LABEL[call.tool]) : call.tool)
  const steps = (
    <span className={styles.line}>
      {tools.map((call, index) => (
        <Fragment key={`${call.tool}-${index.toString()}`}>
          {index > 0 ? <Icon name="chevron" size="sm" className={styles.separator} /> : null}
          <span className={styles.step}>
            <Icon name={isKnown(call.tool) ? TOOL_ICON[call.tool] : "info"} size="sm" />
            {label(call)}
          </span>
        </Fragment>
      ))}
    </span>
  )
  return (
    <div className={styles.trace}>
      {tools.length > 0 ? (
        <Disclosure summary={steps}>
          <ul className={styles.details}>
            {tools.map((call, index) => (
              <li key={`${call.tool}-${index.toString()}`}>
                <span className={styles.term}>{label(call)}</span>
                <SummaryLine call={call} />
              </li>
            ))}
            {mode === null || mode === "none" ? null : (
              <li>
                <span className={styles.term}>{t("workspace:tools.model")}</span>
                <span className={styles.summary}>{t(MODE_LABEL[mode])}</span>
              </li>
            )}
          </ul>
        </Disclosure>
      ) : null}
      {mode === "none" ? <p className={styles.mode}>{t("workspace:mode.none")}</p> : null}
    </div>
  )
}
