import { expect, test } from "@playwright/test"
import en from "../src/shared/i18n/locales/en/common.json" with { type: "json" }
import home from "../src/shared/i18n/locales/en/home.json" with { type: "json" }
import inspection from "../src/shared/i18n/locales/en/inspection.json" with { type: "json" }
import vehicle from "../src/shared/i18n/locales/en/vehicle.json" with { type: "json" }

test.use({ viewport: { width: 375, height: 812 }, reducedMotion: "reduce" })

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => localStorage.setItem("app-locale", "en"))
})

test("garage retries, keeps an empty response distinct and opens independent tools", async ({
  page,
}) => {
  let available = false
  await page.route("**/api/v1/vehicles", (route) => {
    return available
      ? route.fulfill({ json: [] })
      : route.fulfill({ status: 503, json: { code: "server_unavailable" } })
  })
  await page.goto("/")
  await expect(page.getByText(home.unavailable.title)).toBeVisible()
  available = true
  await page.getByRole("button", { name: en.action.retry }).click()
  await expect(page.getByText(home.empty.title)).toBeVisible()
  await page.getByRole("link", { name: home.openDiagnostics }).click()
  await expect(page.getByText(vehicle.select.chat)).toBeVisible()
  await page.getByRole("link", { name: vehicle.panels.scanner, exact: true }).click()
  await expect(page.getByText(vehicle.select.scanner)).toBeVisible()
  await page
    .getByRole("navigation", { name: en.shell.navigation })
    .getByRole("link", { name: en.shell.inspection })
    .click()
  await page.getByRole("button", { name: inspection.trySample }).click()
  const download = page.waitForEvent("download")
  await page.getByRole("button", { name: inspection.download }).click()
  expect((await download).suggestedFilename()).toBe("ignition-coil-crop.png")
})

test("an unavailable vehicle retains its draft and camera return path", async ({ page }) => {
  await page.route("**/api/v1/vehicles/v01", (route) =>
    route.fulfill({ status: 404, json: { detail: "Not Found" } }),
  )
  await page.goto("/vehicles/v01")
  await expect(page.getByRole("alert")).toContainText(vehicle.unavailable.chat)
  await page.getByRole("textbox").fill("Noise at idle")
  await expect(page.getByRole("button", { name: vehicle.chat.send })).toBeDisabled()
  await page.getByRole("link", { name: vehicle.chat.camera }).click()
  await expect(page).toHaveURL(/\/vehicles\/v01\/camera$/)
  await page.getByRole("link", { name: inspection.backVehicle }).click()
  await expect(page.getByRole("textbox")).toHaveValue("Noise at idle")
  await page.goto("/vehicles/v02")
  await expect(page.getByRole("textbox")).toHaveValue("")
})
