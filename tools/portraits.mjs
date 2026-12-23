// Regenerate the selection grid from actual 3D assets. Works without WebGL.
import { mkdir, writeFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { roster } from '../src/roster.js'

const server=await createServer({server:{host:'127.0.0.1',port:5203,hmr:false},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--disable-webgl','--disable-gpu']})
try {
  await mkdir('src/portraits',{recursive:true})
  const page=await browser.newPage()
  await page.goto(server.resolvedUrls.local[0]+'src/motion.js')
  const shots=await page.evaluate(async rows=>{
    const T=await import('/node_modules/three/build/three.module.js')
    const {fighter}=await import('/src/fighter.js')
    const {pose}=await import('/src/motion.js')
    const {fallback}=await import('/src/fallback.js')
    const scene=new T.Scene(), rig=fighter(scene)
    const surface=document.createElement('canvas')
    const r=fallback(surface,true)
    r.setSize(840,360)
    const canvas=document.createElement('canvas')
    canvas.width=560
    canvas.height=240
    const ctx=canvas.getContext('2d')
    ctx.imageSmoothingQuality='high'
    const camera=new T.PerspectiveCamera(25,560/240,.035,30)
    return rows.map(({id})=>{
      rig(pose('idle',1,id),null,{character:id})
      const head=scene.getObjectByName('head')
      head.geometry.computeBoundingBox()
      const box=head.geometry.boundingBox
      // Include both the tallest detail and the shoulders, even on short fighters.
      const top=box.max.y, width=box.max.z-box.min.z
      const span=Math.max(.465,(top+.148)*1.08,width*.82)
      const at=head.position.clone().add(new T.Vector3(.015,top+.024-span/2,0))
      camera.position.copy(at).add(new T.Vector3(1,.06,.63).normalize().multiplyScalar(span*2.28))
      camera.lookAt(at)
      r.render(scene,camera)
      ctx.clearRect(0,0,canvas.width,canvas.height)
      ctx.drawImage(surface,0,0,canvas.width,canvas.height)
      return canvas.toDataURL('image/webp',.96).split(',')[1]
    })
  },roster)
  for(const [i,shot] of shots.entries()){
    await writeFile('src/portraits/'+(i+1)+'.webp',Buffer.from(shot,'base64'))
  }
  console.log('Rendered '+shots.length+' portraits')
}finally{
  await browser.close()
  await server.close()
}
