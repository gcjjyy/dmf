// A development server with the real pages and an empty database, for the
// browser tests. They test this one unless they are given an address.
import {availableParallelism,loadavg} from 'node:os'
import {join} from 'node:path'
import {createServer} from 'vite'
import {gamePlugin} from '../tools/vite-game.mjs'

// A computer that is busy with other things needs longer for the same. The limits
// after which a browser test gives up stretch with it.
export const patience=Math.max(1,loadavg()[0]/availableParallelism())

export async function host(options){
  const vite=await createServer({
    root:join(import.meta.dirname,'..'),configFile:false,logLevel:'error',
    server:{host:'127.0.0.1',port:18900,hmr:false},plugins:[gamePlugin({database:':memory:',...options})]
  })
  await vite.listen()
  return {url:vite.resolvedUrls.local[0],close:()=>vite.close()}
}
