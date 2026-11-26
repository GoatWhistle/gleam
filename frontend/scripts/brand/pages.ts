import type { RasterAsset } from "./assets.ts"
import { diagnosticFigure, diagnosticStyles } from "./diagnostic-visual.ts"
import type { ThemePalette } from "./marks.ts"

export interface CardText {
  readonly tagline: string
  readonly fault: string
}

const escapeHtml = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

const page = (body: string, fonts: string): string =>
  `<!doctype html><html><head><meta charset="utf-8"><style>${fonts}*{box-sizing:border-box;margin:0;padding:0}body{background:transparent}</style></head><body>${body}</body></html>`

export function tileHtml(
  mark: string,
  size: number,
  colors: ThemePalette,
  round: boolean,
  fill: number,
): string {
  const radius = round ? Math.round(size * 0.22) : 0
  const inner = Math.round(size * fill)
  return page(
    `<div id="asset" style="width:${size}px;height:${size}px;display:grid;place-items:center;background:${colors.raised};border-radius:${radius}px"><div style="width:${inner}px;height:${inner}px">${mark}</div></div>`,
    "",
  )
}

export function rasterHtml(mark: string, asset: RasterAsset, colors: ThemePalette): string {
  const fill = asset.kind === "maskable" ? 0.5 : 0.62
  return page(
    `<div id="asset" style="width:${asset.size}px;height:${asset.size}px;display:grid;place-items:center;background:${colors.surface}"><div style="width:${Math.round(asset.size * fill)}px;height:${Math.round(asset.size * fill)}px">${mark}</div></div>`,
    "",
  )
}

export const linkCardStyles = `
.link-card {
  position:relative;
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  align-items:center;
  gap:64px;
  width:1200px;
  height:630px;
  padding:72px;
  background:var(--card-surface);
  color:var(--card-ink);
  -webkit-font-smoothing:antialiased;
}
.link-card .wordmark {position:absolute;inset:72px auto auto 72px;width:210px;height:62px}
.link-card .headline {font-size:64px;font-weight:300;line-height:1.08;letter-spacing:-.035em;max-width:13ch;text-wrap:balance}
`

export function linkCardMarkup(mark: string, text: CardText): string {
  return `<div class="link-card" id="asset">
  <div class="wordmark">${mark}</div>
  <p class="headline">${escapeHtml(text.tagline)}</p>
  ${diagnosticFigure(text.fault)}
</div>`
}

export function cardHtml(
  mark: string,
  text: CardText,
  colors: ThemePalette,
  fonts: string,
  family: string,
): string {
  const palette = `#asset{font-family:${family};--card-surface:${colors.surface};--card-ink:${colors.base};--card-accent:${colors.accent}}`
  return page(linkCardMarkup(mark, text), `${fonts}${palette}${linkCardStyles}${diagnosticStyles}`)
}
