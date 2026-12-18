function localReply(question, songs) {
  const text = (question || '').toLowerCase()
  const list = songs || []

  if (!text) {
    return '你好，我是微音乐 AI 助手。你可以问我推荐歌曲、歌手介绍或音乐知识。'
  }

  if (text.includes('推荐') || text.includes('心情') || text.includes('好听')) {
    const picks = list.slice(0, 3).map(s => `《${s.name}》-${s.artist}`).join('、')
    return picks
      ? `根据本地歌单，为你推荐：${picks}。可以在首页点击立即播放。`
      : '当前还没有本地歌曲，请先在 assets 目录添加音乐资源。'
  }

  if (text.includes('周杰伦') || text.includes('歌手') || text.includes('介绍')) {
    const jaySongs = list.filter(s => s.artist.includes('周杰伦'))
    if (jaySongs.length) {
      return `周杰伦是华语流行代表歌手之一。你的本地歌单中有：${jaySongs.map(s => `《${s.name}》`).join('、')}。`
    }
    return '可以在本地 songs.js 中配置歌手信息后，我再为你介绍。'
  }

  if (text.includes('歌词') || text.includes('写词')) {
    const sample = list[0]
    const theme = sample ? `以《${sample.name}》的意象` : '以城市夜晚'
    return `${theme}为灵感，可以这样写一段副歌：\n「街灯把影子拉很长 / 风经过耳畔像旧唱片 / 我在等一个晴天 / 把未说完的话唱完」\n你可以告诉我心情或主题，我再帮你续写。`
  }

  if (text.includes('找') && (text.includes('歌手') || text.includes('艺人'))) {
    const artists = [...new Set(list.map(s => s.artist).filter(Boolean))].slice(0, 5)
    return artists.length
      ? `曲库中可找到的歌手有：${artists.join('、')}。告诉我偏好风格，我可以帮你缩小范围。`
      : '请先加载歌曲数据，我再帮你找歌手。'
  }

  if (text.includes('背景')) {
    return '每首歌曲可在播放器页查看歌词；也可让我根据歌名帮你写创作背景或故事。'
  }

  if (text.includes('风格') || text.includes('流行') || text.includes('轻音乐')) {
    return `本地歌单共 ${list.length} 首，建议在首页「猜你喜欢」中按播放历史发现相似歌曲。`
  }

  const random = list[Math.floor(Math.random() * list.length)]
  return random
    ? `这是一个音乐相关问题。不如先听听《${random.name}》-${random.artist}，或许会有灵感。`
    : '我是本地 AI 助手（离线模式）。配置 DeepSeek API Key 后可获得更智能的回答。'
}

module.exports = {
  localReply
}
