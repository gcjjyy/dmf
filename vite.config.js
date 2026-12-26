import { defineConfig } from 'vite'
import { gamePlugin } from './tools/vite-game.mjs'

export default defineConfig({
  plugins: [gamePlugin()],
  build: {
    rollupOptions: {
      input: ['index.html', 'lab.html', 'roster.html', 'ranking.html'],
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/build/')) return 'three'
        },
      },
    },
  },
})
