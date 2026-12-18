const music = require('../../utils/music')
const audio = require('../../utils/audio')
const storage = require('../../utils/storage')
const { formatDisplayCount } = require('../../utils/format')

const DEFAULT_GUESS = [
  '晴天', '七里香', '稻香', '青花瓷', '夜曲', '简单爱',
  '周杰伦', '华语经典', '治愈系', '每日推荐', '热歌', '布拉格广场'
]

const RESULT_TABS = ['综合', '单曲', '歌单', '歌手']

Page({
  data: {
    statusBarHeight: 20,
    keyword: '',
    songs: [],
    displaySongs: [],
    playlists: [],
    artists: [],
    topArtist: null,
    searched: false,
    searching: false,
    resultTab: 0,
    resultTabs: RESULT_TABS,
    searchHistory: [],
    guessKeywords: [],
    hotSearchList: [],
    hotSongList: [],
    historyExpanded: false,
    followingMap: {}
  },

  onLoad(options) {
    const sys = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: sys.statusBarHeight || 20 })
    this.loadDiscovery()
    if (options && options.q) {
      this.setData({ keyword: decodeURIComponent(options.q) })
      this.onSearch()
    }
  },

  onShow() {
    this.setData({ searchHistory: storage.getSearchHistory() })
    this.loadDiscovery()
    if (this.data.searched) {
      this.refreshSongMeta()
    }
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

  loadDiscovery() {
    const songs = music.getAllSongs()
    const playlists = music.getRecommendPlaylists(6)
    const names = songs.map(s => s.name).filter(Boolean)
    const artists = [...new Set(songs.map(s => s.artist).filter(Boolean))]

    const hotSearchList = names.slice(0, 8).map((name, i) => ({
      rank: i + 1,
      text: name,
      hot: i < 2
    }))

    const hotSongList = songs.slice(0, 8).map((s, i) => ({
      rank: i + 1,
      name: s.name,
      artist: s.artist,
      id: s.id,
      hot: i < 2
    }))

    const guessSet = new Set([
      ...names,
      ...artists,
      ...playlists.map(p => p.name),
      ...DEFAULT_GUESS
    ])
    const guessKeywords = Array.from(guessSet).slice(0, 12)

    this.setData({
      hotSearchList,
      hotSongList,
      guessKeywords,
      searchHistory: storage.getSearchHistory()
    })
  },

  formatSongItem(song, index) {
    const liked = storage.isSongLiked(song.id)
    return {
      ...song,
      qualityTag: song.playable === false ? '标准' : 'SQ',
      hotTag: index < 3 ? `热搜榜第${index + 1}名` : (index < 5 ? '999+评论' : ''),
      likeCountDisplay: formatDisplayCount(storage.getSongLikeCount(song.id)),
      isLiked: liked
    }
  },

  buildSearchView(result, keyword) {
    const songs = (result.songs || []).map((s, i) => this.formatSongItem(s, i))
    const artists = result.artists || []
    const topArtist = artists[0] ? {
      ...artists[0],
      fansDisplay: formatDisplayCount(280000 + artists[0].songCount * 1200),
      following: !!this.data.followingMap[artists[0].name]
    } : null

    return {
      songs,
      displaySongs: songs,
      playlists: result.playlists || [],
      artists: artists.map(a => ({
        ...a,
        fansDisplay: formatDisplayCount(280000 + a.songCount * 1200),
        following: !!this.data.followingMap[a.name]
      })),
      topArtist,
      searched: true,
      searching: false,
      resultTab: 0
    }
  },

  refreshSongMeta() {
    const songs = this.data.songs.map((s, i) => this.formatSongItem(s, i))
    this.setData({ songs, displaySongs: songs })
  },

  onBack() {
    if (this.data.searched) {
      this.setData({
        searched: false,
        resultTab: 0,
        songs: [],
        displaySongs: [],
        playlists: [],
        artists: [],
        topArtist: null
      })
      return
    }
    wx.navigateBack({ fail: () => wx.reLaunch({ url: '/pages/index/index' }) })
  },

  onClearInput() {
    this.setData({
      keyword: '',
      searched: false,
      songs: [],
      displaySongs: [],
      playlists: [],
      artists: [],
      topArtist: null,
      resultTab: 0
    })
  },

  onInput(e) {
    const keyword = e.detail.value
    this.setData({ keyword })
    if (!keyword.trim()) {
      this.onClearInput()
    }
  },

  onSwitchResultTab(e) {
    this.setData({ resultTab: Number(e.currentTarget.dataset.tab) })
  },

  onQuickTap(e) {
    const type = e.currentTarget.dataset.type
    const map = {
      singer: '歌手搜索',
      style: '曲风分类',
      zone: '音乐专区',
      identify: '识曲功能'
    }
    wx.showToast({ title: map[type] + '开发中', icon: 'none' })
  },

  onTapKeyword(e) {
    const keyword = e.currentTarget.dataset.keyword
    if (!keyword) return
    this.setData({ keyword })
    this.onSearch()
  },

  onToggleHistory() {
    this.setData({ historyExpanded: !this.data.historyExpanded })
  },

  onClearHistory() {
    storage.clearSearchHistory()
    this.setData({ searchHistory: [], historyExpanded: false })
  },

  onRefreshGuess() {
    const shuffled = this.data.guessKeywords.slice().sort(() => Math.random() - 0.5)
    this.setData({ guessKeywords: shuffled })
  },

  onSearch() {
    const keyword = this.data.keyword.trim()
    if (!keyword) return
    this.setData({ searching: true })
    storage.addSearchHistory(keyword)
    this.setData({ searchHistory: storage.getSearchHistory() })

    music.search(keyword).then(result => {
      this.setData(this.buildSearchView(result, keyword))
    }).catch(() => {
      this.setData({ searching: false })
      wx.showToast({ title: '搜索失败', icon: 'none' })
    })
  },

  onToggleFollow(e) {
    const name = e.currentTarget.dataset.name
    if (!name) return
    const map = { ...this.data.followingMap }
    map[name] = !map[name]
    const topArtist = this.data.topArtist && this.data.topArtist.name === name
      ? { ...this.data.topArtist, following: map[name] }
      : this.data.topArtist
    const artists = this.data.artists.map(a =>
      a.name === name ? { ...a, following: map[name] } : a
    )
    this.setData({ followingMap: map, topArtist, artists })
    wx.showToast({ title: map[name] ? '已关注' : '已取消关注', icon: 'none' })
  },

  onPlayAllSongs() {
    const list = this.data.songs.filter(s => s.src)
    if (!list.length) {
      wx.showToast({ title: '暂无可播放曲目', icon: 'none' })
      return
    }
    audio.playList(list, 0)
  },

  onPlaySong(e) {
    const { id } = e.currentTarget.dataset
    let list
    if (this.data.searched) {
      list = this.data.songs.filter(s => s.src)
    } else {
      list = this.data.hotSongList.map(item => music.getSongById(item.id)).filter(Boolean)
    }
    if (!list.length) {
      wx.showToast({ title: '暂无可用音频直链', icon: 'none' })
      return
    }
    const index = list.findIndex(s => s.id === id)
    if (index > -1) {
      audio.playList(list, index)
    }
  },

  onToggleLike(e) {
    const { id } = e.currentTarget.dataset
    storage.toggleSongLike(id)
    this.refreshSongMeta()
  },

  onSongMore(e) {
    const { id, name } = e.currentTarget.dataset
    wx.showActionSheet({
      itemList: ['播放', '查看评论'],
      success: (res) => {
        if (res.tapIndex === 0) {
          this.onPlaySong({ currentTarget: { dataset: { id } } })
        } else if (res.tapIndex === 1) {
          wx.navigateTo({ url: '/pages/comment/index?id=' + id })
        }
      }
    })
  },

  onSearchArtist(e) {
    const name = e.currentTarget.dataset.name
    if (!name) return
    this.setData({ keyword: name, resultTab: 1 })
    this.onSearch()
  },

  goPlaylist(e) {
    wx.navigateTo({ url: '/pages/playlist/index?id=' + e.currentTarget.dataset.id })
  }
})
