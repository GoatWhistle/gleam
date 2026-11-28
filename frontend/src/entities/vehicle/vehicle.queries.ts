import { useQuery } from "@tanstack/react-query"
import { api, unwrap } from "@/shared/api"

export const vehicleKeys = {
  garage: ["vehicles"] as const,
  detail: (id: string) => ["vehicles", id] as const,
  timeline: ["fleet", "timeline"] as const,
}

export const vehiclePath = (id: string) => ({ path: { vehicle_id: id } })

export function useVehicles() {
  return useQuery({
    queryKey: vehicleKeys.garage,
    queryFn: ({ signal }) => unwrap(api.GET("/api/v1/vehicles", { signal })),
  })
}

export function useVehicle(id: string) {
  return useQuery({
    queryKey: vehicleKeys.detail(id),
    queryFn: ({ signal }) =>
      unwrap(api.GET("/api/v1/vehicles/{vehicle_id}", { params: vehiclePath(id), signal })),
    enabled: id.length > 0,
  })
}

export function useFleetTimeline() {
  return useQuery({
    queryKey: vehicleKeys.timeline,
    queryFn: ({ signal }) => unwrap(api.GET("/api/v1/fleet/timeline", { signal })),
  })
}
