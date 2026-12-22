import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { loadState } from './lib/state.ts'
import { loadKit } from './themes/kit.ts'

const { theme } = loadState({ getItem: key => localStorage.getItem(key) }, Date.now()).data
document.documentElement.dataset.theme = theme
const root = createRoot(document.getElementById('root')!)

// The saved theme's art is in place before the first paint.
void loadKit(theme).then(() => root.render(
  <StrictMode>
    <App />
  </StrictMode>,
), () => root.render(
  <main role="alert" style={{ display: 'grid', justifyItems: 'center', gap: 16, padding: '20vh 24px', textAlign: 'center' }}>
    <p>The page could not load. Check your connection, then reload.</p>
    <button type="button" style={{ minHeight: 44, padding: '0 24px' }} onClick={() => window.location.reload()}>Reload</button>
  </main>,
))
