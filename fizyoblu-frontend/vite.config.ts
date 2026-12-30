import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  plugins: [
    react(),
    tailwindcss()
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5036',
        changeOrigin: true,
        secure: false
      },
      '/uploads': {
        target: 'http://localhost:5036',
        changeOrigin: true,
        secure: false
      }
    }
  }
})
