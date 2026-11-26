import { readFileSync } from "node:fs"

const sparkPlug = readFileSync(new URL("./ignition-spark-plug.webp", import.meta.url)).toString(
  "base64",
)

const escapeHtml = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

export const diagnosticStyles = `
.diagnostic-visual {
  display:grid;
  justify-items:center;
  gap:var(--figure-gap, 18px);
  margin:0;
  min-width:0;
}
.diagnostic-art {
  position:relative;
  display:grid;
  place-items:center;
  width:min(100%, var(--figure-size, 344px));
  aspect-ratio:1;
  isolation:isolate;
}
.diagnostic-art::before {
  content:"";
  position:absolute;
  z-index:-1;
  inset:11%;
  border-radius:50%;
  background:color-mix(in srgb, var(--card-accent) 10%, transparent);
  border:1px solid color-mix(in srgb, var(--card-accent) 32%, transparent);
}
.diagnostic-art img {
  display:block;
  width:100%;
  height:100%;
  object-fit:contain;
}
.diagnostic-caption {
  display:flex;
  justify-content:center;
  align-items:center;
  flex-wrap:wrap;
  gap:12px;
  font-size:var(--figure-label, 20px);
  line-height:1.35;
}
.diagnostic-caption code {
  padding:5px 10px;
  border-radius:6px;
  color:var(--card-accent);
  background:color-mix(in srgb, var(--card-accent) 10%, transparent);
  font:0.9em/1.35 ui-monospace, monospace;
}
`

export function diagnosticFigure(fault: string): string {
  return `<figure class="diagnostic-visual">
  <div class="diagnostic-art"><img src="data:image/webp;base64,${sparkPlug}" alt="" aria-hidden="true"></div>
  <figcaption class="diagnostic-caption"><code>P0301</code><span>${escapeHtml(fault)}</span></figcaption>
</figure>`
}
