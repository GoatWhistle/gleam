import { useEffect, useRef, useState } from "react"
import { useTranslation } from "@/shared/i18n"
import { Button, Card, Icon, type IconName } from "@/shared/ui"
import { exportCrop } from "./export-crop"
import { InspectionViewer, type Source } from "./inspection-viewer"
import styles from "./photo-inspection.module.css"
import { cropPixels, DEFAULT_REGION, scaleRegion } from "./selection"

const SAMPLE = "/media/ignition-coil.webp"
const FORMATS = "image/jpeg,image/png,image/webp,image/avif"

interface ToolProps {
  readonly label: string
  readonly icon: IconName
  readonly onClick: () => void
}

function Tool({ label, icon, onClick }: ToolProps) {
  return (
    <Button
      variant="ghost"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={styles.tool}
    >
      <Icon name={icon} />
    </Button>
  )
}

export function PhotoInspection() {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const image = useRef<HTMLImageElement>(null)
  const [source, setSource] = useState<Source>({ src: SAMPLE, fileName: null })
  const [editing, setEditing] = useState(false)
  const [region, setRegion] = useState(DEFAULT_REGION)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [error, setError] = useState<"formatError" | "loadError" | "exportError" | null>(null)
  const [result, setResult] = useState<"idle" | "saving" | "saved">("idle")
  const downloadUrl = useRef("")
  const generation = useRef(0)
  useEffect(
    () => () => {
      if (source.fileName !== null) URL.revokeObjectURL(source.src)
    },
    [source],
  )
  useEffect(
    () => () => {
      generation.current++
      URL.revokeObjectURL(downloadUrl.current)
    },
    [],
  )
  const changeSource = (next: Source) => {
    generation.current++
    if (source.src !== next.src) setSize({ w: 0, h: 0 })
    setSource(next)
    setRegion(DEFAULT_REGION)
    setEditing(true)
    setError(null)
    setResult("idle")
  }
  const choose = (file: File | undefined) => {
    if (!file) return
    if (!FORMATS.split(",").includes(file.type)) {
      setError("formatError")
      return
    }
    changeSource({ src: URL.createObjectURL(file), fileName: file.name })
  }
  const updateRegion = (next: typeof region) => {
    generation.current++
    setRegion(next)
    setResult("idle")
  }
  const save = async () => {
    if (!image.current || !size.w || result === "saving") return
    const token = ++generation.current
    setResult("saving")
    setError(null)
    try {
      const blob = await exportCrop(image.current, region)
      if (generation.current !== token) return
      URL.revokeObjectURL(downloadUrl.current)
      downloadUrl.current = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = downloadUrl.current
      link.download = `${source.fileName?.replace(/\.[^.]+$/, "") || "ignition-coil"}-crop.png`
      link.click()
      setResult("saved")
    } catch {
      if (generation.current !== token) return
      setError("exportError")
      setResult("idle")
    }
  }
  const dimensions = size.w ? cropPixels(region, size.w, size.h) : null
  const active = editing && dimensions !== null
  const showSample = !editing || (!dimensions && source.fileName !== null)
  return (
    <section className={styles.workspace} aria-label={t("inspection:title")}>
      <InspectionViewer
        source={source}
        imageRef={image}
        region={region}
        active={active}
        onSize={setSize}
        updateRegion={updateRegion}
        onError={() => setError("loadError")}
      />
      <Card
        as="aside"
        className={styles.panel}
        title={editing ? t("inspection:selectionTitle") : t("inspection:chooseTitle")}
        description={editing ? t("inspection:selectionHelp") : t("inspection:chooseHelp")}
      >
        {active ? (
          <div className={styles.selection}>
            <div className={styles.size}>
              <span>{t("inspection:cropSize")}</span>
              <strong>
                {t("inspection:dimensions", { width: dimensions.w, height: dimensions.h })}
              </strong>
            </div>
            <div className={styles.tools}>
              <Tool
                icon="minus"
                label={t("inspection:shrink")}
                onClick={() => updateRegion(scaleRegion(region, 0.8))}
              />
              <Tool
                icon="reset"
                label={t("inspection:reset")}
                onClick={() => updateRegion(DEFAULT_REGION)}
              />
              <Tool
                icon="plus"
                label={t("inspection:grow")}
                onClick={() => updateRegion(scaleRegion(region, 1.25))}
              />
            </div>
            <p id="inspection-help">{t("inspection:keyboard")}</p>
          </div>
        ) : null}
        <div className={styles.actions}>
          {active ? (
            <Button icon="download" pending={result === "saving"} onClick={save}>
              {t("inspection:download")}
            </Button>
          ) : null}
          <Button
            icon="upload"
            variant={active ? "secondary" : "primary"}
            onClick={() => input.current?.click()}
          >
            {editing ? t("inspection:replace") : t("inspection:choose")}
          </Button>
          {showSample ? (
            <Button
              variant="secondary"
              icon="camera"
              onClick={() => changeSource({ src: SAMPLE, fileName: null })}
            >
              {t("inspection:trySample")}
            </Button>
          ) : null}
        </div>
        <input
          hidden
          ref={input}
          type="file"
          accept={FORMATS}
          onChange={(event) => {
            choose(event.target.files?.[0])
            event.target.value = ""
          }}
        />
        {error ? (
          <p role="alert" className={styles.error}>
            <Icon name="alert" size="sm" />
            {t(`inspection:${error}`)}
          </p>
        ) : null}
        <p role="status" className={styles.feedback}>
          {result === "saved" ? t("inspection:saved") : ""}
        </p>
      </Card>
    </section>
  )
}
