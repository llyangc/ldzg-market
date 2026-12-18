const audio = require('../../utils/audio')
const storage = require('../../utils/storage')
const userUtil = require('../../utils/user')
const music = require('../../utils/music')
const recommendUtil = require('../../utils/recommend')
const commentUtil = require('../../utils/comment')
const { parseLrc, getCurrentLineIndex, formatDuration } = require('../../utils/lyric')
const { formatDisplayCount } = require('../../utils/format')

const TABS = ['首页', '播放器', '播放列表', '音乐助手', '我的']

Page({
  data: {
    tabs: TABS,
    tabIndex: 0,
    statusBarHeight: 20,
    userInfo: null,
    banners: [],
    songs: [],
    displaySongs: [],
    guessSongs: [],
    recommendPlaylists: [],
    currentSong: null,
    isPlaying: false,
    playMode: 'order',
    currentTime: 0,
    duration: 0,
    currentTimeText: '00:00',
    durationText: '00:00',
    isFavorite: false,
    isLiked: false,
    coverRotating: false,
    playerView: 'disc',
    lyricLines: [],
    currentLyricIndex: -1,
    lyricScrollId: '',
    historyList: [],
    swiperHeight: 600,
    isFollowing: false,
    commentCount: 0,
    commentCountDisplay: '0',
    likeCountDisplay: '0',
    favoriteCountDisplay: '0',
    shareCountDisplay: '0'
  },

  onLoad(options) {
    const sys = wx.getSystemInfoSync()
    const headerPx = (sys.statusBarHeight || 20) + 44 + 44
    const miniRpx = 96 + 40 + 24
    const miniPx = miniRpx * sys.windowWidth / 750 + (sys.safeAreaInsets?.bottom || 0)
    const tab = options && options.tab !== undefined ? Number(options.tab) : NaN
    this.setData({
      statusBarHeight: sys.statusBarHeight || 20,
      swiperHeight: sys.windowHeight - headerPx - miniPx,
      ...(Number.isFinite(tab) ? { tabIndex: tab } : {})
    })
    this.loadPageData()
    this.syncMusicState()
    this.refreshHistoryList()
  },

  onShow() {
    this.loadPageData()
    this.syncMusicState()
    this.refreshCommentCount()
    this.refreshHistoryList()
    const profile = this.selectComponent('#profilePanel')
    if (profile && profile.refresh) profile.refresh()
  },

  loadPageData() {
    const app = getApp()
    this.setData({
      banners: app.globalData.banners || music.getBanners(),
      songs: app.globalData.songs,
      displaySongs: app.globalData.songs,
      guessSongs: recommendUtil.getGuessYouLike(app.globalData.songs),
      recommendPlaylists: music.getRecommendPlaylists(6),
      userInfo: userUtil.getDisplayUserInfo()
    })
  },

  onMusicEvent(eventName) {
    if (eventName === 'progressChange') {
      this.syncProgressOnly()
      return
    }
    if (eventName === 'apiReady') {
      this.loadPageData()
    }
    const prevId = this.data.currentSong && this.data.currentSong.id
    this.syncMusicState()
    const newSong = getApp().globalData.currentSong
    const songChanged = newSong && newSong.id !== prevId
    if (eventName === 'apiReady' || songChanged) {
      this.refreshCommentCount()
      this.refreshHistoryList()
      const profile = this.selectComponent('#profilePanel')
      if (profile && profile.refresh) profile.refresh()
    }
    const mp = this.selectComponent('#miniPlayer')
    if (mp) mp.syncFromGlobal()
  },

  refreshCommentCount() {
    const song = this.data.currentSong || getApp().globalData.currentSong
    if (!song) return
    commentUtil.getCommentCount(song.id, song.name).then(count => {
      this.setData({
        commentCount: count,
        commentCountDisplay: formatDisplayCount(count)
      })
    })
  },

  syncInteractStats(song) {
    if (!song) return {}
    const commentCount = commentUtil.getCommentCountSync(song.id)
    return {
      isLiked: storage.isSongLiked(song.id),
      commentCount,
      commentCountDisplay: formatDisplayCount(commentCount),
      likeCountDisplay: formatDisplayCount(storage.getSongLikeCount(song.id)),
      favoriteCountDisplay: formatDisplayCount(storage.getSongFavoriteCount(song.id)),
      shareCountDisplay: formatDisplayCount(storage.getSongShareCount(song.id))
    }
  },

  syncProgressOnly() {
    const app = getApp()
    const { currentTime, duration, isPlaying } = app.globalData
    const durationVal = duration || this.data.duration
    const update = {
      currentTime,
      duration: durationVal,
      currentTimeText: formatDuration(currentTime),
      durationText: formatDuration(durationVal),
      coverRotating: isPlaying
    }
    const lines = this._lyricLines || this.data.lyricLines
    if (lines && lines.length) {
      const idx = getCurrentLineIndex(lines, currentTime)
      if (idx !== this.data.currentLyricIndex) {
        update.currentLyricIndex = idx
        update.lyricScrollId = idx >= 0 ? 'lyric-' + idx : ''
      }
    }
    this.setData(update)
  },

  syncMusicState() {
    const app = getApp()
    const { currentSong, isPlaying, playMode, currentTime, duration } = app.globalData
    const prevId = this.data.currentSong && this.data.currentSong.id
    const songChanged = currentSong && currentSong.id !== prevId
    const durationVal = duration || (currentSong && currentSong.duration) || 0
    const update = {
      currentSong,
      isPlaying,
      playMode,
      currentTime,
      duration: durationVal,
      currentTimeText: formatDuration(currentTime),
      durationText: formatDuration(durationVal),
      coverRotating: isPlaying,
      isFavorite: currentSong ? storage.isFavorite(currentSong.id) : false
    }

    if (songChanged) {
      update.playerView = 'disc'
      Object.assign(update, this.syncInteractStats(currentSong))
      this.loadLyric(currentSong)
    }

    if (currentSong && this._lyricLines && this._lyricLines.length) {
      const idx = getCurrentLineIndex(this._lyricLines, currentTime)
      update.currentLyricIndex = idx
      update.lyricScrollId = idx >= 0 ? 'lyric-' + idx : ''
      update.lyricLines = this._lyricLines
    }

    this.setData(update)
  },

  loadLyric(song) {
    if (!song) {
      this._lyricSongId = ''
      this._lyricLines = []
      this.setData({ lyricLines: [], currentLyricIndex: -1, lyricScrollId: '' })
      return
    }
    if (this._lyricSongId === song.id && this._lyricLines && this._lyricLines.length) {
      const idx = getCurrentLineIndex(this._lyricLines, getApp().globalData.currentTime)
      this.setData({
        lyricLines: this._lyricLines,
        currentLyricIndex: idx,
        lyricScrollId: idx >= 0 ? 'lyric-' + idx : ''
      })
      return
    }
    this._lyricSongId = song.id

    const applyLines = lines => {
      const safe = lines.length ? lines : [{ time: 0, text: '暂无歌词' }]
      this._lyricLines = safe
      const idx = getCurrentLineIndex(safe, getApp().globalData.currentTime)
      this.setData({
        lyricLines: safe,
        currentLyricIndex: idx,
        lyricScrollId: idx >= 0 ? 'lyric-' + idx : ''
      })
    }

    if (song.lyricLrc) {
      applyLines(parseLrc(song.lyricLrc))
      return
    }
    if (!song.lyric) {
      applyLines([{ time: 0, text: '暂无歌词' }])
      return
    }
    const fs = wx.getFileSystemManager()
    const paths = [song.lyric, song.lyric.replace(/^\//, '')]
    const tryRead = i => {
      if (i >= paths.length) {
        applyLines([{ time: 0, text: '暂无歌词' }])
        return
      }
      fs.readFile({
        filePath: paths[i],
        encoding: 'utf-8',
        success: res => applyLines(parseLrc(res.data)),
        fail: () => tryRead(i + 1)
      })
    }
    tryRead(0)
  },

  refreshHistoryList() {
    this.setData({ historyList: music.resolveHistory(storage.getPlayHistory()) })
  },

  onTabTap(e) {
    this.setData({ tabIndex: Number(e.currentTarget.dataset.index) })
  },

  onSwiperChange(e) {
    this.setData({ tabIndex: e.detail.current })
  },

  onPlaySong(e) {
    const { id } = e.currentTarget.dataset
    const songs = getApp().globalData.songs
    const index = songs.findIndex(s => s.id === id)
    if (index > -1) {
      audio.playList(songs, index)
      this.syncMusicState()
      this.setData({ guessSongs: recommendUtil.getGuessYouLike(songs) })
    }
  },

  onPlayPlaylist(e) {
    const pl = music.getPlaylistById(e.currentTarget.dataset.id)
    if (pl && pl.tracks.length) {
      audio.playPlaylistTracks(pl.tracks, 0)
      this.syncMusicState()
    }
  },

  goSearch() {
    wx.navigateTo({ url: '/pages/search/index' })
  },

  goLogin() {
    this.setData({ tabIndex: 4 })
    const profile = this.selectComponent('#profilePanel')
    if (profile && profile.refresh) profile.refresh()
  },

  goPlaylistDetail(e) {
    wx.navigateTo({ url: '/pages/playlist/index?id=' + e.currentTarget.dataset.id })
  },

  goCommentPage() {
    const song = this.data.currentSong
    if (!song) return
    wx.navigateTo({ url: '/pages/comment/index?id=' + song.id })
  },

  onTogglePlayerView() {
    this.setData({ playerView: this.data.playerView === 'disc' ? 'lyric' : 'disc' })
  },

  onTogglePlay() {
    audio.togglePlay()
    this.syncMusicState()
  },

  onPrev() {
    audio.prev()
    this.syncMusicState()
  },

  onNext() {
    audio.next()
    this.syncMusicState()
  },

  onToggleMode() {
    audio.toggleMode()
    this.syncMusicState()
  },

  onToggleLike() {
    const song = this.data.currentSong
    if (!song) return
    const { isLiked, likeCount } = storage.toggleSongLike(song.id)
    this.setData({
      isLiked,
      likeCountDisplay: formatDisplayCount(likeCount)
    })
  },

  onToggleFavorite() {
    const song = this.data.currentSong
    if (!song) return
    const wasFavorite = storage.isFavorite(song.id)
    storage.toggleFavorite(song.id)
    const isFavorite = storage.isFavorite(song.id)
    let favoriteCount = storage.getSongFavoriteCount(song.id)
    if (!wasFavorite && isFavorite) favoriteCount = storage.bumpFavoriteCount(song.id, 1)
    if (wasFavorite && !isFavorite) favoriteCount = storage.bumpFavoriteCount(song.id, -1)
    this.setData({
      isFavorite,
      favoriteCountDisplay: formatDisplayCount(favoriteCount)
    })
  },

  onShareSong() {
    const song = this.data.currentSong
    if (!song) return
    const shareCount = storage.bumpShareCount(song.id)
    this.setData({ shareCountDisplay: formatDisplayCount(shareCount) })
    wx.showToast({ title: '分享成功', icon: 'success' })
  },

  onSliderChange(e) {
    audio.seek(e.detail.value)
    this.syncMusicState()
  },

  onSliderChanging(e) {
    const currentTime = e.detail.value
    this.setData({
      currentTime,
      currentTimeText: formatDuration(currentTime)
    })
  },

  onToggleFollow() {
    const next = !this.data.isFollowing
    this.setData({ isFollowing: next })
    wx.showToast({ title: next ? '已关注' : '已取消关注', icon: 'none' })
  },

  onPlayHistoryItem(e) {
    const list = this.data.historyList
    const index = list.findIndex(s => s.id === e.currentTarget.dataset.id)
    if (index > -1) audio.playList(list, index)
    this.syncMusicState()
  },

  onDeleteHistoryItem(e) {
    storage.removePlayHistoryItem(e.currentTarget.dataset.id)
    this.refreshHistoryList()
  },

  onClearHistory() {
    wx.showModal({
      title: '提示',
      content: '确定清空播放历史？',
      success: res => {
        if (res.confirm) {
          storage.clearPlayHistory()
          this.refreshHistoryList()
        }
      }
    })
  },

  onOpenPlayerTab() {
    this.setData({ tabIndex: 1 })
  },

  onOpenPlaylistTab() {
    this.setData({ tabIndex: 2 })
  },

  onOpenAssistantTab() {
    this.setData({ tabIndex: 3 })
  }
})
