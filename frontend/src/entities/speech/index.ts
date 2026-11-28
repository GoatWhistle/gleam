export {
  type SpeechLanguage,
  type SpeechTranscript,
  speechKeys,
  type TranscriptionInput,
  useSpeechStatus,
  useTranscription,
} from "./speech.queries"
export {
  type Dictation,
  type DictationEnd,
  type DictationError,
  type DictationOptions,
  useDictation,
} from "./use-dictation"
export { useServerVoice, type VoiceLanguage } from "./use-server-voice"
