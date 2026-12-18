let deepseekConfig = null

try {
  deepseekConfig = require('../config/deepseek.js')
} catch (err) {
  deepseekConfig = require('../config/deepseek.example.js')
}

const fallback = require('./ai-fallback')

function buildContext(app) {
  const songs = app.globalData.songs || []
  const historyIds = require('./storage').getPlayHistory().slice(0, 5)
  const historyNames = historyIds
    .map(id => songs.find(s => s.id === id))
    .filter(Boolean)
    .map(s => `${s.name}-${s.artist}`)
    .join('、')

  const songList = songs.map(s => `${s.name}(${s.artist})`).join('、')
  return `你是微音乐小程序的音乐助手。可帮用户：1)推荐歌曲 2)写歌词片段或灵感 3)介绍/查找歌手。本地歌单：${songList || '暂无'}。最近播放：${historyNames || '暂无'}。推荐时优先引用已有歌曲；写歌词时用简洁中文、可分行；介绍歌手时结合曲库信息。`
}

function chat(messages) {
  const app = getApp()
  const context = buildContext(app)

  if (!deepseekConfig.API_KEY || deepseekConfig.API_KEY === 'your-deepseek-api-key') {
    const lastUser = [...messages].reverse().find(item => item.role === 'user')
    return Promise.resolve(fallback.localReply(lastUser ? lastUser.content : '', app.globalData.songs))
  }

  return new Promise((resolve, reject) => {
    wx.request({
      url: `${deepseekConfig.BASE_URL}/chat/completions`,
      method: 'POST',
      header: {
        Authorization: `Bearer ${deepseekConfig.API_KEY}`,
        'Content-Type': 'application/json'
      },
      data: {
        model: deepseekConfig.MODEL,
        messages: [
          { role: 'system', content: context },
          ...messages
        ]
      },
      success(res) {
        if (res.statusCode === 200 && res.data.choices && res.data.choices[0]) {
          resolve(res.data.choices[0].message.content)
          return
        }
        const lastUser = [...messages].reverse().find(item => item.role === 'user')
        resolve(fallback.localReply(lastUser ? lastUser.content : '', app.globalData.songs))
      },
      fail() {
        const lastUser = [...messages].reverse().find(item => item.role === 'user')
        resolve(fallback.localReply(lastUser ? lastUser.content : '', app.globalData.songs))
      }
    })
  })
}

module.exports = {
  chat,
  buildContext
}
