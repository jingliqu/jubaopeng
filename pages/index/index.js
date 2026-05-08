const app = getApp()
const { THEMES } = require('../../utils/themes')

const MAX_ITEMS = 22
const ITEM_POSITIONS = [
  // 第1排（贴底）
  {x: 4,  y: 2},  {x: 18, y: 1},  {x: 32, y: 3},  {x: 46, y: 1},  {x: 60, y: 3},  {x: 74, y: 2},  {x: 87, y: 1},
  // 第2排
  {x: 0,  y: 17}, {x: 13, y: 16}, {x: 27, y: 18}, {x: 41, y: 16}, {x: 55, y: 18}, {x: 69, y: 16}, {x: 83, y: 17},
  // 第3排
  {x: 6,  y: 33}, {x: 20, y: 32}, {x: 35, y: 34}, {x: 50, y: 32}, {x: 65, y: 34}, {x: 79, y: 32},
  // 第4排
  {x: 14, y: 49}, {x: 44, y: 48},
]

Page({
  data: {
    monthlySalary: 0,
    workStartTime: '09:00',
    workEndTime: '18:00',
    currentTheme: 0,
    theme: THEMES[0],

    currentTime: '00:00:00',
    isWeekday: true,
    isWorking: false,
    displayAmount: '0.00',   // 顶部：今日待赚（剩余可赚，递减）
    earnedDisplay: '0.00',   // 容器内：今日已赚（从0开始，递增）

    moneyItems: [],
    newItemId: -1,

    fallingItems: [],        // 点击洒落的粒子
    fallingIdCounter: 0,

    containerTapping: false,
    bgElements: [],

    showSetup: false,
    setupSalary: '',
    setupStartTime: '09:00',
    setupEndTime: '18:00',
    setupPreview: '',
  },

  _timer: null,
  _hourlyRate: 0,
  _dailyMax: 0,
  _prevItemCount: 0,
  _itemIdCounter: 0,

  onLoad() {
    this._generateBg()
    this._loadSettings()
    if (!wx.getStorageSync('monthlySalary')) {
      this.setData({ showSetup: true })
    }
    this._startTimer()
  },

  onShow() {
    if (!this.data.showSetup) this._loadSettings()
  },

  onUnload() {
    if (this._timer) clearInterval(this._timer)
  },

  _generateBg() {
    const els = []
    for (let i = 0; i < 35; i++) {
      els.push({
        id: i,
        x: Math.random() * 100,
        y: Math.random() * 100,
        size: 1 + Math.random() * 3,
        delay: (Math.random() * 5).toFixed(2),
        dur: (2 + Math.random() * 3).toFixed(2),
      })
    }
    this.setData({ bgElements: els })
  },

  _getWorkingDaysInMonth(year, month) {
    let count = 0
    const days = new Date(year, month + 1, 0).getDate()
    for (let d = 1; d <= days; d++) {
      const w = new Date(year, month, d).getDay()
      if (w !== 0 && w !== 6) count++
    }
    return count
  },

  _calcHourlyRate(salary, start, end) {
    if (!salary || salary <= 0) return 0
    const now = new Date()
    const workingDays = this._getWorkingDaysInMonth(now.getFullYear(), now.getMonth())
    const [sH, sM] = start.split(':').map(Number)
    const [eH, eM] = end.split(':').map(Number)
    const hoursPerDay = ((eH * 60 + eM) - (sH * 60 + sM)) / 60
    if (workingDays <= 0 || hoursPerDay <= 0) return 0
    return salary / workingDays / hoursPerDay
  },

  _loadSettings() {
    const salary  = parseFloat(wx.getStorageSync('monthlySalary') || 0)
    const start   = wx.getStorageSync('workStartTime') || '09:00'
    const end     = wx.getStorageSync('workEndTime')   || '18:00'
    const themeId = parseInt(wx.getStorageSync('currentTheme') || 0)
    const theme   = THEMES[themeId] || THEMES[0]

    this._hourlyRate = this._calcHourlyRate(salary, start, end)
    const [sH, sM]  = start.split(':').map(Number)
    const [eH, eM]  = end.split(':').map(Number)
    this._dailyMax  = this._hourlyRate * Math.max(((eH * 60 + eM) - (sH * 60 + sM)) / 60, 0)

    this._prevItemCount = 0
    this._itemIdCounter = 0

    this.setData({
      monthlySalary: salary,
      workStartTime: start,
      workEndTime: end,
      currentTheme: themeId,
      theme,
      moneyItems: [],
    })

    wx.setNavigationBarColor({
      frontColor: theme.navFront,
      backgroundColor: theme.bgColor,
      animation: { duration: 300, timingFunc: 'easeIn' },
    })
  },

  _startTimer() {
    this._tick()
    this._timer = setInterval(() => this._tick(), 200)
  },

  _tick() {
    const now = new Date()
    const currentTime = [now.getHours(), now.getMinutes(), now.getSeconds()]
      .map(v => String(v).padStart(2, '0')).join(':')

    const dow       = now.getDay()
    const isWeekday = dow >= 1 && dow <= 5

    const { workStartTime, workEndTime } = this.data
    const nowSec   = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds()
    const [sH, sM] = workStartTime.split(':').map(Number)
    const [eH, eM] = workEndTime.split(':').map(Number)
    const startSec = sH * 3600 + sM * 60
    const endSec   = eH * 3600 + eM * 60
    const isWorking = isWeekday && nowSec >= startSec && nowSec < endSec

    // 已赚（容器内，从0增长）
    let earned = 0
    if (isWeekday && nowSec >= startSec && this._hourlyRate > 0) {
      const workedSec = Math.min(nowSec, endSec) - startSec
      if (workedSec > 0) earned = (workedSec / 3600) * this._hourlyRate
    }

    // 待赚（顶部，递减至0）
    let remaining = 0
    if (isWeekday && this._hourlyRate > 0 && nowSec < endSec) {
      const fromSec = Math.max(nowSec, startSec)
      const leftSec = endSec - fromSec
      if (leftSec > 0) remaining = (leftSec / 3600) * this._hourlyRate
    }

    // 元宝堆积数量（基于已赚）
    const threshold = this._dailyMax > 0 ? this._dailyMax / MAX_ITEMS : 1
    const newCount  = Math.min(MAX_ITEMS, Math.floor(earned / threshold))
    const updates   = {
      currentTime, isWeekday, isWorking,
      displayAmount: remaining.toFixed(2),
      earnedDisplay: earned.toFixed(2),
    }

    if (newCount > this._prevItemCount) {
      const items = [...this.data.moneyItems]
      let lastId  = -1
      for (let i = this._prevItemCount; i < newCount; i++) {
        const pos = ITEM_POSITIONS[i] || { x: 10 + Math.random() * 80, y: 5 + Math.random() * 40 }
        const id  = this._itemIdCounter++
        items.push({ id, x: pos.x, y: pos.y, isNew: true })
        lastId = id
      }
      this._prevItemCount    = newCount
      updates.moneyItems     = items
      updates.newItemId      = lastId
      setTimeout(() => {
        this.setData({
          moneyItems: this.data.moneyItems.map(it => ({ ...it, isNew: false })),
          newItemId: -1,
        })
      }, 700)
    } else if (newCount < this._prevItemCount) {
      this._prevItemCount  = newCount
      updates.moneyItems   = this.data.moneyItems.slice(0, newCount)
    }

    this.setData(updates)
  },

  onContainerTap() {
    // 触觉反馈
    wx.vibrateShort({ type: 'light' })

    // 容器弹跳动效
    this.setData({ containerTapping: true })
    setTimeout(() => this.setData({ containerTapping: false }), 600)

    // 生成洒落粒子
    const count  = 10 + Math.floor(Math.random() * 6)
    const baseId = this.data.fallingIdCounter
    const items  = []
    for (let i = 0; i < count; i++) {
      items.push({
        id:       baseId + i,
        x:        5 + Math.random() * 90,
        duration: (0.6 + Math.random() * 0.8).toFixed(2),
        delay:    (Math.random() * 0.45).toFixed(2),
      })
    }

    this.setData({
      fallingItems:     [...this.data.fallingItems, ...items],
      fallingIdCounter: baseId + count,
    })

    const newIds = new Set(items.map(c => c.id))
    setTimeout(() => {
      this.setData({
        fallingItems: this.data.fallingItems.filter(c => !newIds.has(c.id)),
      })
    }, 2200)
  },

  goToSettings() {
    wx.navigateTo({ url: '/pages/settings/settings' })
  },

  // ─── 首次启动 ─────────────────────────────────────────────────────
  onSetupSalaryInput(e) {
    this.setData({ setupSalary: e.detail.value })
    this._updateSetupPreview(e.detail.value, this.data.setupStartTime, this.data.setupEndTime)
  },
  onSetupStartChange(e) {
    this.setData({ setupStartTime: e.detail.value })
    this._updateSetupPreview(this.data.setupSalary, e.detail.value, this.data.setupEndTime)
  },
  onSetupEndChange(e) {
    this.setData({ setupEndTime: e.detail.value })
    this._updateSetupPreview(this.data.setupSalary, this.data.setupStartTime, e.detail.value)
  },

  _updateSetupPreview(salary, start, end) {
    const s = parseFloat(salary)
    if (!s || s <= 0) { this.setData({ setupPreview: '' }); return }
    const now  = new Date()
    const days = this._getWorkingDaysInMonth(now.getFullYear(), now.getMonth())
    const [sH, sM] = start.split(':').map(Number)
    const [eH, eM] = end.split(':').map(Number)
    const h = ((eH * 60 + eM) - (sH * 60 + sM)) / 60
    if (h <= 0) { this.setData({ setupPreview: '' }); return }
    this.setData({
      setupPreview: `当月工作日 ${days} 天 · 日薪 ¥${(s / days).toFixed(2)} · 时薪 ¥${(s / days / h).toFixed(2)}`,
    })
  },

  confirmSetup() {
    const { setupSalary, setupStartTime, setupEndTime } = this.data
    const salary = parseFloat(setupSalary)
    if (!salary || salary <= 0) {
      wx.showToast({ title: '请输入有效月薪', icon: 'none' }); return
    }
    const [sH, sM] = setupStartTime.split(':').map(Number)
    const [eH, eM] = setupEndTime.split(':').map(Number)
    if (eH * 60 + eM <= sH * 60 + sM) {
      wx.showToast({ title: '下班时间须晚于上班时间', icon: 'none' }); return
    }
    wx.setStorageSync('monthlySalary', salary)
    wx.setStorageSync('workStartTime', setupStartTime)
    wx.setStorageSync('workEndTime', setupEndTime)
    this.setData({ showSetup: false })
    this._loadSettings()
  },
})
