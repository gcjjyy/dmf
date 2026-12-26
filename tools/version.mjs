// Server and browser run the same rules. A page that was left open over a
// release still has the old ones, so both carry this fingerprint of the source
// and the lobby only lets matching pages in.
import {createHash} from 'node:crypto'
import {readdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'

const source=join(import.meta.dirname,'..','src')
export function version(){
  const hash=createHash('sha256')
  for(const name of readdirSync(source,{recursive:true}).map(name=>name.replaceAll('\\','/')).filter(name=>name.endsWith('.js')).sort())
    hash.update(name+'\n').update(readFileSync(join(source,name)))
  return hash.digest('base64url').slice(0,12)
}
