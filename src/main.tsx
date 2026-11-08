import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { PhoneApp } from './phone/PhoneApp.tsx'

// Captains open the same address with ?join=CODE and get the phone controller instead of the host app.
const joinCode = new URLSearchParams(location.search).get('join')

createRoot(document.getElementById('root')!).render(
  <StrictMode>{joinCode !== null ? <PhoneApp initialCode={joinCode.toUpperCase()} /> : <App />}</StrictMode>,
)
