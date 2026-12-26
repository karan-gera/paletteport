import { describe, expect, it } from 'vitest'
import { dragRegion, samplingRect, wholeImage } from '@/helpers/imageRegion'

describe('image regions', () => {
  it('normalizes reverse drags and clamps captured pointers outside the image', () => {
    expect(dragRegion(120, 72.39, -15, 20)).toEqual({ left: 0, top: 20, right: 100, bottom: 72.4 })
  })

  it('ignores clicks, lines and drags rounded down to zero area', () => {
    expect(dragRegion(5, 5, 5, 5)).toBeNull()
    expect(dragRegion(1, 4, 10, 4)).toBeNull()
    expect(dragRegion(1, 1, 1.01, 50)).toBeNull()
  })

  it('preserves existing whole image bounds and sampling cap', () => {
    expect(samplingRect(4000, 2000, wholeImage)).toEqual({
      x: 0, y: 0, sourceWidth: 4000, sourceHeight: 2000, width: 150, height: 75,
    })
  })

  it('crops before downsampling so a small selection keeps full resolution', () => {
    expect(samplingRect(4000, 2000, { left: 50, top: 25, right: 51, bottom: 26 })).toEqual({
      x: 2000, y: 500, sourceWidth: 40, sourceHeight: 20, width: 40, height: 20,
    })
  })

  it('keeps decimal percentages on exact pixel boundaries', () => {
    expect(samplingRect(1000, 1000, { left: 32.3, top: 32.3, right: 32.4, bottom: 32.4 })).toEqual({
      x: 323, y: 323, sourceWidth: 1, sourceHeight: 1, width: 1, height: 1,
    })
  })

  it('covers partial edge pixels and keeps very thin crops drawable', () => {
    expect(samplingRect(3, 3000, { left: 99.9, top: 50, right: 100, bottom: 100 })).toEqual({
      x: 2, y: 1500, sourceWidth: 1, sourceHeight: 1500, width: 1, height: 150,
    })
  })
})
