const storage = require('./storage')

let manager = null
let initialized = false
let lastProgressNotify = 0
const PROGRESS_NOTIFY_MS = 500

function getAppSafe() {
  return getApp()
}

function getManager() {
  if (!manager) {
    manager = wx.getBackgroundAudioManager()
  }
  return manager
}

function syncGlobal(partial) {
  const app = getAppSafe()
  Object.assign(app.globalData, partial)
  app.notifyPages('stateChange', app.globalData)
}

function notifyProgress() {
  const now = Date.now()
  if (now - lastProgressNotify < PROGRESS_NOTIFY_MS) return
  lastProgressNotify = now
  const app = getAppSafe()
  app.notifyPages('progressChange', app.globalData)
}

function bindEvents() {
  if (initialized) return
  initialized = true

  const bgm = getManager()

  bgm.onPlay(() => {
    syncGlobal({ isPlaying: true })
  })

  bgm.onPause(() => {
    syncGlobal({ isPlaying: false })
    saveProgress()
  })

  bgm.onStop(() => {
    syncGlobal({ isPlaying: false })
    saveProgress()
  })

  bgm.onEnded(() => {
    const app = getAppSafe()
    if (app.globalData.playMode === 'loop') {
      playCurrent()
      return
    }
    next()
  })

  bgm.onTimeUpdate(() => {
    const app = getAppSafe()
    app.globalData.currentTime = bgm.currentTime || 0
    app.globalData.duration = bgm.duration || 0
    notifyProgress()
  })

  bgm.onError(err => {
    console.error('音频播放错误', err)
    wx.showToast({ title: '播放失败，直链可能已过期', icon: 'none' })
    syncGlobal({ isPlaying: false })
  })
}

function saveProgress() {
  const app = getAppSafe()
  const song = app.globalData.currentSong
  if (!song) return
  storage.setPlayProgress(song.id, getManager().currentTime || 0)
}

function loadSong(song, seekTime) {
  const bgm = getManager()
  const artist = song.artist || (song.ar && song.ar[0] && song.ar[0].name) || ''
  const cover = song.cover || (song.al && song.al.picUrl) || ''
  bgm.title = song.name
  bgm.singer = artist
  bgm.coverImgUrl = cover
  bgm.epname = '微音乐'
  bgm.src = song.src
  if (seekTime > 0) {
    bgm.seek(seekTime)
  }
}

function playList(songs, index) {
  bindEvents()
  const app = getAppSafe()
  if (!songs || !songs.length) return

  const safeIndex = Math.max(0, Math.min(index, songs.length - 1))
  const song = songs[safeIndex]
  if (!song.src) {
    wx.showToast({ title: '暂无可用音频直链', icon: 'none' })
    return
  }

  app.globalData.playlist = songs
  app.globalData.currentIndex = safeIndex
  app.globalData.currentSong = song

  storage.addPlayHistory(song.id)
  storage.incrementPlayCount(song.id)

  const progress = storage.getPlayProgress()
  const seekTime = progress && progress.songId === song.id ? progress.currentTime : 0

  loadSong(song, seekTime)
  syncGlobal({
    currentSong: song,
    currentIndex: safeIndex,
    isPlaying: true
  })
}

function playCurrent() {
  const app = getAppSafe()
  const song = app.globalData.currentSong
  if (!song) {
    const songs = app.globalData.songs
    if (songs.length) {
      playList(songs, 0)
    }
    return
  }
  bindEvents()
  loadSong(song, app.globalData.currentTime || 0)
  syncGlobal({ isPlaying: true })
}

function play() {
  bindEvents()
  const app = getAppSafe()
  const song = app.globalData.currentSong
  if (!song) {
    playCurrent()
    return
  }
  const bgm = getManager()
  // 重新编译/冷启动后 bgm 无 src，需先 loadSong 再播
  if (!bgm.src || bgm.src !== song.src) {
    playCurrent()
    return
  }
  bgm.play()
  syncGlobal({ isPlaying: true })
}

function pause() {
  getManager().pause()
  syncGlobal({ isPlaying: false })
  saveProgress()
}

function togglePlay() {
  const app = getAppSafe()
  if (app.globalData.isPlaying) {
    pause()
  } else {
    play()
  }
}

function next() {
  const app = getAppSafe()
  const { playlist, currentIndex } = app.globalData
  if (!playlist.length) return
  const nextIndex = (currentIndex + 1) % playlist.length
  playList(playlist, nextIndex)
}

function prev() {
  const app = getAppSafe()
  const { playlist, currentIndex } = app.globalData
  if (!playlist.length) return
  const prevIndex = (currentIndex - 1 + playlist.length) % playlist.length
  playList(playlist, prevIndex)
}

function seek(time) {
  getManager().seek(time)
  const app = getAppSafe()
  app.globalData.currentTime = time
  lastProgressNotify = 0
  notifyProgress()
  saveProgress()
}

function toggleMode() {
  const app = getAppSafe()
  app.globalData.playMode = app.globalData.playMode === 'order' ? 'loop' : 'order'
  syncGlobal({ playMode: app.globalData.playMode })
  return app.globalData.playMode
}

function playSongById(songId, songList) {
  const app = getAppSafe()
  const list = songList || (app.globalData.playlist.length ? app.globalData.playlist : app.globalData.songs)
  const index = list.findIndex(item => item.id === songId)
  if (index === -1) return
  playList(list, index)
}

function playPlaylistTracks(tracks, index) {
  if (!tracks || !tracks.length) return
  playList(tracks, index || 0)
}

module.exports = {
  playList,
  playCurrent,
  play,
  pause,
  togglePlay,
  next,
  prev,
  seek,
  toggleMode,
  playSongById,
  playPlaylistTracks,
  saveProgress
}
