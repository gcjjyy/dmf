import assert from 'node:assert/strict'
import {hop,skills} from '../src/arsenal.js'
import {bits,createMatch,stepMatch} from '../src/combat.js'
import {cpuInput} from '../src/cpu.js'
import {curtain,unfold,watcher} from '../src/arena-time.js'
import {governor} from '../src/arena-quality.js'
import {center,framing,lookUp,pushIn,shake} from '../src/arena-camera.js'
import {brink,limit} from '../src/arena-roof.js'
import {breadth,horizon} from '../src/arena-sky.js'
import {place} from '../src/arena-impacts.js'
import {signatures} from '../src/arena-signatures.js'
import {physique} from '../src/physique.js'
import {animator} from '../src/arena-motion.js'
import {themeOf,themes} from '../src/arena-themes.js'

const ids=skills.map((_,id)=>id).slice(1)
const close=(a,b,text,by=1e-9)=>assert.ok(Math.abs(a-b)<=by,text+': '+a+' is not '+b)

// An image may only be skipped if nothing at all is different. Change every
// single value of real states and see whether the stage notices.
{
  const leaves=(v,path=[])=>v===null||typeof v!=='object'?[path]:Object.keys(v).flatMap(k=>leaves(v[k],[...path,k]))
  const s=createMatch(1,2)
  let checked=0
  for(let n=0;n<900;n++){
    stepMatch(s,[cpuInput(s,2,0),cpuInput(s,2,1)])
    if(n%90)continue
    for(const path of leaves(s)){
      const other=structuredClone(s),key=path.at(-1)
      const owner=path.slice(0,-1).reduce((o,k)=>o[k],other),v=owner[key]
      owner[key]=typeof v==='number'?v+1e-7:typeof v==='boolean'?!v:typeof v==='string'?v+' ':0
      const changed=watcher()
      assert.ok(changed(s))
      assert.ok(!changed(structuredClone(s)),'an equal state counts as a new one')
      assert.ok(changed(other),path.join('.')+' may change unseen')
      delete owner[key]
      assert.ok(changed(other),path.join('.')+' may disappear unseen')
      checked++
    }
  }
  assert.ok(checked>800,'only '+checked+' values looked at')
  // Values that a hash or a joined text would mix up.
  const changed=watcher()
  for(const state of [{a:1,b:12},{a:11,b:2},{a:'11',b:2},{a:[1,2],b:[]},{a:[1],b:[2]},{a:[1,[2]],b:[]},{a:null},{a:{}},{b:{}},{},{b:{}},{b:{},c:1},{b:{}},{a:{b:'c',d:'e'}},{a:'b',c:'d',e:{}}])
    assert.ok(changed(state),JSON.stringify(state)+' is taken for the one before')
}

// The slow motion of a KO: even steps on every tick, the truth on every third.
{
  let seen=0
  for(const [a,b] of [[1,4],[7,11],[12,2]]){
    const s=createMatch(a,b)
    while(s.phase!=='fight')stepMatch(s,[0,0])
    s.fighters[0].x=-.45;s.fighters[1].x=.45;s.fighters[1].hp=1
    let last,frames=0
    stepMatch(s,[bits.high,0])
    for(let n=0;n<240&&s.phase!=='intro';n++){
      stepMatch(s,[0,0])
      const before=structuredClone(s),shown=unfold(s)
      assert.deepEqual(s,before,'drawing changes the match')
      if(s.phase!=='round'||s.stop||!s.slow){assert.equal(shown,s);continue}
      const f=shown.fighters[1]
      if(s.slow%3===0)for(const key of ['x','lift','frame'])close(f[key],s.fighters[1][key],key)
      if(last&&f.move===last.move&&f.frame>=last.frame){
        close(f.frame-last.frame,1/3,'frame step',1e-6)
        assert.ok(Math.abs(f.lift-last.lift)<.05&&Math.abs(f.x-last.x)<.05,'the falling body leaps')
        frames++
      }
      last=f
    }
    assert.ok(frames>25,'slow motion of '+a+' against '+b+' has only '+frames+' even steps')
    seen++
  }
  assert.equal(seen,3)
}

// Rounds fade out and in within a quarter of a second each. A match that has
// been decided stays in the light.
{
  const s=createMatch(1,2)
  let last=curtain(s),dark=0
  assert.equal(last,1,'a match begins in the dark')
  while(s.phase!=='fight'){stepMatch(s,[0,0]);const now=curtain(s);assert.ok(Math.abs(now-last)<.07);last=now}
  assert.equal(last,0)
  for(let wins=0;wins<2;wins++){
    const {round}=s
    s.fighters[1].hp=0;s.fighters[0].x=-.4;s.fighters[1].x=.4;s.fighters[1].hp=1
    for(let n=0;n<900&&s.round===round&&s.phase!=='over';n++){
      stepMatch(s,[n===40||s.phase==='fight'&&n%60===41?bits.high:0,0])
      const now=curtain(s)
      assert.ok(Math.abs(now-last)<.07,'round '+round+' cuts from '+last+' to '+now)
      dark=Math.max(dark,now);last=now
    }
    if(s.phase==='over')break
    assert.ok(dark>.9,'the change of rounds is seen')
    while(s.phase!=='fight'){stepMatch(s,[0,0]);last=curtain(s)}
    dark=0
  }
  assert.equal(s.phase,'over')
  assert.equal(dark,0,'the winner stands in the dark')
}

// Sharpness follows the speed of the machine and comes to rest.
{
  // `fixed` seconds an image takes at any size, `fill` more at the full one.
  const run=(fixed,fill,hertz=60,seconds=60)=>{
    const g=governor(),levels=[];let t=0,changes=0,first=Infinity
    while(t<seconds){
      const work=fixed+fill*g.share**2,image=Math.ceil(work*hertz-1e-9)/hertz
      t+=image
      if(g.feed(image)){changes++;levels.push(g.share);first=Math.min(first,t)}
    }
    return {share:g.share,changes,first}
  }
  for(const hertz of [60,75,120,144,240])assert.equal(run(.002,.003,hertz).changes,0,'a fast card at '+hertz+' Hz is throttled')
  const chip=run(.004,.018)
  assert.ok(chip.share<1&&chip.share>=.64,'an old chip draws at '+chip.share)
  assert.ok(chip.changes<10,'an old chip changes '+chip.changes+' times a minute')
  assert.equal(run(.030,.001).share,1,'sharpness is given up in vain')
  assert.equal(run(.012,.060).share,.5,'a very slow machine is not relieved')
  // The slower the machine, the longer an image takes. It must not wait for that.
  for(const fill of [.020,.060,.120,.200]){
    const {first}=run(.012,fill)
    assert.ok(first<5.5,'the first relief comes after '+first.toFixed(1)+' s')
  }
}

// The camera.
{
  const stand=(a,b,gap,extra=[{},{}])=>({tick:9,phase:'fight',timer:0,stop:0,fx:[],fighters:[{id:a,x:-gap/2,face:1,leap:0,hp:9,...extra[0]},{id:b,x:gap/2,face:-1,leap:0,hp:9,...extra[1]}]})
  for(const aspect of [.46,.56,.73,1,1.5,1.78,2.2,3])for(const gap of [.6,2,4,6]){
    const s=stand(1,2,gap),height=framing(s,aspect)
    assert.ok(height*aspect>=gap+1.6,'somebody stands outside at '+aspect+' and '+gap+' m')
  }
  // A jump clears a whole fighter. The camera looks up first and backs away for
  // the rest, a little for most and never by more than a quarter.
  let mild=0
  for(const a of ids)for(const b of ids){
    const zoom=framing(stand(a,b,1.5,[{leap:hop.first+4},{}]),1.78)/framing(stand(a,b,1.5),1.78)
    assert.ok(zoom<1.25,a+' jumps and the picture shrinks by '+zoom)
    if(zoom<1.15)mild++
  }
  assert.ok(mild>=120,'only '+mild+' of 144 jumps are mild on the camera')
  assert.equal(lookUp(1.9,167),0,'the camera looks up at somebody who stands')
  // Never further than the wall and the room behind it.
  for(const x of [-5.1,-3,0,3,5.1]){
    const s=stand(1,2,.8);for(const f of s.fighters)f.x+=x
    const eye=Math.abs(center(s,1.78,3.5))
    assert.ok(eye<=Math.abs(x)&&eye+1.78*3.5/2<=limit+.52,'the camera looks past the wall at '+x)
    assert.equal(Math.abs(center(s,4,3.5)),0,'a wide picture has no need to move')
  }
  // On a phone held sideways the pad lies on both ends of the picture. Whoever is
  // cornered stands beside it and not behind it.
  for(const cover of [[0,0],[.2,.23],[.28,.31]])for(const aspect of [1.9,2.4,3])for(const x of [-4.7,0,4.7]){
    const s=stand(1,2,.8);for(const f of s.fighters)f.x+=x
    const half=aspect*3.5/2,eye=center(s,aspect,3.5,cover),from=eye-half*(1-2*cover[0]),to=eye+half*(1-2*cover[1])
    for(const f of s.fighters)assert.ok(f.x-.45>=from&&f.x+.45<=to,'somebody at '+f.x+' stands behind the pad at '+[aspect,cover])
  }
  // Somebody who falls is in the picture from head to toe, on a phone and at the
  // wall, too. The longest of them reaches 1.34 metres behind his place.
  for(const aspect of [.46,.73,1,1.78,3,4.5])for(const at of [-4.7,0,4.7])for(const who of [0,1])for(const move of ['air','down','rise','ko','held']){
    const s=stand(1,2,1.6);s.fighters.forEach(f=>f.x+=at);s.fighters[who].move=move
    const height=framing(s,aspect),eye=center(s,aspect,height)
    for(const [i,f] of s.fighters.entries()){
      const edge=f.x+(i?1:-1)*(i===who?1.34:.64)
      assert.ok(Math.abs(edge-eye)<=aspect*height/2,move+' at '+at+' is cut off at '+aspect)
    }
  }
  // Shaking grows with the weight of the blow and ends with the hitstop.
  const jolt=(type,power,stop)=>Math.hypot(...shake({...stand(1,2,.8),stop,fx:[{type,power,tick:9,attacker:0}]}))
  const sizes=[jolt('hit',0,6),jolt('hit',1,9),jolt('hit',2,12),jolt('ko',2,22)]
  assert.deepEqual(sizes,[1.5,3.5,6,9])
  assert.equal(jolt('hit',2,0),0)
  // The next blow of a combo does not wake the shaking of the one before.
  const fx=[{type:'hit',power:2,tick:0,attacker:0},{type:'hit',power:0,tick:9,attacker:0}]
  assert.deepEqual(shake({...stand(1,2,.8),stop:6,fx}),shake({...stand(1,2,.8),stop:6,fx:fx.slice(1)}))
  assert.equal(pushIn(stand(1,2,1),1.78),1)
}

// A blow is drawn on the side it came from, also behind a jump across.
{
  const s=createMatch(1,9),[a,d]=s.fighters
  while(s.phase!=='fight')stepMatch(s,[0,0])
  a.x=-.55;d.x=.55
  for(let n=0;n<90&&!s.fx.some(e=>e.type==='hit');n++)stepMatch(s,[n<2?bits.up|bits.right:n===24?bits.front|bits.right:bits.right,0])
  const e=s.fx.find(e=>e.type==='hit'),spot=e&&place(e,s)
  assert.ok(e&&a.x>d.x&&a.face===1,'nobody was struck from behind')
  assert.ok(spot.dir===-1&&spot.x>d.x&&spot.x<a.x,'a kick from the right is drawn at '+(spot.x-d.x)+' m, flying to '+spot.dir)
}

// Signature moves: nothing solid touches a body that stands just out of reach,
// and what is drawn comes close to it, in the active frames and only in those.
{
  globalThis.document={createElement:()=>({getContext:()=>pen()})}
  // Remembers how far to the right anything was drawn. The soft glows do not count.
  function pen(){
    let m=[1,0],stack=[],path=[],right=-Infinity
    const to=x=>{path.push(m[0]*x+m[1])},paint=()=>{if(c.globalAlpha>0)right=Math.max(right,...path)}
    const c={get right(){return right},canvas:{},globalAlpha:1,
      beginPath(){path=[]},fill:paint,stroke:paint,
      save(){stack.push([m,c.globalAlpha])},restore(){[m,c.globalAlpha]=stack.pop()},translate(x){m=[m[0],m[1]+m[0]*x]},scale(x){m=[m[0]*x,m[1]]},
      transform(a,b,d,e,x){m=[m[0]*a,m[1]+m[0]*x]},
      moveTo:to,lineTo:to,quadraticCurveTo(x1,y1,x){to((x+x1)/2);to(x)},
      ellipse(x,y,rx,ry,turn,from,end){for(let i=0;i<=24;i++)to(x+rx*Math.cos(from+(end-from)*i/24))},
      drawImage(image,x,y,w){if(image.width!==64){path=[];to(x+(w??image.width));paint()}},
      createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}})}
    return new Proxy(c,{get:(t,k)=>k in t?t[k]:()=>{},set:(t,k,v)=>{t[k]=v;return true}})
  }
  for(const id of ids)for(const foe of [7,9])for(const quick of id===8?[false,true]:[false]){
    const {pulses,lasts=4,throws}=skills[id]
    for(const [first,,far] of throws?pulses.slice(0,1):pulses){
      const reach=quick?skills[id].quick.reach:far,skin=reach+.02-.17*physique(foe).depth
      for(let frame=first;frame<first+lasts;frame++){
        const c=pen(),state={tick:99,fx:[],fighters:[{id,quick,move:'special',frame,x:0,face:1,touch:0,serial:1},{id:foe,move:'idle',frame:9,x:reach+.02,face:-1,lift:0}]}
        signatures(c,state,true);signatures(c,state,false)
        assert.ok(c.right<=skin,id+' at '+frame+' is drawn '+(c.right-skin).toFixed(2)+' m into '+foe+' without a blow')
        assert.ok(c.right>skin-.3,id+' at '+frame+' is drawn '+(skin-c.right).toFixed(2)+' m short')
      }
    }
  }
  // The pillar of light stands around whoever it catches, wherever that is.
  for(const foe of ids)for(const x of [.8,skills[6].pulses[0][2]]){
    const c=pen(),[first]=skills[6].pulses[0],event={type:'hit',attacker:0,move:'special',tick:99}
    const state={tick:99,fx:[event],fighters:[{id:6,move:'special',frame:first,x:0,face:1,touch:first,serial:1},{id:foe,move:'air',frame:1,x,face:-1,lift:0}]}
    signatures(c,state,true)
    assert.ok(c.right>=x+.17*physique(foe).depth,'the pillar leaves '+foe+' outside at '+x)
  }
  delete globalThis.document
}

// The city: every layer is there in a window of any size and wherever the camera
// looks. Safari leaves a layer out if the piece is not wholly inside its sheet.
{
  const paper=()=>new Proxy({},{get:(t,k)=>k in t?t[k]:k.startsWith('create')?()=>({addColorStop(){}}):()=>{},set:(t,k,v)=>{t[k]=v;return true}})
  globalThis.document={createElement:()=>({getContext:paper})}
  globalThis.Path2D=class{}
  const layers=new Set()
  for(const aspect of [1,1.78,3.6]){
    let work=horizon(breadth(aspect),themes[0]),step
    while(!(step=work.next()).done);
    for(const high of [233.5,390,456,600,720,843.2,1080,1530])for(const mid of [-5.7,-2.37,0,.61,4.9])for(const pan of [0,.4,17.3,51,84]){
      const k=high/540,half=270*aspect,seen=[]
      const c={save(){},restore(){},fillRect(){},getTransform:()=>({a:k,e:half*k,f:0}),
        drawImage(sheet,x,y,w,h,...on){
          if(!on.length)return
          const where='piece of '+[sheet.width,sheet.height]+' at '+[aspect,high,mid,pan],[u,v,s,t]=[x,y,w,h].map(Math.fround)
          assert.ok(u>=0&&v>=0&&Math.fround(u+s)<=sheet.width&&Math.fround(v+t)<=sheet.height,where+' reaches outside: '+[x,y,w,h])
          seen.push([sheet,on])
        }}
      step.value(c,mid,pan,1,half,brink(mid,540/3.55))
      for(const [sheet] of seen)layers.add(sheet)
      assert.ok(seen.length>=4,'only '+seen.length+' layers at '+[aspect,high,mid,pan])
      // Together they leave no gap down to the far edge of the roof.
      const [,top]=seen[0][1],deepest=Math.max(...seen.map(([,[,y,,h]])=>y+h))
      assert.ok(top<=-19&&deepest>=377+pan,'the city ends at '+deepest+' with '+[aspect,high,mid,pan])
    }
  }
  assert.equal(layers.size,15)
  delete globalThis.document;delete globalThis.Path2D
}

// Online play goes back a few ticks now and then. Whoever guards must not be
// pushed back by the same blow once more.
{
  const s=createMatch(1,4),states=[]
  while(s.phase!=='fight')stepMatch(s,[0,0])
  s.fighters[0].x=-.4;s.fighters[1].x=.4
  for(let n=0;n<60;n++){stepMatch(s,[n===20?bits.cross:0,bits.guard]);states.push(structuredClone(s))}
  const show=(sample,{fighters:[a,b],tick})=>sample(b,a,tick)
  const straight=animator(),want=states.map(s=>show(straight,s)),blow=states.findIndex(s=>s.fx.some(e=>e.type==='block'))
  assert.ok(blow>20)
  for(let from=blow+2;from<blow+20;from++)for(const back of [1,3,8]){
    const sample=animator()
    for(let n=0;n<=from;n++)show(sample,states[n])
    for(let n=from-back;n<from+9;n++)assert.deepEqual(show(sample,states[n]),want[n],'a rewind from '+from+' by '+back+' moves the guard at '+n)
  }
}

// Every hour of the day has the same things in it, and both players agree on it.
{
  const shape=v=>Array.isArray(v)?v.map(shape):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,shape(x)])):typeof v
  // Gradients may have as many colours as they like.
  const rough=({sky,sun,haze,deck,sheen,...rest})=>shape({...rest,sun:Object.keys(sun)})
  for(const theme of themes){
    assert.deepEqual(rough(theme),rough(themes[0]))
    for(const list of [theme.sky,theme.haze,theme.deck,theme.sheen,theme.sun.disc]){
      assert.equal(list[0][0],0);assert.equal(list.at(-1)[0],1)
      list.reduce((a,b)=>{assert.ok(b[0]>a[0]);return b})
    }
  }
  const count=themes.map(()=>0)
  for(const a of ids)for(const b of ids){
    assert.equal(themeOf(a,b),themeOf(b,a),a+' and '+b+' see two different stages')
    assert.ok(themes[themeOf(a,b)])
    count[themeOf(a,b)]++
  }
  assert.ok(Math.min(...count)>30,'an hour is hardly ever seen')
}
console.log('Arena OK: skipped images, slow motion, round changes, sharpness, camera, sides, reach, city, rewinds, 3 times of day')
