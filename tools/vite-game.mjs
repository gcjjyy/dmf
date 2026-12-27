// The game server inside Vite: accounts, lobby and matches answer on the same
// addresses as in server.mjs. vite.config.js and the browser tests use it.
import {join} from 'node:path'
import {precompress} from './compression.mjs'
import {version} from './version.mjs'

// `options` go to createGameServer(), for example an empty database in a test.
export function gamePlugin(options){
  const current=version()
  return {
    name:'dmf-game',
    // The page says with which rules it was built. server.mjs reads the same
    // value from the file.
    config:()=>({define:{__DMF_VERSION__:JSON.stringify(current)}}),
    writeBundle({dir},bundle){precompress(dir,bundle)},
    generateBundle(){
      this.emitFile({type:'asset',fileName:'version.txt',source:current})
    },
    async configureServer(server){
      const [{createGameServer},{warm}]=await Promise.all([import('../src/game-server.js'),import('../src/combat.js')])
      warm()
      const game=createGameServer({
        database:process.env.DMF_DB||join(import.meta.dirname,'..','data','dev.db'),version:current,...options
      })
      if(server.httpServer)game.attach(server.httpServer)
      server.middlewares.use((req,res,next)=>{
        if(game.handle(req,res))return
        const [path]=req.url.split('?',1)
        if(path==='/battle.html')return res.writeHead(302,{Location:'/'+req.url.slice(path.length)}).end()
        next()
      })
    }
  }
}
