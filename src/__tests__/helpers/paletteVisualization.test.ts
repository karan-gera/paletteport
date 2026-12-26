import { expect, it } from 'vitest'
import { autoAssignTitleRoles, autoAssignUIRoles, buildThemeVars } from '@/helpers/paletteVisualization'

const colors = ['#000000', '#ffffff', '#ff0000', '#888888', '#222222']
const roles = autoAssignUIRoles(colors)
it('uses darkest foreground', () => expect(roles.foreground).toBe(0))
it('uses lightest background', () => expect(roles.background).toBe(1))
it('uses saturated primary', () => expect(roles.primary).toBe(2))
it('assigns eight dashboard roles', () => expect(Object.keys(roles)).toHaveLength(8))
it('uses valid indices for five colors', () => expect(new Set(Object.values(roles))).toEqual(new Set([0,1,2,3,4])))
it('keeps roles stable across layouts', () => expect(autoAssignUIRoles([...colors])).toEqual(roles))
it('exposes role variables with contrasting text', () => {
  const theme = buildThemeVars({background:'#ffffff', foreground:'#000000', primary:'#ffffff', card:'#000000',
    accent:'#000000', muted:'#aaaaaa', border:'#cccccc', destructive:'#ff0000'})
  expect(theme).toMatchObject({'--primary-foreground':'#000000','--accent-foreground':'#ffffff','--border':'#cccccc'})
})
it('handles identical colors deterministically', () => expect(autoAssignTitleRoles(colors.map(() => '#aaaaaa'))).toEqual({bg:0,heading:1,accent:2}))
it('reuses a single color', () => expect(new Set(Object.values(autoAssignUIRoles(['#333333'])))).toEqual(new Set([0])))
it('handles empty inputs', () => {
  expect(autoAssignTitleRoles([])).toEqual({bg:0,heading:0,accent:0})
  expect(autoAssignUIRoles([]).primary).toBe(0)
})
it('assigns contrasting headings and saturated title accents', () => {
  expect(autoAssignTitleRoles(colors)).toEqual({bg:0,heading:1,accent:2})
  expect(autoAssignTitleRoles(['#ffffff','#eeeeee']).bg).toBe(0)
})
