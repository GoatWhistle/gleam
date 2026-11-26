import type { ReactElement } from "react"
import { Trans } from "react-i18next"
import type { MessageKey } from "./i18next"
import { useTranslation } from "./use-translation"

export interface RichMessageProps {
  readonly messageKey: MessageKey
  readonly values: Readonly<Record<string, string>>
  readonly parts: Readonly<Record<string, ReactElement>>
}

export function RichMessage({ messageKey, values, parts }: RichMessageProps) {
  const { t } = useTranslation()
  return <Trans t={t} i18nKey={messageKey} values={values} components={parts} />
}
