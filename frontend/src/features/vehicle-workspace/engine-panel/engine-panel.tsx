import { EngineScene } from "@/entities/scene3d"
import { checkState, useSelectedCheck, type VehicleDetail } from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { DataText, Icon } from "@/shared/ui"
import styles from "./engine-panel.module.css"

export function EnginePanel({ vehicle }: { readonly vehicle: VehicleDetail }) {
  const { t } = useTranslation()
  const { selected } = useSelectedCheck(vehicle.checks)
  return (
    <EngineScene
      label={t("vehicle:engine.label", { engine: vehicle.engine_model })}
      state={checkState(selected)}
      faultCode={selected?.anomaly_type ?? null}
      unit={selected?.anomaly_title ?? selected?.anomaly_type ?? null}
      header={
        <span className={styles.model}>
          <Icon name="engine" size="sm" />
          <DataText tagged={false}>{vehicle.engine_model}</DataText>
        </span>
      }
    />
  )
}
