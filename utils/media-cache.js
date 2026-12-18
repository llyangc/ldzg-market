const storage = require('./storage')

const CACHE_DIR = `${wx.env.USER_DATA_PATH}/music_cache`
const META_TTL_MS = 24 * 60 * 60 * 1000
const CACHE_VERSION = 2

let bundledList = null

function getBundledList() {
  if (bundledList) return bundledList
  try {
    bundledList = require('../data/bundled-songs.js') || []
  } catch (e) {
    bundledList = []
  }
  return bundledList
}

function getBundledSong(songId) {
  return getBundledList().find(s => s.id === songId && s.bundled)
}

function isBundledAsset(url, songId) {
  if (!url || !songId) return false
  const song = getBundledSong(songId)
  if (!song) return false
  return song.cover === url || song.src === url
}

function ensureDir() {
  const fs = wx.getFileSystemManager()
  try {
    fs.accessSync(CACHE_DIR)
  } catch (e) {
    try {
      fs.mkdirSync(CACHE_DIR, true)
    } catch (err) {
      /* ignore */
    }
  }
}

function isRemoteUrl(url) {
  return url && /^https?:\/\//.test(url)
}

function isProjectAsset(url) {
  return url && String(url).startsWith('/assets/')
}

function isLocalPath(url) {
  if (!url) return false
  const s = String(url)
  return s.startsWith('wxfile://') || s.startsWith(CACHE_DIR) || s.startsWith('/assets/music/')
}

function isPlaceholderAsset(url, songId) {
  if (!url || !isProjectAsset(url)) return false
  if (songId && isBundledAsset(url, songId)) return false
  return true
}

function migrateCache() {
  const version = storage.get('mediaCacheVersion', 0)
  if (version >= CACHE_VERSION) return
  storage.set(storage.KEYS.SONGS_CACHE, null)
  storage.set(storage.KEYS.MEDIA_CACHE_MAP, {})
  storage.set('mediaCacheVersion', CACHE_VERSION)
}

function downloadTo(url, destPath) {
  return new Promise((resolve, reject) => {
    wx.downloadFile({
      url,
      success(res) {
        if (res.statusCode !== 200 || !res.tempFilePath) {
          reject(new Error('download status ' + res.statusCode))
          return
        }
        const fs = wx.getFileSystemManager()
        try {
          fs.accessSync(destPath)
          fs.unlinkSync(destPath)
        } catch (e) {
          /* file may not exist */
        }
        fs.saveFile({
          tempFilePath: res.tempFilePath,
          filePath: destPath,
          success: () => resolve(destPath),
          fail: err => reject(err)
        })
      },
      fail: err => reject(err)
    })
  })
}

function fileExists(path) {
  if (!path) return false
  try {
    wx.getFileSystemManager().accessSync(path)
    return true
  } catch (e) {
    return false
  }
}

function getMediaMap() {
  return storage.get(storage.KEYS.MEDIA_CACHE_MAP, {})
}

function saveMediaMap(map) {
  storage.set(storage.KEYS.MEDIA_CACHE_MAP, map)
}

function coverPath(songId) {
  return `${CACHE_DIR}/${songId}_cover.jpg`
}

function audioPath(songId) {
  return `${CACHE_DIR}/${songId}.mp3`
}

function getCachedCoverPath(songId) {
  if (!songId) return ''
  const dest = coverPath(songId)
  if (fileExists(dest)) return dest
  const entry = getMediaMap()[songId]
  if (entry && entry.coverPath && fileExists(entry.coverPath)) return entry.coverPath
  return ''
}

function getCachedAudioPath(songId) {
  if (!songId) return ''
  const dest = audioPath(songId)
  if (fileExists(dest)) return dest
  const entry = getMediaMap()[songId]
  if (entry && entry.srcPath && fileExists(entry.srcPath)) return entry.srcPath
  return ''
}

function resolveSongCover(url, songId) {
  const cached = getCachedCoverPath(songId)
  if (cached) return cached
  if (url && String(url).startsWith('wxfile://')) return url
  if (url && String(url).startsWith(CACHE_DIR)) return url
  if (songId && isBundledAsset(url, songId)) return url
  if (isRemoteUrl(url) && !isPlaceholderAsset(url, songId)) {
    return String(url).replace(/^http:\/\//, 'https://')
  }
  return ''
}

function resolveSongSrc(url, songId) {
  const cached = getCachedAudioPath(songId)
  if (cached) return cached
  if (isLocalPath(url)) return url
  if (songId && isBundledAsset(url, songId)) return url
  if (isRemoteUrl(url) && !isPlaceholderAsset(url, songId)) {
    return String(url).replace(/^http:\/\//, 'https://')
  }
  return ''
}

function isMetaCacheFresh() {
  const cache = storage.getSongsCache()
  return !!(cache && cache.fromApi && cache.updateTime && Date.now() - cache.updateTime < META_TTL_MS)
}

function isValidBundledSong(song) {
  if (!song || !song.id || !song.bundled) return false
  const cover = resolveSongCover(song.cover, song.id)
  const src = resolveSongSrc(song.src, song.id)
  return !!(cover && src)
}

function isValidCachedSong(song) {
  if (!song || !song.id) return false
  if (isValidBundledSong(song)) return true
  const cover = resolveSongCover(song.cover, song.id)
  const src = resolveSongSrc(song.src, song.id)
  return !!(cover && src)
}

async function cacheSongMedia(song) {
  if (!song || !song.id) return song
  if (isValidBundledSong(song)) {
    return {
      ...song,
      cover: resolveSongCover(song.cover, song.id),
      src: resolveSongSrc(song.src, song.id),
      playable: true
    }
  }

  ensureDir()

  const map = getMediaMap()
  const entry = map[song.id] || {}
  const result = { ...song }
  let changed = false

  const localCover = getCachedCoverPath(song.id)
  if (localCover) {
    result.cover = localCover
    entry.coverPath = localCover
    if (isRemoteUrl(song.cover)) entry.coverUrl = song.cover
  } else if (isRemoteUrl(song.cover) && !isPlaceholderAsset(song.cover, song.id)) {
    const dest = coverPath(song.id)
    try {
      await downloadTo(song.cover, dest)
      entry.coverUrl = song.cover
      entry.coverPath = dest
      result.cover = dest
      changed = true
    } catch (e) {
      console.warn('cover cache fail', song.id, e)
      result.cover = resolveSongCover(song.cover, song.id)
    }
  } else {
    result.cover = resolveSongCover(song.cover, song.id)
  }

  const localAudio = getCachedAudioPath(song.id)
  if (localAudio) {
    result.src = localAudio
    result.playable = true
    entry.srcPath = localAudio
    if (isRemoteUrl(song.src)) entry.srcUrl = song.src
  } else if (isRemoteUrl(song.src) && !isPlaceholderAsset(song.src, song.id)) {
    const dest = audioPath(song.id)
    try {
      await downloadTo(song.src, dest)
      entry.srcUrl = song.src
      entry.srcPath = dest
      result.src = dest
      result.playable = true
      changed = true
    } catch (e) {
      console.warn('audio cache fail', song.id, e)
      if (entry.srcPath && fileExists(entry.srcPath)) {
        result.src = entry.srcPath
        result.playable = true
      } else {
        result.src = resolveSongSrc(song.src, song.id)
        result.playable = !!result.src
      }
    }
  } else {
    result.src = resolveSongSrc(song.src, song.id)
    result.playable = !!result.src
  }

  map[song.id] = entry
  if (changed || entry.coverPath || entry.srcPath) saveMediaMap(map)
  result.cover = resolveSongCover(result.cover, result.id)
  result.src = resolveSongSrc(result.src, result.id)
  result.playable = !!result.src
  return result
}

function applyCachedMedia(song) {
  if (!song || !song.id) return song
  const result = { ...song }
  if (isPlaceholderAsset(result.cover, result.id)) result.cover = ''
  if (isPlaceholderAsset(result.src, result.id)) result.src = ''
  const cover = getCachedCoverPath(song.id)
  const src = getCachedAudioPath(song.id)
  if (cover) result.cover = cover
  if (src) {
    result.src = src
    result.playable = true
  }
  result.cover = resolveSongCover(result.cover, result.id)
  result.src = resolveSongSrc(result.src, result.id)
  result.playable = !!result.src
  return result
}

async function cacheSongsMedia(songs) {
  const results = []
  for (const song of songs) {
    try {
      results.push(await cacheSongMedia(song))
    } catch (e) {
      console.warn('media cache song fail', song.id, e)
      results.push(applyCachedMedia(song))
    }
  }
  return results
}

function hasLocalMedia(songId) {
  return !!(getCachedCoverPath(songId) && getCachedAudioPath(songId))
}

function hasLocalAudio(songId) {
  return !!getCachedAudioPath(songId)
}

module.exports = {
  CACHE_VERSION,
  META_TTL_MS,
  migrateCache,
  getBundledList,
  getBundledSong,
  isBundledAsset,
  ensureDir,
  isRemoteUrl,
  isLocalPath,
  isProjectAsset,
  isPlaceholderAsset,
  isMetaCacheFresh,
  isValidBundledSong,
  isValidCachedSong,
  getCachedCoverPath,
  getCachedAudioPath,
  resolveSongCover,
  resolveSongSrc,
  cacheSongMedia,
  cacheSongsMedia,
  applyCachedMedia,
  hasLocalMedia,
  hasLocalAudio,
  getMediaMap
}
