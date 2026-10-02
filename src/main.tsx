import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { initTheme } from './lib/theme'
import { initPerformanceMode } from './lib/performance'
import { ensureAuth } from './lib/supabase'
import { SyncWorker } from './sync/SyncWorker'
import { initCapacitorShell } from './lib/capacitor'

initTheme()
initPerformanceMode()
initCapacitorShell()

ensureAuth().then(() => {
  SyncWorker.startSyncListeners()
  SyncWorker.flush()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
