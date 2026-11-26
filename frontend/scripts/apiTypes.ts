import { spawnSync } from "node:child_process"
import { resolve } from "node:path"

const GENERATOR = "openapi-typescript@7.13.0"
const root = resolve(import.meta.dirname, "..")
const source = process.env.API_SCHEMA_URL ?? "http://localhost:8000/openapi.json"
const target = resolve(root, "src/shared/api/schema.gen.ts")

const npm = process.env.npm_execpath
if (!npm) throw new Error("Run this generator through npm run api:types")
const result = spawnSync(
  process.execPath,
  [
    npm,
    "exec",
    "--yes",
    "--package",
    GENERATOR,
    "--",
    "openapi-typescript",
    source,
    "--output",
    target,
  ],
  { stdio: "inherit" },
)
if (result.status !== 0) process.stderr.write(`api:types: could not read ${source}\n`)
process.exitCode = result.status ?? 1
