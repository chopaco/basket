import test from 'node:test'
import assert from 'node:assert/strict'
import { encodeSharedResult, decodeSharedResult } from '../src/shareCodec.ts'

test('shares 6–12 players and preserves names, order, positions and games', () => {
  for (let n = 6; n <= 12; n++) {
    for (const usePositions of [false, true]) {
      const players = Array.from({length:n}, (_, i) => `${i}山田 🏀`)
      const games = Array.from({length:16}, (_, g) => ({gameNumber:g+1, players:Array.from({length:5}, (_, i) => players[(g + 4 - i + n) % n])}))
      const positions = Object.fromEntries(players.map((p,i) => [p, ['G','F','C',''][i%4]]))
      const data = {players,games,positions,usePositions,generationVersion:'4'}
      assert.deepEqual(decodeSharedResult(encodeSharedResult(data)), data)
    }
  }
})

test('rejects truncated or invalid shares', () => {
  assert.throws(() => decodeSharedResult('bAA'))
  assert.throws(() => decodeSharedResult('z%%%'))
})

test('round trips long UTF-8 names', () => {
  const players = Array.from({length:6}, (_, i) => `${i}${'長い名前🏀'.repeat(30)}`)
  const data = {players, games:[{gameNumber:1,players:players.slice(0,5)}],usePositions:false,positions:Object.fromEntries(players.map(p=>[p,''])),generationVersion:undefined}
  assert.deepEqual(decodeSharedResult(encodeSharedResult(data)),data)
})
