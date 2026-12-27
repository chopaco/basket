import test from 'node:test'
import assert from 'node:assert/strict'
import { wrapNames, createResultImageRequestGuard } from '../src/resultImage.ts'

test('wraps long names without losing names or separators', () => {
  const names = ['山田さくら', 'みやざきあいこ', 'かなこ', '長'.repeat(60), '🏀選手']
  const measure = value => [...value].length
  const lines = wrapNames(names, 15, measure)
  assert.equal(lines.join(''), names.join('・'))
  assert.ok(lines.every(line => measure(line) <= 15))
  assert.ok(lines.length > 1)
})

test('keeps short names on one line', () => {
  assert.deepEqual(wrapNames(['あい', 'さくら', 'かなこ'], 30, x => [...x].length), ['あい・さくら・かなこ'])
})


test('a lineup change or closing the preview invalidates in-flight image encoding', () => {
  const guard = createResultImageRequestGuard()
  const request = guard.start()
  assert.equal(guard.isCurrent(request), true)
  guard.invalidate()
  assert.equal(guard.isCurrent(request), false)
})

test('a late image request cannot replace a newer image or reset its loading state', () => {
  const guard = createResultImageRequestGuard()
  const old = guard.start()
  guard.invalidate()
  const current = guard.start()
  assert.equal(guard.isCurrent(old), false)
  assert.equal(guard.isCurrent(current), true)
  const newer = guard.start()
  assert.equal(guard.isCurrent(current), false)
  assert.equal(guard.isCurrent(newer), true)
})
