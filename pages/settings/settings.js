const app = getApp()
const { THEMES } = require('../../utils/themes')

Page({
  data: {
    monthlySalary: '',
    workStartTime: '09:00',
    workEndTime: '18:00',
    previewInfo: '',
    themes: THEMES,
    currentTheme: 0,
  },

  onLoad() {
    const salary     = wx.getStorageSync('monthlySalary') || ''
    const start      = wx.getStorageSync('workStartTime') || '09:00'
    const end        = wx.getStorageSync('workEndTime')   || '18:00'
    const themeId    = parseInt(wx.getStorageSync('currentTheme') || 0)
    this.setData({
      monthlySalary: salary ? String(salary) : '',
      workStartTime: start,
      workEndTime:   end,
      currentTheme:  themeId,
    })
    this._updatePreview()
  },

  onSalaryInput(e) {
    this.setData({ monthlySalary: e.detail.value })
    this._updatePreview()
  },
  onStartChange(e) {
    this.setData({ workStartTime: e.detail.value })
    this._updatePreview()
  },
  onEndChange(e) {
    this.setData({ workEndTime: e.detail.value })
    this._updatePreview()
  },

  _getWorkingDays(year, month) {
    let count = 0
    const days = new Date(year, month + 1, 0).getDate()
    for (let d = 1; d <= days; d++) {
      const w = new Date(year, month, d).getDay()
      if (w !== 0 && w !== 6) count++
    }
    return count
  },

  _updatePreview() {
    const { monthlySalary, workStartTime, workEndTime } = this.data
    const salary = parseFloat(monthlySalary)
    if (!salary || salary <= 0) { this.setData({ previewInfo: '' }); return }
    const now   = new Date()
    const days  = this._getWorkingDays(now.getFullYear(), now.getMonth())
    const [sH, sM] = workStartTime.split(':').map(Number)
    const [eH, eM] = workEndTime.split(':').map(Number)
    const hours = ((eH * 60 + eM) - (sH * 60 + sM)) / 60
    if (hours <= 0) { this.setData({ previewInfo: '' }); return }
    this.setData({
      previewInfo: `当月工作日 ${days} 天  ·  日薪 ¥${(salary / days).toFixed(2)}  ·  时薪 ¥${(salary / days / hours).toFixed(2)}`,
    })
  },

  selectTheme(e) {
    const id = parseInt(e.currentTarget.dataset.id)
    wx.setStorageSync('currentTheme', id)
    this.setData({ currentTheme: id })
  },

  save() {
    const { monthlySalary, workStartTime, workEndTime } = this.data
    const salary = parseFloat(monthlySalary)
    if (!salary || salary <= 0) {
      wx.showToast({ title: '请输入有效月薪', icon: 'none' }); return
    }
    const [sH, sM] = workStartTime.split(':').map(Number)
    const [eH, eM] = workEndTime.split(':').map(Number)
    if (eH * 60 + eM <= sH * 60 + sM) {
      wx.showToast({ title: '下班时间须晚于上班时间', icon: 'none' }); return
    }
    wx.setStorageSync('monthlySalary', salary)
    wx.setStorageSync('workStartTime', workStartTime)
    wx.setStorageSync('workEndTime', workEndTime)
    app.globalData.monthlySalary = salary
    app.globalData.workStartTime = workStartTime
    app.globalData.workEndTime   = workEndTime
    wx.showToast({ title: '保存成功', icon: 'success', duration: 1200 })
    setTimeout(() => wx.navigateBack(), 1300)
  },
})
