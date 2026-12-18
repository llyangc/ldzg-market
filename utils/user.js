const storage = require('./storage')

const DEFAULT_USER = {
  nickName: '微音乐用户',
  avatarUrl: '/assets/icons/default-avatar.png'
}

function getUserInfo() {
  return storage.getUserInfo()
}

function getDisplayUserInfo() {
  const user = getUserInfo()
  if (isLoggedIn()) {
    return {
      nickName: user.nickName,
      avatarUrl: user.avatarUrl || DEFAULT_USER.avatarUrl
    }
  }
  return { ...DEFAULT_USER }
}

function setUserInfo(userInfo) {
  storage.setUserInfo({
    ...userInfo,
    loginTime: Date.now()
  })
}

function isLoggedIn() {
  const userInfo = getUserInfo()
  return !!(userInfo && userInfo.loginType === 'wechat' && userInfo.nickName)
}

/**
 * 微信一键授权登录（无需后端、无需手填昵称）
 * 须在用户点击事件的同步调用栈里触发 getUserProfile
 */
function authorizeWeChatLogin() {
  return new Promise((resolve, reject) => {
    wx.getUserProfile({
      desc: '用于展示个人中心头像与昵称',
      success(profileRes) {
        const info = profileRes.userInfo || {}
        wx.login({
          success(loginRes) {
            setUserInfo({
              nickName: info.nickName || DEFAULT_USER.nickName,
              avatarUrl: info.avatarUrl || DEFAULT_USER.avatarUrl,
              wxCode: loginRes.code || '',
              loginType: 'wechat'
            })
            resolve(getUserInfo())
          },
          fail(err) {
            reject(err || new Error('wx.login 失败'))
          }
        })
      },
      fail(err) {
        reject(err || new Error('用户拒绝授权'))
      }
    })
  })
}

function logout() {
  storage.clearUserInfo()
}

function getListenMinutes() {
  const stats = storage.getPlayStats()
  const totalPlays = Object.values(stats).reduce((sum, n) => sum + (Number(n) || 0), 0)
  return totalPlays * 3
}

function formatListenTime(minutes) {
  if (minutes >= 10000) return (minutes / 10000).toFixed(1).replace(/\.0$/, '') + '万'
  if (minutes >= 1000) return Math.round(minutes / 60) + 'h'
  return String(minutes || 0)
}

module.exports = {
  DEFAULT_USER,
  getUserInfo,
  getDisplayUserInfo,
  setUserInfo,
  isLoggedIn,
  authorizeWeChatLogin,
  logout,
  getListenMinutes,
  formatListenTime
}
