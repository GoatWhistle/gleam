import {
  BODY_LABEL,
  FLEET_STATUS_LABEL,
  FLEET_STATUSES,
  type Vehicle,
  vehicleBody,
} from "@/entities/vehicle"
import { useFormatters, useTranslation } from "@/shared/i18n"
import { Button, Checkbox, Icon, Popover } from "@/shared/ui"
import {
  BODIES,
  type GarageSelection,
  matchesBodies,
  matchesStatuses,
  NO_SELECTION,
  selectionSize,
  toggled,
} from "../garage-filter"
import styles from "./filter-menu.module.css"

interface FilterMenuProps {
  readonly vehicles: readonly Vehicle[]
  readonly selection: GarageSelection
  readonly onChange: (selection: GarageSelection) => void
}

export function FilterMenu({ vehicles, selection, onChange }: FilterMenuProps) {
  const { t } = useTranslation()
  const format = useFormatters()
  const size = selectionSize(selection)
  const label = size === 0 ? t("home:filter.open") : t("home:filter.active", { count: size })
  return (
    <Popover
      label={t("home:filter.open")}
      trigger={(props) => (
        <Button
          {...props}
          variant="ghost"
          className={styles.trigger}
          aria-label={label}
          title={label}
        >
          <Icon name="filter" />
          {size === 0 ? null : <span className={styles.badge}>{format.integer(size)}</span>}
        </Button>
      )}
    >
      <div className={styles.columns}>
        <fieldset className={styles.group}>
          <legend className={styles.legend}>{t("home:filter.status")}</legend>
          {FLEET_STATUSES.map((status) => (
            <Checkbox
              key={status}
              checked={selection.statuses.includes(status)}
              onChange={() =>
                onChange({ ...selection, statuses: toggled(selection.statuses, status) })
              }
            >
              <span className={styles.option}>
                <span className={styles.swatch} data-status={status} aria-hidden="true" />
                <span className={styles.name}>{t(FLEET_STATUS_LABEL[status])}</span>
                <span className={styles.count}>
                  {format.integer(
                    vehicles.filter(
                      (vehicle) =>
                        vehicle.fleet_status === status && matchesBodies(vehicle, selection.bodies),
                    ).length,
                  )}
                </span>
              </span>
            </Checkbox>
          ))}
        </fieldset>
        <fieldset className={styles.group}>
          <legend className={styles.legend}>{t("home:filter.body")}</legend>
          {BODIES.map((body) => (
            <Checkbox
              key={body}
              checked={selection.bodies.includes(body)}
              onChange={() => onChange({ ...selection, bodies: toggled(selection.bodies, body) })}
            >
              <span className={styles.option}>
                <span className={styles.name}>{t(BODY_LABEL[body])}</span>
                <span className={styles.count}>
                  {format.integer(
                    vehicles.filter(
                      (vehicle) =>
                        vehicleBody(vehicle.vehicle_type) === body &&
                        matchesStatuses(vehicle, selection.statuses),
                    ).length,
                  )}
                </span>
              </span>
            </Checkbox>
          ))}
        </fieldset>
      </div>
      {size === 0 ? null : (
        <Button
          variant="secondary"
          size="compact"
          icon="reset"
          onClick={() => onChange(NO_SELECTION)}
        >
          {t("home:filter.reset")}
        </Button>
      )}
    </Popover>
  )
}
