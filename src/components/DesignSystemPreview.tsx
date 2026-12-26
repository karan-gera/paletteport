import { useMemo, useState } from 'react'
import { Button } from './ui/button'
import { createDesignSystem, designColors, ROLES, type DesignSystem, type Mode, type Role, type Roles } from '@/helpers/designRoles'
import { checkPairs, suggestPairs } from '@/helpers/designPairs'
import { designTokens } from '@/helpers/designTokens'
import { downloadFile } from '@/helpers/exportFormats'

const label = (role: Role) => role === 'onPrimary' ? 'on primary' : role
const ratioLabel = (value: number) => (Math.floor(value * 100) / 100).toFixed(2) + ':1'
const modes = ['light', 'dark'] as const

function Sample({ roles }: { roles: Roles }) {
  return (
    <div className="rounded-xl p-6 space-y-5" style={{ background: roles.background, color: roles.text }}>
      <p className="text-xl font-semibold">workspace</p>
      <div className="rounded-lg border-2 p-5 space-y-4" style={{ background: roles.surface, borderColor: roles.border }}>
        <p className="font-semibold">project updates</p>
        <p className="text-sm">get a weekly summary of activity in your projects.</p>
        <span className="inline-block rounded-md px-4 py-2 text-sm font-medium"
          style={{ background: roles.primary, color: roles.onPrimary }}>subscribe</span>
      </div>
    </div>
  )
}

type Props = {
  palette: string[]
  draft?: DesignSystem
  onChange: (draft: DesignSystem) => void
}

export default function DesignSystemPreview({ palette, draft, onChange }: Props) {
  const [mode, setMode] = useState<Mode>('light')
  const defaults = useMemo(() => createDesignSystem(palette), [palette])
  const pairs = useMemo(() => suggestPairs(palette), [palette])
  const system = draft ?? defaults
  const roles = system[mode]
  const choices = designColors([...palette, '#ffffff', '#000000'])
  const update = (changes: Partial<Roles>) => onChange({ ...system, [mode]: { ...roles, ...changes } })

  return (
    <div className="h-full overflow-auto bg-background text-foreground">
      <div className="mx-auto grid max-w-7xl gap-6 p-5 lg:grid-cols-[18rem_1fr]">
        <section className="space-y-4">
          <h2 className="font-medium">edit roles</h2>
          <div className="flex gap-2">
            {modes.map(name => (
              <Button key={name} size="sm" variant={mode === name ? 'default' : 'outline'}
                aria-pressed={mode === name} onClick={() => setMode(name)}>{name}</Button>
            ))}
            <Button variant="ghost" size="sm" onClick={() => update(defaults[mode])}>reset {mode}</Button>
          </div>
          {ROLES.map(role => (
            <label key={role} className="flex items-center gap-2 text-sm">
              <span className="flex-1">{label(role)}</span>
              <span className="size-6 rounded border" style={{ background: roles[role] }} />
              <select aria-label={mode + ' ' + label(role)} className="rounded border bg-background p-1 font-mono"
                value={roles[role]} onChange={event => update({ [role]: event.target.value })}>
                {choices.map(hex => <option key={hex}>{hex}</option>)}
              </select>
            </label>
          ))}
          <p className="text-sm">black and white are available for contrast. edits last until you close preview.</p>
          <h3 className="font-medium">export both themes</h3>
          <div className="flex flex-wrap gap-2">
            {(['css', 'json'] as const).map(format => (
              <Button key={format} size="sm" variant="outline"
                onClick={() => downloadFile(designTokens(system, format), 'design-tokens.' + format)}>
                download {format}
              </Button>
            ))}
          </div>
        </section>
        <div className="min-w-0 space-y-6">
          <div className="grid gap-5 md:grid-cols-2">
            {modes.map(name => (
              <section key={name} aria-label={name + ' preview'} className="space-y-3">
                <h2 className="font-medium">{name} preview</h2>
                <Sample roles={system[name]} />
                <ul aria-live="polite" className="text-sm space-y-2">
                  {checkPairs(system[name]).map(({ foreground, background, ratio, minimum }) => (
                    <li key={foreground + background} className="flex flex-wrap justify-between gap-1">
                      <span>{label(foreground)} / {label(background)}</span>
                      <span className="font-mono">{ratioLabel(ratio)} · {ratio >= minimum ? 'pass' : 'fail'}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <p className="text-sm">contrast targets are 4.5:1 for text and 3:1 for borders and button fills.</p>
          <section className="space-y-3">
            <h2 className="font-medium">suggested button pairs for {mode}</h2>
            <p className="text-sm">{pairs.length
              ? 'apply a palette pair to on primary and primary. check the fill against the surface above.'
              : 'no palette pair reaches 4.5:1. try black or white for on primary.'}</p>
            <div className="flex flex-wrap gap-2">
              {pairs.map(({ foreground, background, ratio }) => (
                <button key={foreground + background} type="button"
                  className="rounded-lg border p-2 text-sm hover:underline focus-visible:outline-2"
                  onClick={() => update({ onPrimary: foreground, primary: background })}>
                  <span className="inline-block rounded px-2 py-1 font-mono" style={{ color: foreground, background }}>
                    {foreground} on {background}
                  </span> {ratioLabel(ratio)}
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
