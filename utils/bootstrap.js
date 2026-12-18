const manifest = require('../data/local-manifest.js')
const staticSongs = require('../data/songs.js')
const bundledSongs = require('../data/bundled-songs.js')
const bugpk = require('./bugpk.js')
const storage = require('./storage.js')
const mediaCache = require('./media-cache.js')

function getStaticFallback(id) {
  return staticSongs.find(s => s.id === id) || null
}

function finalizeSong(song) {
  if (!song) return null
  const applied = mediaCache.applyCachedMedia(song)
  return {
    ...applied,
    cover: mediaCache.resolveSongCover(applied.cover, applied.id),
    src: mediaCache.resolveSongSrc(applied.src, applied.id),
    playable: !!mediaCache.resolveSongSrc(applied.src, applied.id)
  }
}

function mergeWithFallback(apiSong, item) {
  const fallback = getStaticFallback(item.id)
  const base = { ...apiSong, id: item.id }
  if (!base.lyric && fallback && fallback.lyric) base.lyric = fallback.lyric
  if (!base.duration && fallback && fallback.duration) base.duration = fallback.duration
  if (!base.name && fallback && fallback.name) base.name = fallback.name
  if (!base.artist && fallback && fallback.artist) base.artist = fallback.artist
  return base
}

function buildFromStatic(item) {
  const fallback = getStaticFallback(item.id)
  if (!fallback) return null
  return finalizeSong({
    id: item.id,
    name: fallback.name,
    artist: fallback.artist,
    cover: '',
    src: '',
    lyric: fallback.lyric,
    duration: fallback.duration,
    shareUrl: item.shareUrl || '',
    playable: false
  })
}

function getCachedSong(id) {
  const cache = storage.getSongsCache()
  if (!cache || !cache.songs || !cache.fromApi) return null
  const song = cache.songs.find(s => s.id === id)
  if (!song || !mediaCache.isValidCachedSong(song)) return null
  return finalizeSong(song)
}

function hasUsableSongs(songs) {
  return (songs || []).some(s => s && mediaCache.isValidCachedSong(s))
}

function getBundledSong(id) {
  return (bundledSongs || []).find(s => s.id === id && s.bundled)
}

function buildFromBundled(item) {
  const song = getBundledSong(item.id)
  if (!song || !mediaCache.isValidBundledSong(song)) return null
  return finalizeSong(song)
}

function loadFromBundled() {
  const songs = manifest.songs
    .map(item => buildFromBundled(item))
    .filter(Boolean)
  if (!songs.length) return null
  return buildResult(songs, { fromBundled: true, apiFailed: true })
}

async function loadSongItem(item) {
  try {
    const apiSong = await bugpk.resolveByShareUrl(item.shareUrl, { id: item.id })
    const merged = mergeWithFallback(apiSong, item)
    return await mediaCache.cacheSongMedia(merged)
  } catch (e) {
    console.warn('BugPk song load fail', item.id, e)
    const cached = getCachedSong(item.id)
    if (cached) return cached
    const bundled = buildFromBundled(item)
    if (bundled) return bundled
    return buildFromStatic(item)
  }
}

async function loadSongsFromApi() {
  const songs = []
  for (const item of manifest.songs) {
    const song = await loadSongItem(item)
    if (song) songs.push(song)
  }
  return songs
}

function buildPlaylist(pl, songsCache) {
  const tracks = (pl.songIds || [])
    .map(id => songsCache.find(s => s.id === id))
    .filter(Boolean)
  const cover = tracks[0] ? mediaCache.resolveSongCover(tracks[0].cover, tracks[0].id) : ''
  return {
    id: pl.id,
    name: pl.name,
    cover,
    coverImgUrl: cover,
    picUrl: cover,
    playCount: pl.playCount,
    playCountRaw: pl.playCount,
    description: pl.description || '',
    creator: pl.creator || { nickname: '微音乐', avatarUrl: '/assets/icons/default-avatar.png' },
    trackCount: tracks.length,
    songIds: pl.songIds || tracks.map(t => t.id),
    tracks,
    isFavorite: !!pl.isFavorite
  }
}

function loadPlaylistsFromSongs(songsCache) {
  return (manifest.playlists || []).map(pl => buildPlaylist(pl, songsCache))
}

function loadBannersFromSongs(songs) {
  const titles = (manifest.banners || []).map(b => b.title)
  return songs.slice(0, 3).map((s, i) => ({
    id: 'banner' + (i + 1),
    image: mediaCache.resolveSongCover(s.cover, s.id),
    title: titles[i] || s.name || '推荐'
  }))
}

function buildResult(songs, flags) {
  const finalized = songs.map(finalizeSong)
  const playlists = loadPlaylistsFromSongs(finalized)
  const banners = loadBannersFromSongs(finalized)
  return {
    songs: finalized,
    banners,
    playlists,
    fromApi: !!flags.fromApi,
    fromCache: !!flags.fromCache,
    fromBundled: !!flags.fromBundled,
    fromStatic: !!flags.fromStatic,
    apiFailed: !!flags.apiFailed
  }
}

function loadFromStaticOnly() {
  const songs = manifest.songs
    .map(item => buildFromStatic(item))
    .filter(Boolean)
  return buildResult(songs, { fromStatic: true, apiFailed: true })
}

function loadFromStorageCache() {
  const cache = storage.getSongsCache()
  if (!cache || !cache.fromApi || !cache.songs || !cache.songs.length) return null
  if (!hasUsableSongs(cache.songs)) return null
  return buildResult(cache.songs, { fromCache: true })
}

function persistResult(result) {
  storage.setSongsCache({
    songs: result.songs,
    playlists: result.playlists,
    banners: result.banners,
    fromApi: !!result.fromApi
  })
}

function applyToApp(data) {
  try {
    const app = getApp()
    app.globalData.songs = data.songs
    app.globalData.banners = data.banners
    app.globalData.playlists = data.playlists
    app.globalData.apiFromBugPk = !!data.fromApi
    app.notifyPages('apiReady')
  } catch (e) {
    /* app may not exist in tests */
  }
}

async function refreshSongsInBackground() {
  if (!mediaCache.isMetaCacheFresh()) {
    try {
      const songs = await loadSongsFromApi()
      if (!songs.length) return
      const result = buildResult(songs, { fromApi: true })
      persistResult(result)
      applyToApp(result)
    } catch (e) {
      console.warn('background refresh fail', e)
    }
  }
}

async function bootstrap() {
  mediaCache.migrateCache()

  let songs = []
  try {
    songs = await loadSongsFromApi()
  } catch (e) {
    console.warn('bootstrap api batch fail', e)
  }

  if (songs.length && hasUsableSongs(songs)) {
    const result = buildResult(songs, { fromApi: true })
    persistResult(result)
    return result
  }

  const cached = loadFromStorageCache()
  if (cached) {
    refreshSongsInBackground()
    return { ...cached, apiFailed: true }
  }

  const bundled = loadFromBundled()
  if (bundled) return bundled

  return loadFromStaticOnly()
}

module.exports = {
  bootstrap,
  buildPlaylist,
  loadSongItem,
  refreshSongsInBackground
}
