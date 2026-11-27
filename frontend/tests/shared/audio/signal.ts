export const RATE = 16_000

export function tone(seconds: number, amplitude = 0.3, rate = RATE): Float32Array {
  const samples = new Float32Array(Math.round(seconds * rate))
  for (let index = 0; index < samples.length; index += 1) {
    samples[index] = amplitude * Math.sin((2 * Math.PI * 220 * index) / rate)
  }
  return samples
}

export function quiet(seconds: number, rate = RATE): Float32Array {
  return new Float32Array(Math.round(seconds * rate))
}

export function noise(seconds: number, amplitude: number, rate = RATE): Float32Array {
  const samples = new Float32Array(Math.round(seconds * rate))
  let seed = 7
  for (let index = 0; index < samples.length; index += 1) {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648
    samples[index] = amplitude * (seed / 1_073_741_824 - 1)
  }
  return samples
}

export function joined(...parts: Float32Array[]): Float32Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const result = new Float32Array(total)
  let offset = 0
  for (const part of parts) {
    result.set(part, offset)
    offset += part.length
  }
  return result
}
