import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(join(root, p), 'utf8')
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)])
}
test('skill identity, routing and standalone workflow', () => {
  const entry = read('SKILL.md')
  assert.match(entry, /^---\nname: frontend-engineer\ndescription: .+\n/)
  assert.match(entry, /Works independently/)
  assert.match(entry, /App Router or Pages Router/)
  assert.match(entry, /never equate static checks with runtime verification/)
  for (const guide of ['7-module-boundaries','8-forms-and-validation','9-ui-ux','10-performance','11-security']) {
    assert.ok(entry.includes(guide + '.md'), guide)
  }
})
test('relative markdown links resolve inside the skill', () => {
  for (const file of walk(root).filter(p => p.endsWith('.md'))) {
    const content = readFileSync(file, 'utf8').replace(/```[^\n]*\n[\s\S]*?```/g, '')
    for (const [, href] of content.matchAll(/\]\(([^)]+)\)/g)) {
      if (/^(https?:|#)/.test(href)) continue
      const [path, anchor] = href.split('#')
      const target = resolve(dirname(file), path)
      assert.ok(target.startsWith(root + '/') && existsSync(target), file + ': ' + href)
      if (anchor && target.endsWith('.md')) {
        const headings = readFileSync(target, 'utf8').replace(/```[^\n]*\n[\s\S]*?```/g, '')
          .split('\n').filter(line => /^#{1,6} /.test(line))
          .map(line => line.replace(/^#+ /, '').toLowerCase().replace(/[^a-z0-9_ -]/g, '').replace(/ /g, '-'))
        assert.ok(headings.includes(anchor), file + ': missing anchor ' + href)
      }
    }
  }
})
test('evaluation inventory covers key failure modes', () => {
  const cases = JSON.parse(read('eval/scenarios.json'))
  assert.equal(new Set(cases.map(c => c.id)).size, cases.length)
  for (const id of ['small-edit','pages-router','module','form','access','mutation','ui','performance','coordination','standalone']) {
    const c = cases.find(c => c.id === id)
    assert.ok(c && c.prompt && c.expect.length && c.reject.length, id)
  }
})
