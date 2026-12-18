const KEYS = {
  USER_INFO: 'userInfo',
  COMMENTS_MAP: 'commentsMap',
  PLAY_HISTORY: 'playHistory',
  FAVORITES: 'favorites',
  PLAY_PROGRESS: 'playProgress',
  PLAY_STATS: 'playStats',
  DARK_MODE: 'darkMode',
  AI_CHAT_HISTORY: 'aiChatHistory',
  SONG_LIKE_COUNTS: 'songLikeCounts',
  SONG_FAV_COUNTS: 'songFavCounts',
  SONG_SHARE_COUNTS: 'songShareCounts',
  USER_LIKED: 'userLikedSongs',
  SEARCH_HISTORY: 'searchHistory',
  SONGS_CACHE: 'songsCache',
  MEDIA_CACHE_MAP: 'mediaCacheMap'
}

function get(key, defaultValue) {
  try {
    const value = wx.getStorageSync(key)
    return value !== '' && value !== undefined ? value : defaultValue
  } catch (err) {
    return defaultValue
  }
}

function set(key, value) {
  wx.setStorageSync(key, value)
}

function getUserInfo() {
  return get(KEYS.USER_INFO, null)
}

function setUserInfo(userInfo) {
  set(KEYS.USER_INFO, userInfo)
}

function clearUserInfo() {
  wx.removeStorageSync(KEYS.USER_INFO)
}

function getPlayHistory() {
  return get(KEYS.PLAY_HISTORY, [])
}

function addPlayHistory(songId) {
  const history = getPlayHistory().filter(id => id !== songId)
  history.unshift(songId)
  set(KEYS.PLAY_HISTORY, history.slice(0, 100))
  return history
}

function removePlayHistoryItem(songId) {
  const history = getPlayHistory().filter(id => id !== songId)
  set(KEYS.PLAY_HISTORY, history)
  return history
}

function clearPlayHistory() {
  set(KEYS.PLAY_HISTORY, [])
}

function getFavorites() {
  return get(KEYS.FAVORITES, [])
}

function toggleFavorite(songId) {
  const favorites = getFavorites()
  const index = favorites.indexOf(songId)
  if (index > -1) {
    favorites.splice(index, 1)
  } else {
    favorites.unshift(songId)
  }
  set(KEYS.FAVORITES, favorites)
  return favorites
}

function isFavorite(songId) {
  return getFavorites().includes(songId)
}

function getPlayProgress() {
  return get(KEYS.PLAY_PROGRESS, null)
}

function setPlayProgress(songId, currentTime) {
  set(KEYS.PLAY_PROGRESS, { songId, currentTime, updateTime: Date.now() })
}

function getPlayStats() {
  return get(KEYS.PLAY_STATS, {})
}

function incrementPlayCount(songId) {
  const stats = getPlayStats()
  stats[songId] = (stats[songId] || 0) + 1
  set(KEYS.PLAY_STATS, stats)
  return stats
}

function getDarkMode() {
  return get(KEYS.DARK_MODE, false)
}

function setDarkMode(enabled) {
  set(KEYS.DARK_MODE, enabled)
}

function getAiChatHistory() {
  return get(KEYS.AI_CHAT_HISTORY, [])
}

function saveAiChatHistory(messages) {
  set(KEYS.AI_CHAT_HISTORY, messages.slice(-50))
}

function seedBaseCount(songId, offset) {
  let hash = 0
  for (let i = 0; i < songId.length; i++) hash += songId.charCodeAt(i)
  return offset + (hash % 800)
}

function getSongLikeCount(songId) {
  const map = get(KEYS.SONG_LIKE_COUNTS, {})
  return map[songId] || seedBaseCount(songId, 3200)
}

function getSongFavoriteCount(songId) {
  const map = get(KEYS.SONG_FAV_COUNTS, {})
  return map[songId] || seedBaseCount(songId, 180)
}

function getSongShareCount(songId) {
  const map = get(KEYS.SONG_SHARE_COUNTS, {})
  return map[songId] || seedBaseCount(songId, 45)
}

function isSongLiked(songId) {
  return get(KEYS.USER_LIKED, []).includes(songId)
}

function toggleSongLike(songId) {
  const liked = get(KEYS.USER_LIKED, [])
  const counts = get(KEYS.SONG_LIKE_COUNTS, {})
  const base = counts[songId] || getSongLikeCount(songId)
  const index = liked.indexOf(songId)
  if (index > -1) {
    liked.splice(index, 1)
    counts[songId] = Math.max(0, base - 1)
  } else {
    liked.push(songId)
    counts[songId] = base + 1
  }
  set(KEYS.USER_LIKED, liked)
  set(KEYS.SONG_LIKE_COUNTS, counts)
  return { isLiked: index === -1, likeCount: counts[songId] }
}

function bumpFavoriteCount(songId, delta) {
  const map = get(KEYS.SONG_FAV_COUNTS, {})
  const base = map[songId] || getSongFavoriteCount(songId)
  map[songId] = Math.max(0, base + delta)
  set(KEYS.SONG_FAV_COUNTS, map)
  return map[songId]
}

function bumpShareCount(songId) {
  const map = get(KEYS.SONG_SHARE_COUNTS, {})
  const base = map[songId] || getSongShareCount(songId)
  map[songId] = base + 1
  set(KEYS.SONG_SHARE_COUNTS, map)
  return map[songId]
}

function getSearchHistory() {
  return get(KEYS.SEARCH_HISTORY, [])
}

function addSearchHistory(keyword) {
  const key = (keyword || '').trim()
  if (!key) return getSearchHistory()
  const list = getSearchHistory().filter(item => item !== key)
  list.unshift(key)
  set(KEYS.SEARCH_HISTORY, list.slice(0, 12))
  return list.slice(0, 12)
}

function clearSearchHistory() {
  set(KEYS.SEARCH_HISTORY, [])
  return []
}

function getFollowCount() {
  return get('profileFollowCount', 0)
}

function getFanCount() {
  return get('profileFanCount', 1)
}

function getSongsCache() {
  return get(KEYS.SONGS_CACHE, null)
}

function setSongsCache(data) {
  set(KEYS.SONGS_CACHE, {
    songs: data.songs || [],
    playlists: data.playlists || [],
    banners: data.banners || [],
    fromApi: !!data.fromApi,
    updateTime: Date.now()
  })
}

module.exports = {
  KEYS,
  get,
  set,
  getUserInfo,
  setUserInfo,
  clearUserInfo,
  getPlayHistory,
  addPlayHistory,
  removePlayHistoryItem,
  clearPlayHistory,
  getFavorites,
  toggleFavorite,
  isFavorite,
  getPlayProgress,
  setPlayProgress,
  getPlayStats,
  incrementPlayCount,
  getDarkMode,
  setDarkMode,
  getAiChatHistory,
  saveAiChatHistory,
  getSongLikeCount,
  getSongFavoriteCount,
  getSongShareCount,
  isSongLiked,
  toggleSongLike,
  bumpFavoriteCount,
  bumpShareCount,
  getSearchHistory,
  addSearchHistory,
  clearSearchHistory,
  getFollowCount,
  getFanCount,
  getSongsCache,
  setSongsCache
}
