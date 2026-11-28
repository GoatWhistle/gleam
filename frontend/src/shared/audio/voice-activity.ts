const FRAME_SECONDS = 0.03
const BACKGROUND_SECONDS = 10
const BACKGROUND_PERCENTILE = 0.1
const MARGIN_DB = 12
const FLOOR_DB = -55
const CEILING_DB = -20
const SILENT_DB = -100
const VOICED_SECONDS = 0.15
const PEAK_DROP_DB = 30

export function frameLevelDb(frame: Float32Array): number {
  let sum = 0
  for (const value of frame) sum += value * value
  const rms = Math.sqrt(sum / Math.max(1, frame.length))
  return rms > 0 ? Math.max(SILENT_DB, 20 * Math.log10(rms)) : SILENT_DB
}

function percentile(values: readonly number[], share: number): number {
  const sorted = [...values].sort((left, right) => left - right)
  return sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))] ?? SILENT_DB
}

export class VoiceActivity {
  private readonly frameSize: number
  private readonly windowFrames: number
  private readonly voicedFrames: number
  private pending = new Float32Array(0)
  private levels: number[] = []
  private frames = 0
  private run = 0
  private lastVoiced = -1
  private peak = SILENT_DB

  constructor(sampleRate: number) {
    this.frameSize = Math.round(sampleRate * FRAME_SECONDS)
    this.windowFrames = Math.round(BACKGROUND_SECONDS / FRAME_SECONDS)
    this.voicedFrames = Math.round(VOICED_SECONDS / FRAME_SECONDS)
  }

  get heard(): boolean {
    return this.lastVoiced >= 0
  }

  get quietSeconds(): number {
    return (this.frames - this.lastVoiced - 1) * FRAME_SECONDS
  }

  get voicedUntil(): number {
    return (this.lastVoiced + 1) * this.frameSize
  }

  push(samples: Float32Array): void {
    const data = new Float32Array(this.pending.length + samples.length)
    data.set(this.pending)
    data.set(samples, this.pending.length)
    let offset = 0
    while (offset + this.frameSize <= data.length) {
      this.frame(frameLevelDb(data.subarray(offset, offset + this.frameSize)))
      offset += this.frameSize
    }
    this.pending = data.slice(offset)
  }

  private frame(level: number): void {
    this.levels.push(level)
    if (this.levels.length > this.windowFrames) this.levels.shift()
    const background = percentile(this.levels, BACKGROUND_PERCENTILE) + MARGIN_DB
    const adaptive = Math.min(Math.max(background, FLOOR_DB), CEILING_DB)
    const threshold = Math.max(adaptive, this.peak - PEAK_DROP_DB)
    this.run = level > threshold ? this.run + 1 : 0
    if (this.run >= this.voicedFrames) {
      this.lastVoiced = this.frames
      this.peak = Math.max(this.peak, level)
    }
    this.frames += 1
  }
}
