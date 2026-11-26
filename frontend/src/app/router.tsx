import { createBrowserRouter } from "react-router"
import { lazyPage } from "./lazy-page"
import { RootError } from "./root-error/root-error"
import { RootLayout } from "./root-layout/root-layout"
import { RouteFallback } from "./route-fallback/route-fallback"

const inspection = lazyPage(() => import("@/pages/inspection/inspection-page"), "InspectionPage")

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <RootError />,
    hydrateFallbackElement: <RouteFallback />,
    children: [
      { index: true, lazy: lazyPage(() => import("@/pages/home/home-page"), "HomePage") },
      { path: "fleet", lazy: lazyPage(() => import("@/pages/fleet/fleet-page"), "FleetPage") },
      { path: "inspection", lazy: inspection },
      {
        path: "vehicles/:vehicleId",
        lazy: lazyPage(() => import("@/pages/vehicle/vehicle-page"), "VehiclePage"),
        children: [{ index: true }, { path: "checks" }, { path: "order" }],
      },
      { path: "vehicles/:vehicleId/camera", lazy: inspection },
      {
        path: "*",
        lazy: lazyPage(() => import("@/pages/not-found/not-found-page"), "NotFoundPage"),
      },
    ],
  },
])
