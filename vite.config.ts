import { defineConfig } from 'vite'
const api = 'http://127.0.0.1:4173'
export default defineConfig({
  server: { host: '127.0.0.1', proxy: { '/api': api, '/uploads': api } },
})
