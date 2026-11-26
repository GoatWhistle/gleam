import type { Ref } from "react"
import { useTranslation } from "@/shared/i18n"
import { Icon } from "@/shared/ui"
import { CropOverlay } from "./crop-overlay"
import styles from "./inspection-viewer.module.css"
import type { Region } from "./selection"

export interface Source {
  readonly src: string
  readonly fileName: string | null
}
interface InspectionViewerProps {
  readonly source: Source
  readonly imageRef: Ref<HTMLImageElement>
  readonly active: boolean
  readonly region: Region
  readonly updateRegion: (region: Region) => void
  readonly onSize: (size: { w: number; h: number }) => void
  readonly onError: () => void
}
export function InspectionViewer({
  source,
  imageRef,
  active,
  region,
  updateRegion,
  onSize,
  onError,
}: InspectionViewerProps) {
  const { t } = useTranslation()
  const name = source.fileName ?? t("inspection:sampleName")
  return (
    <figure className={styles.viewer}>
      <div className={styles.mat}>
        <div className={styles.frame}>
          <img
            key={source.src}
            src={source.src}
            ref={imageRef}
            alt={name}
            className={styles.photo}
            draggable={false}
            onLoad={(event) =>
              onSize({
                w: event.currentTarget.naturalWidth,
                h: event.currentTarget.naturalHeight,
              })
            }
            onError={() => {
              onSize({ w: 0, h: 0 })
              onError()
            }}
          />
          {active ? <CropOverlay region={region} onChange={updateRegion} /> : null}
        </div>
      </div>
      <figcaption className={styles.caption}>
        <div>
          <Icon name="camera" size="sm" />
          <span>{name}</span>
        </div>
        <span>{source.fileName ? t("inspection:local") : t("inspection:sample")}</span>
      </figcaption>
    </figure>
  )
}
