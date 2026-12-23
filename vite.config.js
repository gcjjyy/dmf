import { defineConfig } from 'vite'
export default defineConfig({
  plugins: [{
    name:'dmf-duels',
    async configureServer(server) {
      const {createDuelServer}=await import('./src/duel-server.js')
      const duel=createDuelServer()
      if(server.httpServer)duel.attach(server.httpServer)
      server.middlewares.use((req,res,next)=>{ if(!duel.handle(req,res))next() })
    },
  }],
  build: {
    rollupOptions: {
      input: ["index.html", "roster.html", "battle.html"],
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/build/')) return 'three'
        },
      },
    },
  },
})
