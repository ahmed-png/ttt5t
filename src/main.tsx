import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import Demo from './demo/Demo.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {import.meta.env.VITE_DEMO_MODE === 'true' ? <Demo /> : <App />}
  </StrictMode>,
)
