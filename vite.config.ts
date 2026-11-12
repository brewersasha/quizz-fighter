import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { roomsPlugin } from './server/rooms.ts'

// QUIZ_PASSWORD comes from .env.local (not committed). Without it the site is open.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), roomsPlugin({ password: env.QUIZ_PASSWORD })],
    // data/ holds the saved game plan; writing it must not reload the page.
    server: { host: true, watch: { ignored: ['**/data/**'] } },
    preview: { host: true },
  }
})
