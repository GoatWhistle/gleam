import type { CSSProperties } from "react"

interface Plotted {
  readonly value: number | null
}

export function xOf(index: number, count: number): number {
  return ((index + 0.5) / Math.max(1, count)) * 100
}

export function yOf(value: number): number {
  return (1 - Math.min(1, Math.max(0, value))) * 100
}

function runs(points: readonly Plotted[]): { x: number; y: number }[][] {
  const groups: { x: number; y: number }[][] = [[]]
  points.forEach((point, index) => {
    if (point.value === null) groups.push([])
    else groups.at(-1)?.push({ x: xOf(index, points.length), y: yOf(point.value) })
  })
  return groups.filter((group) => group.length > 1)
}

export function segments(points: readonly Plotted[]): string[] {
  return runs(points).map((run) => run.map((p) => `${p.x},${p.y}`).join(" "))
}

export function areas(points: readonly Plotted[]): string[] {
  const known = points.flatMap((point, index) =>
    point.value === null ? [] : [{ x: xOf(index, points.length), y: yOf(point.value) }],
  )
  const first = known[0]
  const last = known.at(-1)
  if (first === undefined || last === undefined || known.length < 2) return []
  const line = known.map((p) => `${p.x},${p.y}`).join(" ")
  return [`${first.x},100 ${line} ${last.x},100`]
}

export function bridges(points: readonly Plotted[]): string[] {
  const known = points.flatMap((point, index) =>
    point.value === null ? [] : [{ index, at: `${xOf(index, points.length)},${yOf(point.value)}` }],
  )
  return known.slice(1).flatMap((point, order) => {
    const previous = known[order]
    return previous !== undefined && point.index - previous.index > 1
      ? [`${previous.at} ${point.at}`]
      : []
  })
}

export function place(x: number, y: number): CSSProperties {
  return { "--x": `${x}%`, "--y": `${y}%` } as CSSProperties
}

export function frameStyle(points: readonly Plotted[], index: number): CSSProperties {
  const point = points[index]
  const x = xOf(Math.max(0, index), points.length)
  const y = point === undefined || point.value === null ? 100 : yOf(point.value)
  return {
    "--count": points.length,
    "--sx": `${x}%`,
    "--sy": `${y}%`,
    "--reveal": `${100 - x}%`,
  } as CSSProperties
}
