// Percentages keep the selection independent of preview size and worker resolution.
export type ImageRegion = { left: number; top: number; right: number; bottom: number }
export const wholeImage: ImageRegion = { left: 0, top: 0, right: 100, bottom: 100 }

export function dragRegion(x1: number, y1: number, x2: number, y2: number): ImageRegion | null {
  const clamp = (value: number) => Math.max(0, Math.min(100, Math.round(value * 10) / 10))
  const left = clamp(Math.min(x1, x2))
  const top = clamp(Math.min(y1, y2))
  const right = clamp(Math.max(x1, x2))
  const bottom = clamp(Math.max(y1, y2))
  return right > left && bottom > top ? { left, top, right, bottom } : null
}

export function samplingRect(width: number, height: number, region: ImageRegion) {
  // Scale integer tenths so 32.3% of 1000 doesn't floor to pixel 322.
  const x = Math.floor(width * Math.round(region.left * 10) / 1000)
  const y = Math.floor(height * Math.round(region.top * 10) / 1000)
  const sourceWidth = Math.ceil(width * Math.round(region.right * 10) / 1000) - x
  const sourceHeight = Math.ceil(height * Math.round(region.bottom * 10) / 1000) - y
  const scale = Math.min(1, 150 / Math.max(sourceWidth, sourceHeight))
  return {
    x, y, sourceWidth, sourceHeight,
    width: Math.max(1, Math.round(sourceWidth * scale)),
    height: Math.max(1, Math.round(sourceHeight * scale)),
  }
}
