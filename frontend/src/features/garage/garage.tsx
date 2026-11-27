import { useId, useMemo, useState } from "react"
import { useNavigate } from "react-router"
import { useVehicles, type Vehicle, vehicleHref, vehicleName } from "@/entities/vehicle"
import { useStoredChoice } from "@/shared/hooks"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { useLoadingIndicator, withViewTransition } from "@/shared/motion"
import { Button, ButtonLink } from "@/shared/ui"
import styles from "./garage.module.css"
import {
  type BodyFilter,
  bodyCounts,
  filterCounts,
  garageOrder,
  matchesBody,
  matchesFilter,
  matchesQuery,
} from "./garage-filter"
import { GarageFilters } from "./garage-filters/garage-filters"
import { GarageResults } from "./garage-results"
import { GarageSearch } from "./garage-search/garage-search"
import { useGarageFilter } from "./use-garage-filter"

const PANELS = ["open", "closed"] as const
const PANEL_KEY = "gleam-garage-filters"

function Hint({ query, found }: { readonly query: string; readonly found: readonly Vehicle[] }) {
  const { t } = useTranslation()
  const format = useFormatters()
  const single = query.trim() !== "" && found.length === 1 ? found[0] : undefined
  if (single !== undefined)
    return (
      <span className={styles.found}>
        {t("home:search.found", { garage: single.garage_no, name: vehicleName(single) })}
        <ButtonLink to={vehicleHref(single.vehicle_id)} size="compact" icon="chat">
          {t("home:search.open")}
        </ButtonLink>
      </span>
    )
  if (query.trim() !== "") return t("home:search.count", { count: format.integer(found.length) })
  return null
}

function PanelToggle({
  open,
  controls,
  onToggle,
}: {
  readonly open: boolean
  readonly controls: string
  readonly onToggle: () => void
}) {
  const { t } = useTranslation()
  return (
    <div className={styles.bar}>
      <Button
        variant="ghost"
        size="compact"
        icon="expand"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls={controls}
        onClick={onToggle}
      >
        {t(open ? "home:filter.hide" : "home:filter.show")}
      </Button>
    </div>
  )
}

export function Garage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const query = useVehicles()
  const [filter, setFilter] = useGarageFilter()
  const [text, setText] = useState("")
  const [body, setBody] = useState<BodyFilter>("all")
  const [panel, setPanel] = useStoredChoice(PANEL_KEY, PANELS, "open")
  const panelId = useId()
  const open = panel === "open"
  const indicator = useLoadingIndicator({
    pending: query.isFetching,
    hasData: query.data !== undefined,
  })
  const ordered = useMemo(() => garageOrder(query.data ?? []), [query.data])
  const found = ordered.filter((vehicle) => matchesQuery(vehicle, text))
  const statusCounts = filterCounts(found.filter((vehicle) => matchesBody(vehicle, body)))
  const typeCounts = bodyCounts(found.filter((vehicle) => matchesFilter(vehicle, filter)))
  const visible = found.filter(
    (vehicle) => matchesFilter(vehicle, filter) && matchesBody(vehicle, body),
  )
  const single = text.trim() !== "" && found.length === 1 ? found[0] : undefined
  return (
    <div className={styles.garage}>
      <section className={styles.hero}>
        <h1 className={styles.title}>{t("home:title")}</h1>
        <GarageSearch
          value={text}
          onChange={setText}
          hint={<Hint query={text} found={found} />}
          onSubmit={() => {
            if (single !== undefined)
              void navigate(vehicleHref(single.vehicle_id), { viewTransition: true })
          }}
        />
      </section>
      <div className={styles.content} data-filters={panel}>
        {query.data === undefined ? null : (
          <PanelToggle
            open={open}
            controls={panelId}
            onToggle={() =>
              void withViewTransition("layout", () => setPanel(open ? "closed" : "open"))
            }
          />
        )}
        {query.data === undefined || !open ? null : (
          <aside id={panelId} className={styles.side}>
            <GarageFilters
              status={filter}
              body={body}
              statusCounts={statusCounts}
              bodyCounts={typeCounts}
              onStatus={(value) => void withViewTransition("layout", () => setFilter(value))}
              onBody={(value) => void withViewTransition("layout", () => setBody(value))}
            />
          </aside>
        )}
        <GarageResults
          query={query}
          indicator={indicator}
          vehicles={visible}
          found={single !== undefined}
        />
      </div>
    </div>
  )
}
