import { matchPath } from "react-router"

interface WorkspaceRoute {
  readonly vehicleId?: string | undefined
  readonly panel?: string | undefined
}

function workspaceRoute(pathname: string): WorkspaceRoute | undefined {
  return (
    matchPath("/vehicles/:vehicleId/:panel?", pathname)?.params ??
    matchPath("/diagnostics/:panel?", pathname)?.params
  )
}

export function routeMotion(previous: string, next: string) {
  const origin = workspaceRoute(previous)
  const target = workspaceRoute(next)
  if (next === "/inspection") return "present"
  if (previous === "/inspection") return "dismiss"
  if (previous === "/" && target) return "push"
  if (origin && next === "/") return "pop"
  if (origin && target && origin.vehicleId === target.vehicleId) {
    if (!origin.panel && target.panel) return "present"
    if (origin.panel && !target.panel) return "dismiss"
  }
  return "replace"
}
