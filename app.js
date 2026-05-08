App({
  globalData: {
    monthlySalary: 0,
    workStartTime: '09:00',
    workEndTime: '18:00',
    currentTheme: 0,
  },
  onLaunch() {
    this.globalData.monthlySalary = parseFloat(wx.getStorageSync('monthlySalary') || 0)
    this.globalData.workStartTime = wx.getStorageSync('workStartTime') || '09:00'
    this.globalData.workEndTime = wx.getStorageSync('workEndTime') || '18:00'
    this.globalData.currentTheme = parseInt(wx.getStorageSync('currentTheme') || 0)
  }
})
