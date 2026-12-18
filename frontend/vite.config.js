import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base needs to be '/static/' only for production builds (so Django can
// serve the built assets from /static/), and '/' for the dev server
// (so npm run dev serves the app at the root, matching FRONTEND_BASE_URL).
//
// server.host: true makes Vite listen on 0.0.0.0 instead of only
// localhost, so other devices on the same network (e.g. a phone) can
// reach the dev server via your computer's LAN IP.
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'build' ? '/static/' : '/',
  server: {
    host: true,
  },
}))