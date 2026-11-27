import "@fontsource-variable/geologica"
import "@fontsource-variable/jetbrains-mono"
import "@fontsource-variable/noto-sans-devanagari"
import "./shared/styles/global.css"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { App } from "./app/app"

const root = document.getElementById("root")
if (root !== null) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
