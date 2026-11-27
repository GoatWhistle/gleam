import type { Microphone } from "./microphone"
import { Resampler } from "./resampler"
import { frameLevelDb, VoiceActivity } from "./voice-activity"
import { encodeWav, WAV_SAMPLE_RATE } from "./wav"

export type RecordingEnd = "manual" | "silence" | "limit"

const QUIET_DB = -60
const LOUD_DB = -18

export interface RecordingOptions {
  readonly silenceSeconds: number
  readonly limitSeconds: number
  readonly tailSeconds: number
  readonly onAutoStop: (end: RecordingEnd) => void
}

export class Recording {
  private readonly microphone: Microphone
  private readonly options: RecordingOptions
  private readonly resampler: Resampler
  private readonly activity = new VoiceActivity(WAV_SAMPLE_RATE)
  private readonly chunks: Float32Array[] = []
  private length = 0
  private loudness = 0
  private closed = false

  constructor(microphone: Microphone, options: RecordingOptions) {
    this.microphone = microphone
    this.options = options
    this.resampler = new Resampler(microphone.sampleRate, WAV_SAMPLE_RATE)
    microphone.onSamples = (samples) => this.accept(samples)
  }

  get heard(): boolean {
    return this.activity.heard
  }

  get level(): number {
    return this.loudness
  }

  set onEnded(listener: (() => void) | null) {
    this.microphone.onEnded = listener
  }

  accept(raw: Float32Array): void {
    if (this.closed) return
    const decibels = frameLevelDb(raw)
    this.loudness = Math.min(1, Math.max(0, (decibels - QUIET_DB) / (LOUD_DB - QUIET_DB)))
    const samples = this.resampler.push(raw)
    this.chunks.push(samples)
    this.length += samples.length
    this.activity.push(samples)
    if (this.activity.quietSeconds >= this.options.silenceSeconds)
      this.options.onAutoStop("silence")
    else if (this.length >= this.options.limitSeconds * WAV_SAMPLE_RATE)
      this.options.onAutoStop("limit")
  }

  clip(): Blob | null {
    if (!this.activity.heard) return null
    const tail = Math.round(this.options.tailSeconds * WAV_SAMPLE_RATE)
    const end = Math.min(this.length, this.activity.voicedUntil + tail)
    const samples = new Float32Array(end)
    let offset = 0
    for (const chunk of this.chunks) {
      if (offset >= end) break
      const part = chunk.subarray(0, end - offset)
      samples.set(part, offset)
      offset += part.length
    }
    return encodeWav(samples)
  }

  close(): Promise<void> {
    if (this.closed) return Promise.resolve()
    this.closed = true
    return this.microphone.close()
  }
}
