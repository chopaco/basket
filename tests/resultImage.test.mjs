import test from 'node:test'
import assert from 'node:assert/strict'
import { wrapNames } from '../src/resultImage.ts'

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
