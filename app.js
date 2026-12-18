const storage = require('./utils/storage')
const bootstrap = require('./utils/bootstrap')

App({
  globalData: {
    songs: [],
    playlists: [],
    banners: [],
    playlist: [],
    currentIndex: 0,
    currentSong: null,
    isPlaying: false,
    playMode: 'order',
    currentTime: 0,
    duration: 0,
    darkMode: false,
    apiReady: false,
    apiFromBugPk: false
  },

  onLaunch() {
    this.globalData.darkMode = storage.getDarkMode()

    bootstrap.bootstrap().then(data => {
      this.globalData.songs = data.songs
      this.globalData.banners = data.banners
      this.globalData.playlists = data.playlists
      this.globalData.apiFromBugPk = !!data.fromApi
      this.globalData.apiReady = true
      this.restorePlayState()
      if (data.apiFailed && data.fromBundled) {
        wx.showToast({ title: '使用项目离线包', icon: 'none' })
      } else if (data.apiFailed) {
        wx.showToast({ title: '网络异常，使用上次缓存', icon: 'none' })
      } else if (data.fromStatic) {
        wx.showToast({ title: '网络异常，暂无封面与音频', icon: 'none' })
      }
      this.notifyPages('apiReady')
    }).catch(err => {
      console.warn('bootstrap failed', err)
      this.globalData.apiReady = true
      wx.showToast({ title: '音乐数据加载失败', icon: 'none' })
      this.notifyPages('apiReady')
    })
  },

  restorePlayState() {
    const music = require('./utils/music')
    const progress = storage.getPlayProgress()
    if (!progress || !progress.songId) return
    const song = music.getSongById(progress.songId)
    if (!song || !song.src) return
    this.globalData.currentSong = song
    this.globalData.playlist = this.globalData.songs.filter(s => s.src).slice()
    this.globalData.currentIndex = this.globalData.playlist.findIndex(item => item.id === song.id)
    this.globalData.currentTime = progress.currentTime || 0
  },

  notifyPages(eventName, data) {
    const pages = getCurrentPages()
    pages.forEach(page => {
      if (typeof page.onMusicEvent === 'function') {
        page.onMusicEvent(eventName, data)
      }
      if (typeof page.selectComponent === 'function') {
        const mp = page.selectComponent('#miniPlayer')
        if (mp && typeof mp.onMusicEvent === 'function') {
          mp.onMusicEvent(eventName)
        }
      }
    })
  }
})
