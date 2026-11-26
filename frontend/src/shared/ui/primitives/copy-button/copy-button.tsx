import { useEffect, useState } from "react"
import { useTranslation } from "../../../i18n"
import { motionMs, Swap } from "../../../motion"
import { Button } from "../button/button"

export interface CopyButtonProps {
  readonly text: string
  readonly label?: string | undefined
}

type CopyState = "idle" | "copied" | "failed"

export function CopyButton({ text, label }: CopyButtonProps) {
  const { t } = useTranslation()
  const [state, setState] = useState<CopyState>("idle")
  useEffect(() => {
    if (state === "idle") return
    const timer = window.setTimeout(() => setState("idle"), motionMs("--delay-feedback"))
    return () => window.clearTimeout(timer)
  }, [state])
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setState("copied")
    } catch {
      setState("failed")
    }
  }
  const caption =
    state === "copied"
      ? t("common:action.copied")
      : state === "failed"
        ? t("common:action.copyFailed")
        : (label ?? t("common:action.copy"))
  return (
    <Button
      variant="secondary"
      size="compact"
      icon={state === "copied" ? "success" : "copy"}
      onClick={() => void copy()}
    >
      <Swap swapKey={state}>
        <span role={state === "idle" ? undefined : "status"}>{caption}</span>
      </Swap>
    </Button>
  )
}
