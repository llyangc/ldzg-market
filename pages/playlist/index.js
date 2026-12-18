const music = require('../../utils/music')
const audio = require('../../utils/audio')
const commentUtil = require('../../utils/comment')
const userUtil = require('../../utils/user')

function formatTotalDuration(seconds) {
  if (!seconds) return '0分钟'
  const h = Math.floor(seconds / 3600)
  const m = Math.ceil((seconds % 3600) / 60)
  if (h > 0) return `${h}小时${m}分钟`
  return `${m}分钟`
}

Page({
  data: {
    statusBarHeight: 20,
    playlist: null,
    tracks: [],
    currentId: '',
    isPlaying: false,
    totalDurationText: '',
    commentTotal: 0,
    shareCount: 15,
    collectCount: 0,
    isCollected: false,
    showComment: false,
    commentSong: null,
    comments: [],
    commentInput: '',
    loading: true
  },

  onLoad(options) {
    const sys = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: sys.statusBarHeight || 20 })
    this.loadPlaylist(options.id)
  },

  loadPlaylist(id) {
    this.setData({ loading: true })
    music.getPlaylistByIdAsync(id).then(pl => {
      if (!pl) {
        wx.showToast({ title: '歌单不存在', icon: 'none' })
        this.setData({ loading: false })
        return
      }
      const tracks = pl.tracks || []
      const totalSec = tracks.reduce((sum, s) => sum + (s.duration || 0), 0)
      wx.setNavigationBarTitle({ title: pl.name })
      this.setData({
        playlist: pl,
        tracks,
        loading: false,
        totalDurationText: formatTotalDuration(totalSec),
        collectCount: pl.isFavorite ? 264 : Math.max(12, pl.playCountRaw || 0) % 500,
        isCollected: !!pl.isFavorite
      })
      this.syncState()
      this.refreshCommentTotal()
    })
  },

  refreshCommentTotal() {
    const tracks = this.data.tracks
    if (!tracks.length) return
    let total = 0
    const tasks = tracks.map(s => commentUtil.getCommentCount(s.id, s.name))
    Promise.all(tasks).then(counts => {
      total = counts.reduce((a, b) => a + b, 0)
      this.setData({ commentTotal: total })
    })
  },

  onShow() {
    this.syncState()
    const mp = this.selectComponent('#miniPlayer')
    if (mp) mp.syncFromGlobal()
  },

  onMusicEvent(eventName) {
    if (eventName === 'progressChange') return
    this.syncState()
    const mp = this.selectComponent('#miniPlayer')
    if (mp) mp.syncFromGlobal()
  },

  onOpenPlaylistTab() {
    wx.reLaunch({ url: '/pages/index/index?tab=2' })
  },

  syncState() {
    const app = getApp()
    this.setData({
      currentId: app.globalData.currentSong ? app.globalData.currentSong.id : '',
      isPlaying: app.globalData.isPlaying
    })
  },

  onBack() {
    wx.navigateBack({ fail: () => wx.reLaunch({ url: '/pages/index/index' }) })
  },

  onShare() {
    wx.showToast({ title: '分享功能演示', icon: 'none' })
  },

  onToggleCollect() {
    const next = !this.data.isCollected
    this.setData({
      isCollected: next,
      collectCount: next ? this.data.collectCount + 1 : Math.max(0, this.data.collectCount - 1)
    })
    wx.showToast({ title: next ? '已收藏' : '已取消收藏', icon: 'none' })
  },

  onOpenPlaylistComment() {
    const first = this.data.tracks[0]
    if (!first) return
    wx.navigateTo({ url: '/pages/comment/index?id=' + first.id })
  },

  onPlayAll() {
    audio.playPlaylistTracks(this.data.tracks, 0)
    this.syncState()
  },

  onPlaySong(e) {
    const { index } = e.currentTarget.dataset
    audio.playPlaylistTracks(this.data.tracks, index)
    this.syncState()
  },

  onOpenComment(e) {
    const { id } = e.currentTarget.dataset
    wx.navigateTo({ url: '/pages/comment/index?id=' + id })
  },

  onCloseComment() {
    this.setData({ showComment: false })
  },

  onCommentInput(e) {
    this.setData({ commentInput: e.detail.value })
  },

  onSubmitComment() {
    if (!userUtil.isLoggedIn()) {
      wx.navigateTo({ url: '/pages/login/index' })
      return
    }
    const song = this.data.commentSong
    const comments = commentUtil.addComment(song.id, userUtil.getUserInfo(), this.data.commentInput)
    this.setData({
      comments,
      commentInput: '',
      commentTotal: this.data.commentTotal + 1
    })
  }
})
