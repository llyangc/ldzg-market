const userUtil = require('../../utils/user')

Page({
  data: {
    submitting: false,
    isLoggedIn: false,
    userInfo: null
  },

  onShow() {
    const loggedIn = userUtil.isLoggedIn()
    this.setData({
      isLoggedIn: loggedIn,
      userInfo: loggedIn ? userUtil.getUserInfo() : null
    })
  },

  onWxAuthorize() {
    if (this.data.submitting) return
    this.setData({ submitting: true })
    userUtil.authorizeWeChatLogin()
      .then(() => {
        wx.showToast({ title: '登录成功', icon: 'success' })
        setTimeout(() => wx.navigateBack(), 500)
      })
      .catch(err => {
        console.warn('wechat authorize fail', err)
        const msg = (err && err.errMsg && err.errMsg.includes('deny'))
          ? '你已取消授权'
          : '授权失败，请重试'
        wx.showToast({ title: msg, icon: 'none' })
      })
      .finally(() => {
        this.setData({ submitting: false })
      })
  },

  onLogout() {
    userUtil.logout()
    this.setData({ isLoggedIn: false, userInfo: null })
    wx.showToast({ title: '已退出', icon: 'none' })
  }
})
