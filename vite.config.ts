import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { roomsPlugin } from './server/rooms.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), roomsPlugin()],
  // Listen on the local network so captains' phones can open the join page.
  server: { host: true },
  preview: { host: true },
})
