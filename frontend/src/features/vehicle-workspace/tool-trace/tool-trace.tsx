import { Fragment } from "react"
import type { Message, ToolCall } from "@/entities/vehicle"
import { type MessageKey, useTranslation } from "@/shared/i18n"
import { DataText, Disclosure, Icon, type IconName } from "@/shared/ui"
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

interface ToolTraceProps {
  readonly tools: readonly ToolCall[]
  readonly mode: Message["mode"]
}

export function ToolTrace({ tools, mode }: ToolTraceProps) {
  const { t } = useTranslation()
  const label = (call: ToolCall) => (isKnown(call.tool) ? t(TOOL_LABEL[call.tool]) : call.tool)
  return (
    <div className={styles.trace}>
      <p className={styles.line}>
        {tools.map((call, index) => (
          <Fragment key={`${call.tool}-${index.toString()}`}>
            <span className={styles.step}>
              <Icon name={isKnown(call.tool) ? TOOL_ICON[call.tool] : "info"} size="sm" />
              {label(call)}
            </span>
            <Icon name="chevron" size="sm" className={styles.separator} />
          </Fragment>
        ))}
        <span className={styles.step}>{t("workspace:tools.answer")}</span>
      </p>
      {mode === "none" ? <p className={styles.mode}>{t("workspace:mode.none")}</p> : null}
      {tools.length > 0 ? (
        <Disclosure summary={t("workspace:tools.details")}>
          <ul className={styles.details}>
            {tools.map((call, index) => (
              <li key={`${call.tool}-${index.toString()}`}>
                <span className={styles.term}>{label(call)}</span>
                <DataText tagged={false} className={styles.summary}>
                  {call.summary}
                </DataText>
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
    </div>
  )
}
