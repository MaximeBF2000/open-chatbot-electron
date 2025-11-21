import { app, BrowserWindow, Menu } from 'electron'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { initDatabase, closeDatabase } from './database.js'
import { sttService } from './sttService.js'
import { registerAllHandlers } from './ipc/index.js'
import { searxngService } from './services/searxngService.js'

// ES module compatibility
const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// Keep a global reference of the window object
let mainWindow: BrowserWindow | null = null

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged

// Close database when app quits
app.on('will-quit', async () => {
  closeDatabase()
  await sttService.dispose()
  searxngService.stopMonitoring()
})

function createWindow() {
  // Determine preload path - use absolute path
  const preloadPath = join(__dirname, 'preload.js')

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    backgroundColor: '#ffffff',
    frame: true,
    webPreferences: {
      preload: preloadPath,
      nodeIntegration: false,
      contextIsolation: true,
      devTools: true // Enable DevTools but don't auto-open
    }
  })

  // Enable right-click context menu with Inspect Element
  mainWindow.webContents.on('context-menu', (_, props) => {
    const { x, y } = props

    Menu.buildFromTemplate([
      {
        label: 'Inspect Element',
        click: () => {
          mainWindow?.webContents.inspectElement(x, y)
        }
      }
    ]).popup({ window: mainWindow || undefined })
  })

  // Load the app
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
    // Don't auto-open DevTools - user can right-click to inspect
  } else {
    mainWindow.loadFile(join(__dirname, '../dist/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

// App lifecycle
app.whenReady().then(async () => {
  await initDatabase()
  registerAllHandlers()
  createWindow()

  // Initialize SearXNG service (non-blocking)
  // This will check for Docker and start SearXNG if available
  searxngService.initialize().catch(error => {
    console.error('Failed to initialize SearXNG:', error)
  })

  // Send status updates to renderer when status changes
  searxngService.onStatusChange(state => {
    const windows = BrowserWindow.getAllWindows()
    windows.forEach(window => {
      window.webContents.send('searxng:status-update', state)
    })
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
