import '@testing-library/jest-dom'

// Mock electron API
const mockElectronAPI = {
  createHost: jest.fn(),
  updateHost: jest.fn(),
  deleteHost: jest.fn(),
  listHosts: jest.fn(),
  getHost: jest.fn(),
  createConnection: jest.fn(),
  connect: jest.fn(),
  disconnect: jest.fn(),
  listConnections: jest.fn(),
  getConnection: jest.fn(),
  writeToTerminal: jest.fn(),
  resizeTerminal: jest.fn(),
  getConfig: jest.fn(),
  updateConfig: jest.fn(),
  onConnectionStatus: jest.fn(() => jest.fn()),
  onTerminalData: jest.fn(() => jest.fn()),
  onTerminalReady: jest.fn(() => jest.fn())
}

// Mock window.electronAPI
Object.defineProperty(window, 'electronAPI', {
  value: mockElectronAPI,
  writable: true
})

// Mock ResizeObserver
global.ResizeObserver = jest.fn().mockImplementation(() => ({
  observe: jest.fn(),
  unobserve: jest.fn(),
  disconnect: jest.fn()
}))

// Mock clipboard API
Object.assign(navigator, {
  clipboard: {
    writeText: jest.fn(),
    readText: jest.fn()
  }
})