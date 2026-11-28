import { useMemo, useState } from "react"
import { useNavigate } from "react-router"
import { useVehicles, type Vehicle, vehicleHref, vehicleName } from "@/entities/vehicle"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { useLoadingIndicator } from "@/shared/motion"
import { ButtonLink } from "@/shared/ui"
import { FilterMenu } from "./filter-menu/filter-menu"
import styles from "./garage.module.css"
import {
  type GarageSelection,
  garageOrder,
  matchesQuery,
  matchesSelection,
  NO_SELECTION,
} from "./garage-filter"
import { GarageResults } from "./garage-results"
import { GarageSearch } from "./garage-search/garage-search"

function Hint({ query, found }: { readonly query: string; readonly found: readonly Vehicle[] }) {
  const { t } = useTranslation()
  const format = useFormatters()
  const single = query.trim() !== "" && found.length === 1 ? found[0] : undefined
  if (single !== undefined)
    return (
      <span className={styles.found}>
        <span className="visually-hidden">
          {t("home:search.found", { garage: single.garage_no, name: vehicleName(single) })}
        </span>
        <ButtonLink to={vehicleHref(single.vehicle_id)} size="compact" icon="chat">
          {t("home:search.open")}
        </ButtonLink>
      </span>
    )
  if (query.trim() !== "" && found.length > 0)
    return t("home:search.count", { count: format.integer(found.length) })
  return null
}

export function Garage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const query = useVehicles()
  const [text, setText] = useState("")
  const [selection, setSelection] = useState<GarageSelection>(NO_SELECTION)
  const indicator = useLoadingIndicator({
    pending: query.isFetching,
    hasData: query.data !== undefined,
  })
  const ordered = useMemo(() => garageOrder(query.data ?? []), [query.data])
  const found = ordered.filter((vehicle) => matchesQuery(vehicle, text))
  const visible = found.filter((vehicle) => matchesSelection(vehicle, selection))
  const single = text.trim() !== "" && found.length === 1 ? found[0] : undefined
  return (
    <div className={styles.garage}>
      <section className={styles.hero}>
        <h1 className={styles.title}>{t("home:title")}</h1>
        <GarageSearch
          value={text}
          onChange={setText}
          hint={<Hint query={text} found={found} />}
          tools={
            query.data === undefined ? null : (
              <FilterMenu vehicles={found} selection={selection} onChange={setSelection} />
            )
          }
          onSubmit={() => {
            if (single !== undefined)
              void navigate(vehicleHref(single.vehicle_id), { viewTransition: true })
          }}
        />
      </section>
      <GarageResults
        query={query}
        indicator={indicator}
        vehicles={visible}
        found={single !== undefined}
        searching={text.trim() !== "" && found.length === 0}
      />
    </div>
  )
}
