import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api, unwrap, type VehicleContract } from "@/shared/api"

export type Vehicle = VehicleContract["schemas"]["Vehicle"]
export type VehicleDetail = VehicleContract["schemas"]["VehicleDetail"]

const garageKey = ["vehicles"] as const
const detailKey = (id: string) => [...garageKey, id] as const
const params = (id: string) => ({ path: { vehicle_id: id } })

export function useVehicles() {
  return useQuery({
    queryKey: garageKey,
    queryFn: ({ signal }) => unwrap(api.GET("/api/v1/vehicles", { signal })),
    retry: false,
  })
}

export function useVehicle(id: string) {
  return useQuery({
    queryKey: detailKey(id),
    queryFn: ({ signal }) =>
      unwrap(api.GET("/api/v1/vehicles/{vehicle_id}", { params: params(id), signal })),
    enabled: id.length > 0,
    retry: false,
  })
}

function useUpdateVehicle(id: string, save: (text: string) => Promise<VehicleDetail>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: save,
    scope: { id: `vehicle-${id}` },
    onSuccess: (vehicle) => {
      client.setQueryData(detailKey(id), vehicle)
      void client.invalidateQueries({ queryKey: garageKey, exact: true })
    },
  })
}

export function useSendMessage(id: string) {
  return useUpdateVehicle(id, (text) =>
    unwrap(
      api.POST("/api/v1/vehicles/{vehicle_id}/messages", { params: params(id), body: { text } }),
    ),
  )
}

export function useSaveWorkOrder(id: string) {
  return useUpdateVehicle(id, (text) =>
    unwrap(
      api.PUT("/api/v1/vehicles/{vehicle_id}/work-order", { params: params(id), body: { text } }),
    ),
  )
}
