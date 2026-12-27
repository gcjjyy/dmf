// Check the actual release on a private port, without touching any live data.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {readdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createInterface} from 'node:readline'
import {brotliDecompressSync,gunzipSync} from 'node:zlib'
import {version} from '../tools/version.mjs'

const dist=join(import.meta.dirname,'../dist')
const files=readdirSync(join(dist,'assets')).filter(name=>!name.startsWith('.')&&/\.(js|css)$/.test(name))
const release=version()
assert.equal(readFileSync(join(dist,'version.txt'),'utf8'),release,'Rebuild before deploying')
assert.ok(files.length>0)
const started=performance.now()
const server=spawn(process.execPath,[join(import.meta.dirname,'../server.mjs')],{
  env:{...process.env,DMF_DB:':memory:',HOST:'127.0.0.1',PORT:'0'},stdio:['ignore','pipe','inherit']
})
const exit=once(server,'exit')
const timeout=setTimeout(()=>server.kill(),30000)
try{
  const lines=createInterface({input:server.stdout})
  const [line]=await Promise.race([once(lines,'line'),exit])
  const port=/Serving DMF on 127\.0\.0\.1 (\d+)/.exec(line)?.[1]
  assert.ok(port,'Server did not start')
  console.log('Ready in',Math.round(performance.now()-started),'ms')
  const get=(path,encoding='identity')=>fetch('http://127.0.0.1:'+port+path,{headers:{'accept-encoding':encoding}})
  for(const page of ['index.html','ranking.html','roster.html','lab.html','version.txt']){
    const response=await get(page==='index.html'?'/':'/'+page)
    assert.equal(response.status,200,page)
    assert.equal(await response.text(),readFileSync(join(dist,page),'utf8'))
  }
  for(const name of files){
    const original=readFileSync(join(dist,'assets',name))
    for(const [encoding,decode] of [['br',brotliDecompressSync],['gzip',gunzipSync]]){
      const response=await get('/assets/'+name,encoding)
      assert.equal(response.headers.get('content-encoding'),encoding)
      assert.ok(original.equals(Buffer.from(await response.arrayBuffer())),name)
      if(original.length<16384)continue
      const packed='.packed/'+name+'.'+encoding
      assert.ok(decode(readFileSync(join(dist,packed))).equals(original),packed)
      assert.equal((await get('/'+packed)).status,404)
    }
  }
  console.log('Release',release,'OK,',files.length,'scripts and styles in Brotli and gzip')
}finally{
  clearTimeout(timeout)
  server.kill()
  await exit
}
