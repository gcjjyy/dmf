// One move of a fighter as a sheet of images, with everything the stage draws.
//
// node tools/sheet.mjs <fighter 1-12> <move>[,<move>...] [--out=folder] [options]
//
// --force=0|1|2     light, medium or heavy button
// --foe=6           the opponent, --gap=1.25 metres between the two
// --seat=1          from the right side
// --guard           the opponent guards, with --crouch he does so ducking,
//                   --crouch alone makes him sit in the way
// --air             out of a jump, --air=20 that many ticks after take-off
// --follow=cross@20,front@44   more buttons, so many ticks into the move
// --strike=hook@5   buttons of the opponent, for moves that answer a blow
// --hold=30         the button is kept down
// --hp=1            the opponent's health
// --every=3         ticks between two images, --from=1 --to=90 the first and last
// --at=1,9,14       only these ticks
// --columns=5 --cell=480x270   how the sheet is laid out
//
// Parts of a move are reached through the move they belong to.
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const words=process.argv.slice(2),options={}
const [id,moves]=words.filter(word=>!word.startsWith('--'))
for(const word of words.filter(word=>word.startsWith('--'))){
  const [key,value]=word.slice(2).split('=')
  options[key]=value===undefined?true:key==='cell'?value.split('x').map(Number):/^-?[\d.]+$/.test(value)&&key!=='at'?Number(value):value
}
if(!id||!moves){console.error('node tools/sheet.mjs <fighter> <move>[,<move>...] [options]');process.exit(2)}
const folder=resolve(options.out||'.')
await mkdir(folder,{recursive:true})
const vite=await createServer({root:join(import.meta.dirname,'..'),configFile:false,logLevel:'error',
  define:{__DMF_VERSION__:'"sheet"'},optimizeDeps:{entries:['tools/sheet.html']},server:{host:'127.0.0.1',port:19000+Math.floor(Math.random()*900),hmr:false}})
await vite.listen()
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--disable-webgl','--disable-gpu']})
let failed=false
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  const broken=new Promise((_,fail)=>page.on('pageerror',e=>{failed=true;console.error('page:',e.stack||e.message);fail(e)}))
  broken.catch(()=>{})
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.error('console:',m.text())})
  await page.goto(vite.resolvedUrls.local[0]+'tools/sheet.html')
  await Promise.race([broken,page.waitForFunction(()=>window.ready,null,{timeout:40000})])
  for(const move of moves.split(',')){
    try{
      const {url,log,ticks,cells}=await page.evaluate(job=>window.sheet(job),{...options,id:Number(id),move})
      const file=join(folder,[id,move,options.force!==undefined?'f'+options.force:'',options.tag||''].filter(Boolean).join('-')+'.png')
      await writeFile(file,Buffer.from(url.split(',')[1],'base64'))
      console.log(file+'  '+cells+' images, '+ticks+' ticks')
      for(const line of log)console.log('  '+line)
    }catch(error){failed=true;console.error(move+': '+error.message)}
  }
}finally{
  await browser.close()
  await vite.close()
}
process.exit(failed?1:0)
