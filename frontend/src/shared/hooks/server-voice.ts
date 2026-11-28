import { createContext } from "react"

export interface ServerVoice {
  readonly languages: readonly string[]
  readonly load: (text: string, language: string) => Promise<Blob>
}

export const ServerVoiceContext = createContext<ServerVoice | null>(null)
