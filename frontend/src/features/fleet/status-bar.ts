import type { CSSProperties } from "react"

export function countStyle(count: number): CSSProperties {
  return { "--count": count } as CSSProperties
}

export function rowStyle(index: number, share: number): CSSProperties {
  return { "--row": index, "--share": share } as CSSProperties
}
