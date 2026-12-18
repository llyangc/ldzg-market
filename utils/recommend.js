const storage = require('./storage')

function getGuessYouLike(songs, limit = 6) {
  const history = storage.getPlayHistory()
  if (!history.length) {
    return songs.slice(0, limit)
  }

  const playedArtists = {}
  history.forEach(songId => {
    const song = songs.find(item => item.id === songId)
    if (song) {
      playedArtists[song.artist] = (playedArtists[song.artist] || 0) + 1
    }
  })

  const sortedArtists = Object.keys(playedArtists).sort((a, b) => playedArtists[b] - playedArtists[a])
  const recommended = []
  const usedIds = new Set(history)

  sortedArtists.forEach(artist => {
    songs.forEach(song => {
      if (song.artist === artist && !usedIds.has(song.id) && recommended.length < limit) {
        recommended.push(song)
        usedIds.add(song.id)
      }
    })
  })

  if (recommended.length < limit) {
    songs.forEach(song => {
      if (!usedIds.has(song.id) && recommended.length < limit) {
        recommended.push(song)
      }
    })
  }

  return recommended
}

function filterSongs(songs, keyword) {
  const key = (keyword || '').trim().toLowerCase()
  if (!key) return songs
  return songs.filter(song =>
    song.name.toLowerCase().includes(key) ||
    song.artist.toLowerCase().includes(key)
  )
}

module.exports = {
  getGuessYouLike,
  filterSongs
}
