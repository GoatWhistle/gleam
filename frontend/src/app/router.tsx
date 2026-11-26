import { createBrowserRouter } from "react-router"
import { lazyPage } from "./lazy-page"
import { RootError } from "./root-error/root-error"
import { RootLayout } from "./root-layout/root-layout"
import { RouteFallback } from "./route-fallback/route-fallback"

const vehicle = lazyPage(() => import("@/pages/vehicle/vehicle-page"), "VehiclePage")
const inspection = lazyPage(() => import("@/pages/inspection/inspection-page"), "InspectionPage")

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <RootError />,
    hydrateFallbackElement: <RouteFallback />,
    children: [
      { index: true, lazy: lazyPage(() => import("@/pages/home/home-page"), "HomePage") },
      { path: "diagnostics", lazy: vehicle },
      { path: "diagnostics/scanner", lazy: vehicle },
      { path: "diagnostics/order", lazy: vehicle },
      { path: "inspection", lazy: inspection },
      { path: "vehicles/:vehicleId", lazy: vehicle },
      { path: "vehicles/:vehicleId/scanner", lazy: vehicle },
      { path: "vehicles/:vehicleId/order", lazy: vehicle },
      { path: "vehicles/:vehicleId/camera", lazy: inspection },
      {
        path: "*",
        lazy: lazyPage(() => import("@/pages/not-found/not-found-page"), "NotFoundPage"),
      },
    ],
  },
])
