// Run from the repo root with node scripts/benchmark-color-naming.mjs [baseline ref]
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { deepStrictEqual } from 'node:assert'
import { colornames } from 'color-name-list/bestof'
import ts from 'typescript'

// Evaluate both helpers with the same color conversion and dataset.
function compile(source) {
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  })
  return new Function('exports', 'require', outputText)
}
const theory = {}
compile(readFileSync('src/helpers/colorTheory.ts', 'utf8'))(theory)
function dependency(id) {
  if (id === '@/helpers/colorTheory') return theory
  if (id === 'color-name-list/bestof') return { colornames }
  throw new Error(id)
}
const path = 'src/helpers/colorNaming.ts'
const ref = process.argv[2] ?? '3091daa'
const modules = [
  compile(execFileSync('git', ['show', `${ref}:${path}`], { encoding: 'utf8' })),
  compile(readFileSync(path, 'utf8')),
]
function load(init) {
  const api = {}
  init(api, dependency)
  return api.getColorName
}

const hex = n => '#' + n.toString(16).padStart(6, '0')
const palette = ['#3498db', '#fa8072', '#663399', '#ffffff', '#303030']
const slider = Array.from({ length: 256 }, (_, i) => hex(0x349800 + i))
const unique = Array.from({ length: 10000 }, (_, i) => hex((i * 0x9e3779) & 0xffffff))
const cycle = unique.slice(0, 1001)
const cases = {
  palette: Array.from({ length: 500000 }, (_, i) => palette[i % palette.length]),
  'slider replay': Array.from({ length: 500000 }, (_, i) => slider[i % slider.length]),
  'new slider values': Array.from({ length: 8192 }, (_, i) => hex(0x340000 + i)),
  'one changing swatch': unique.flatMap(color => [...palette, color]),
  'cache overflow': Array.from({ length: 10010 }, (_, i) => cycle[i % cycle.length]),
  unique,
}
const [before, after] = modules.map(load)
for (const input of [colornames.map(c => c.hex), ...Object.values(cases)]) {
  for (const color of input) deepStrictEqual(after(color), before(color), color)
}
console.log(process.version, process.platform, process.arch, 'parity passed')
function measure(lookup, input) {
  let checksum = 0
  const start = performance.now()
  for (const color of input) checksum += lookup(color).name.length
  if (!checksum) throw new Error('empty result')
  return performance.now() - start
}
for (const [label, input] of Object.entries(cases)) {
  const times = [[], []]
  for (let round = 0; round < 12; round++) {
    for (const i of round % 2 ? [1, 0] : [0, 1]) {
      const ms = measure(i ? after : before, input)
      if (round >= 3) times[i].push(ms)
    }
  }
  const [a, b] = times.map(t => t.sort((x, y) => x - y)[4])
  console.log(label, input.length, 'calls, median ms', a.toFixed(2), '->', b.toFixed(2))
}
