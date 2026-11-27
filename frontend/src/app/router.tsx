import { createBrowserRouter } from "react-router"
import { lazyPage } from "./lazy-page"
import { RootError } from "./root-error/root-error"
import { RootLayout } from "./root-layout/root-layout"
import { RouteFallback } from "./route-fallback/route-fallback"

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <RootError />,
    hydrateFallbackElement: <RouteFallback />,
    children: [
      { index: true, lazy: lazyPage(() => import("@/pages/home/home-page"), "HomePage") },
      { path: "fleet", lazy: lazyPage(() => import("@/pages/fleet/fleet-page"), "FleetPage") },
      {
        path: "vehicles/:vehicleId",
        lazy: lazyPage(() => import("@/pages/vehicle/vehicle-page"), "VehiclePage"),
        children: [
          { index: true, element: null },
          { path: "checks", element: null },
          { path: "order", element: null },
        ],
      },
      {
        path: "*",
        lazy: lazyPage(() => import("@/pages/not-found/not-found-page"), "NotFoundPage"),
      },
    ],
  },
])
