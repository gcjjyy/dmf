// Compress the big, hashed assets once at build time. A partial copy of dist
// or an older build still works. Never send a stale cache entry for new bytes.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {brotliCompressSync,brotliDecompressSync,constants,gzipSync,gunzipSync} from 'node:zlib'

const formats=[
  {name:'br',pack:body=>brotliCompressSync(body,{params:{[constants.BROTLI_PARAM_QUALITY]:9}}),unpack:brotliDecompressSync},
  {name:'gzip',pack:body=>gzipSync(body,{level:9}),unpack:gunzipSync}
]
const cache=(path,body)=>body.length>=16384&&/^assets\/[^/]+\.(js|css)$/.test(path)
  ?'.packed/'+path.slice(7):null

// Vite still edits CSS and preload links during generateBundle.
export function precompress(root,bundle){
  mkdirSync(join(root,'.packed'),{recursive:true})
  for(const path of Object.keys(bundle)){
    if(!/\.(js|css)$/.test(path))continue
    const body=readFileSync(join(root,path))
    const key=cache(path,body)
    if(key)for(const {name,pack} of formats)writeFileSync(join(root,key+'.'+name),pack(body))
  }
}

export function compressed(root,path,body){
  const key=cache(path,body)
  return formats.map(({name,pack,unpack})=>{
    if(key)try{
      const bytes=readFileSync(join(root,key+'.'+name))
      if(unpack(bytes,{maxOutputLength:body.length}).equals(body))return {name,body:bytes}
    }catch{/* Missing or damaged cache. */}
    return {name,body:pack(body)}
  })
}
