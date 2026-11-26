import { cropPixels, type Region } from "./selection"

export async function exportCrop(image: HTMLImageElement, region: Region): Promise<Blob> {
  const { x, y, w, h } = cropPixels(region, image.naturalWidth, image.naturalHeight)
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const context = canvas.getContext("2d")
  if (!context) throw new Error("Canvas unavailable")
  context.drawImage(image, x, y, w, h, 0, 0, w, h)
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error("Image export failed"))
    }, "image/png")
  })
}
