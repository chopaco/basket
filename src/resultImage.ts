type ImageGame = { gameNumber: number; players: string[] }

// An encoding can finish after its source lineup has been changed or closed.
export function createResultImageRequestGuard() {
  let generation = 0
  return {
    start: () => ++generation,
    invalidate: () => { generation++ },
    isCurrent: (request: number) => request === generation,
  }
}

// Keep each name together where possible, but split very long names safely.
export function wrapNames(names: string[], maxWidth: number, measure: (text: string) => number): string[] {
  const lines: string[] = []
  let line = ''
  for (const [index, name] of names.entries()) {
    const prefix = index ? '・' : ''
    const whole = `${prefix}${name}`
    if (measure(line + whole) <= maxWidth) {
      line += whole
      continue
    }
    if (line) { lines.push(line); line = '' }
    if (measure(whole) <= maxWidth) { line = whole; continue }
    for (const character of Array.from(whole)) {
      if (line && measure(line + character) > maxWidth) {
        lines.push(line)
        line = ''
      }
      line += character
    }
  }
  if (line) lines.push(line)
  return lines.length ? lines : ['']
}

export async function createResultImage(games: ImageGame[]): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = 900
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('画像を作成できませんでした')
  const nameFont = '27px sans-serif'
  ctx.font = nameFont
  const rows = games.map((game) => {
    const lines = wrapNames(game.players, 660, (value) => ctx.measureText(value).width)
    return { game, lines, height: Math.max(82, 20 + lines.length * 40) }
  })
  const height = 105 + rows.reduce((sum, row) => sum + row.height, 0) + 25
  // Safari and other browsers impose canvas limits; avoid silently clipped images.
  if (height > 4096) throw new Error('名前が長すぎて1枚の画像に収まりません。名前を短くしてお試しください。')
  canvas.height = height
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.textBaseline = 'top'
  ctx.fillStyle = '#111'
  ctx.font = 'bold 40px sans-serif'
  ctx.fillText('試合メンバー', 40, 28)
  let y = 105
  rows.forEach(({ game, lines, height: rowHeight }, index) => {
    if (index % 2 === 0) {
      ctx.fillStyle = '#f4f6f8'
      ctx.fillRect(32, y, 836, rowHeight)
    }
    ctx.fillStyle = '#111'
    ctx.font = 'bold 27px sans-serif'
    ctx.fillText(`試${game.gameNumber}`, 48, y + 15)
    ctx.font = nameFont
    lines.forEach((line, lineIndex) => ctx.fillText(line, 180, y + 10 + lineIndex * 40))
    ctx.strokeStyle = '#e0e3e6'
    ctx.beginPath()
    ctx.moveTo(32, y + rowHeight - 0.5)
    ctx.lineTo(868, y + rowHeight - 0.5)
    ctx.stroke()
    y += rowHeight
  })
  return new Promise((resolve, reject) => canvas.toBlob((blob) => {
    if (blob) resolve(blob)
    else reject(new Error('画像を作成できませんでした'))
  }, 'image/png'))
}
