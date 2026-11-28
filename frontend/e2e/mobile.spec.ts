import AxeBuilder from "@axe-core/playwright"
import { expect, type Page, test } from "@playwright/test"
import common from "../src/shared/i18n/locales/en/common.json" with { type: "json" }
import workspace from "../src/shared/i18n/locales/en/workspace.json" with { type: "json" }

const PHONE = { width: 375, height: 812 }
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
const ROUTES = ["/", "/fleet", "/fleet?view=analytics", "/vehicles/C596XT78", "/missing-page"]

test.use({ viewport: PHONE, hasTouch: true, isMobile: true, reducedMotion: "reduce" })

test.beforeEach(async ({ context, page }) => {
  await context.addInitScript(() => localStorage.setItem("app-locale", "en"))
  await page.route("**/api/**", (route) =>
    route.request().method() === "GET" ? route.continue() : route.abort(),
  )
})

function tabBar(page: Page) {
  return page.locator("nav").filter({ has: page.getByRole("link", { name: common.shell.fleet }) })
}

test("phone navigation sits in a bottom tab bar on list screens", async ({ page }) => {
  await page.goto("/")
  const bar = tabBar(page).last()
  await expect(bar).toBeVisible()
  const box = await bar.boundingBox()
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeCloseTo(PHONE.height, 0)
  await expect(page.locator("header nav")).toBeHidden()
  await bar.getByRole("link", { name: common.shell.fleet }).click()
  await expect(page).toHaveURL(/\/fleet$/)
  await expect(bar.getByRole("link", { name: common.shell.fleet })).toHaveAttribute(
    "aria-current",
    "page",
  )
})

test("the vehicle screen trades the tab bar for a vehicle bar and a details sheet", async ({
  page,
}) => {
  await page.goto("/vehicles/C596XT78")
  await expect(page.locator("#main header h1")).toBeVisible()
  await expect(tabBar(page)).toHaveCount(0)
  await page.getByRole("button", { name: workspace.bar.about }).click()
  const sheet = page.getByRole("dialog")
  await expect(sheet).toBeVisible()
  await expect(page).toHaveURL(/about=/)
  await page.goBack()
  await expect(sheet).toBeHidden()
  await expect(page).toHaveURL(/\/vehicles\/C596XT78$/)
})

test("the system back gesture closes a manual page, not the vehicle", async ({ page }) => {
  await page.goto("/vehicles/C596XT78")
  await expect(page.locator("#main header h1")).toBeVisible()
  const reference = page.getByRole("button", { name: /p\. \d+/ }).first()
  test.skip((await reference.count()) === 0, "no stored answer with a manual reference")
  await reference.click()
  await expect(page.getByRole("dialog")).toBeVisible()
  await page.goBack()
  await expect(page.getByRole("dialog")).toBeHidden()
  await expect(page).toHaveURL(/\/vehicles\/C596XT78$/)
})

for (const width of [320, 375]) {
  test(`no screen scrolls sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: PHONE.height })
    for (const route of ROUTES) {
      await page.goto(route)
      await expect(page.locator("#main h1")).toBeVisible()
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow, route).toBeLessThanOrEqual(0)
    }
  })
}

for (const theme of ["light", "dark"] as const) {
  test(`axe finds no violations on phone screens in the ${theme} theme`, async ({
    page,
    context,
  }) => {
    test.setTimeout(120_000)
    await context.addInitScript((chosen) => localStorage.setItem("app-theme", chosen), theme)
    for (const route of ROUTES) {
      await page.goto(route)
      await expect(page.locator("#main h1")).toBeVisible()
      await page.waitForLoadState("networkidle")
      const result = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
      const found = result.violations.map(
        (item) => `${item.id}: ${item.nodes[0]?.target.join(" ")}`,
      )
      expect(found, route).toEqual([])
    }
    await page.goto("/vehicles/C596XT78")
    await page.getByRole("button", { name: workspace.bar.about }).click()
    await expect(page.getByRole("dialog")).toBeVisible()
    await page.waitForTimeout(500)
    const sheet = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
    expect(sheet.violations.map((item) => item.id)).toEqual([])
  })
}
