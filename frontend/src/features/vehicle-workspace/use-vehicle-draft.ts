import { useState } from "react"

export function useVehicleDraft(id: string, field: "chat" | "order", saved: string) {
  const key = `gleam-draft:${field}:${id}`
  const [edit, setEdit] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(key)
    } catch {
      return null
    }
  })

  function update(next: string | null) {
    setEdit(next)
    try {
      if (next === null) sessionStorage.removeItem(key)
      else sessionStorage.setItem(key, next)
    } catch {
      return
    }
  }
  return { text: edit ?? saved, update }
}
