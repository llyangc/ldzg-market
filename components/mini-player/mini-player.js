const audio = require('../../utils/audio')
const music = require('../../utils/music')
const { parseLrc, getCurrentLineIndex } = require('../../utils/lyric')

Component({
  properties: {
    show: { type: Boolean, value: true }
  },

  data: {
    currentSong: null,
    isPlaying: false,
    lyricText: ''
  },

  lifetimes: {
    attached() {
      this.syncFromGlobal()
    }
  },

  pageLifetimes: {
    show() {
      this.syncFromGlobal()
    }
  },

  methods: {
    syncFromGlobal() {
      const app = getApp()
      const song = app.globalData.currentSong
      const songId = song && song.id
      if (songId !== this._lyricSongId) {
        this.loadLyricForSong(song)
      }
      this.setData({
        currentSong: song,
        isPlaying: app.globalData.isPlaying,
        lyricText: this.pickLyricText(app.globalData.currentTime)
      })
    },

    syncProgressLyric() {
      if (!this.data.currentSong || !this._lyricLines || !this._lyricLines.length) return
      const currentTime = getApp().globalData.currentTime || 0
      const idx = getCurrentLineIndex(this._lyricLines, currentTime)
      if (idx === this._lyricIdx) return
      this._lyricIdx = idx
      this.setData({ lyricText: idx >= 0 ? this._lyricLines[idx].text : '' })
    },

    pickLyricText(currentTime) {
      if (!this._lyricLines || !this._lyricLines.length) return ''
      const idx = getCurrentLineIndex(this._lyricLines, currentTime || 0)
      this._lyricIdx = idx
      return idx >= 0 ? this._lyricLines[idx].text : ''
    },

    loadLyricForSong(song) {
      this._lyricSongId = song ? song.id : ''
      this._lyricLines = []
      this._lyricIdx = -1
      if (!song) {
        this.setData({ lyricText: '' })
        return
      }

      const applyLines = lines => {
        this._lyricLines = lines.length ? lines : []
        this.setData({ lyricText: this.pickLyricText(getApp().globalData.currentTime) })
      }

      const full = music.getSongById(song.id) || song
      if (full.lyricLrc) {
        applyLines(parseLrc(full.lyricLrc))
        return
      }
      if (!full.lyric) {
        applyLines([])
        return
      }
      const fs = wx.getFileSystemManager()
      const paths = [full.lyric, full.lyric.replace(/^\//, '')]
      const tryRead = i => {
        if (i >= paths.length) {
          applyLines([])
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

    onMusicEvent(eventName) {
      if (eventName === 'progressChange') {
        this.syncProgressLyric()
        return
      }
      this.syncFromGlobal()
    },

    onTapBar() {
      if (!this.data.currentSong) return
      this.triggerEvent('openplayer')
    },

    onOpenList(e) {
      e.stopPropagation && e.stopPropagation()
      this.triggerEvent('openlist')
    },

    onTogglePlay(e) {
      e.stopPropagation && e.stopPropagation()
      audio.togglePlay()
      this.syncFromGlobal()
    },

    onNext(e) {
      e.stopPropagation && e.stopPropagation()
      audio.next()
      this.syncFromGlobal()
    }
  }
})
