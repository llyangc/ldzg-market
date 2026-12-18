const deepseek = require('../../utils/deepseek')
const storage = require('../../utils/storage')

const QUICK_PROMPTS = [
  '推荐一首适合现在听的歌',
  '帮我写一段歌词',
  '找一位华语歌手',
  '介绍周杰伦的代表作'
]

Component({
  data: {
    messages: [],
    inputValue: '',
    sending: false,
    quickPrompts: QUICK_PROMPTS,
    scrollIntoView: ''
  },

  lifetimes: {
    attached() {
      this.initMessages()
    }
  },

  methods: {
    initMessages() {
      const history = storage.getAiChatHistory()
      if (history.length) {
        this.setData({ messages: history })
        return
      }
      this.setData({
        messages: [{
          id: 'welcome',
          role: 'assistant',
          content: '你好，我是音乐助手。可以帮你推荐歌曲、写歌词灵感、查找歌手，也可以聊音乐知识。'
        }]
      })
    },

    onInput(e) {
      this.setData({ inputValue: e.detail.value })
    },

    onQuickTap(e) {
      this.setData({ inputValue: e.currentTarget.dataset.text })
      this.onSend()
    },

    onSend() {
      const content = (this.data.inputValue || '').trim()
      if (!content || this.data.sending) return

      const userMessage = {
        id: 'u_' + Date.now(),
        role: 'user',
        content
      }

      const messages = [...this.data.messages, userMessage]
      this.setData({
        messages,
        inputValue: '',
        sending: true,
        scrollIntoView: userMessage.id
      })

      const apiMessages = messages
        .filter(item => item.role === 'user' || item.role === 'assistant')
        .filter(item => item.id !== 'welcome')
        .map(item => ({ role: item.role, content: item.content }))

      deepseek.chat(apiMessages).then(reply => {
        const assistantMessage = {
          id: 'a_' + Date.now(),
          role: 'assistant',
          content: reply
        }
        const nextMessages = [...messages, assistantMessage]
        storage.saveAiChatHistory(nextMessages)
        this.setData({
          messages: nextMessages,
          sending: false,
          scrollIntoView: assistantMessage.id
        })
      }).catch(() => {
        this.setData({ sending: false })
        wx.showToast({ title: '回复失败', icon: 'none' })
      })
    }
  }
})
