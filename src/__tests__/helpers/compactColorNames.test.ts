import { colornames, type ColorName } from 'color-name-list/bestof'
import { describe, expect, it } from 'vitest'
import { colorNameExpression } from '../../../scripts/compactColorNames'

function decode(rows: ColorName[]) {
  return new Function('return ' + colorNameExpression(rows))()
}

describe('build-time color name encoding', () => {
  it('round-trips the complete installed dataset in source order', () => {
    expect(decode(colornames)).toStrictEqual(colornames)
  })

  it('keeps duplicate rows, mixed hex case and escaped names intact', () => {
    const first = { name: 'a "quote"\n\\雪', hex: '#aBcDeF' }
    const rows = [first, { ...first, name: 'alias' }, first]
    expect(decode(rows)).toStrictEqual(rows)
  })

  it('rejects an empty dataset', () => {
    expect(() => colorNameExpression([])).toThrow(/empty/)
  })

  it.each([
    ['one|two', '#abcdef'], ['', '#abcdef'], ['short', '#abc'],
    ['long', '#12345678'], ['prefix', '1234567'], ['digits', '#12345g'],
  ])('rejects malformed input %s %s', (name, hex) => {
    expect(() => colorNameExpression([{ name, hex }])).toThrow(/record/)
  })
})
