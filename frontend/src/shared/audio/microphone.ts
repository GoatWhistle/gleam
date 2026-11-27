export type MicrophoneErrorCode = "denied" | "missing" | "failed"

export class MicrophoneError extends Error {
  readonly code: MicrophoneErrorCode

  constructor(code: MicrophoneErrorCode) {
    super(code)
    this.name = "MicrophoneError"
    this.code = code
  }
}

export interface Microphone {
  readonly sampleRate: number
  onSamples: ((samples: Float32Array) => void) | null
  onEnded: (() => void) | null
  close: () => Promise<void>
}

const CONSTRAINTS: MediaStreamConstraints = {
  audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  video: false,
}

const WORKLET = `
class CaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super()
    this.buffer = new Float32Array(1024)
    this.size = 0
  }
  process(inputs) {
    const channel = inputs[0] && inputs[0][0]
    if (!channel) return true
    if (this.size + channel.length > this.buffer.length) this.flush()
    this.buffer.set(channel, this.size)
    this.size += channel.length
    return true
  }
  flush() {
    this.port.postMessage(this.buffer.slice(0, this.size))
    this.size = 0
  }
}
registerProcessor("capture-processor", CaptureProcessor)
`

const DENIED = new Set(["NotAllowedError", "SecurityError", "PermissionDeniedError"])
const MISSING = new Set([
  "NotFoundError",
  "OverconstrainedError",
  "DevicesNotFoundError",
  "NotReadableError",
  "TrackStartError",
])
const PROCESSOR_FRAMES = 4096

type AudioContextClass = typeof AudioContext

function audioContextClass(): AudioContextClass | null {
  const scope = globalThis as unknown as {
    readonly AudioContext?: AudioContextClass
    readonly webkitAudioContext?: AudioContextClass
  }
  return scope.AudioContext ?? scope.webkitAudioContext ?? null
}

export function microphoneSupported(): boolean {
  return (
    globalThis.isSecureContext === true &&
    typeof navigator.mediaDevices?.getUserMedia === "function" &&
    audioContextClass() !== null
  )
}

function microphoneError(error: unknown): MicrophoneError {
  const name = error instanceof DOMException || error instanceof Error ? error.name : ""
  if (DENIED.has(name)) return new MicrophoneError("denied")
  if (MISSING.has(name)) return new MicrophoneError("missing")
  return new MicrophoneError("failed")
}

async function connectWorklet(
  context: AudioContext,
  source: MediaStreamAudioSourceNode,
  input: Microphone,
): Promise<AudioNode> {
  const url = URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" }))
  try {
    await context.audioWorklet.addModule(url)
  } finally {
    URL.revokeObjectURL(url)
  }
  const node = new AudioWorkletNode(context, "capture-processor", {
    numberOfInputs: 1,
    numberOfOutputs: 0,
    channelCount: 1,
    channelCountMode: "explicit",
  })
  node.port.onmessage = (event: MessageEvent<Float32Array>) => input.onSamples?.(event.data)
  source.connect(node)
  return node
}

function connectProcessor(
  context: AudioContext,
  source: MediaStreamAudioSourceNode,
  input: Microphone,
): AudioNode {
  const processor = context.createScriptProcessor(PROCESSOR_FRAMES, 1, 1)
  processor.onaudioprocess = (event) =>
    input.onSamples?.(event.inputBuffer.getChannelData(0).slice())
  const mute = context.createGain()
  mute.gain.value = 0
  source.connect(processor)
  processor.connect(mute)
  mute.connect(context.destination)
  return processor
}

async function startGraph(context: AudioContext, stream: MediaStream): Promise<Microphone> {
  const source = context.createMediaStreamSource(stream)
  let node: AudioNode | null = null
  const input: Microphone = {
    sampleRate: context.sampleRate,
    onSamples: null,
    onEnded: null,
    close: async () => {
      input.onSamples = null
      input.onEnded = null
      for (const track of stream.getTracks()) track.stop()
      source.disconnect()
      node?.disconnect()
      await context.close().catch(() => undefined)
    },
  }
  try {
    node =
      typeof AudioWorkletNode === "function" && context.audioWorklet !== undefined
        ? await connectWorklet(context, source, input)
        : connectProcessor(context, source, input)
  } catch {
    node = connectProcessor(context, source, input)
  }
  if (context.state === "suspended") await context.resume().catch(() => undefined)
  return input
}

export async function openMicrophone(): Promise<Microphone> {
  const Context = audioContextClass()
  if (Context === null) throw new MicrophoneError("failed")
  const context = new Context()
  void context.resume().catch(() => undefined)
  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia(CONSTRAINTS)
  } catch (error) {
    await context.close().catch(() => undefined)
    throw microphoneError(error)
  }
  try {
    const microphone = await startGraph(context, stream)
    for (const track of stream.getAudioTracks()) {
      track.addEventListener("ended", () => microphone.onEnded?.())
    }
    return microphone
  } catch (error) {
    for (const track of stream.getTracks()) track.stop()
    await context.close().catch(() => undefined)
    throw microphoneError(error)
  }
}
