// Keep package resolution here so standalone worker regeneration needs only Node.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'

const chunks = readdirSync('dist/assets').filter(file => /^colorNaming-.*\.js$/.test(file))
assert.equal(chunks.length, 1, 'expected one color naming chunk')
const entry = createRequire(import.meta.url).resolve('color-name-list/bestof')
const notice = readFileSync(resolve(dirname(entry), '../LICENSE'), 'utf8')
const chunk = readFileSync('dist/assets/' + chunks[0], 'utf8')
assert.ok(notice.trim() && chunk.includes(notice), 'missing color-name-list license')
