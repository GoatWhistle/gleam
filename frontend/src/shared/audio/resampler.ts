export class Resampler {
  private readonly ratio: number
  private carry = new Float32Array(0)
  private position = 0

  constructor(inputRate: number, outputRate: number) {
    if (inputRate <= 0 || outputRate <= 0) throw new RangeError("sample rates must be positive")
    this.ratio = inputRate / outputRate
  }

  push(input: Float32Array): Float32Array {
    if (this.ratio === 1) return input.slice()
    const data = new Float32Array(this.carry.length + input.length)
    data.set(this.carry)
    data.set(input, this.carry.length)
    const output = this.ratio < 1 ? this.upsample(data) : this.downsample(data)
    const keep = Math.floor(this.position)
    this.carry = data.slice(keep)
    this.position -= keep
    return Float32Array.from(output)
  }

  private upsample(data: Float32Array): number[] {
    const output: number[] = []
    while (this.position + 1 < data.length) {
      const index = Math.floor(this.position)
      const weight = this.position - index
      output.push((data[index] ?? 0) * (1 - weight) + (data[index + 1] ?? 0) * weight)
      this.position += this.ratio
    }
    return output
  }

  private downsample(data: Float32Array): number[] {
    const output: number[] = []
    while (this.position + this.ratio <= data.length) {
      const from = this.position
      const to = from + this.ratio
      let sum = 0
      for (let index = Math.floor(from); index < Math.ceil(to); index += 1) {
        sum += (data[index] ?? 0) * (Math.min(to, index + 1) - Math.max(from, index))
      }
      output.push(sum / this.ratio)
      this.position = to
    }
    return output
  }
}
