const music = require('../../utils/music')
const userUtil = require('../../utils/user')
const storage = require('../../utils/storage')

Component({
  data: {
    displayUser: null,
    isLoggedIn: false,
    followCount: 0,
    fanCount: 0,
    listenDisplay: '0',
    favoriteSongCount: 0,
    musicSubTab: 0,
    recentSongs: [],
    createdPlaylists: [],
    favoritePlaylists: [],
    displayList: []
  },

  lifetimes: {
    attached() {
      this.refresh()
    }
  },

  methods: {
    refresh() {
      const displayUser = userUtil.getDisplayUserInfo()
      const isLoggedIn = userUtil.isLoggedIn()
      const { created, favorite } = music.getMyPlaylists()
      const recentSongs = music.resolveHistory(storage.getPlayHistory().slice(0, 20))
      const listenMinutes = userUtil.getListenMinutes()
      const musicSubTab = this.data.musicSubTab

      this.setData({
        displayUser,
        isLoggedIn,
        followCount: storage.getFollowCount(),
        fanCount: storage.getFanCount(),
        listenDisplay: userUtil.formatListenTime(listenMinutes),
        favoriteSongCount: storage.getFavorites().length,
        createdPlaylists: created,
        favoritePlaylists: favorite,
        recentSongs,
        displayList: this.buildDisplayList(musicSubTab, recentSongs, created, favorite)
      })
    },

    buildDisplayList(tab, recent, created, favorite) {
      if (tab === 0) {
        return recent.map(s => ({
          id: s.id,
          type: 'song',
          title: s.name,
          sub: s.artist,
          cover: s.cover
        }))
      }
      if (tab === 1) {
        return created.map(p => ({
          id: p.id,
          type: 'playlist',
          title: p.name,
          sub: `${p.trackCount}首 · ${p.playCount}播放`,
          cover: p.cover
        }))
      }
      const favSongs = storage.getFavorites()
        .map(id => music.getSongById(id))
        .filter(Boolean)
      if (favSongs.length) {
        return favSongs.map(s => ({
          id: s.id,
          type: 'song',
          title: s.name,
          sub: s.artist,
          cover: s.cover
        }))
      }
      return favorite.map(p => ({
        id: p.id,
        type: 'playlist',
        title: p.name,
        sub: `${p.trackCount}首`,
        cover: p.cover
      }))
    },

    onSwitchSubTab(e) {
      const tab = Number(e.currentTarget.dataset.tab)
      const { recentSongs, createdPlaylists, favoritePlaylists } = this.data
      this.setData({
        musicSubTab: tab,
        displayList: this.buildDisplayList(tab, recentSongs, createdPlaylists, favoritePlaylists)
      })
    },

    onWxLogin() {
      userUtil.authorizeWeChatLogin()
        .then(() => {
          this.refresh()
          wx.showToast({ title: '登录成功', icon: 'success' })
        })
        .catch(err => {
          console.warn('wechat authorize fail', err)
          const msg = (err && err.errMsg && err.errMsg.includes('deny'))
            ? '你已取消授权'
            : '授权失败，请重试'
          wx.showToast({ title: msg, icon: 'none' })
        })
    },

    onLogout() {
      userUtil.logout()
      this.refresh()
      wx.showToast({ title: '已退出', icon: 'none' })
    },

    onQuickRecent() {
      this.onSwitchSubTab({ currentTarget: { dataset: { tab: 0 } } })
    },

    onQuickLocal() {
      wx.showToast({ title: '当前为在线曲库模式', icon: 'none' })
    },

    onQuickSearch() {
      wx.navigateTo({ url: '/pages/search/index' })
    },

    onQuickMore() {
      wx.showActionSheet({
        itemList: ['播放历史', '音乐助手'],
        success: res => {
          if (res.tapIndex === 0) {
            this.triggerEvent('openplaylist')
          } else if (res.tapIndex === 1) {
            this.triggerEvent('openassistant')
          }
        }
      })
    },

    onTapItem(e) {
      const { type, id } = e.currentTarget.dataset
      if (type === 'playlist') {
        wx.navigateTo({ url: '/pages/playlist/index?id=' + id })
        return
      }
      const audio = require('../../utils/audio')
      const song = music.getSongById(id)
      if (song && song.src) {
        audio.playSongById(id)
      } else {
        wx.showToast({ title: '暂无可播放音频', icon: 'none' })
      }
    }
  }
})
