import { defineConfig } from 'vite'
import { gamePlugin } from './tools/vite-game.mjs'

export default defineConfig({
  plugins: [gamePlugin()],
  build: {
    rollupOptions: {
      input: ['index.html', 'lab.html', 'roster.html', 'ranking.html'],
      output: {
        onlyExplicitManualChunks: true,
        manualChunks(id) {
          if (id.includes('/node_modules/three/build/')) return 'three'
          if (id.includes('/node_modules/lucide/')) return 'lucide'
          if (id.includes('/src/novel-')) return 'novels'
          if (id.includes('/src/story-cast.js')) return 'portraits'
          // Cache the fighters' effects separately from the lobby and menus.
          const show = /\/src\/kits\/(\d+)-[^/]+-show\.js$/.exec(id)
          if (show) return Number(show[1]) <= 6 ? 'effects-a' : 'effects-b'
        },
      },
    },
  },
})
