const KEY = "app-build-reload"

function currentBuild(): string {
  return document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src ?? ""
}

export function reloadStaleBuild(): boolean {
  const build = currentBuild()
  try {
    if (sessionStorage.getItem(KEY) === build) return false
    sessionStorage.setItem(KEY, build)
  } catch {
    return false
  }
  window.location.reload()
  return true
}
