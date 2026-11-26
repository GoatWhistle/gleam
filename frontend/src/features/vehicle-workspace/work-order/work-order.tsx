import { useSaveWorkOrder, type VehicleDetail } from "@/entities/vehicle"
import { useTranslation } from "@/shared/i18n"
import { Button, Icon } from "@/shared/ui"
import { useVehicleDraft } from "../use-vehicle-draft"
import styles from "./work-order.module.css"

interface WorkOrderProps {
  readonly id: string
  readonly vehicle: VehicleDetail | undefined
}

export function WorkOrder({ id, vehicle }: WorkOrderProps) {
  const { t } = useTranslation()
  const saved = vehicle?.work_order ?? ""
  const draft = useVehicleDraft(id, "order", saved)
  const mutation = useSaveWorkOrder(id)
  const changed = draft.text.trim() !== saved.trim()
  const canSave = Boolean(vehicle && changed && !mutation.isPending)
  async function save() {
    if (!canSave) return
    try {
      await mutation.mutateAsync(draft.text.trim())
      draft.update(null)
    } catch {
      return
    }
  }
  return (
    <form
      className={styles.editor}
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <label htmlFor="work-order-text" className={styles.label}>
        {t("vehicle:order.works")}
      </label>
      <textarea
        id="work-order-text"
        rows={5}
        maxLength={4000}
        disabled={!id}
        value={draft.text}
        readOnly={mutation.isPending}
        placeholder={t("vehicle:order.placeholder")}
        className={styles.input}
        onChange={(event) => draft.update(event.target.value)}
      />
      <footer className={styles.footer}>
        <Button
          type="submit"
          icon="order"
          disabled={!canSave && !mutation.isPending}
          pending={mutation.isPending}
        >
          {t("vehicle:order.save")}
        </Button>
        {mutation.isSuccess && !changed ? (
          <span role="status" className={styles.saved}>
            <Icon name="success" size="sm" />
            {t("vehicle:order.saved")}
          </span>
        ) : null}
        {mutation.isError ? (
          <span role="alert" className={styles.error}>
            {t("vehicle:order.failed")}
          </span>
        ) : null}
      </footer>
    </form>
  )
}
