import { samplingRect, type ImageRegion } from '@/helpers/imageRegion'
import { quantizeCrop } from '@/helpers/extractFromImage'

self.onmessage = async ({ data }: MessageEvent<Uint8ClampedArray | { bytes: ArrayBuffer; type: string; region: ImageRegion }>) => {
  try {
    if (data instanceof Uint8ClampedArray) {
      self.postMessage(quantizeCrop(data))
      return
    }
    const bitmap = await createImageBitmap(new Blob([data.bytes], { type: data.type }))
    const { x, y, sourceWidth, sourceHeight, width, height } = samplingRect(bitmap.width, bitmap.height, data.region)
    const ctx = new OffscreenCanvas(width, height).getContext('2d')
    if (!ctx) throw new Error('canvas unavailable')
    ctx.drawImage(bitmap, x, y, sourceWidth, sourceHeight, 0, 0, width, height)
    bitmap.close()
    const pixels = ctx.getImageData(0, 0, width, height).data
    self.postMessage(quantizeCrop(pixels))
  } catch {
    self.postMessage([])
  }
}
