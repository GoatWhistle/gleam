import { useState } from "react"
import { Icon } from "@/shared/ui"

const portraits = new Set(["camry", "tiguan", "rio"])

interface VehiclePortraitProps {
  readonly portrait: string | null
}

export function VehiclePortrait({ portrait }: VehiclePortraitProps) {
  const [failed, setFailed] = useState<string | null>(null)
  if (!portrait || !portraits.has(portrait) || portrait === failed)
    return <Icon name="vehicle" size="xl" />
  return <img src={`/media/vehicle-${portrait}.webp`} alt="" onError={() => setFailed(portrait)} />
}
