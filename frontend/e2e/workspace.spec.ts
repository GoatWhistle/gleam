import { expect, type Page, test } from "@playwright/test"
import common from "../src/shared/i18n/locales/en/common.json" with { type: "json" }
import fleet from "../src/shared/i18n/locales/en/fleet.json" with { type: "json" }
import home from "../src/shared/i18n/locales/en/home.json" with { type: "json" }
import vehicle from "../src/shared/i18n/locales/en/vehicle.json" with { type: "json" }
import workspace from "../src/shared/i18n/locales/en/workspace.json" with { type: "json" }

test.use({ viewport: { width: 375, height: 812 }, reducedMotion: "reduce" })

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => localStorage.setItem("app-locale", "en"))
})

async function requestVerdict(page: Page): Promise<void> {
  await expect(page.locator("#main h1")).toBeVisible()
  const first = page.getByRole("button", { name: workspace.diagnose })
  if (await first.isVisible()) await first.click()
}

test("the garage groups the fleet by status and finds a vehicle by a spoken plate", async ({
  page,
}) => {
  await page.goto("/")
  await expect(page.locator("#main li a")).toHaveCount(50)
  await page.getByRole("button", { name: home.filter.open }).click()
  await page.getByRole("checkbox", { name: new RegExp(`^${vehicle.fleet.status.normal}`) }).check()
  await expect(page.locator("#main li a")).toHaveCount(25)
  await page
    .getByRole("checkbox", { name: new RegExp(`^${vehicle.fleet.status.normal}`) })
    .uncheck()
  await page.keyboard.press("Escape")
  await expect(page.locator("#main li a")).toHaveCount(50)
  await page
    .getByRole("searchbox", { name: home.search.label })
    .fill(`${String.fromCodePoint(0x0430)} 001 ${String.fromCodePoint(0x043c, 0x0441)}`)
  await expect(page.locator("#main li a")).toHaveCount(1)
  await page.getByRole("link", { name: home.search.open }).click()
  await expect(page).toHaveURL(/\/vehicles\/A001MC178/)
})

test("the fleet mode shows quarantine first and opens the priority vehicle with its history", async ({
  page,
}) => {
  await page.goto("/")
  await page.getByRole("link", { name: common.shell.fleet }).click()
  await expect(page).toHaveURL(/\/fleet$/)
  const table = page.getByRole("region", { name: fleet.list })
  const quarantined = table.getByRole("list", { name: vehicle.fleet.status.quarantine })
  await expect(table.getByRole("link")).toHaveCount(25)
  await expect(quarantined.getByRole("link")).toHaveCount(17)
  const quarantine = page.getByRole("radio", {
    name: new RegExp(`^${vehicle.fleet.status.quarantine}`),
  })
  await expect(quarantine).toHaveAccessibleName(/\b17\b/)
  await quarantine.check()
  await expect(table.getByRole("link")).toHaveCount(17)
  const first = quarantined.getByRole("link").first()
  const garage = (await first.locator("strong").textContent()) ?? ""
  await first.click()
  await expect(page).toHaveURL(/\/fleet\?vehicle=/)
  const history = page.getByRole("dialog", { name: garage })
  await expect(history.getByRole("heading", { name: fleet.history.checks })).toBeVisible()
  await expect(history.getByRole("img", { name: vehicle.fleet.status.quarantine })).toBeVisible()
  await history.getByRole("link", { name: fleet.history.open }).click()
  await expect(page).toHaveURL(/\/vehicles\/[^/?]+$/)
  const vehicleId = new URL(page.url()).pathname.split("/").at(-1) ?? ""
  await page.getByRole("button", { name: workspace.deviation.show }).click()
  await expect(page.getByText(workspace.deviation.title, { exact: true }).first()).toBeVisible()
  await expect(page.locator("#main header").first()).toContainText(vehicle.fleet.status.quarantine)
  await page.locator("#main").getByRole("link", { name: common.shell.fleet }).click()
  await expect(page).toHaveURL(new RegExp(`/fleet\\?vehicle=${vehicleId}$`))
  await expect(page.getByRole("dialog", { name: garage })).toBeVisible()
  await expect(page.getByRole("radio", { checked: true })).toHaveAccessibleName(
    new RegExp(`^${vehicle.fleet.status.quarantine}`),
  )
})

test("a normal check returns its verdict without a ticket action", async ({ page }) => {
  await page.goto("/vehicles/E549YT198?check=S-0012")
  await expect(page.locator("#main h1")).toBeVisible()
  await expect(page.locator("#main header").first()).toContainText("E549YT198")
  await requestVerdict(page)
  const verdict = page
    .getByRole("listitem")
    .filter({ hasText: vehicle.verdict.action.normal })
    .last()
  await expect(verdict).toContainText(vehicle.verdict.outcome.normal)
  await expect(verdict).toContainText(vehicle.verdict.advice.normal)
  await expect(verdict.getByRole("link", { name: workspace.verdict.ticket })).toHaveCount(0)
})

test("a failed recording asks to record again and offers no ticket", async ({ page }) => {
  await page.goto("/vehicles/P456AT178?check=S-0003")
  await requestVerdict(page)
  const verdict = page
    .getByRole("listitem")
    .filter({ hasText: vehicle.verdict.action.record })
    .last()
  await expect(verdict).toContainText(vehicle.verdict.outcome.check_failed)
  await expect(verdict).toContainText(vehicle.verdict.advice.check_failed)
  await expect(verdict.getByRole("meter")).toHaveCount(0)
  await expect(verdict.getByRole("link", { name: workspace.verdict.ticket })).toHaveCount(0)
})

test("the check history lives in the chat and the old history link opens the chat", async ({
  page,
}) => {
  await page.goto("/vehicles/O710HH78/checks?check=S-0015")
  await expect(page).toHaveURL(/\/vehicles\/O710HH78\?check=S-0015$/)
  await expect(page.locator(`a[href$="/checks"]`)).toHaveCount(0)
  await page.getByRole("button", { name: workspace.deviation.show }).click()
  await expect(page.getByText(workspace.deviation.title, { exact: true }).first()).toBeVisible()
})

test("an unknown vehicle shows the missing state with a way back", async ({ page }) => {
  await page.goto("/vehicles/UNKNOWN000")
  await expect(page.getByText(workspace.missing.title)).toBeVisible()
  await page.getByRole("link", { name: vehicle.garage }).last().click()
  await expect(page).toHaveURL(/\/$/)
})
