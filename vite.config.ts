import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './',
  publicDir: 'social',
  server: {
    fs: {
      deny: ['.env', '.env.*', '*.{crt,pem,key}', '**/.git/**', '**/.npmrc', '**/exports/**',
        '**/sticklab-{results,trace}-*.{json,csv}'],
    },
  },
  build: { assetsInlineLimit: 100_000, modulePreload: false },
})
