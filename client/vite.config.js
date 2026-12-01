import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// /api ile başlayan istekler Express sunucusuna yönlendirilir.
// Böylece tarayıcı tek adresle (5173) konuşur; CORS sorunu çıkmaz.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
})
