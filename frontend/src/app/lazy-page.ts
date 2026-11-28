import type { ComponentType } from "react"
import { reloadStaleBuild } from "@/shared/runtime"

type PageModule = Record<string, unknown>

export function lazyPage<Module extends PageModule>(
  load: () => Promise<Module>,
  name: keyof Module & string,
) {
  return async () => {
    const module = await load().catch((error: unknown) => {
      reloadStaleBuild()
      throw error
    })
    return { Component: module[name] as ComponentType }
  }
}
