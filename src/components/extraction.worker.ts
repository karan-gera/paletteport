import { quantizeImagePixels, sampleImagePixels } from '@/helpers/extractFromImage'

self.onmessage = async ({ data }: MessageEvent<{ bytes: ArrayBuffer; type: string }>) => {
  try {
    const bitmap = await createImageBitmap(new Blob([data.bytes], { type: data.type }))
    const scale = Math.min(1, 150 / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const ctx = new OffscreenCanvas(width, height).getContext('2d')
    if (!ctx) throw new Error('canvas unavailable')
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()
    const pixels = ctx.getImageData(0, 0, width, height).data
    self.postMessage(quantizeImagePixels(sampleImagePixels(pixels), 10))
  } catch {
    self.postMessage([])
  }
}
