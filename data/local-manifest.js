/**
 * 歌曲与歌单配置：通过各平台分享链接，由 BugPk-API 解析元数据与音频直链
 * 文档: https://api.bugpk.com
 */
module.exports = {
  songs: [
    { id: 'song1', shareUrl: 'https://music.163.com/song?id=186016' },
    { id: 'song2', shareUrl: 'https://music.163.com/song?id=210049' },
    { id: 'song3', shareUrl: 'https://music.163.com/song?id=185809' },
    { id: 'song4', shareUrl: 'https://music.163.com/song?id=190137' },
    { id: 'song5', shareUrl: 'https://music.163.com/song?id=259138' },
    { id: 'song6', shareUrl: 'https://music.163.com/song?id=185424' },
    { id: 'song7', shareUrl: 'https://music.163.com/song?id=108914' },
    { id: 'song8', shareUrl: 'https://music.163.com/song?id=569213220' },
    { id: 'song9', shareUrl: 'https://music.163.com/song?id=32507038' },
    { id: 'song10', shareUrl: 'https://music.163.com/song?id=65528' },
    { id: 'song11', shareUrl: 'https://music.163.com/song?id=1407551413' }
  ],
  playlists: [
    {
      id: 'pl1',
      name: '华语经典精选',
      playCount: 128600,
      description: '经典华语流行金曲合集',
      creator: {
        nickname: '微音乐官方',
        avatarUrl: '/assets/icons/default-avatar.png'
      },
      songIds: ['song1', 'song2', 'song3', 'song4', 'song7', 'song10']
    },
    {
      id: 'pl2',
      name: '周杰伦作品集',
      playCount: 256800,
      description: '周杰伦热门歌曲',
      creator: {
        nickname: '微音乐官方',
        avatarUrl: '/assets/icons/default-avatar.png'
      },
      songIds: ['song1', 'song2', 'song5', 'song6', 'song9']
    },
    {
      id: 'pl3',
      name: '轻松治愈系',
      playCount: 89300,
      description: '适合放松时的轻音乐',
      creator: {
        nickname: '音乐小编',
        avatarUrl: '/assets/icons/default-avatar.png'
      },
      songIds: ['song3', 'song4', 'song6', 'song11']
    },
    {
      id: 'pl4',
      name: '每日推荐',
      playCount: 512000,
      description: '根据你的口味推荐',
      creator: {
        nickname: '微音乐官方',
        avatarUrl: '/assets/icons/default-avatar.png'
      },
      songIds: ['song2', 'song3', 'song5', 'song1', 'song6', 'song8', 'song9']
    },
    {
      id: 'pl5',
      name: '热歌排行榜',
      playCount: 980000,
      description: '当前最热歌曲',
      creator: {
        nickname: '微音乐官方',
        avatarUrl: '/assets/icons/default-avatar.png'
      },
      songIds: ['song4', 'song5', 'song2', 'song1', 'song3', 'song6', 'song7', 'song8', 'song10', 'song11']
    },
    {
      id: 'pl6',
      name: '我的收藏',
      playCount: 0,
      description: '收藏的歌曲',
      creator: {
        nickname: '我',
        avatarUrl: '/assets/icons/default-avatar.png'
      },
      songIds: ['song1', 'song5', 'song8'],
      isFavorite: true
    },
    {
      id: 'pl7',
      name: '多元华语',
      playCount: 156200,
      description: '林俊杰、毛不易、薛之谦、陈奕迅、李荣浩',
      creator: {
        nickname: '微音乐官方',
        avatarUrl: '/assets/icons/default-avatar.png'
      },
      songIds: ['song7', 'song8', 'song9', 'song10', 'song11']
    }
  ],
  banners: [
    { id: 'banner1', title: '每日推荐' },
    { id: 'banner2', title: '热门歌单' },
    { id: 'banner3', title: '在线畅听' }
  ]
}
