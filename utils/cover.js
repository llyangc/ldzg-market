function resolveCover(url, songId) {
  try {
    const mediaCache = require('./media-cache.js')
    return mediaCache.resolveSongCover(url, songId)
  } catch (e) {
    if (url && /^https?:\/\//.test(url)) return String(url).replace(/^http:\/\//, 'https://')
    return ''
  }
}

module.exports = {
  resolveCover
}
