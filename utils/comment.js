const storage = require('./storage')
const bugpk = require('./bugpk.js')
const music = require('./music.js')

const MAX_COMMENTS_PER_SONG = 100

function getCommentsMap() {
  return wx.getStorageSync(storage.KEYS.COMMENTS_MAP) || {}
}

function saveCommentsMap(map) {
  wx.setStorageSync(storage.KEYS.COMMENTS_MAP, map)
}

function getLocalComments(songId) {
  const map = getCommentsMap()
  return map[songId] || []
}

async function fetchSeedComment(songName) {
  const text = await bugpk.fetchRandomComment()
  if (text) {
    return [{
      id: 'seed_random_' + Date.now(),
      nickName: 'BugPk',
      avatarUrl: '/assets/icons/default-avatar.png',
      content: text,
      createTime: Date.now() - 3600000,
      likeCount: Math.floor(Math.random() * 20),
      location: '网络'
    }]
  }
  return [{
    id: 'seed_' + songName,
    nickName: '微音乐',
    avatarUrl: '/assets/icons/default-avatar.png',
    content: `正在听《${songName || '这首歌'}》，欢迎评论～`,
    createTime: Date.now() - 86400000,
    likeCount: 0,
    location: '本地'
  }]
}

async function getComments(songId, songName) {
  const local = getLocalComments(songId)
  if (local.length) return local
  const song = music.getSongById(songId)
  const name = songName || (song && song.name)
  const seed = await fetchSeedComment(name)
  const map = getCommentsMap()
  map[songId] = seed
  saveCommentsMap(map)
  return seed
}

function getCommentsSync(songId) {
  return getLocalComments(songId)
}

function addComment(songId, userInfo, content) {
  const trimmed = (content || '').trim()
  if (!trimmed) return getLocalComments(songId)

  const map = getCommentsMap()
  const list = map[songId] || []
  list.unshift({
    id: 'c_' + Date.now(),
    songId,
    nickName: userInfo.nickName,
    avatarUrl: userInfo.avatarUrl || '/assets/icons/default-avatar.png',
    content: trimmed,
    createTime: Date.now(),
    likeCount: 0,
    location: '本地'
  })

  map[songId] = list.slice(0, MAX_COMMENTS_PER_SONG)
  saveCommentsMap(map)
  return map[songId]
}

async function getCommentCount(songId, songName) {
  const list = await getComments(songId, songName)
  return list.length
}

function getCommentCountSync(songId) {
  return getLocalComments(songId).length
}

async function getSortedComments(songId, sort, songName) {
  const list = await getComments(songId, songName)
  const copy = list.slice()
  if (sort === 'latest') {
    return copy.sort((a, b) => b.createTime - a.createTime)
  }
  return copy.sort((a, b) => (b.likeCount || 0) - (a.likeCount || 0))
}

function toggleCommentLike(songId, commentId) {
  const map = getCommentsMap()
  const list = map[songId] || []
  const item = list.find(c => c.id === commentId)
  if (!item) return list
  const liked = !!item.likedByMe
  item.likedByMe = !liked
  item.likeCount = Math.max(0, (item.likeCount || 0) + (liked ? -1 : 1))
  saveCommentsMap(map)
  return list
}

function formatTime(timestamp) {
  const diff = Date.now() - timestamp
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前'
  if (diff < 86400000) return Math.floor(diff / 3600000) + '小时前'
  if (diff < 86400000 * 30) return Math.floor(diff / 86400000) + '天前'
  const date = new Date(timestamp)
  const pad = n => (n < 10 ? '0' + n : '' + n)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

module.exports = {
  getComments,
  getCommentsSync,
  addComment,
  getCommentCount,
  getCommentCountSync,
  getSortedComments,
  toggleCommentLike,
  formatTime
}
