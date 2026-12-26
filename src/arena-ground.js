// What feet and falling bodies do to the floor: soft shadows and dust.
import { clips, dash, hop, strikes, traits } from './arsenal.js'
import { skillOf } from './kits.js'
import { physique } from './physique.js'
import { arc, clamp, noise, out, picture, shard, smooth, tau } from './arena-paint.js'
import { groundY, horizonY } from './arena-roof.js'

const {cos,sin}=Math

let spot
function contact(c,x,y,w,h,strength){
  spot||=picture(96,96,p=>{
    const fade=p.createRadialGradient(48,48,0,48,48,48)
    fade.addColorStop(0,'#100f29');fade.addColorStop(.49,'#100f2987');fade.addColorStop(1,'#100f2900')
    p.fillStyle=fade;p.fillRect(0,0,96,96)
  })
  c.globalAlpha=Math.min(1,strength)
  c.drawImage(spot,x-w,y-h,w*2,h*2)
}
export function shadow(c,p,f,mid,unit){
  const s=unit*(f.move==='ko'||f.move==='down'?1.32:1)
  const altitude=Math.max(0,Math.min(p.leftFoot[1],p.rightFoot[1])+(f.lift||0)-.1)
  contact(c,(f.x-mid)*unit,groundY,s*.84,s*.126,Math.max(.16,.55-altitude*.79))
  for(const key of ['leftFoot','rightFoot']){
    const [x,y,z]=p[key],intensity=1.2-(y+(f.lift||0))*3.9
    if(intensity<=0)continue
    const near=1/(1-z*unit/(540*3.4))
    contact(c,unit*(f.x-mid+f.face*(x+.068))*near,horizonY+(groundY-horizonY)*near,unit*.29,unit*.052,intensity)
  }
  c.globalAlpha=1
}

// How a cloud behaves: ticks it lives, puffs, metres it spreads, size of the
// largest puff, metres it rises, and ticks within which it cannot be raised a
// second time.
const kinds={
  dash:[20,7,.62,.115,.10,12], back:[17,6,.46,.095,.07,12], leap:[17,5,.34,.085,.05,40], land:[19,6,.46,.105,.07,8],
  slide:[15,4,.26,.070,.05,3], lunge:[18,6,.42,.100,.07,40], thud:[27,8,.80,.150,.14,8]
}
const memory=70
// What is left of a slide after a tick, by the rules.
const grip=.77
const glide=(t,length)=>smooth(t/length)

// A dash may be cut short by a strike, a landing by the next jump. The dust
// they raised hangs on, so it is kept here. Each cloud is dated and placed by
// the state that raised it. A rewind to a tick before that drops it, and the
// same state raises the same cloud again, if it still comes to that.
export function ground(){
  let clouds=[],now=0
  // Raised anew at every image for a while, in case the first one was skipped.
  // The clock runs on while a blow freezes everybody, so the date is only
  // roughly the same each time.
  function raise(kind,seat,tick,x,dir,force=1,which=0){
    const apart=kinds[kind][5]
    if(clouds.some(d=>d.kind===kind&&d.seat===seat&&d.dir===dir&&d.which===which&&Math.abs(d.tick-tick)<apart))return
    clouds.push({kind,seat,tick,x,dir,force,which,seen:now})
    clouds.sort((a,b)=>a.tick-b.tick||a.kind.localeCompare(b.kind)||a.seat-b.seat||a.dir-b.dir)
  }
  function look(state){
    const {tick,fighters}=state
    now=tick
    clouds=clouds.filter(d=>tick>=d.seen&&tick-d.tick<memory)
    fighters.forEach((f,i)=>{
      const q=traits[f.id],t=f.frame-1,since=tick-t
      const heel=.22*physique(f.id).leg
      if(f.move==='dash'&&t<10)raise('dash',i,since,f.x-f.face*(dash.forward*q.dash*glide(t,13)+heel),-f.face)
      if(f.move==='back'&&t<10)raise('back',i,since,f.x+f.face*(dash.back*q.dash*glide(t,14)+heel),f.face)
      if(f.leap>=hop.first&&f.leap<hop.first+8){
        const x=f.x-f.dir*f.speed/60*(f.leap-hop.first)
        for(const s of [-1,1])raise('leap',i,tick-f.leap+hop.first,x+s*.10,s)
      }
      // Moves of his own that leave the floor push off as hard as a jump.
      const skill=skillOf(f),[up]=skill&&!skill.air&&skill.leap[0]||[]
      if(up&&f.frame>=up&&f.frame<up+7){
        const x=f.x-(f.drift||0)*(f.frame-up)
        for(const s of [-1,1])raise('leap',i,tick-Math.round(f.frame-up),x+s*.10,s)
      }
      // Whoever is driven back digs in his heels, a puff for every third tick of
      // the match. Its place and strength are those of that tick, or the puffs
      // would change after a rewind.
      if(Math.abs(f.push)>.03&&!f.lift&&!f.rise&&!state.stop){
        const dir=-Math.sign(f.push),ago=tick%3,then=f.push*grip**-ago
        raise('slide',i,tick-ago,f.x-(then-f.push)/(1-grip)-dir*heel*.8,dir,clamp(Math.abs(then)/.07,.7,1.5))
      }
      const steps=skill?skill.travel:strikes[f.move]&&!f.leap?[[1,clips[f.move].active[0],strikes[f.move].step*q.step]]:[]
      steps.forEach(([start,end,dx],n)=>{
        const u=f.frame-start,dir=-Math.sign(dx)*f.face
        if(Math.abs(dx)<.25||u<0||u>=10)return
        raise('lunge',i,tick-u,f.x-f.face*dx*glide(u,end-start)+dir*heel,dir,clamp(Math.abs(dx)/.6,.7,1.4),f.serial+n/8)
      })
    })
    for(const e of state.fx||[]){
      if(e.type==='land'&&!e.quiet)for(const s of [-1,1])raise('land',e.attacker,e.tick,e.x+s*.16,s)
      if(e.type==='thud'||e.type==='hit'&&e.move==='toss')for(const s of [-1,1])raise('thud',1-e.attacker,e.tick,e.x+s*.24,s,e.power===2?1.15:.85)
    }
  }
  function draw(c,tick,[pale,shade,gleam],behind){
    for(const d of clouds){
      const [life,count,spread,size,rise]=kinds[d.kind],age=tick-d.tick,u=(age+.7)/life
      if(u>=1)continue
      const seed=d.tick%89*3+d.dir
      // One rolling clump on the floor, faceted like everything else up here.
      // Its puffs shrink away one after the other instead of turning to glass.
      // The first half of them passes behind the feet, the tail in front.
      const puffs=(from,to,grow,dx,dy)=>{
        for(let i=from;i<to;i++){
          const k=i/(count-1),own=clamp(u*1.3-.3*k)
          const r=size*d.force*(1.05-.58*k)*(.75+.4*noise(seed+i))*out(u*3.2+.25)*(1-smooth((own-.34)/.66))
          if(r<=.004)continue
          const x=d.x+d.dir*spread*d.force*(k*.85+.15*noise(seed+i*5))*out(u*1.1)
          const y=r*.72+rise*d.force*noise(seed+i*9)*2*u+(from?-.045:.020),turn=noise(seed+i*3)*tau+u*d.dir*-1.2
          c.beginPath()
          for(let j=0;j<7;j++){
            const a=turn+j*tau/7,q=r*grow*(1+.06*noise(i*7+j))
            c.lineTo(x+dx*r+cos(a)*q,y+dy*r+sin(a)*q)
          }
          c.fill()
        }
      }
      const half=Math.ceil(count*.7),range=behind?[0,half]:[half,count]
      c.globalAlpha=.90-.5*u*u
      c.fillStyle=shade;puffs(...range,1,0,0)
      c.fillStyle=pale;puffs(...range,.80,-.07,.17)
      c.fillStyle=gleam;c.globalAlpha*=.55;puffs(...range,.46,-.20,.42)
      if(d.kind!=='thud')continue
      if(behind){
        if(d.dir<0)continue
        const r=.34+.70*d.force*out(u*1.4)
        c.globalAlpha=.7*(1-u)
        arc(c,gleam,d.x-.24,0,r,r*.176,.040*(1-u))
      }else{
        c.globalAlpha=1-u*u
        c.fillStyle=shade
        for(let i=0;i<4;i++){
          const x=d.x+d.dir*(.12+.62*noise(seed+i*4))*out(u),y=.62*d.force*noise(seed+i*2)*4*u*(1-u)
          shard(c,x,Math.max(0,y),i*2+age*.3,.050,.015)
        }
      }
    }
    c.globalAlpha=1
  }
  return {look,draw}
}
