import { quantizeSampledPixels } from '@/helpers/extractFromImage'

self.onmessage = async ({ data }: MessageEvent<Uint8ClampedArray | { bytes: ArrayBuffer; type: string }>) => {
  try {
    if (data instanceof Uint8ClampedArray) {
      self.postMessage(quantizeSampledPixels(data))
      return
    }
    const bitmap = await createImageBitmap(new Blob([data.bytes], { type: data.type }))
    const scale = Math.min(1, 150 / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const ctx = new OffscreenCanvas(width, height).getContext('2d')
    if (!ctx) throw new Error('canvas unavailable')
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()
    const pixels = ctx.getImageData(0, 0, width, height).data
    self.postMessage(quantizeSampledPixels(pixels))
  } catch {
    self.postMessage([])
  }
}
