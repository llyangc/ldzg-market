const music = require('../../utils/music')
const commentUtil = require('../../utils/comment')
const userUtil = require('../../utils/user')

Page({
  data: {
    statusBarHeight: 20,
    song: null,
    comments: [],
    commentCount: 0,
    sort: 'rec',
    commentInput: '',
    loading: true
  },

  onLoad(options) {
    const sys = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: sys.statusBarHeight || 20 })

    const song = music.getSongById(options.id)
    if (!song) {
      wx.showToast({ title: '歌曲不存在', icon: 'none' })
      setTimeout(() => wx.navigateBack(), 800)
      return
    }
    wx.setNavigationBarTitle({ title: '评论' })
    this.setData({ song })
    this.loadComments()
  },

  onShow() {
    const mp = this.selectComponent('#miniPlayer')
    if (mp) mp.syncFromGlobal()
  },

  onMusicEvent(eventName) {
    if (eventName === 'progressChange') return
    const mp = this.selectComponent('#miniPlayer')
    if (mp) mp.syncFromGlobal()
  },

  onOpenPlaylistTab() {
    wx.reLaunch({ url: '/pages/index/index?tab=2' })
  },

  loadComments() {
    const song = this.data.song
    if (!song) return
    this.setData({ loading: true })
    const sortKey = this.data.sort === 'latest' ? 'latest' : 'hot'
    commentUtil.getSortedComments(song.id, sortKey, song.name).then(raw => {
      const comments = raw.map(item => ({
        ...item,
        timeText: commentUtil.formatTime(item.createTime)
      }))
      this.setData({
        comments,
        commentCount: comments.length,
        loading: false
      })
    }).catch(() => {
      this.setData({ loading: false })
    })
  },

  onBack() {
    wx.navigateBack({ fail: () => wx.reLaunch({ url: '/pages/index/index' }) })
  },

  onSortChange(e) {
    const sort = e.currentTarget.dataset.sort
    if (sort === this.data.sort) return
    this.setData({ sort })
    this.loadComments()
  },

  onLikeComment(e) {
    const commentId = e.currentTarget.dataset.id
    if (String(commentId).startsWith('ncm_')) {
      const comments = this.data.comments.map(c => {
        if (c.id !== commentId) return c
        const liked = !c.likedByMe
        return {
          ...c,
          likedByMe: liked,
          likeCount: Math.max(0, (c.likeCount || 0) + (liked ? 1 : -1))
        }
      })
      this.setData({ comments })
      return
    }
    const song = this.data.song
    const list = commentUtil.toggleCommentLike(song.id, commentId)
    const merged = this.data.comments.map(c => {
      if (c.id !== commentId) return c
      const local = list.find(x => x.id === commentId)
      return local ? { ...c, likeCount: local.likeCount, likedByMe: local.likedByMe } : c
    })
    this.setData({ comments: merged })
  },

  onCommentInput(e) {
    this.setData({ commentInput: e.detail.value })
  },

  onSubmitComment() {
    if (!userUtil.isLoggedIn()) {
      wx.navigateTo({ url: '/pages/login/index' })
      return
    }
    const song = this.data.song
    if (!song) return
    commentUtil.addComment(song.id, userUtil.getUserInfo(), this.data.commentInput)
    this.setData({ commentInput: '' })
    this.loadComments()
    wx.showToast({ title: '评论成功', icon: 'success' })
  }
})
