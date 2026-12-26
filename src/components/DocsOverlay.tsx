import { useCallback, useEffect, useRef, useState } from 'react'
import { motion, useIsPresent } from 'framer-motion'
import { X, Copy, Download, Upload, Eye, Sparkles, Blend, Pipette, Pencil, RefreshCw, Trash2, Plus, Sun, Moon, Circle, Undo2, Redo2 } from 'lucide-react'
import { SHORTCUT_GROUPS } from '@/hooks/useKeyboardShortcuts'
import { getModifierLabel } from '@/helpers/platform'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import AddColor from './AddColor'
import PaletteItem from './PaletteItem'
import PresetBrowser from './PresetBrowser'
import GlobalColorRelationshipSelector from './GlobalColorRelationshipSelector'
import ContrastChecker from './ContrastChecker'
import AboutTab from './AboutTab'
import HelpBrowser from './HelpBrowser'
import { generateTints, generateShades, generateTones, COLOR_RELATIONSHIPS, PALETTE_PRESETS } from '@/helpers/colorTheory'
import { EXPORT_FORMATS } from '@/helpers/exportFormats'

type DocsOverlayProps = {
  onClose: () => void
  initialTab?: Tab
  initialPage?: string
}

type Tab = 'about' | 'help' | 'changelog'

const TABS: { id: Tab; label: string }[] = [
  { id: 'about', label: 'about' },
  { id: 'help', label: 'help' },
  { id: 'changelog', label: 'changelog' },
]

const CHANGELOG = [
  {
    version: '0.25',
    title: 'design system preview (unreleased)',
    items: [
      'edit six color roles in separate light and dark previews',
      'check contrast and apply readable button pairs from the palette',
      'download both themes as css variables or json design tokens',
    ],
  },
  {
    version: __APP_VERSION__,
    title: 'workspace reliability',
    items: [
      'shortcut groups wrap and palette controls stay reachable at higher desktop zoom',
      'failed saves keep your draft open for retry',
      'open offers a raw backup and confirmed reset for damaged library records',
      'the workspace opens even when browser storage is unavailable',
      'image extraction runs in a worker and can be cancelled',
      'keyboard controls now reach gradient stops, image swatches and preview text',
      'color editing keeps focus through picker, save and cancel actions',
      'contrast results scroll into view after loading',
      'after a successful online setup, the workspace can reopen offline',
    ],
  },
  {
    version: '0.23',
    title: 'accessibility & focus',
    items: [
      'screen readers announce recovery alerts and transient status messages',
      'open and save dialogs restore focus to the control that opened them',
      'palette and gradient previews keep keyboard focus inside until they close',
      'help search understands task phrasing, creative apps, file formats, common aliases, descriptions, and keyboard shortcuts',
      'opening paletteport now takes you straight to the app',
      'held undo and redo stay synchronized with every palette history entry',
    ],
  },
  {
    version: '0.22',
    title: 'public alpha',
    items: [
      'unexpected render failures now show a readable recovery screen instead of a blank app',
      'try again and reload actions preserve local palettes',
      'help now uses a searchable manual with a page index, contextual shortcuts, and related pages',
      'help search matches page titles, feature terms, descriptions, and keyboard shortcuts',
      'documentation accents use pale magenta in light mode and low-luminance berry surfaces in dark modes',
      'first visits now open with a compact guide to help and keyboard shortcuts',
      'the public alpha supports desktop browsers; mobile ui remains deferred',
      'image extraction now returns deterministic palettes without duplicate swatches',
      'transparent pixels are excluded from extracted colors',
      'images with fewer distinct colors return only the colors available',
      'palette rerolls fade smoothly while reduced-motion mode updates immediately',
    ],
  },
  {
    version: '0.21',
    title: 'reduced motion',
    items: [
      'motion now follows the operating-system reduced-motion preference',
      'palette layout springs and view transitions become immediate while header theme wipes become brief fades',
      'keyboard theme cycling keeps the workspace and bottom fade synchronized in either motion mode',
      'held theme-key repeats are capped at two per second while deliberate taps stay unrestricted',
      'the right-side view selector uses larger contiguous targets',
      'dialogs, documentation, contrast, and shortcut panels keep their state without decorative movement',
    ],
  },
  {
    version: '0.20',
    title: 'test coverage & image export shortcut',
    items: [
      'shift+command/control+e now opens image export as documented',
      'keyboard, palette, theme, cvd, dialog, storage, harmony, and image export now have regression coverage',
      'unlabeled vertical and circle exports no longer leave hidden label gaps between rows',
      'export dialogs now expose descriptions to assistive technology without console warnings',
      'coverage now counts every helper and hook, including untested files',
      'pull requests and deployment run lint, coverage, tests, and the production build',
    ],
  },
  {
    version: '0.19',
    title: 'accessibility & local fonts',
    items: [
      'overlays now manage keyboard focus and expose clear dialog semantics',
      'icon controls and form fields have descriptive accessible names',
      'preview fonts are bundled locally with no runtime google fonts requests',
      'preset selection is fully reachable from the keyboard',
    ],
  },
  {
    version: '0.18',
    title: 'collections & tags',
    items: [
      'organize palettes into collections — create, rename, and delete from the open or save dialog',
      'tag palettes when saving — type, press enter, or paste a comma-separated list',
      'filter by collection tabs, tag chips, or text search — combine them freely',
      'edit any saved palette inline: rename, retag, or move between collections',
      'collections and tags are included when you export or import palettes',
    ],
  },
  {
    version: '0.17',
    title: 'color harmony score',
    items: [
      'live harmony score (0–100) below the palette — Y key to expand',
      'detects complementary, analogous, triadic, and other hue relationships',
      'scores hue spacing, saturation consistency, and lightness range',
    ],
  },
  {
    version: '0.16',
    title: 'extract from image',
    items: [
      'drag-and-drop any image to extract its dominant colors',
      'click or drag across swatches to pick which colors to keep',
      'X key or tab strip to open the extract view',
    ],
  },
  {
    version: '0.15',
    title: 'palette preview',
    items: [
      'full-screen preview overlay — F key or toolbar button',
      'three modes: color bars, title design (hero / editorial / poster), and ui mockup',
      'editable text, color role pickers, and six font choices',
    ],
  },
  {
    version: '0.14',
    title: 'gradient generator',
    items: [
      'linear gradient view — G key or the tab strip',
      'click the stop bar to add colors, drag to reposition, hover to remove',
      'stops sync with your palette or use custom colors',
      'export to css, tailwind, svg, and png — E key in gradient view',
    ],
  },
  {
    version: '0.13',
    title: 'image export & polish',
    items: [
      'download your palette as png or svg with optional hex / name labels',
      'oklch color picker mode alongside hsl',
      'rearrange mode (M key) for reordering colors',
      'smoother transitions when loading saved palettes',
    ],
  },
  {
    version: '0.12',
    title: 'expand to 10 colors',
    items: [
      'palette now supports up to 10 colors (was 5)',
      'two-row layout that adapts as you add or remove colors',
      'drag-to-reorder works across both rows',
      'shortcuts 6–9 and 0 for positions 6–10',
    ],
  },
  {
    version: '0.11',
    title: 'edit mode & docs',
    items: [
      'dedicated edit mode help page',
      'in-app documentation and user guide',
    ],
  },
  {
    version: '0.10',
    title: 'eyedropper',
    items: [
      'pick any color from your screen — I key',
      'chromium: native eyedropper. firefox/safari: os color picker fallback',
      'pipette also available per-color in edit mode',
    ],
  },
  {
    version: '0.9',
    title: 'color variations',
    items: [
      'tints, shades, and tones for any color — 9 steps each',
      'click to copy hex, shift+click to replace the palette color',
      'V key then 1–9, 0 to open variations for a specific color',
    ],
  },
  {
    version: '0.8',
    title: 'color naming',
    items: [
      'every color shows its closest name from 4,000+ curated entries',
      'css named colors highlighted when nearby',
    ],
  },
  {
    version: '0.7',
    title: 'palette presets',
    items: [
      '8 styles: pastel, neon, earth, jewel, monochrome, warm, cool, muted',
      'P key to cycle through presets, arrows to browse, reroll to regenerate',
    ],
  },
  {
    version: '0.6',
    title: 'keyboard shortcuts',
    items: [
      'every action reachable from the keyboard',
      'grouped hints bar with os-aware modifier symbols',
    ],
  },
  {
    version: '0.5',
    title: 'contrast checker',
    items: [
      'wcag aa, aaa, and large text compliance for every color pair',
      'matrix view and per-color cards vs light/gray/dark backgrounds',
      'K key to toggle, shift+K to switch tabs',
    ],
  },
  {
    version: '0.4',
    title: 'color blindness preview',
    items: [
      'simulate deuteranopia, protanopia, tritanopia, and achromatopsia',
      'applies to the entire ui so you see exactly what affected users see',
    ],
  },
  {
    version: '0.3',
    title: 'export palette',
    items: [
      'code formats: css, json, tailwind, scss',
      'art app formats: ase, aco, procreate, gimp, paint.net',
      'tabbed dialog with per-app import instructions',
    ],
  },
  {
    version: '0.2',
    title: 'share via url',
    items: [
      'palette encoded in url params',
      'auto-load on page visit',
      'copy link button (C key)',
    ],
  },
  {
    version: '0.1',
    title: 'copy in multiple formats',
    items: [
      'hex, rgb, hsl, css variable, tailwind, scss',
      'dropdown menu on hex code click',
      'green checkmark on successful copy',
    ],
  },
]

/* Help / documentation structure */
type DocNavSection = { type: 'section'; label: string }
type DocNavPage = { type: 'page'; id: string; label: string }
type DocNavItem = DocNavSection | DocNavPage

const DOC_NAV: DocNavItem[] = [
  { type: 'section', label: 'basics' },
  { type: 'page', id: 'getting-started', label: 'getting started' },
  { type: 'page', id: 'palette', label: 'palette' },
  { type: 'page', id: 'undo-redo', label: 'undo & redo' },
  { type: 'page', id: 'relationships', label: 'color relationships' },
  { type: 'page', id: 'presets', label: 'presets' },
  { type: 'section', label: 'storage' },
  { type: 'page', id: 'offline', label: 'offline & recovery' },
  { type: 'page', id: 'save-open', label: 'save & open' },
  { type: 'page', id: 'collections', label: 'collections' },
  { type: 'page', id: 'tags', label: 'tags' },
  { type: 'page', id: 'backup', label: 'import / export palettes' },
  { type: 'page', id: 'recovery', label: 'recover saved palettes' },
  { type: 'section', label: 'copy & share' },
  { type: 'page', id: 'copy-formats', label: 'copy formats' },
  { type: 'page', id: 'share', label: 'share via url' },
  { type: 'section', label: 'export' },
  { type: 'page', id: 'export', label: 'export' },
  { type: 'section', label: 'color tools' },
  { type: 'page', id: 'edit-mode', label: 'edit mode' },
  { type: 'page', id: 'gradient', label: 'gradient generator' },
  { type: 'page', id: 'preview', label: 'palette preview' },
  { type: 'page', id: 'design-system', label: 'design system' },
  { type: 'page', id: 'extract', label: 'extract from image' },
  { type: 'page', id: 'color-picker', label: 'color picker' },
  { type: 'page', id: 'color-naming', label: 'color naming' },
  { type: 'page', id: 'variations', label: 'variations' },
  { type: 'page', id: 'harmony', label: 'harmony score' },
  { type: 'section', label: 'accessibility' },
  { type: 'page', id: 'reduced-motion', label: 'reduced motion' },
  { type: 'page', id: 'color-blindness', label: 'color blindness' },
  { type: 'page', id: 'contrast', label: 'contrast checker' },
  { type: 'section', label: 'reference' },
  { type: 'page', id: 'theme', label: 'theme' },
  { type: 'page', id: 'error-recovery', label: 'error recovery' },
  { type: 'page', id: 'keyboard', label: 'keyboard shortcuts' },
]

type DocPageId = string

const docsSessionState: {
  activeTab: Tab
  activePage: DocPageId
  mainScrollTop: number
  helpNavScrollTop: number
  helpContentScrollTop: number
} = {
  activeTab: 'about',
  activePage: 'getting-started',
  mainScrollTop: 0,
  helpNavScrollTop: 0,
  helpContentScrollTop: 0,
}

/* ---- Doc page utilities ---- */

const noop = () => {}

function Demo({ children, label }: { children: React.ReactNode; label?: string }) {
  return (
    <div className="border rounded-lg p-4 bg-card/30 my-4 overflow-hidden">
      {label && (
        <span className="text-[10px] text-muted-foreground tracking-widest mb-3 block">{label}</span>
      )}
      <div
        aria-hidden="true"
        inert
        className="flex justify-center items-center pointer-events-none select-none"
      >
        {children}
      </div>
    </div>
  )
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex items-center bg-card border rounded px-1.5 py-0.5 text-[11px] font-mono mx-0.5">{children}</kbd>
  )
}

function DocArticle({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <article className="space-y-6">
      <h2 className="text-4xl tracking-tight lowercase md:text-5xl" style={{ fontFamily: 'var(--font-serif)' }}>{title}</h2>
      {children}
    </article>
  )
}

function ContrastDemo() {
  return (
    <ContrastChecker
      colors={['#e74c3c', '#3498db', '#2ecc71']}
      expanded={true}
      onToggle={noop}
    />
  )
}

function DocPageContent({ pageId }: { pageId: DocPageId }) {
  const navItem = DOC_NAV.find((i) => i.type === 'page' && i.id === pageId)
  const title = navItem?.type === 'page' ? navItem.label : pageId.replace(/-/g, ' ')

  switch (pageId) {
    case 'getting-started':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              click the <Plus className="size-3 inline" /> to add your first color.
            </p>
          </div>

          <Demo label="add a color">
            <AddColor onAdd={noop} />
          </Demo>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              each click adds a random color. max 10 colors. press <Kbd>A</Kbd> or <Kbd>space</Kbd> as a shortcut.
            </p>
            <p>
              each color can be locked, rerolled, edited, deleted, or expanded into variations. buttons below each circle, or use keyboard shortcuts.
            </p>
          </div>

          <div className="border rounded-lg p-4 bg-card/30 space-y-3">
            <span className="text-[10px] text-muted-foreground tracking-widest">quick reference</span>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs font-mono">
              <div className="flex items-center gap-2">
                <Kbd>A</Kbd>
                <span className="text-muted-foreground">add a color</span>
              </div>
              <div className="flex items-center gap-2">
                <Kbd>R</Kbd>
                <span className="text-muted-foreground">reroll all unlocked</span>
              </div>
              <div className="flex items-center gap-2">
                <Kbd>1</Kbd>–<Kbd>9</Kbd>, <Kbd>0</Kbd>
                <span className="text-muted-foreground">lock / unlock color</span>
              </div>
              <div className="flex items-center gap-2">
                <Kbd>S</Kbd>
                <span className="text-muted-foreground">save palette</span>
              </div>
              <div className="flex items-center gap-2">
                <Kbd>Z</Kbd>
                <span className="text-muted-foreground">undo</span>
              </div>
              <div className="flex items-center gap-2">
                <Kbd>C</Kbd>
                <span className="text-muted-foreground">copy share link</span>
              </div>
            </div>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              everything stays in your browser. save to local storage, share via url, or export to files. press <Kbd>/</Kbd> for all shortcuts.
            </p>
          </div>
        </DocArticle>
      )

    case 'palette':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              each color is a circle with controls below it. max 10 colors.
            </p>
            <p>
              rerolled colors fade to their new values without moving the palette. if your operating system requests reduced motion, color changes update immediately.
            </p>
          </div>

          <Demo label="palette color">
            <PaletteItem
              color="#e74c3c"
              isLocked={false}
              isEditing={false}
              onEditStart={noop}
              onEditSave={noop}
              onEditCancel={noop}
              onReroll={noop}
              onDelete={noop}
              onToggleLock={noop}
              onViewVariations={noop}
            />
          </Demo>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <h3 className="text-sm font-medium text-foreground lowercase">locking</h3>
            <p>
              click a circle to toggle its lock. locked colors stay put when you reroll. press <Kbd>1</Kbd>–<Kbd>9</Kbd>, <Kbd>0</Kbd> to lock/unlock by position.
            </p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">action buttons</h3>
            <p>below each color circle, four buttons:</p>
            <ul className="space-y-1.5 list-none">
              <li className="flex items-center gap-2">
                <Pencil className="size-3 shrink-0" />
                <span><span className="text-foreground">edit</span> — type a hex value directly. the circle previews your input live.</span>
              </li>
              <li className="flex items-center gap-2">
                <RefreshCw className="size-3 shrink-0" />
                <span><span className="text-foreground">reroll</span> — generate a new color (respects the current color relationship). disabled when locked.</span>
              </li>
              <li className="flex items-center gap-2">
                <Trash2 className="size-3 shrink-0" />
                <span><span className="text-foreground">delete</span> — remove from palette.</span>
              </li>
              <li className="flex items-center gap-2">
                <Blend className="size-3 shrink-0" />
                <span><span className="text-foreground">variations</span> — explore tints, shades, and tones of this color.</span>
              </li>
            </ul>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">inline editing</h3>
            <p>
              click the pencil or press <Kbd>{getModifierLabel('shift')}</Kbd><Kbd>{getModifierLabel('alt')}</Kbd><Kbd>1</Kbd>–<Kbd>9</Kbd>, <Kbd>0</Kbd>. type a hex code — the circle updates live as you type. press <Kbd>enter</Kbd> to confirm or <Kbd>esc</Kbd> to cancel. on chromium browsers, a <Pipette className="size-3 inline" /> pipette icon lets you pick a color from anywhere on screen.
            </p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">hsl picker</h3>
            <p>
              while editing, click the small dot next to the hex input to open the hsl picker popover. three gradient sliders let you adjust hue (0–360°), saturation (0–100%), and lightness (0–100%) visually. changes sync live with the hex input — adjust a slider and the hex updates, type a hex and the sliders follow.
            </p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">hex code</h3>
            <p>
              click the hex code below any color to open the copy menu with 6 formats. see the <span className="text-foreground">copy formats</span> page for details.
            </p>
          </div>
        </DocArticle>
      )

    case 'undo-redo':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              adding, deleting, rerolling, editing, reordering, and loading presets are all tracked. made a mistake? step back.
            </p>
          </div>

          <div className="border rounded-lg p-4 bg-card/30 my-4 space-y-3">
            <span className="text-[10px] text-muted-foreground tracking-widest">shortcuts</span>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs font-mono">
              <div className="flex items-center gap-2">
                <Kbd>Z</Kbd>
                <span className="text-muted-foreground flex items-center gap-1"><Undo2 className="size-3" /> undo</span>
              </div>
              <div className="flex items-center gap-2">
                <Kbd>{getModifierLabel('shift')}</Kbd><Kbd>Z</Kbd>
                <span className="text-muted-foreground flex items-center gap-1"><Redo2 className="size-3" /> redo</span>
              </div>
            </div>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <h3 className="text-sm font-medium text-foreground lowercase">how it works</h3>
            <p>
              linear stack. each change pushes a snapshot. undo goes back, redo goes forward.
            </p>
            <p>
              hold <Kbd>Z</Kbd> or <Kbd>{getModifierLabel('shift')}</Kbd><Kbd>Z</Kbd> to move quickly through a long history. the palette follows every selected entry, including an empty palette.
            </p>
            <p>
              if you undo and then make a new change, the undone entries are discarded. standard text editor behavior.
            </p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">what gets tracked</h3>
            <ul className="space-y-1.5 list-none text-sm">
              <li className="flex items-start gap-2">
                <Plus className="size-3 shrink-0 mt-1" />
                <span>adding or deleting a color</span>
              </li>
              <li className="flex items-start gap-2">
                <RefreshCw className="size-3 shrink-0 mt-1" />
                <span>rerolling a single color or the entire palette</span>
              </li>
              <li className="flex items-start gap-2">
                <Pencil className="size-3 shrink-0 mt-1" />
                <span>editing a color's hex value (confirmed with enter)</span>
              </li>
              <li className="flex items-start gap-2">
                <Sparkles className="size-3 shrink-0 mt-1" />
                <span>applying a preset or loading a saved palette</span>
              </li>
              <li className="flex items-start gap-2">
                <Blend className="size-3 shrink-0 mt-1" />
                <span>replacing a color from the variations panel</span>
              </li>
            </ul>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">what isn't tracked</h3>
            <p>
              lock/unlock states, theme changes, and ui toggles (contrast panel, cvd mode) are not part of the undo history — they're view settings, not palette data.
            </p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">session only</h3>
            <p>
              history resets on page reload. save (<Kbd>S</Kbd>) to keep a palette.
            </p>
          </div>
        </DocArticle>
      )

    case 'relationships':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              relationships control how new colors are generated relative to your locked colors (or the last color if none are locked).
            </p>
          </div>

          <Demo label="relationship selector">
            <GlobalColorRelationshipSelector
              currentRelationship="complementary"
              onRelationshipChange={noop}
              onGlobalReroll={noop}
            />
          </Demo>

          <div className="border rounded-lg overflow-hidden my-4">
            <div className="text-[10px] text-muted-foreground tracking-widest px-4 pt-3 pb-2">modes</div>
            <div className="divide-y divide-border">
              {COLOR_RELATIONSHIPS.map((rel) => (
                <div key={rel.value} className="px-4 py-2.5 flex items-baseline gap-3">
                  <span className="text-xs font-mono font-medium lowercase w-36 shrink-0">{rel.label}</span>
                  <span className="text-xs text-muted-foreground">{rel.description}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              press <Kbd>Q</Kbd> to cycle modes. changing mode rerolls unlocked colors.
            </p>
            <p>
              "reroll all" regenerates unlocked colors. locked colors act as anchors.
            </p>
          </div>
        </DocArticle>
      )

    case 'presets':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              presets generate palettes within curated hsl ranges. pick a mood without choosing individual colors.
            </p>
          </div>

          <Demo label="preset browser">
            <PresetBrowser
              activePresetId="pastel"
              onSelect={noop}
              onReroll={noop}
            />
          </Demo>

          <div className="border rounded-lg overflow-hidden my-4">
            <div className="text-[10px] text-muted-foreground tracking-widest px-4 pt-3 pb-2">available presets</div>
            <div className="divide-y divide-border">
              {PALETTE_PRESETS.map((preset) => (
                <div key={preset.id} className="px-4 py-2.5 flex items-baseline gap-3">
                  <span className="text-xs font-mono font-medium lowercase w-24 shrink-0">{preset.label}</span>
                  <span className="text-xs text-muted-foreground">{preset.description}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              arrow buttons cycle presets, or press <Kbd>P</Kbd>. hover the label for a dropdown and reroll button (<Kbd>{getModifierLabel('shift')}</Kbd><Kbd>P</Kbd>).
            </p>
            <p>
              if any palette colors are locked, a confirmation dialog appears before applying the preset. unlocked palettes apply immediately — undo is always available.
            </p>
            <p>
              if you edit a color outside the preset's hsl ranges, the label fades back to "presets."
            </p>
          </div>
        </DocArticle>
      )

    case 'copy-formats':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              click any hex code to open a dropdown. click a format to copy. green checkmark confirms.
            </p>
          </div>

          <div className="border rounded-lg overflow-hidden my-4">
            <div className="text-[10px] text-muted-foreground tracking-widest px-4 pt-3 pb-2">formats</div>
            <div className="divide-y divide-border">
              {[
                { label: 'HEX', example: '#e74c3c' },
                { label: 'RGB', example: 'rgb(231, 76, 60)' },
                { label: 'HSL', example: 'hsl(6, 78%, 57%)' },
                { label: 'css variable', example: '--color-primary: #e74c3c;' },
                { label: 'Tailwind', example: "'primary': '#e74c3c'" },
                { label: 'SCSS', example: '$color-primary: #e74c3c;' },
              ].map(({ label, example }) => (
                <div key={label} className="flex items-center justify-between px-4 py-2.5">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-mono font-medium">{label}</span>
                    <span className="text-[10px] font-mono text-muted-foreground">{example}</span>
                  </div>
                  <Copy className="size-3.5 text-muted-foreground/50" />
                </div>
              ))}
            </div>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <h3 className="text-sm font-medium text-foreground lowercase">css named colors</h3>
            <p>
              if your color is close to a css named color (<code className="text-xs bg-muted px-1 rounded">coral</code>, <code className="text-xs bg-muted px-1 rounded">tomato</code>, etc.), an extra option appears to copy the name.
            </p>
          </div>
        </DocArticle>
      )

    case 'share':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              press <Kbd>C</Kbd> or click share to copy a link. the url encodes colors and lock states.
            </p>
          </div>

          <div className="border rounded-lg p-4 bg-card/30 my-4 space-y-3">
            <span className="text-[10px] text-muted-foreground tracking-widest">example url</span>
            <div className="font-mono text-xs text-muted-foreground break-all bg-muted/50 rounded px-3 py-2">
              https://example.com/?colors=e74c3c-3498db-2ecc71&amp;locked=1-0-0
            </div>
            <div className="text-[10px] text-muted-foreground space-y-1">
              <p><span className="text-foreground font-medium">colors</span> — hyphen-separated hex values (no # prefix)</p>
              <p><span className="text-foreground font-medium">locked</span> — hyphen-separated values (1 = locked, 0 = unlocked)</p>
            </div>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              shared links load automatically and clear the url. colors start locked so accidental rerolls don't change what the sender intended.
            </p>
          </div>
        </DocArticle>
      )

    case 'export':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              press <Kbd>E</Kbd> to export your palette for code or creative apps.
            </p>
          </div>

          <div className="space-y-4 my-4">
            <div className="border rounded-lg overflow-hidden">
              <div className="text-[10px] text-muted-foreground tracking-widest px-4 pt-3 pb-2 flex items-center gap-2">
                <Copy className="size-3" />
                code formats — copied to clipboard
              </div>
              <div className="divide-y divide-border">
                {EXPORT_FORMATS.filter(f => f.category === 'code').map((format) => (
                  <div key={format.value} className="flex items-center justify-between px-4 py-2.5">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-xs font-mono font-medium lowercase">{format.label}</span>
                      <span className="text-[10px] font-mono text-muted-foreground">{format.description}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="border rounded-lg overflow-hidden">
              <div className="text-[10px] text-muted-foreground tracking-widest px-4 pt-3 pb-2 flex items-center gap-2">
                <Download className="size-3" />
                art app formats — downloaded as files
              </div>
              <div className="divide-y divide-border">
                {EXPORT_FORMATS.filter(f => f.category === 'art').map((format) => {
                  const appNames: Record<string, string> = {
                    photoshop: 'photoshop / illustrator',
                    procreate: 'procreate',
                    clipstudio: 'clip studio paint',
                    gimp: 'gimp',
                    krita: 'krita',
                    paintnet: 'paint.net',
                  }
                  return (
                    <div key={format.value} className="flex items-center justify-between px-4 py-2.5">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-xs font-mono font-medium lowercase">{format.label}</span>
                        <span className="text-[10px] font-mono text-muted-foreground">
                          .{format.extension} — {format.compatibleApps.map(id => appNames[id] ?? id).join(', ')}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              art app files include "how to use" import instructions.
            </p>
            <p>
              <Kbd>↑</Kbd><Kbd>↓</Kbd> to navigate, <Kbd>enter</Kbd> to export. format not listed? click any hex code to copy individually.
            </p>
          </div>
        </DocArticle>
      )

    case 'color-picker':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              press <Kbd>I</Kbd> to pick a color from your screen.
            </p>
          </div>

          <div className="border rounded-lg overflow-hidden my-4">
            <div className="text-[10px] text-muted-foreground tracking-widest px-4 pt-3 pb-2">browser support</div>
            <div className="divide-y divide-border">
              <div className="px-4 py-2.5">
                <span className="text-xs font-mono font-medium lowercase">chromium</span>
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  native eyedropper api — click anywhere on your screen to sample a color. works in chrome, edge, arc, brave, and opera.
                </p>
              </div>
              <div className="px-4 py-2.5">
                <span className="text-xs font-mono font-medium lowercase">firefox / safari</span>
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  falls back to the os color picker dialog. pick from the system palette or enter values manually.
                </p>
              </div>
            </div>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <h3 className="text-sm font-medium text-foreground lowercase">per-color picking</h3>
            <p>
              in edit mode, a <Pipette className="size-3 inline" /> pipette appears on chromium. click to replace the color with a screen pick.
            </p>
            <p>
              from the hex field, press <Kbd>shift</Kbd> + <Kbd>tab</Kbd> to reach the picker button. press <Kbd>enter</Kbd> to open it, then tab to a slider and adjust with the arrow keys. <Kbd>esc</Kbd> closes the picker.
            </p>
            <p>
              toolbar picker disabled at 10 colors.
            </p>
          </div>
        </DocArticle>
      )

    case 'color-naming':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              each color shows its closest name from a 4,000+ entry database.
            </p>
          </div>

          <Demo label="color with name">
            <PaletteItem
              color="#e74c3c"
              isLocked={false}
              isEditing={false}
              onEditStart={noop}
              onEditSave={noop}
              onEditCancel={noop}
              onReroll={noop}
              onDelete={noop}
              onToggleLock={noop}
              onViewVariations={noop}
            />
          </Demo>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <h3 className="text-sm font-medium text-foreground lowercase">how it works</h3>
            <p>
              oklab distance matching. equal numeric distances = equal perceived differences.
            </p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">css named colors</h3>
            <p>
              if close to a css named color, a tooltip shows the name on hover. also available in the copy menu.
            </p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">data source</h3>
            <p>
              <code className="text-xs bg-muted px-1 rounded">color-name-list/bestof</code> (mit). no pantone — proprietary.
            </p>
          </div>
        </DocArticle>
      )

    case 'variations':
      return (
        <DocArticle title={title}>
          {(() => {
            const sourceColor = '#3498db'
            const tints = generateTints(sourceColor)
            const shades = generateShades(sourceColor)
            const tones = generateTones(sourceColor)

            return (
              <>
                <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
                  <p>
                    click <Blend className="size-3 inline" /> or press <Kbd>V</Kbd> then <Kbd>1</Kbd>–<Kbd>9</Kbd>, <Kbd>0</Kbd> (within 500ms) to see tints, shades, and tones.
                  </p>
                </div>

                <div className="border rounded-lg p-4 bg-card/30 my-4 space-y-4">
                  <span className="text-[10px] text-muted-foreground tracking-widest">variations of {sourceColor}</span>
                  {[
                    { label: 'tints', desc: 'lighter — lightness increased toward white', colors: tints },
                    { label: 'shades', desc: 'darker — lightness decreased toward black', colors: shades },
                    { label: 'tones', desc: 'muted — saturation decreased toward gray', colors: tones },
                  ].map(({ label, desc, colors: swatches }) => (
                    <div key={label} className="space-y-1.5">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-xs font-medium lowercase">{label}</span>
                        <span className="text-[10px] text-muted-foreground">{desc}</span>
                      </div>
                      <div className="flex gap-1.5">
                        <div
                          className="size-8 rounded-lg border-2 border-foreground/20 ring-2 ring-foreground/10 shrink-0"
                          style={{ backgroundColor: sourceColor }}
                          title="source"
                        />
                        {swatches.map((hex, i) => (
                          <div
                            key={i}
                            className="size-8 rounded-lg border border-border/50 shrink-0"
                            style={{ backgroundColor: hex }}
                            title={hex}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
                  <p>
                    click a swatch to replace the palette color. shift+click to copy hex. <Kbd>esc</Kbd> to go back.
                  </p>
                  <p>
                    source color has a thick border. 9 variations per row, interpolated in hsl.
                  </p>
                </div>
              </>
            )
          })()}
        </DocArticle>
      )

    case 'reduced-motion':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              follows your operating system’s reduced-motion preference automatically. there is no separate setting in paletteport.
            </p>
            <p>
              with reduced motion enabled, theme changes briefly fade through the current background so controls, active indicators, and the shortcuts panel update as one frame. palette reordering, view changes, color-vision changes, panels, dialogs, and documentation update immediately without springs, wipes, or large transforms.
            </p>
            <p>
              pressing <Kbd>T</Kbd> uses the same synchronized fade in either motion mode, while header selections retain the circle wipe when reduced motion is off. holding <Kbd>T</Kbd> caps automatic key repeats at two per second. deliberate taps are not rate-limited and update the pending theme before the fade reveals it.
            </p>
          </div>

          <div className="border rounded-lg p-4 bg-card/30 my-4 space-y-3">
            <span className="text-[10px] text-muted-foreground tracking-widest">what stays visible</span>
            <div className="text-sm text-muted-foreground leading-relaxed space-y-2">
              <p>
                focus rings, selected states, lock indicators, dialog focus handling, and loading feedback remain available.
              </p>
              <p>
                changes take effect when the operating-system preference changes, without reloading the page.
              </p>
            </div>
          </div>
        </DocArticle>
      )

    case 'color-blindness':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              simulates how people with color vision deficiencies see your palette. applies to the entire page.
            </p>
          </div>

          <div className="border rounded-lg overflow-hidden my-4">
            <div className="text-[10px] text-muted-foreground tracking-widest px-4 pt-3 pb-2">simulation modes</div>
            <div className="divide-y divide-border">
              {[
                { label: 'deuteranopia', desc: 'reduced green sensitivity — the most common form of color blindness, affecting ~6% of males. reds and greens appear similar.' },
                { label: 'protanopia', desc: 'reduced red sensitivity — reds appear darker and shift toward brown/green. similar prevalence to deuteranopia.' },
                { label: 'tritanopia', desc: 'reduced blue sensitivity — rare. blues and yellows become difficult to distinguish.' },
                { label: 'achromatopsia', desc: 'complete color blindness — everything appears in grayscale. very rare, affecting ~0.003% of the population.' },
              ].map(({ label, desc }) => (
                <div key={label} className="px-4 py-2.5">
                  <span className="text-xs font-mono font-medium lowercase">{label}</span>
                  <p className="text-[10px] text-muted-foreground mt-0.5">{desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <h3 className="text-sm font-medium text-foreground lowercase">switching modes</h3>
            <p>
              <Kbd>{getModifierLabel('shift')}</Kbd><Kbd>T</Kbd> cycles modes. header toggle: <Eye className="size-3 inline" /> normal, <span className="font-medium text-foreground">D</span>/<span className="font-medium text-foreground">P</span>/<span className="font-medium text-foreground">T</span>/<span className="font-medium text-foreground">A</span> for each type. persists across sessions.
            </p>
            <p>
              svg color matrix filters from viénot 1999 and brettel 1997.
            </p>
          </div>
        </DocArticle>
      )

    case 'contrast':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              press <Kbd>K</Kbd> to check wcag contrast ratios.
            </p>
          </div>

          <Demo label="contrast checker">
            <ContrastDemo />
          </Demo>

          <div className="border rounded-lg p-4 bg-card/30 my-4 space-y-3">
            <span className="text-[10px] text-muted-foreground tracking-widest">wcag levels</span>
            <div className="space-y-2 text-sm">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-xs font-medium w-12 shrink-0">aaa</span>
                <span className="text-muted-foreground">7:1+ contrast ratio — enhanced readability, recommended for body text</span>
              </div>
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-xs font-medium w-12 shrink-0">aa</span>
                <span className="text-muted-foreground">4.5:1+ — minimum for normal-sized text (under 18pt)</span>
              </div>
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-xs font-medium w-12 shrink-0">aa18</span>
                <span className="text-muted-foreground">3:1+ — minimum for large text (18pt+ regular or 14pt+ bold)</span>
              </div>
            </div>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <h3 className="text-sm font-medium text-foreground lowercase">vs backgrounds</h3>
            <p>
              tests each color against light, gray, and dark backgrounds. shows contrast ratio and wcag level.
            </p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">vs each other</h3>
            <p>
              matrix of all color pairs. needs 2+ colors.
            </p>

            <p>
              <Kbd>{getModifierLabel('shift')}</Kbd><Kbd>K</Kbd> switches tabs.
            </p>
          </div>
        </DocArticle>
      )

    case 'offline':
      return (
        <DocArticle title={title}>
          <p>open the app online and let it finish caching before going offline. clearing site data or running out of space can remove offline access.</p>
          <p>preview fonts download when used. open a preview online first to cache its fonts for offline use. after an update you may need to do this again.</p>
          <p>after an online update, close all paletteport tabs and reopen to use the new version.</p>
          <p>if storage is unavailable, you can keep editing. export your work before leaving. if a save fails, your draft stays open while you free up space and try again.</p>
          <p>image extraction runs locally. choose cancel to stop processing or choose a different image to start over.</p>
        </DocArticle>
      )

    case 'save-open':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              saved to browser local storage. no accounts, no server.
            </p>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <h3 className="text-sm font-medium text-foreground lowercase">saving</h3>
            <p>
              <Kbd>S</Kbd> opens save dialog. name optional (defaults to timestamp). each save creates a new entry.
            </p>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <h3 className="text-sm font-medium text-foreground lowercase">opening</h3>
            <p>
              <Kbd>O</Kbd> shows saved palettes with names, timestamps, and swatches. press <Kbd>tab</Kbd> until the list has focus to use the shortcuts below.
            </p>
          </div>

          <div className="border rounded-lg p-4 bg-card/30 my-4 space-y-3">
            <span className="text-[10px] text-muted-foreground tracking-widest">open dialog</span>
            <div className="space-y-2 text-xs font-mono">
              <div className="flex items-center gap-2">
                <Kbd>↑</Kbd><Kbd>↓</Kbd>
                <span className="text-muted-foreground">navigate the list</span>
              </div>
              <div className="flex items-center gap-2">
                <Kbd>enter</Kbd>
                <span className="text-muted-foreground">load selected palette</span>
              </div>
              <div className="flex items-center gap-2">
                <Kbd>del</Kbd>
                <span className="text-muted-foreground">delete selected palette</span>
              </div>
              <div className="flex items-center gap-2">
                <Kbd>esc</Kbd>
                <span className="text-muted-foreground">close dialog</span>
              </div>
            </div>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              double-click to load. loaded colors start locked to prevent accidental rerolls.
            </p>
          </div>

          <div className="border rounded-lg p-4 bg-card/30 my-4 space-y-3">
            <span className="text-[10px] text-muted-foreground tracking-widest">storage</span>
            <div className="text-sm text-muted-foreground space-y-2">
              <p>
                <code className="text-xs bg-muted px-1 rounded">localStorage</code> under <code className="text-xs bg-muted px-1 rounded">color-palette:saved</code>. persists across sessions but browser/domain specific. back up with import/export.
              </p>
            </div>
          </div>
        </DocArticle>
      )

    case 'collections':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              group saved palettes into named collections. think of them as folders — a palette can belong to one collection, or none.
            </p>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <h3 className="text-sm font-medium text-foreground lowercase">creating</h3>
            <p>
              in the open dialog, click <span className="font-medium text-foreground">+ new</span> next to the collection tabs. type a name and press <Kbd>enter</Kbd>. you can also create collections from the save dialog.
            </p>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <h3 className="text-sm font-medium text-foreground lowercase">filtering</h3>
            <p>
              click a collection tab to filter palettes. <span className="font-medium text-foreground">all</span> shows everything. <span className="font-medium text-foreground">uncategorized</span> shows palettes with no collection.
            </p>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <h3 className="text-sm font-medium text-foreground lowercase">renaming & deleting</h3>
            <p>
              double-click a collection tab to rename it. renaming updates all palettes in the collection. click the <span className="font-medium text-foreground">×</span> on a tab to delete — palettes move to uncategorized.
            </p>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <h3 className="text-sm font-medium text-foreground lowercase">assigning</h3>
            <p>
              when saving, pick a collection from the dropdown. to change later, click the pencil icon on any palette in the open dialog and use the collection dropdown.
            </p>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              collection names must be unique. duplicate names are rejected with a notification. collections are included in json export/import.
            </p>
          </div>
        </DocArticle>
      )

    case 'tags':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              add tags to palettes for flexible cross-collection filtering. a palette can have many tags.
            </p>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <h3 className="text-sm font-medium text-foreground lowercase">adding tags</h3>
            <p>
              in the save dialog or inline edit, type a tag and press <Kbd>enter</Kbd> or <Kbd>,</Kbd> to add it. paste comma-separated text to add multiple at once. suggestions appear from existing tags.
            </p>
            <p>
              tags are lowercase, max 24 characters. press <Kbd>backspace</Kbd> on an empty input to remove the last tag.
            </p>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <h3 className="text-sm font-medium text-foreground lowercase">filtering by tag</h3>
            <p>
              in the open dialog, tag chips appear above the palette list. click a chip to filter — only palettes with that tag are shown. click again to deselect. combine multiple tags for intersection filtering.
            </p>
            <p>
              a <span className="font-medium text-foreground">clear tags</span> chip appears when 2+ tags are active. switching collections automatically prunes tags that don't exist in the new set.
            </p>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <h3 className="text-sm font-medium text-foreground lowercase">search</h3>
            <p>
              the search bar in the open dialog matches both palette names and tags. use the <span className="font-medium text-foreground">×</span> to clear search text.
            </p>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              tags are sorted alphabetically in the pill input. they're stored per-palette and included in json export/import.
            </p>
          </div>
        </DocArticle>
      )

    case 'recovery':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>if saved data is unreadable, press <Kbd>O</Kbd> to open the library. changes pause to protect your data.</p>
            <p>download the raw backup first. it contains the original text for the affected list. keep it for manual repair. regular import needs a valid palette export.</p>
            <p>reset removes unreadable records from the named list only. the first readable record for each palette id or collection name stays. if the list cannot be parsed, none of its entries can be kept. review the count before confirming.</p>
            <p>if storage is blocked, allow site storage and retry. if it is full, free space before saving again.</p>
          </div>
        </DocArticle>
      )

    case 'backup':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              back up your collection to json or restore from another browser. buttons in the open dialog footer (<Kbd>O</Kbd>).
            </p>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <h3 className="text-sm font-medium text-foreground lowercase">exporting</h3>
            <p>
              <Download className="size-3 inline" /> downloads all saved palettes as <code className="text-xs bg-muted px-1 rounded">.json</code>.
            </p>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <h3 className="text-sm font-medium text-foreground lowercase">importing</h3>
            <p>
              <Upload className="size-3 inline" /> merges a <code className="text-xs bg-muted px-1 rounded">.json</code> file with your collection. duplicates skipped.
            </p>
          </div>

          <div className="border rounded-lg p-4 bg-card/30 my-4 space-y-3">
            <span className="text-[10px] text-muted-foreground tracking-widest">file format</span>
            <pre className="font-mono text-[10px] text-muted-foreground bg-muted/50 rounded p-3 overflow-x-auto whitespace-pre">{`{
  "version": "1.0",
  "exportedAt": "2025-01-15T12:00:00.000Z",
  "palettes": [
    {
      "id": "a1b2c3d4-...",
      "name": "sunset palette",
      "colors": ["#e74c3c", "#e67e22", "#f1c40f"],
      "savedAt": "2025-01-14T09:30:00.000Z"
    }
  ]
}`}</pre>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              different from <Kbd>E</Kbd> export (current palette to code/art formats). this is for your saved collection.
            </p>
          </div>
        </DocArticle>
      )

    case 'theme':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              three themes. <Kbd>T</Kbd> cycles, or use the toggle.
            </p>
          </div>

          <div className="border rounded-lg overflow-hidden my-4">
            <div className="text-[10px] text-muted-foreground tracking-widest px-4 pt-3 pb-2">themes</div>
            <div className="divide-y divide-border">
              <div className="px-4 py-3 flex items-center gap-3">
                <div className="size-8 rounded-full border border-border" style={{ backgroundColor: '#fafafa' }} />
                <div>
                  <div className="flex items-center gap-2">
                    <Sun className="size-3 text-muted-foreground" />
                    <span className="text-xs font-mono font-medium lowercase">light</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-0.5">off-white background, dark text. good for bright environments.</p>
                </div>
              </div>
              <div className="px-4 py-3 flex items-center gap-3">
                <div className="size-8 rounded-full border border-border" style={{ backgroundColor: '#8a8a8a' }} />
                <div>
                  <div className="flex items-center gap-2">
                    <Circle className="size-3 text-muted-foreground" />
                    <span className="text-xs font-mono font-medium lowercase">gray</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-0.5">50% neutral gray background, light text. balanced for color accuracy — colors aren't biased by a very light or dark surround.</p>
                </div>
              </div>
              <div className="px-4 py-3 flex items-center gap-3">
                <div className="size-8 rounded-full border border-border" style={{ backgroundColor: '#1f1f1f' }} />
                <div>
                  <div className="flex items-center gap-2">
                    <Moon className="size-3 text-muted-foreground" />
                    <span className="text-xs font-mono font-medium lowercase">dark</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-0.5">near-black background, light text. reduces eye strain in low-light conditions.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <h3 className="text-sm font-medium text-foreground lowercase">auto-detection</h3>
            <p>
              first visit uses os <code className="text-xs bg-muted px-1 rounded">prefers-color-scheme</code>. manual switch saves to local storage.
            </p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">contrast checker</h3>
            <p>
              "vs backgrounds" tests all three themes regardless of which is active.
            </p>
          </div>
        </DocArticle>
      )

    case 'error-recovery':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              if an unexpected render failure interrupts the workspace, paletteport shows a recovery screen instead of leaving a blank page.
            </p>
          </div>

          <Demo label="recovery actions">
            <div className="w-full max-w-sm rounded-lg border border-border/80 bg-card p-5 text-left shadow-sm">
              <div className="mb-4 flex items-center gap-2" aria-hidden="true">
                {['#e06c75', '#e5c07b', '#98c379', '#61afef', '#c678dd'].map((color) => (
                  <span key={color} className="size-5 rounded-full" style={{ backgroundColor: color }} />
                ))}
              </div>
              <p className="font-mono text-sm text-foreground">something went wrong</p>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">your saved palettes stay in this browser.</p>
              <div className="mt-4 flex gap-2">
                <span className="rounded-md bg-primary px-3 py-1.5 text-[10px] text-primary-foreground">try again</span>
                <span className="rounded-md border border-border px-3 py-1.5 text-[10px] text-foreground">reload app</span>
              </div>
            </div>
          </Demo>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <h3 className="text-sm font-medium text-foreground lowercase">try again</h3>
            <p>restarts the failed render in the current page. this does not clear saved palettes, collections, or other browser-local data.</p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">reload app</h3>
            <p>starts a fresh browser session. use this when the failure was temporary or after closing another tab that may be competing for resources.</p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">last resort</h3>
            <p>if the failure returns after reload, back up any palettes you can reach before using your browser’s site-data controls. clearing site data is manual and permanently removes local palettes.</p>
          </div>
        </DocArticle>
      )

    case 'edit-mode':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              edit mode lets you change any color's exact value — with live preview, hsl sliders, and per-color screen picking. it's the most precise way to control a specific color in your palette.
            </p>
          </div>

          <Demo label="color in edit mode">
            <PaletteItem
              color="#e74c3c"
              isLocked={false}
              isEditing={true}
              onEditStart={noop}
              onEditSave={noop}
              onEditCancel={noop}
              onReroll={noop}
              onDelete={noop}
              onToggleLock={noop}
              onViewVariations={noop}
            />
          </Demo>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <h3 className="text-sm font-medium text-foreground lowercase">entering edit mode</h3>
            <p>two ways to open edit mode for a color:</p>
            <ul className="space-y-1.5 list-none">
              <li className="flex items-center gap-2">
                <Pencil className="size-3 shrink-0" />
                <span>click the pencil icon below any color circle</span>
              </li>
              <li className="flex items-center gap-2 flex-wrap gap-y-1">
                <span className="flex items-center"><Kbd>{getModifierLabel('shift')}</Kbd><Kbd>{getModifierLabel('alt')}</Kbd><Kbd>1</Kbd>–<Kbd>9</Kbd>, <Kbd>0</Kbd></span>
                <span className="text-muted-foreground">keyboard shortcut (number = color position)</span>
              </li>
            </ul>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">hex input</h3>
            <p>
              type a 3- or 6-character hex code (with or without <code className="text-xs bg-muted px-1 rounded">#</code>). the color circle updates live as you type. only a confirmed edit is saved — the original color is kept in memory until you press <Kbd>enter</Kbd>.
            </p>
            <p>
              if your input is not a valid hex color, the input flashes red and edit mode stays open. nothing is committed. press <Kbd>esc</Kbd> or click away to discard.
            </p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">hsl picker</h3>
            <p>
              click the small colored dot to the right of the hex input to open the hsl picker popover. three gradient sliders let you adjust:
            </p>
            <div className="border rounded-lg overflow-hidden my-2">
              <div className="divide-y divide-border">
                {[
                  { label: 'hue', desc: '0–360° along the color wheel — changes the base color family' },
                  { label: 'saturation', desc: '0% (gray) to 100% (fully vivid)' },
                  { label: 'lightness', desc: '0% (black) to 100% (white)' },
                ].map(({ label, desc }) => (
                  <div key={label} className="px-4 py-2.5">
                    <span className="text-xs font-mono font-medium">{label}</span>
                    <p className="text-[10px] text-muted-foreground mt-0.5">{desc}</p>
                  </div>
                ))}
              </div>
            </div>
            <p>
              sliders and the hex input stay in sync — drag a slider and the hex updates instantly; type a hex and the sliders follow. close the picker by clicking the dot again or clicking away.
            </p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">pipette (chromium only)</h3>
            <p>
              on chromium browsers (chrome, edge, arc, brave), a <Pipette className="size-3 inline" /> pipette icon appears to the left of the dot. click it to launch the native eyedropper — then click anywhere on your screen to sample a color. the sampled hex fills the input and the circle updates immediately.
            </p>
            <p>
              on firefox and safari this icon is hidden (the toolbar pick button uses the os color picker instead).
            </p>
          </div>

          <div className="border rounded-lg p-4 bg-card/30 my-4 space-y-3">
            <span className="text-[10px] text-muted-foreground tracking-widest">confirming and cancelling</span>
            <div className="space-y-2 text-xs font-mono">
              <div className="flex items-center gap-2">
                <Kbd>enter</Kbd>
                <span className="text-muted-foreground">confirm — apply the color and push to undo history</span>
              </div>
              <div className="flex items-center gap-2">
                <Kbd>esc</Kbd>
                <span className="text-muted-foreground">cancel — discard changes and restore the original</span>
              </div>
              <div className="text-[10px] text-muted-foreground/70 pt-1">clicking outside the editor also cancels without committing</div>
            </div>
          </div>

          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <h3 className="text-sm font-medium text-foreground lowercase">undo behavior</h3>
            <p>
              typing and slider adjustments are not tracked individually. only a confirmed edit (<Kbd>enter</Kbd>) is pushed onto the undo stack — so you can explore freely and then either commit or discard. cancelling never creates an undo entry.
            </p>
          </div>
        </DocArticle>
      )

    case 'gradient':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              the gradient generator turns your palette into a linear gradient. switch to it with <Kbd>G</Kbd> or the tab strip on the right edge of the screen.
            </p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">stop bar</h3>
            <p>
              the horizontal bar below the gradient preview is the stop bar. each colored handle is a stop — a point in the gradient with a fixed position and color.
            </p>
            <ul className="list-disc list-inside space-y-1 text-[13px]">
              <li><strong className="text-foreground font-medium">add a stop</strong> — click any empty area on the bar or focus the bar and press <Kbd>enter</Kbd> to add in the widest gap</li>
              <li><strong className="text-foreground font-medium">move a stop</strong> — drag its handle or focus it and press <Kbd>←</Kbd> or <Kbd>→</Kbd> to move by one percent</li>
              <li><strong className="text-foreground font-medium">remove a stop</strong> — use the remove button immediately before the handle in tab order (minimum 2 stops)</li>
              <li><strong className="text-foreground font-medium">change color</strong> — activate a handle and pick a color. press <Kbd>esc</Kbd> to return to the handle</li>
            </ul>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">palette-linked vs custom stops</h3>
            <p>
              stops initialized from your palette are <em>palette-linked</em> — when you edit a palette color, the linked stop automatically updates to match. if you assign a different color manually, the stop becomes <em>custom</em> and no longer follows the palette.
            </p>
            <p>
              if a palette color is deleted, any stops linked to it convert to custom, preserving their last hex value in place.
            </p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">angle</h3>
            <p>
              the angle slider and +/− buttons set the gradient direction in degrees (0–360°). you can also type directly into the field — it normalizes on blur (e.g. 400 → 360, empty → 90).
            </p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">aspect ratio</h3>
            <p>
              the buttons in the top-right corner of the preview toggle the preview and export aspect ratio: 16:9, 4:3, 1:1, 4:5, or 9:16. the selected ratio is remembered across reloads.
            </p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">rebuild from palette</h3>
            <p>
              the <RefreshCw className="size-3 inline" /> rebuild from palette button replaces all current stops with the palette colors evenly distributed across 0–100%. this resets any custom stop positions or colors.
            </p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">export</h3>
            <p>
              press <Kbd>E</Kbd> while in gradient view (or click the export button) to open the export dialog. available formats:
            </p>
            <ul className="list-disc list-inside space-y-1 text-[13px]">
              <li><strong className="text-foreground font-medium">css</strong> — <code className="font-mono text-[11px]">linear-gradient(...)</code> value, ready to paste</li>
              <li><strong className="text-foreground font-medium">tailwind</strong> — utility classes using <code className="font-mono text-[11px]">from-[...]</code>, <code className="font-mono text-[11px]">via-[...]</code>, <code className="font-mono text-[11px]">to-[...]</code></li>
              <li><strong className="text-foreground font-medium">svg</strong> — standalone svg file with a <code className="font-mono text-[11px]">linearGradient</code> element</li>
              <li><strong className="text-foreground font-medium">png</strong> — rasterized image at up to 1920px, matching the selected aspect ratio</li>
            </ul>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">persistence</h3>
            <p>
              your stops, angle, and aspect ratio are saved automatically and restored when you return to the gradient view.
            </p>
          </div>
        </DocArticle>
      )

    case 'design-system':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>build light and dark themes from your palette. press <Kbd>f</Kbd> in palette view and choose design system.</p>
            <h3 className="text-sm font-medium text-foreground lowercase mt-4">assign colors</h3>
            <p>compare the same guide in light and dark. choose which theme to edit, then pick a swatch for the page, card, text, button, button text or border. the other theme stays unchanged.</p>
            <p>black and white help small palettes meet contrast targets. reset restores just the selected theme. closing preview clears both drafts and leaves your palette unchanged.</p>
            <h3 className="text-sm font-medium text-foreground lowercase mt-4">check contrast</h3>
            <p>expand the check count below either preview to see failing pairs first. open suggested button pairs to set the button label and fill together. only palette pairs reaching 4.5:1 appear. check the fill against the card after applying a pair.</p>
            <p>pass means at least 4.5:1 for normal text or 3:1 for the listed interface pairs. these checks cover only the combinations shown.</p>
            <h3 className="text-sm font-medium text-foreground lowercase mt-4">reuse both themes</h3>
            <p>page, card and button export as background, surface and primary. button text uses <code>on-primary</code> in css and <code>onPrimary</code> in json. download css for variables like <code>--color-primary</code>. light is the default. set <code>data-theme="dark"</code> on a container for dark colors.</p>
            <p>download json for design tokens grouped by theme. this file is for design tools and cannot restore a palette backup.</p>
          </div>
        </DocArticle>
      )

    case 'preview':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              the palette preview overlay renders your colors in a full-screen mockup. press <Kbd>F</Kbd> or click the preview button in the toolbar to open it. press <Kbd>Escape</Kbd> or click × to close.
            </p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">modes</h3>
            <ul className="list-disc list-inside space-y-1 text-[13px]">
              <li><strong className="text-foreground font-medium">design system</strong> — edit light and dark roles, check contrast and download tokens</li>
              <li><strong className="text-foreground font-medium">mosaic</strong> — full-screen color bars, one per palette color</li>
              <li><strong className="text-foreground font-medium">title design</strong> — typography layout driven by your palette</li>
              <li><strong className="text-foreground font-medium">ui elements</strong> — shadcn-flavored dashboard mockup powered by color roles</li>
            </ul>
            <p>the last-used mode is remembered across reloads.</p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">title design</h3>
            <p>three layout presets:</p>
            <ul className="list-disc list-inside space-y-1 text-[13px]">
              <li><strong className="text-foreground font-medium">hero</strong> — left-aligned editorial headline with accent underline</li>
              <li><strong className="text-foreground font-medium">editorial</strong> — blog/article flow with drop cap and body text block</li>
              <li><strong className="text-foreground font-medium">poster</strong> — giant centered display type spanning the full width</li>
            </ul>
            <p>click the headline or subtitle or focus it and press <Kbd>enter</Kbd> to edit the text inline. color role pickers in the top bar control heading, body, background, and accent colors drawn from the palette.</p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">ui elements</h3>
            <p>
              a shadcn-flavored dashboard mockup — cards, buttons, badges, charts — driven by four color roles (background, primary, accent, muted). role pickers in the top bar let you assign any palette color to each role. font and corner radius are adjustable.
            </p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">fonts</h3>
            <p>six fonts are available in ui elements mode: system, inter, playfair display, space grotesk, nunito, and jetbrains mono. the five custom families are bundled with paletteport and load from the app on first use.</p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">gradient preview</h3>
            <p>
              when in gradient view, <Kbd>F</Kbd> opens a separate gradient preview overlay instead. it renders the current gradient at the selected aspect ratio and exits on <Kbd>Escape</Kbd>.
            </p>
          </div>
        </DocArticle>
      )

    case 'extract':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              extract dominant colors from any image using k-means clustering. switch to the extract view with <Kbd>X</Kbd> or the tab strip on the right edge of the screen.
            </p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">loading an image</h3>
            <p>drag-and-drop an image onto the canvas, or click the upload area to browse. png, jpg, gif, and webp are supported. the canvas scales the image down before sampling.</p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">selecting colors</h3>
            <p>extracted swatches appear below the image. click a swatch or focus it and press <Kbd>space</Kbd> to toggle its selection. click and drag across multiple swatches to batch-toggle a range.</p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">adding to palette</h3>
            <p>
              the button shows how many colors are selected. clicking it adds them to your palette (up to 10 total). if the palette is already full or the selected count exceeds the remaining space, the entire palette is replaced with the selected colors.
            </p>
            <p>
              if any palette color is locked, a confirmation dialog appears before replacing the palette.
            </p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">how it works</h3>
            <p>
              the canvas api scales the image to at most 150 pixels on its longest side and samples every third pixel. samples with alpha values of 128 or lower are ignored, then deterministic k-means clustering groups the remaining colors into up to 10 weighted clusters. duplicate centroids are removed, so flat or limited-color images show only the distinct colors available.
            </p>
          </div>
        </DocArticle>
      )

    case 'harmony':
      return (
        <DocArticle title={title}>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>
              the harmony score rates how well your palette colors work together. it appears as a collapsible row below the palette — press <Kbd>Y</Kbd> or click the row to expand the detail breakdown.
            </p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">what it measures</h3>
            <ul className="list-disc list-inside space-y-1 text-[13px]">
              <li><strong className="text-foreground font-medium">hue organization (45%)</strong> — how well the hues fit a harmonic template (evenly spaced positions on the color wheel)</li>
              <li><strong className="text-foreground font-medium">saturation consistency (25%)</strong> — how similar the saturation levels are across colors</li>
              <li><strong className="text-foreground font-medium">lightness range (30%)</strong> — whether the palette spans a useful contrast spread</li>
            </ul>
            <p>
              when a named hue relationship is detected (complementary, analogous, triadic, etc.) a 15-point bonus is applied, capped at 100.
            </p>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">labels</h3>
            <ul className="list-disc list-inside space-y-1 text-[13px]">
              <li><strong className="text-foreground font-medium">relationship name</strong> — a named hue relationship was detected (e.g. complementary, triadic, monochromatic)</li>
              <li><strong className="text-foreground font-medium">high contrast</strong> — no named relationship, but lightness range exceeds 70</li>
              <li><strong className="text-foreground font-medium">balanced</strong> — score ≥ 80</li>
              <li><strong className="text-foreground font-medium">varied</strong> — score ≥ 60</li>
              <li><strong className="text-foreground font-medium">inconsistent</strong> — score ≥ 40</li>
              <li><strong className="text-foreground font-medium">discordant</strong> — score below 40</li>
            </ul>

            <h3 className="text-sm font-medium text-foreground lowercase mt-4">notes</h3>
            <p>
              the score is descriptive, not prescriptive — a discordant palette can be intentional and striking. high contrast and monochromatic palettes often score well for different reasons. the score requires at least 2 colors; a single color shows —.
            </p>
          </div>
        </DocArticle>
      )

    default:
      return (
        <article className="space-y-6">
          <h2 className="text-2xl tracking-tight lowercase" style={{ fontFamily: 'var(--font-serif)' }}>{title}</h2>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-3 max-w-prose">
            <p>documentation for this page is coming soon.</p>
          </div>
        </article>
      )
  }
}

function DocPageKeyboard() {
  return (
    <article className="space-y-6">
      <h2 className="text-4xl tracking-tight lowercase md:text-5xl" style={{ fontFamily: 'var(--font-serif)' }}>keyboard shortcuts</h2>
      <p>press <Kbd>/</Kbd> to show shortcuts. at higher zoom, scroll the panel to see all groups.</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
        {SHORTCUT_GROUPS.map((group) => (
          <div key={group.label}>
            <h3 className="text-muted-foreground mb-2 font-medium">{group.label}</h3>
            <div className="space-y-1">
              {group.shortcuts.map((shortcut) => (
                <div key={shortcut.key + shortcut.description} className="flex items-center justify-between">
                  <span className="text-muted-foreground">{shortcut.description}</span>
                  <span className="flex items-center gap-0.5 shrink-0 ml-2">
                    {shortcut.modifiers?.map((mod) => (
                      <kbd key={mod} className="bg-card border rounded px-1.5 py-0.5 text-[10px]">
                        {getModifierLabel(mod)}
                      </kbd>
                    ))}
                    <kbd className="bg-card border rounded px-1.5 py-0.5 text-[10px]">{shortcut.key}</kbd>
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </article>
  )
}

type HelpTabProps = {
  activePage: DocPageId
  onActivePageChange: (pageId: DocPageId) => void
}

function HelpTab({ activePage, onActivePageChange }: HelpTabProps) {
  return (
    <HelpBrowser
      activePage={activePage}
      onActivePageChange={onActivePageChange}
      navScrollTop={docsSessionState.helpNavScrollTop}
      contentScrollTop={docsSessionState.helpContentScrollTop}
      onNavScroll={(scrollTop) => { docsSessionState.helpNavScrollTop = scrollTop }}
      onContentScroll={(scrollTop) => { docsSessionState.helpContentScrollTop = scrollTop }}
    >
      {activePage === 'keyboard' ? <DocPageKeyboard /> : <DocPageContent pageId={activePage} />}
    </HelpBrowser>
  )
}

function ChangelogTab() {
  return (
    <div className="space-y-8 max-w-lg mx-auto">
      <h3 className="text-xs text-muted-foreground tracking-widest text-center">changelog</h3>
      {CHANGELOG.map((entry) => (
        <div key={entry.version} className="space-y-2">
          <div className="flex items-baseline gap-2">
            <span className="text-xs text-muted-foreground tabular-nums">v{entry.version}</span>
            <span className="text-sm font-medium">{entry.title}</span>
          </div>
          <ul className="space-y-0.5 text-xs text-muted-foreground pl-4">
            {entry.items.map((item, i) => (
              <li key={i} className="before:content-['–'] before:mr-2 before:text-muted-foreground/50">{item}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

export default function DocsOverlay({ onClose, initialTab, initialPage }: DocsOverlayProps) {
  const prefersReducedMotion = usePrefersReducedMotion()
  const [activeTab, setActiveTabState] = useState<Tab>(() => {
    const tab = initialTab ?? docsSessionState.activeTab
    docsSessionState.activeTab = tab
    return tab
  })
  const [activePage, setActivePageState] = useState<DocPageId>(() => {
    const page = initialPage ?? docsSessionState.activePage
    docsSessionState.activePage = page
    return page
  })
  const overlayRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const isPresent = useIsPresent()

  const setActiveTab = useCallback((tab: Tab) => {
    if (docsSessionState.activeTab === 'help' && tab !== 'help') {
      docsSessionState.activePage = 'getting-started'
      docsSessionState.helpNavScrollTop = 0
      docsSessionState.helpContentScrollTop = 0
      setActivePageState('getting-started')
    } else if (docsSessionState.activeTab !== 'help' && tab === 'help') {
      docsSessionState.mainScrollTop = 0
    }
    docsSessionState.activeTab = tab
    setActiveTabState(tab)
  }, [])

  const setActivePage = useCallback((pageId: DocPageId) => {
    docsSessionState.activePage = pageId
    docsSessionState.helpContentScrollTop = 0
    setActivePageState(pageId)
  }, [])

  const restoreMainScroll = useCallback((element: HTMLDivElement | null) => {
    if (element) element.scrollTop = docsSessionState.mainScrollTop
  }, [])

  const restorePreviousFocus = useCallback(() => {
    if (previousFocusRef.current?.isConnected) {
      previousFocusRef.current.focus()
    }
    previousFocusRef.current = null
  }, [])

  const handleClose = useCallback(() => {
    onClose()
    restorePreviousFocus()
  }, [onClose, restorePreviousFocus])

  useEffect(() => {
    if (!isPresent) return

    const overlay = overlayRef.current
    if (!overlay) return

    const activeElement = document.activeElement
    if (activeElement instanceof HTMLElement && !overlay.contains(activeElement)) {
      previousFocusRef.current = activeElement
    }

    const focusInitialControl = window.requestAnimationFrame(() => {
      const activeTabButton = overlay.querySelector<HTMLElement>('[data-docs-active="true"]')
      ;(activeTabButton ?? overlay).focus()
    })

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        handleClose()
        return
      }

      if (event.key !== 'Tab') return

      const focusableElements = Array.from(
        overlay.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.getClientRects().length > 0)

      if (focusableElements.length === 0) {
        event.preventDefault()
        overlay.focus()
        return
      }

      const firstElement = focusableElements[0]
      const lastElement = focusableElements[focusableElements.length - 1]
      const focusIsOutsideOverlay = !overlay.contains(document.activeElement)

      if (event.shiftKey && (document.activeElement === firstElement || focusIsOutsideOverlay)) {
        event.preventDefault()
        lastElement.focus()
      } else if (!event.shiftKey && (document.activeElement === lastElement || focusIsOutsideOverlay)) {
        event.preventDefault()
        firstElement.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      window.cancelAnimationFrame(focusInitialControl)
      document.removeEventListener('keydown', handleKeyDown)
      restorePreviousFocus()
    }
  }, [handleClose, isPresent, restorePreviousFocus])

  return (
    <motion.div
      ref={overlayRef}
      role="dialog"
      aria-modal={isPresent ? 'true' : undefined}
      aria-label="paletteport documentation"
      aria-hidden={!isPresent}
      inert={!isPresent}
      tabIndex={-1}
      className={`fixed inset-0 z-[9997] bg-background ${isPresent ? '' : 'pointer-events-none'}`}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 16 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.3, ease: 'easeOut' }}
    >
      {/* top bar */}
      <div className="grid min-h-16 grid-cols-[1fr_auto_1fr] items-center border-b px-5">
        <span className="text-2xl tracking-tight" style={{ fontFamily: 'var(--font-serif)' }}>
          Palette<em className="opacity-65">Port</em>
        </span>
        <div className="flex items-center gap-1 rounded-lg border bg-card p-1">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-current={activeTab === tab.id ? 'page' : undefined}
              data-docs-active={activeTab === tab.id}
              className={`min-h-9 px-3 py-2 text-xs rounded-md transition-colors ${
                activeTab === tab.id
                  ? 'bg-[var(--docs-accent-control)] text-[var(--docs-accent-control-text)]'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={handleClose}
          aria-label="close documentation"
          className="justify-self-end rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      {/* scrollable content */}
      <div className="flex flex-col h-[calc(100vh-65px)] min-h-0">
        {activeTab === 'help' ? (
          <HelpTab activePage={activePage} onActivePageChange={setActivePage} />
        ) : (
          <div
            ref={restoreMainScroll}
            className="overflow-y-auto flex-1 px-6 py-8"
            onScroll={(event) => {
              docsSessionState.mainScrollTop = event.currentTarget.scrollTop
            }}
          >
            <div className="max-w-3xl mx-auto">
              <div className={activeTab === 'about' ? '' : 'hidden'}>
                <AboutTab />
              </div>
              <div className={activeTab === 'changelog' ? '' : 'hidden'}>
                <ChangelogTab />
              </div>
            </div>
            <div className="h-16" aria-hidden="true" />
          </div>
        )}
      </div>
    </motion.div>
  )
}
