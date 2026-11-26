import { matchPath } from "react-router"

const LAYERS = new Set(["order"])
const LISTS = new Set(["/", "/fleet"])

interface WorkspaceRoute {
  readonly vehicleId?: string | undefined
  readonly panel?: string | undefined
}

function workspaceRoute(pathname: string): WorkspaceRoute | undefined {
  return matchPath("/vehicles/:vehicleId/:panel?", pathname)?.params
}

function isLayer(route: WorkspaceRoute): boolean {
  return route.panel !== undefined && LAYERS.has(route.panel)
}

export function routeMotion(previous: string, next: string) {
  const origin = workspaceRoute(previous)
  const target = workspaceRoute(next)
  if (next === "/inspection" || target?.panel === "camera") return "present"
  if (previous === "/inspection" || origin?.panel === "camera") return "dismiss"
  if (LISTS.has(previous) && target) return "push"
  if (origin && LISTS.has(next)) return "pop"
  if (origin && target && origin.vehicleId === target.vehicleId) {
    if (isLayer(origin) !== isLayer(target)) return "instant"
  }
  return "replace"
}
