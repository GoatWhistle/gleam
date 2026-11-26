import { useTranslation } from "@/shared/i18n"
import { transitionPreference } from "@/shared/motion"
import { useTheme } from "@/shared/theme"
import { Button, Icon } from "@/shared/ui"

export function ThemeSwitch() {
  const { t } = useTranslation()
  const { theme, setTheme } = useTheme()
  const next = theme === "dark" ? "light" : "dark"
  const label = t(`common:theme.${next}`)
  return (
    <Button
      variant="ghost"
      aria-label={label}
      title={label}
      onClick={(event) =>
        transitionPreference("theme", event.currentTarget, event.detail > 0, () => setTheme(next))
      }
    >
      <Icon name={next === "dark" ? "theme-dark" : "theme-light"} size="md" />
    </Button>
  )
}
