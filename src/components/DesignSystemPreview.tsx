import { useMemo, useState } from 'react'
import { ArrowUpRight, Check, ChevronDown, CircleAlert, Download, Moon, Mountain, RotateCcw, Sun } from 'lucide-react'
import { Button } from './ui/button'
import { createDesignSystem, designColors, ROLES, type DesignSystem, type Mode, type Role, type Roles } from '@/helpers/designRoles'
import { checkPairs, suggestPairs } from '@/helpers/designPairs'
import { designTokens } from '@/helpers/designTokens'
import { downloadFile } from '@/helpers/exportFormats'

const names: Record<Role, string> = {
  background: 'page', surface: 'card', text: 'text', primary: 'button', onPrimary: 'button text', border: 'border',
}
const ratioLabel = (value: number) => (Math.floor(value * 100) / 100).toFixed(2) + ':1'
const modes = ['light', 'dark'] as const

function Sample({ roles: r }: { roles: Roles }) {
  return (
    <div className="rounded-xl border p-[5%]" style={{ background: r.background, color: r.text, textShadow: 'none' }}>
      <div className="flex items-center justify-between mb-4">
        <span className="flex items-center gap-2 font-serif text-xl"><Mountain size={21} />fieldnotes</span>
        <span className="text-xs">issue 08</span>
      </div>
      <div className="rounded-lg overflow-hidden border" style={{ background: r.surface, borderColor: r.border }}>
        <svg aria-hidden="true" viewBox="0 0 480 164" className="block w-full" style={{ background: r.primary }}>
          <circle cx="322" cy="65" r="38" fill={r.onPrimary} />
          <path fill={r.surface} d="M0 66 47 45 120 79 199 27 249 64 269 54 339 94 411 42 480 76V164H0Z" />
          <path fill={r.text} opacity=".32" d="M40 116 199 27 167 69 193 61 131 124ZM278 121 411 42 372 91 391 87 346 129Z" />
          <path fill={r.text} d="M0 59Q48 80 70 83T161 117H0ZM480 55Q433 66 404 84T311 117H480Z" />
          <path fill={r.background} d="M0 117H480V164H0Z" />
          <path fill={r.primary} d="M37 121H209L111 124ZM480 120H270L392 126ZM165 133H341L272 135ZM96 145H203L155 147Z" />
          <path fill={r.text} d="M0 112 83 137 116 141 189 164H0ZM480 116 423 136 382 139 300 164H480Z" />
          <path fill={r.onPrimary} d="M295 121H345L315 123ZM273 128H358L327 130ZM302 140H332L309 142Z" />
        </svg>
        <div className="p-[5%]">
          <h3 className="font-serif text-3xl leading-tight">alpine lakes</h3>
          <p className="mt-1 mb-4 text-sm leading-relaxed">a field guide to the quiet trails above the tree line.</p>
          <span className="inline-flex items-center gap-3 rounded-md px-4 py-2 text-sm" style={{ background: r.primary, color: r.onPrimary }}>
            read guide <ArrowUpRight size={15} />
          </span>
        </div>
      </div>
    </div>
  )
}

function Contrast({ roles, mode }: { roles: Roles; mode: Mode }) {
  const checks = checkPairs(roles)
  const failures = checks.filter(c => c.ratio < c.minimum)
  return (
    <details className="group text-xs">
      <summary className="focus-visible:outline-2 focus-visible:outline-foreground flex items-center gap-2 cursor-pointer py-3 rounded">
        {failures.length ? <CircleAlert size={16} /> : <Check size={16} />}
        <span aria-live="polite" aria-atomic="true">
          <span className="sr-only">{mode} contrast </span>
          {failures.length ? failures.length + ' of 6 checks fail' : 'all 6 contrast checks pass'}
        </span>
        <ChevronDown size={15} className="ml-auto group-open:rotate-180" />
      </summary>
      <ul className="divide-y">
        {[...failures, ...checks.filter(c => c.ratio >= c.minimum)].map(c => (
          <li key={c.foreground + c.background} className="flex flex-wrap justify-between gap-1 py-2">
            <span>{names[c.foreground]} / {names[c.background]}</span>
            <span>{ratioLabel(c.ratio)} · {c.ratio >= c.minimum ? 'pass' : 'fail'}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-muted-foreground">minimum 4.5:1 for text, 3:1 for borders and fills.</p>
    </details>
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
      <div className="mx-auto max-w-6xl p-4 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <h2 className="font-serif text-3xl">theme preview</h2>
          <div className="flex items-center flex-wrap gap-2">
            <span className="text-xs text-muted-foreground mr-1">export both themes</span>
            {(['css', 'json'] as const).map(format => (
              <Button key={format} size="sm" variant="outline" aria-label={'download ' + format}
                onClick={() => downloadFile(designTokens(system, format), 'design-tokens.' + format)}>
                <Download />{format}
              </Button>
            ))}
          </div>
        </div>
        <div className="grid items-start gap-5 sm:grid-cols-[minmax(0,1fr)_15rem] lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-8">
          <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
            {modes.map(name => (
              <section key={name} aria-label={name + ' preview'} className={name === mode ? 'min-w-0' : 'hidden min-w-0 lg:block'}>
                <h3 className="flex items-center gap-2 mb-3 min-h-6 text-sm">
                  {name === 'light' ? <Sun size={16}/> : <Moon size={16}/>} {name}
                  {name === mode && <span className="ml-auto rounded bg-muted px-2 py-1 text-xs">editing</span>}
                </h3>
                <Sample roles={system[name]} />
                <Contrast roles={system[name]} mode={name} />
              </section>
            ))}
          </div>
          <section aria-label="edit colors" className="min-w-0 border-t pt-5 sm:pt-0 sm:border-t-0 sm:border-l sm:pl-5">
            <h3 className="text-sm mb-3">edit colors</h3>
            <div className="flex gap-1 rounded-lg bg-muted p-1">
              {modes.map(name => (
                <Button key={name} size="sm" className="flex-1" variant={mode === name ? 'default' : 'ghost'}
                  aria-pressed={mode === name} onClick={() => setMode(name)}>{name}</Button>
              ))}
            </div>
            <div className="my-4 divide-y">
              {ROLES.map(role => (
                <label key={role} className="flex items-center justify-between gap-2 py-1 text-xs cursor-pointer">
                  {names[role]}
                  <span className="relative flex items-center gap-2 px-2 py-2 rounded-md hover:bg-muted focus-within:ring-2 focus-within:ring-foreground">
                    <span className="size-5 rounded border" style={{ background: roles[role] }} />
                    {roles[role]} <ChevronDown size={13}/>
                    <select aria-label={mode + ' ' + names[role]} className="absolute inset-0 size-full cursor-pointer opacity-0"
                      value={roles[role]} onChange={event => update({ [role]: event.target.value })}>
                      {choices.map(hex => <option key={hex}>{hex}</option>)}
                    </select>
                  </span>
                </label>
              ))}
            </div>
            <details className="group text-xs">
              <summary className="focus-visible:outline-2 focus-visible:outline-foreground flex cursor-pointer items-center justify-between gap-1 py-2">
                suggested button pairs <ChevronDown size={14} className="group-open:rotate-180" />
              </summary>
              <p className="text-muted-foreground my-2">{pairs.length
                ? 'pick a label and fill for ' + mode + '. check the fill against the card.'
                : 'no palette pair reaches 4.5:1. try black or white for the label.'}</p>
              <div className="max-h-52 overflow-auto space-y-1 p-1">
                {pairs.map(({ foreground, background, ratio }) => (
                  <button key={foreground + background} type="button"
                    aria-label={foreground + ' on ' + background + ', ' + ratioLabel(ratio)}
                    className="w-full flex items-center justify-between gap-1 rounded p-1 hover:bg-muted focus-visible:outline-2 focus-visible:outline-foreground"
                    onClick={() => update({ onPrimary: foreground, primary: background })}>
                    <span className="rounded px-3 py-2" style={{ color: foreground, background }}>read guide ↗</span>
                    {ratioLabel(ratio)}
                  </button>
                ))}
              </div>
            </details>
            <Button variant="ghost" className="mt-2" size="sm" onClick={() => update(defaults[mode])}><RotateCcw />reset {mode}</Button>
            <p className="text-xs text-muted-foreground leading-relaxed mt-4">export before closing. edits only last for this preview.</p>
          </section>
        </div>
      </div>
    </div>
  )
}
