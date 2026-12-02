import { deflateSync, inflateSync } from 'fflate'

export type SharedResult = {
  players: string[]
  games: { gameNumber: number; players: string[] }[]
  usePositions: boolean
  positions: Record<string, 'G' | 'F' | 'C' | ''>
  generationVersion?: string
}

const encoder = new TextEncoder()
const decoder = new TextDecoder('utf-8', { fatal: true })

const toBase64Url = (bytes: Uint8Array) => {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/gu, '-').replace(/\//gu, '_').replace(/=+$/u, '')
}

const fromBase64Url = (text: string) => {
  if (!/^[A-Za-z0-9_-]+$/u.test(text)) throw new Error('Invalid shared result')
  const binary = atob(text.replace(/-/gu, '+').replace(/_/gu, '/').padEnd(Math.ceil(text.length / 4) * 4, '='))
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

export function encodeSharedResult(data: SharedResult): string {
  const bytes: number[] = [2, data.players.length, data.games.length, data.usePositions ? 1 : 0]
  const writeString = (value: string) => {
    const encoded = encoder.encode(value)
    let length = encoded.length
    do {
      const next = length % 128
      length = Math.floor(length / 128)
      bytes.push(next | (length ? 128 : 0))
    } while (length)
    bytes.push(...encoded)
  }
  data.players.forEach(writeString)
  writeString(data.generationVersion ?? '')
  data.players.forEach((player) => bytes.push(' GFC'.indexOf(data.positions[player] || ' ')))
  const indexes = new Map(data.players.map((player, index) => [player, index]))
  for (const game of data.games) {
    if (game.players.length !== 5) throw new Error('Invalid game')
    const gameIndexes = game.players.map((player) => indexes.get(player))
    if (gameIndexes.some((index) => index === undefined || index > 11)) throw new Error('Invalid player')
    bytes.push((gameIndexes[0]! << 4) | gameIndexes[1]!, (gameIndexes[2]! << 4) | gameIndexes[3]!, gameIndexes[4]! << 4)
  }
  const raw = Uint8Array.from(bytes)
  const compressed = deflateSync(raw, { level: 9 })
  return compressed.length < raw.length ? `z${toBase64Url(compressed)}` : `b${toBase64Url(raw)}`
}

export function decodeSharedResult(value: string): SharedResult {
  const mode = value[0]
  if (mode !== 'z' && mode !== 'b') throw new Error('Invalid shared result')
  const encoded = fromBase64Url(value.slice(1))
  const bytes = mode === 'z' ? inflateSync(encoded) : encoded
  let offset = 0
  const readByte = () => {
    if (offset >= bytes.length) throw new Error('Incomplete shared result')
    return bytes[offset++]
  }
  const readString = () => {
    let length = 0
    let multiplier = 1
    let part: number
    do {
      part = readByte()
      length += (part & 127) * multiplier
      multiplier *= 128
      if (multiplier > 128 ** 4) throw new Error('Invalid length')
    } while (part & 128)
    if (length > bytes.length - offset) throw new Error('Incomplete shared result')
    const result = decoder.decode(bytes.subarray(offset, offset + length))
    offset += length
    return result
  }
  if (readByte() !== 2) throw new Error('Unsupported shared result')
  const playerCount = readByte()
  const gameCount = readByte()
  const modeFlag = readByte()
  if (playerCount < 6 || playerCount > 12 || gameCount < 1 || gameCount > 16 || modeFlag > 1) throw new Error('Invalid shared result')
  const players = Array.from({ length: playerCount }, readString)
  if (players.some((name) => !name) || new Set(players).size !== players.length) throw new Error('Invalid players')
  const generationVersion = readString() || undefined
  const positionValues = ['','G','F','C'] as const
  const positions: SharedResult['positions'] = {}
  for (const player of players) {
    const position = readByte()
    if (position > 3) throw new Error('Invalid position')
    positions[player] = positionValues[position]
  }
  const games = Array.from({ length: gameCount }, (_, index) => {
    const a = readByte(), b = readByte(), c = readByte()
    const indexes = [a >> 4, a & 15, b >> 4, b & 15, c >> 4]
    if ((c & 15) !== 0 || indexes.some((i) => i >= players.length) || new Set(indexes).size !== 5) throw new Error('Invalid game')
    return { gameNumber: index + 1, players: indexes.map((i) => players[i]) }
  })
  if (offset !== bytes.length) throw new Error('Invalid shared result')
  return { players, games, usePositions: modeFlag === 1, positions, generationVersion }
}
