const bugpk = require('./bugpk.js')
const mediaCache = require('./media-cache.js')
const { resolveCover } = require('./cover.js')

function withCover(song) {
  if (!song) return song
  return { ...song, cover: resolveCover(song.cover, song.id) }
}

function getAppData() {
  try {
    return getApp().globalData
  } catch (e) {
    return {}
  }
}

function mergeSongCache(songs) {
  const gd = getAppData()
  if (!gd.songs) gd.songs = []
  const map = {}
  gd.songs.forEach(s => { map[s.id] = s })
  ;(songs || []).forEach(s => { map[s.id] = { ...map[s.id], ...s } })
  gd.songs = Object.keys(map).map(k => map[k])
  return gd.songs
}

function getSongsRaw() {
  const gd = getAppData()
  return gd.songs || []
}

function getPlaylistsRaw() {
  const gd = getAppData()
  return gd.playlists || []
}

function normalizeSong(song) {
  if (!song) return null
  const s = withCover(song)
  return {
    ...s,
    ar: [{ name: s.artist }],
    al: { name: s.album || s.name, picUrl: s.cover },
    artists: [{ name: s.artist }],
    album: { name: s.album || s.name, picUrl: s.cover },
    dt: (s.duration || 0) * 1000
  }
}

function getAllSongs() {
  return getSongsRaw().map(normalizeSong)
}

function getSongById(id) {
  const song = getSongsRaw().find(item => item.id === id)
  return normalizeSong(song)
}

function getSongByPlatformId(platform, platformId) {
  const song = getSongsRaw().find(item =>
    item.platform === platform && String(item.platformId) === String(platformId)
  )
  return normalizeSong(song)
}

function getBanners() {
  const gd = getAppData()
  const list = gd.banners || []
  return list.map((b, i) => ({
    ...b,
    image: resolveCover(b.image, b.id)
  }))
}

function formatPlaylist(pl) {
  if (!pl) return null
  const tracks = (pl.tracks || (pl.songIds || []).map(id => getSongById(id)).filter(Boolean))
  const cover = resolveCover(pl.cover || pl.coverImgUrl || pl.picUrl, pl.songIds && pl.songIds[0])
  return {
    id: pl.id,
    name: pl.name,
    cover,
    coverImgUrl: cover,
    picUrl: cover,
    playCount: formatCount(pl.playCountRaw || pl.playCount),
    playCountRaw: pl.playCountRaw || pl.playCount,
    description: pl.description,
    creator: pl.creator,
    trackCount: tracks.length,
    songIds: pl.songIds || tracks.map(t => t.id),
    tracks,
    isFavorite: !!pl.isFavorite
  }
}

function getRecommendPlaylists(limit = 6) {
  return getPlaylistsRaw()
    .filter(p => !p.isFavorite)
    .slice(0, limit)
    .map(formatPlaylist)
}

function getMyPlaylists() {
  const all = getPlaylistsRaw()
  return {
    created: all.filter(p => !p.isFavorite).map(formatPlaylist),
    favorite: all.filter(p => p.isFavorite).map(formatPlaylist)
  }
}

function getPlaylistById(id) {
  const pl = getPlaylistsRaw().find(item => item.id === id)
  if (pl) return formatPlaylist(pl)
  return null
}

function getPlaylistByIdAsync(id) {
  return Promise.resolve(getPlaylistById(id))
}

function getNewSongs(limit = 6) {
  return getAllSongs().slice(0, limit)
}

function fuzzyMatch(text, keyword) {
  const t = (text || '').toLowerCase()
  const k = (keyword || '').trim().toLowerCase()
  if (!k) return false
  if (t.includes(k)) return true
  let ki = 0
  for (let i = 0; i < t.length && ki < k.length; i++) {
    if (t[i] === k[ki]) ki++
  }
  return ki === k.length
}

function songMatch(song, keyword) {
  const album = (song.album && song.album.name) || song.al || ''
  const albumName = typeof album === 'string' ? album : (album.name || '')
  return fuzzyMatch(song.name, keyword) ||
    fuzzyMatch(song.artist, keyword) ||
    fuzzyMatch(albumName, keyword)
}

function buildArtistsFromSongs(songs, keyword) {
  const map = {}
  songs.forEach(s => {
    const parts = (s.artist || '未知歌手').split(/[/、,，]/).map(a => a.trim()).filter(Boolean)
    parts.forEach(name => {
      if (!map[name]) {
        map[name] = {
          id: 'artist_' + name,
          name,
          avatar: s.cover,
          songCount: 0,
          matchScore: fuzzyMatch(name, keyword) ? 2 : (name.toLowerCase().includes(keyword.toLowerCase()) ? 1 : 0)
        }
      }
      map[name].songCount++
      if (!map[name].avatar && s.cover) map[name].avatar = s.cover
    })
  })
  return Object.values(map).sort((a, b) => b.matchScore - a.matchScore || b.songCount - a.songCount)
}

function mergeSongLists(...lists) {
  const map = {}
  lists.forEach(list => {
    (list || []).forEach(s => {
      if (s && s.id) map[s.id] = { ...map[s.id], ...s }
    })
  })
  return Object.values(map)
}

function searchLocal(keyword) {
  const key = (keyword || '').trim()
  if (!key) return { songs: [], playlists: [], artists: [] }

  const matchedSongs = getAllSongs().filter(s => songMatch(s, key))
  const matchedPlaylists = getPlaylistsRaw()
    .filter(p =>
      fuzzyMatch(p.name, key) ||
      fuzzyMatch(p.description, key)
    )
    .map(formatPlaylist)

  return {
    songs: matchedSongs,
    playlists: matchedPlaylists,
    artists: buildArtistsFromSongs(matchedSongs, key)
  }
}

async function search(keyword) {
  const key = (keyword || '').trim()
  if (!key) return { songs: [], playlists: [], artists: [] }

  const local = searchLocal(key)
  let apiSongs = []

  if (getAppData().apiFromBugPk) {
    try {
      const raw = await bugpk.searchSongs(key, 15)
      mergeSongCache(raw.map(s => withCover(s)))
      apiSongs = raw.map(normalizeSong).filter(s => songMatch(s, key))
    } catch (e) {
      console.warn('BugPk search fail', e)
    }
  }

  const songs = mergeSongLists(local.songs, apiSongs)
  const artists = buildArtistsFromSongs(songs, key)
  const playlistIds = new Set(local.playlists.map(p => p.id))
  const extraPl = getPlaylistsRaw()
    .filter(p => !playlistIds.has(p.id) && (fuzzyMatch(p.name, key) || fuzzyMatch(p.description, key)))
    .map(formatPlaylist)

  return {
    songs,
    playlists: [...local.playlists, ...extraPl],
    artists
  }
}

async function resolveShareUrl(shareUrl, id) {
  const song = await bugpk.resolveByShareUrl(shareUrl, id ? { id } : {})
  const cached = await mediaCache.cacheSongMedia(withCover(song))
  mergeSongCache([cached])
  return normalizeSong(cached)
}

function formatCount(num) {
  if (!num) return '0'
  if (num >= 100000000) return (num / 100000000).toFixed(1) + '亿'
  if (num >= 10000) return (num / 10000).toFixed(1) + '万'
  return String(num)
}

function resolveHistory(historyIds) {
  return (historyIds || [])
    .map(id => getSongById(id))
    .filter(Boolean)
}

module.exports = {
  getAllSongs,
  getSongById,
  getSongByPlatformId,
  getBanners,
  getRecommendPlaylists,
  getMyPlaylists,
  getPlaylistById,
  getPlaylistByIdAsync,
  getNewSongs,
  search,
  resolveShareUrl,
  mergeSongCache,
  resolveHistory,
  formatCount,
  normalizeSong
}
