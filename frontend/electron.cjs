const { app, BrowserWindow } = require('electron')
const { spawn, exec } = require('child_process')
const path = require('path')

let mainWindow

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: { nodeIntegration: false, contextIsolation: true }
  })

  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173')
  } else {
    mainWindow.loadFile(path.join(__dirname, 'dist/index.html'))
  }
}

app.whenReady().then(createWindow)

// Quand toutes les fenêtres sont fermées → tue le backend
app.on('window-all-closed', () => {
  // Tue le processus uvicorn sur le port 8000
  exec('for /f "tokens=5" %a in (\'netstat -aon ^| findstr :8000\') do taskkill /F /PID %a', 
    { shell: true },
    (err) => {
      if (err) console.error('Erreur arrêt backend:', err)
    }
  )
  app.quit()
})