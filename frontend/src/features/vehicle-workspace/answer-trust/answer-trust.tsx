import type { Answer } from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { Icon } from "@/shared/ui"
import styles from "./answer-trust.module.css"

const SHOWN_SECTIONS = ["observations", "checks", "repair", "conflicts", "limitations"] as const

function visibleNumbers(answer: Answer): string[] {
  const text = SHOWN_SECTIONS.map((section) => answer[section]).join(" ")
  return answer.unsupported_numbers.filter((value) => text.includes(value))
}

export function AnswerTrust({ answer }: { readonly answer: Answer }) {
  const { t } = useTranslation()
  const removed = answer.unsupported_numbers.length
  const marked = visibleNumbers(answer)
  if (answer.verified_numbers === 0 && removed === 0) return null
  return (
    <div className={styles.trust}>
      {answer.verified_numbers > 0 ? (
        <p className={styles.line}>
          <Icon name="success" size="sm" className={styles.checked} />
          {t("workspace:answer.verifiedCount", { count: answer.verified_numbers })}
        </p>
      ) : null}
      {removed > 0 ? (
        <p className={styles.line}>
          <Icon name="mismatch" size="sm" />
          {t("workspace:answer.removedCount", { count: removed })}
        </p>
      ) : null}
      {marked.length > 0 ? (
        <p className={styles.line}>
          <mark className={styles.sample}>{marked[0]}</mark>
          {t("workspace:answer.unverified")}
        </p>
      ) : null}
    </div>
  )
}
