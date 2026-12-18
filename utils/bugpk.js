const config = require('../config/bugpk.js')

function buildUrl(path, params) {
  const base = (config.baseUrl || '').replace(/\/$/, '')
  const p = path.startsWith('/') ? path : '/' + path
  let url = base + p
  if (params && Object.keys(params).length) {
    const qs = Object.keys(params)
      .filter(k => params[k] != null && params[k] !== '')
      .map(k => encodeURIComponent(k) + '=' + encodeURIComponent(String(params[k])))
      .join('&')
    if (qs) url += (url.indexOf('?') >= 0 ? '&' : '?') + qs
  }
  return url
}

function request(path, params) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: buildUrl(path, params),
      timeout: config.timeout || 20000,
      success(res) {
        const code = res.statusCode
        if (code >= 500 || code === 429) {
          reject(new Error('API 服务异常 (' + code + ')，请稍后重试'))
          return
        }
        if (code >= 400) {
          reject(new Error('API 请求失败 (' + code + ')'))
          return
        }
        const body = res.data
        if (typeof body === 'string') {
          if (body.trim().startsWith('<')) {
            reject(new Error('API 返回异常页面 (' + code + ')'))
            return
          }
          try {
            resolve(JSON.parse(body))
          } catch (e) {
            resolve(body)
          }
          return
        }
        resolve(body)
      },
      fail(err) {
        reject(err)
      }
    })
  })
}

function detectPlatform(url) {
  const u = (url || '').toLowerCase()
  if (u.includes('music.163.com') || u.includes('163cn.tv')) return 'netease'
  if (u.includes('y.qq.com') || u.includes('c.y.qq.com')) return 'qq'
  if (u.includes('kuwo.cn')) return 'kuwo'
  if (u.includes('qishui.douyin.com')) return 'qishui'
  return 'unknown'
}

function extractIdFromUrl(url, platform) {
  const u = url || ''
  if (platform === 'netease') {
    const m = u.match(/[?&]id=(\d+)/) || u.match(/song\/(\d+)/)
    return m ? m[1] : null
  }
  if (platform === 'qq') {
    const m = u.match(/songDetail\/([^/?&#]+)/) || u.match(/songmid=([^&]+)/)
    return m ? m[1] : null
  }
  if (platform === 'kuwo') {
    const m = u.match(/play_detail\/(\d+)/) || u.match(/[?&]rid=(\d+)/)
    return m ? m[1] : null
  }
  return null
}

function isValidAudioUrl(url) {
  if (!url || typeof url !== 'string') return false
  if (url.includes('版权') || url.includes('不存在')) return false
  return /^https?:\/\//.test(url)
}

function httpsCover(url) {
  if (!url) return ''
  return String(url).replace(/^http:\/\//, 'https://')
}

function parseDurationMinutes(str) {
  if (!str || typeof str !== 'string') return 0
  const parts = str.trim().split(':').map(Number)
  if (parts.length === 2 && parts.every(n => !isNaN(n))) {
    return parts[0] * 60 + parts[1]
  }
  if (parts.length === 3 && parts.every(n => !isNaN(n))) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2]
  }
  return 0
}

function parseDurationFromLrc(lrc) {
  if (!lrc) return 0
  const matches = lrc.match(/\[(\d{2}):(\d{2})(?:\.(\d+))?\]/g)
  if (!matches || !matches.length) return 0
  const last = matches[matches.length - 1]
  const m = last.match(/\[(\d{2}):(\d{2})(?:\.(\d+))?\]/)
  if (!m) return 0
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10) + 1
}

function normalizePayload(raw, meta) {
  const data = raw && raw.data ? raw.data : raw
  if (!data || typeof data !== 'object') {
    throw new Error((raw && raw.msg) || '解析失败')
  }

  const name = data.name || data.title || meta.name || '未知歌曲'
  const artist = data.author || data.artist || data.singername || data.artistsname || meta.artist || '未知歌手'
  const album = data.album || meta.album || ''
  const cover = httpsCover(data.cover || data.pic || data.albumpic || data.pic120 || meta.cover || '')
  const audioUrl = data.url || data.music_url || data.audio_url || ''
  const lyricLrc = data.lrc_data || data.lyrics_url || data.lyric || data.lrc || ''
  const platformId = data.song_id || data.mid || meta.platformId || ''
  let duration = meta.duration || parseDurationMinutes(data.songTimeMinutes) || parseDurationFromLrc(lyricLrc)

  return {
    id: meta.id || `${meta.platform || 'song'}_${platformId || Date.now()}`,
    shareUrl: meta.shareUrl || '',
    platform: meta.platform || 'unknown',
    platformId: String(platformId || ''),
    name,
    artist,
    album,
    cover,
    src: isValidAudioUrl(audioUrl) ? httpsCover(audioUrl) : '',
    lyric: '',
    lyricLrc: lyricLrc || '',
    duration,
    playable: isValidAudioUrl(audioUrl)
  }
}

async function resolveByShareUrl(shareUrl, meta) {
  const platform = detectPlatform(shareUrl)
  const baseMeta = { shareUrl, platform, ...(meta || {}) }

  if (platform === 'netease') {
    const id = extractIdFromUrl(shareUrl, 'netease') || baseMeta.platformId
    if (!id) throw new Error('无法识别网易云歌曲 id')
    const raw = await request('/api/music', { id, media: 'netease', type: 'song' })
    if (raw.code && raw.code !== 200 && !raw.name) {
      throw new Error(raw.msg || '网易云解析失败')
    }
    return normalizePayload(raw, { ...baseMeta, platformId: id })
  }

  if (platform === 'qq') {
    const raw = await request('/api/qqmusic', { url: shareUrl })
    if (raw.code !== 200) throw new Error(raw.msg || raw.text || 'QQ音乐解析失败')
    return normalizePayload(raw, baseMeta)
  }

  if (platform === 'kuwo') {
    const raw = await request('/api/kuwo', { url: shareUrl })
    if (raw.code !== 200) throw new Error(raw.msg || '酷我音乐解析失败')
    return normalizePayload(raw, baseMeta)
  }

  if (platform === 'qishui') {
    const raw = await request('/api/qsmusic', { url: shareUrl })
    if (raw.code !== 200) throw new Error(raw.msg || '汽水音乐解析失败')
    return normalizePayload(raw, baseMeta)
  }

  throw new Error('不支持的平台链接')
}

async function resolveByPlatformId(platform, platformId, meta) {
  if (platform === 'netease') {
    const raw = await request('/api/music', { id: platformId, media: 'netease', type: 'song' })
    return normalizePayload(raw, { platform, platformId, shareUrl: `https://music.163.com/song?id=${platformId}`, ...(meta || {}) })
  }
  if (platform === 'qq' || platform === 'tencent') {
    const shareUrl = `https://y.qq.com/n/ryqq/songDetail/${platformId}`
    const raw = await request('/api/music', { id: platformId, media: 'tencent', type: 'song' })
    if (raw.name || raw.url) {
      return normalizePayload(raw, { platform: 'qq', platformId, shareUrl, ...(meta || {}) })
    }
    return resolveByShareUrl(shareUrl, { platform: 'qq', platformId, ...(meta || {}) })
  }
  throw new Error('不支持的平台 id 解析')
}

async function searchSongs(keyword, count) {
  const limit = count || 15
  const raw = await request('/api/qqmusic', {
    type: 'search',
    name: keyword,
    count: limit,
    page: 1
  })
  if (raw.code !== 200) {
    throw new Error(raw.msg || raw.text || '搜索失败')
  }
  const list = raw.data || []
  const results = []
  for (let i = 0; i < list.length; i++) {
    const item = list[i]
    const mid = item.mid || item.song_id
    if (!mid) continue
    try {
      const song = await resolveByPlatformId('qq', mid, {
        id: `qq_${mid}`,
        name: item.name,
        artist: item.singername || item.author
      })
      results.push(song)
    } catch (e) {
      console.warn('search resolve fail', mid, e)
    }
  }
  return results
}

async function fetchRandomComment() {
  try {
    const raw = await request('/api/yiyan')
    const text = typeof raw === 'string'
      ? raw.split('/&/')[0]
      : (raw && raw.data) || (raw && raw.comment) || ''
    if (text && typeof text === 'string') return text.trim()
  } catch (e) {
    /* ignore */
  }
  return null
}

module.exports = {
  buildUrl,
  request,
  detectPlatform,
  extractIdFromUrl,
  isValidAudioUrl,
  normalizePayload,
  resolveByShareUrl,
  resolveByPlatformId,
  searchSongs,
  fetchRandomComment
}
