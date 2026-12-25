import { quantizeImagePixels, sampleImagePixels } from '@/helpers/extractFromImage'

self.onmessage = ({ data }: MessageEvent<Uint8ClampedArray>) => {
  self.postMessage(quantizeImagePixels(sampleImagePixels(data), 10))
}
