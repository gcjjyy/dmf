// There is no e-mail address to recover an account with. The owner of the
// server sets a new password and passes it on: node tools/reset-password.mjs <아이디>
// It also ends the pause after too many wrong tries.
import { randomInt } from 'node:crypto'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { nameKey, seal } from '../src/accounts.js'
import { openStore } from '../src/store.js'

const database=process.env.DMF_DB||join(import.meta.dirname,'..','data','dmf.db')
function quit(message){
  console.error(message)
  process.exit(1)
}
const name=process.argv[2]
if(!name)quit('사용법: node tools/reset-password.mjs <아이디>')
if(!existsSync(database))quit('데이터베이스가 없습니다: '+database)
const store=openStore(database)
const found=store.account(nameKey(name))
if(!found)quit('찾을 수 없는 아이디입니다: '+name)
// Letters that look alike are left out, somebody has to type this.
const letters='abcdefghjkmnpqrstuvwxyz23456789'
const password=Array.from({length:12},()=>letters[randomInt(letters.length)]).join('')
store.setPassword(found.user.id,await seal(password))
store.close()
console.log(found.user.name+'의 새 비밀번호: '+password)
