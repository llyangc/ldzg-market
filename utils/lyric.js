function parseLrc(lrcText) {
  if (!lrcText) return []

  const lines = lrcText.split('\n')
  const result = []

  lines.forEach(line => {
    const matches = line.match(/\[(\d{2}):(\d{2})(?:\.(\d{2,3}))?\](.*)/)
    if (!matches) return

    const minutes = parseInt(matches[1], 10)
    const seconds = parseInt(matches[2], 10)
    const millis = matches[3] ? parseInt(matches[3].padEnd(3, '0'), 10) : 0
    const text = matches[4].trim()
    if (!text) return

    result.push({
      time: minutes * 60 + seconds + millis / 1000,
      text
    })
  })

  return result.sort((a, b) => a.time - b.time)
}

function getCurrentLineIndex(lines, currentTime) {
  if (!lines.length) return -1

  let index = -1
  for (let i = 0; i < lines.length; i++) {
    if (currentTime >= lines[i].time) {
      index = i
    } else {
      break
    }
  }
  return index
}

function formatDuration(seconds) {
  if (!seconds || isNaN(seconds)) return '00:00'
  const total = Math.floor(seconds)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m < 10 ? '0' + m : m}:${s < 10 ? '0' + s : s}`
}

module.exports = {
  parseLrc,
  getCurrentLineIndex,
  formatDuration
}
