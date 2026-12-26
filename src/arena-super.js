// The super move takes the stage. The match stands still for a moment: the light
// goes out, the camera runs up to whoever has called it, his face crosses the
// picture and his move is written next to it. Then the roof is gone, and for as
// long as the move lasts the two are where it wants them to be.
//
// Those places are painted in kits/NN-name-show.js. `scene` is what lies behind
// the fighters instead of the sky and the roof, `front`, if there is one, lies
// over everything. They work in the units of the picture: 540 high from 0 at the
// top, `width` wide with 0 in the middle, and get one object:
//
// c, width, horizon, ground   the canvas and where the floor begins and is stood on.
//          For somebody high up the picture moves down by as much as `above`: whatever
//          has to cover all of it begins that far above 0
// t        ticks since the place opened. It goes on while a blow holds the two
// frame    of the clip, `part` the id of the move that is on: a super may consist
//          of several
// hits     how many blows of it have landed
// mid, unit   metres in the middle of the picture, and how many units a metre has.
//          x(m) turns a place on the stage into one of the picture
// f, foe, skill, state, tick, color, calm   as in arena-moves.js
// text(..) letters: text, x, y, size, options, see write() in arena-brushes.js.
//          `room` is the width they may take, longer lines get smaller
//
// A window may be upright: then `width` is about 300, else 720 to 1200.
//
// `view` moves the camera: by the id of a part [[frame, zoom, metres], ...], where
// a zoom above 1 comes closer and the metres lead towards the opponent.
// `face` is {frame, turn, rise, near} for the close-up: which pose of the move,
// from which side in radians, from how far above, and how close.
import { flash } from './arsenal.js'
import { own, skillOf } from './kits.js'
import { shows } from './kits/shows.js'
import { roster } from './roster.js'
import { blend, clamp, glow, noise, out, shard, smooth, tau, word } from './arena-brushes.js'
import { groundY, horizonY } from './arena-roof.js'
import { tones } from './arena-impacts.js'

const {cos,sin,PI}=Math
// Ticks of the pause: the face comes in, stays, and leaves before the move goes on.
const enters=7, leaves=flash-11, opens=flash-15, closes=20
const dark='#0b0716'
// The whole picture, also when it has moved down.
export const above=100
const cover=(c,width)=>c.fillRect(-width/2-20,-above,width+40,560+above)

export function theatre(){
  // The super move that is on or was on last.
  let act=null,face=null
  const showOf=()=>shows[act.id]||{}

  // Which super move belongs on the picture. Everything is read from the state, so
  // a match that is wound back shows the same again.
  function look(state,reset){
    if(reset)act=null
    // Online a match steps back a few ticks now and then, also behind the end.
    if(act?.ended>state.tick)act.ended=0
    const seat=state.flash?state.flash[0]:state.fighters.findIndex(f=>skillOf(f)?.super)
    const f=state.fighters[seat],skill=f&&skillOf(f)
    if(skill?.super){
      const age=state.flash?flash-state.flash[1]:flash
      // Its parts are one act, they only differ in serial.
      const fresh=!act||act.seat!==seat||state.flash&&!skill.part&&Math.abs(state.tick-age-act.began)>12
      if(fresh)act={seat,id:f.id,began:state.tick-age,serial:f.serial,ended:0,hits:0,blows:[]}
      act.skill=skill.part?act.skill||skill:skill
      act.part=skill.id;act.frame=f.frame
      // Nobody was caught: the roof comes back while he recovers.
      const spent=!skill.part&&f.frame>skill.over+6&&!state.flash||f.touch&&!f.clean&&!skill.part&&state.stop<4
      if(spent&&!act.ended)act.ended=state.tick
      // Online a blow may be taken back, or land a few ticks later than it seemed.
      const landed=state.fx.filter(e=>e.attacker===seat&&e.tick>=act.began&&(e.type==='hit'||e.type==='ko')&&own(f.id,e.skill)?.super).map(e=>e.tick)
      const known=Math.min(state.tick,...state.fx.map(e=>e.tick))
      act.blows=[...act.blows.filter(tick=>tick<known),...landed];act.hits=act.blows.length
    }else if(act&&!act.ended){
      // A knockout keeps the place until the slow motion is over.
      if(!(state.slow>0))act.ended=state.tick
    }
    // Whoever has missed is still in his move when the roof is back, and the match may
    // step back behind the end. The place must not open once more for that.
    if(act&&(state.tick<act.began||act.ended&&state.tick-act.ended>closes+100&&!skill?.super))act=null
    return act
  }
  const age=state=>state.tick-act.began
  // How much of the place is open, and how dark the roof is before that.
  const open=state=>!act?0:Math.min(smooth((age(state)-opens)/11),act.ended?1-smooth((state.tick-act.ended)/closes):1)
  const night=state=>!act||!state.flash?0:Math.min(1,age(state)/5)

  // How near the camera is and how far it has moved towards him: [zoom, share of
  // the way to `x`, x].
  function camera(state){
    if(!act)return [1,0,0]
    const f=state.fighters[act.seat],foe=state.fighters[1-act.seat],n=age(state)
    if(state.flash){
      const k=smooth(n/8)*(1-smooth((n-flash+9)/9))
      return [1+.46*k,k,f.x+f.face*.25]
    }
    const rows=showOf().view?.[act.part]
    // Nothing the camera does may be a cut.
    const share=Math.min(smooth((n-flash)/14),act.ended?1-smooth((state.tick-act.ended)/closes):1)
    if(!rows||!share)return [1,0,0]
    const i=rows.findIndex(([at])=>act.frame<=at),b=rows[i<0?rows.length-1:i],a=rows[i>0?i-1:i<0?rows.length-1:0]
    const u=a===b?1:smooth((act.frame-a[0])/(b[0]-a[0])),mix=j=>a[j]+(b[j]-a[j])*u
    return [1+(mix(1)-1)*share,share,(f.x+foe.x)/2+f.face*(mix(2)||0)]
  }

  const details=(c,state,view)=>{
    const f=state.fighters[act.seat],t=Math.max(0,age(state)-opens)
    return {c,...view,horizon:horizonY,ground:groundY,x:m=>(m-view.mid)*view.unit,t,frame:act.frame,part:act.part,hits:act.hits,
      f,foe:state.fighters[1-act.seat],skill:act.skill,state,tick:state.tick,color:tones[act.id],
      text(string,x,y,size,{align=0,alpha=1,turn=0,room=1e4,...look}={}){
        if(alpha<=0)return
        const image=word(string,look),k=Math.min(size/100,room/image.width)
        c.save();c.translate(x,y);c.rotate(turn);c.globalAlpha=alpha
        c.drawImage(image,-image.width*k*(.5+align/2),-75*k,image.width*k,150*k)
        c.restore()
      }}
  }
  // A place opens and closes in slanted blinds.
  function blinds(c,width,k,run){
    if(k<=0)return
    c.save()
    if(k<1){
      const n=9,step=(width+200)/n
      c.beginPath()
      for(let i=0;i<n;i++){
        const x=-width/2-180+i*step,w=step*clamp(k*1.7-.7*i/n)
        c.moveTo(x+103,-above);c.lineTo(x+103+w,-above);c.lineTo(x+w,560);c.lineTo(x,560)
      }
      c.clip()
    }
    run()
    c.restore()
    c.globalAlpha=1
  }
  function empty({c,width,t,color,calm}){
    c.fillStyle=blend(dark,color,.10);cover(c,width)
    c.fillStyle=blend(dark,color,.22);c.fillRect(-width/2-20,horizonY+190,width+40,400)
    c.fillStyle=color
    for(let i=0;i<16;i++){
      const y=20+noise(i)*340,x=((noise(i*3)*width*2-(calm?0:t*(8+9*noise(i*5))))%(width*1.6)+width*1.6)%(width*1.6)-width*.7
      c.globalAlpha=.16+.2*noise(i*7);shard(c,x,y,0,120+160*noise(i*9),2+3*noise(i))
    }
    c.globalAlpha=1
  }

  // Instead of the sky and the roof.
  function backdrop(c,state,view){
    if(!act)return
    const {width,calm}=view,k=night(state),color=tones[act.id],o=open(state)
    if(k&&o<1){
      c.globalAlpha=.90*k
      c.fillStyle=blend(dark,color,.07);cover(c,width)
      c.globalAlpha=1
    }
    blinds(c,width,o,()=>(showOf().scene||empty)(details(c,state,view)))
    if(!k)return
    // Everything points at him.
    const f=state.fighters[act.seat],x=(f.x-view.mid)*view.unit,y=groundY-1.0*view.unit,n=age(state)
    const left=1-smooth((n-flash+10)/8),far=Math.hypot(width,540)*.62,beat=calm?0:n>>1
    for(const [share,shade,wide] of [[.55,color,1],[.8,'#ffffff',.45]]){
      c.fillStyle=shade
      for(let i=0;i<30;i++){
        const a=(i+noise(i+beat*7))*tau/30,r=far*(.42+.3*noise(i*3+beat))*(1.25-.25*k)
        c.globalAlpha=share*k*left*(.35+.65*noise(i*5+beat))
        shard(c,x+cos(a)*(r+far*.7),y+sin(a)*(r+far*.7),a+PI,far*.7,(4+9*noise(i*9))*wide)
      }
    }
    c.globalAlpha=1
  }
  // Fire around whoever has called it, in metres, behind the figures.
  function aura(c,state,calm){
    if(!act||act.ended)return
    const f=state.fighters[act.seat],color=tones[act.id],n=age(state)
    const k=state.flash?clamp(n/6):.55*(1-smooth((f.frame-6)/22))
    if(k<=0||act.part!==act.skill.id)return
    const beat=calm?0:n
    c.save()
    c.translate(f.x,f.lift||0);c.scale(f.face,1)
    c.globalAlpha=.85*k;glow(c,0,.95,1.05,color+'99',1.35)
    for(const [shade,grow,seed] of [[color,1,0],['#ffffff',.5,40]]){
      c.fillStyle=shade
      for(let i=0;i<16;i++){
        const u=(noise(seed+i*3)+beat*(.028+.02*noise(i)))%1,side=(noise(seed+i)*2-1)
        c.globalAlpha=k*.9*(1-u)
        shard(c,side*.52*(1-.35*u),.05+u*1.75,PI/2+side*.12,(.55+.35*noise(i*7))*grow*(1-.4*u),.055*grow*(1-u*.6))
      }
    }
    c.restore();c.globalAlpha=1
  }

  // The face, the name, and what lies over the picture. `closeup` renders the face
  // once and returns a canvas.
  function front(c,state,view,closeup){
    if(!act)return
    const {width,calm}=view,o=open(state)
    if(showOf().front&&o>0)blinds(c,width,o,()=>showOf().front(details(c,state,view)))
    if(state.flash)cut(c,state,view,closeup)
    else face=null
    blast(c,state,view)
    if(!calm&&state.flash&&age(state)<4){
      c.globalAlpha=[.95,.6,.32,.12][age(state)|0]||0
      c.fillStyle='#ffffff';cover(c,width)
      c.globalAlpha=1
    }
  }
  function cut(c,state,{width,calm},closeup){
    const n=age(state),color=tones[act.id],side=act.seat?-1:1
    const come=out(n/enters),go=smooth((n-leaves)/8),tall=(width<620?150:196)*(1-go)*Math.min(1,.12+come)
    if(tall<2)return
    if(!face||face.serial!==act.serial)face={serial:act.serial,image:closeup(act.seat,showOf().face||{})}
    const middle=width<620?200:232,lean=.10*side
    c.save()
    c.translate(0,middle);c.rotate(-lean)
    const long=width*1.25+120
    // The band comes from his side.
    const shift=-side*(1-come)*long
    c.translate(shift,0)
    c.fillStyle=dark;c.fillRect(-long/2,-tall/2-9,long,tall+18)
    c.fillStyle='#ffffff';c.fillRect(-long/2,-tall/2-4,long,tall+8)
    c.beginPath();c.rect(-long/2,-tall/2,long,tall);c.clip()
    const shade=c.createLinearGradient(-side*long/2,0,side*long/2,0)
    shade.addColorStop(0,blend(color,'#ffffff',.25));shade.addColorStop(.42,color);shade.addColorStop(1,blend(dark,color,.35))
    c.fillStyle=shade;c.fillRect(-long/2,-tall/2,long,tall)
    // The wind of it.
    for(let i=0;i<20;i++){
      const y=(noise(i)-.5)*tall,run=calm?0:n*(26+20*noise(i*5))
      const x=((noise(i*3)*long*1.4+run)%(long*1.4))-long*.7
      c.globalAlpha=.20+.35*noise(i*7);c.fillStyle=i%3?'#ffffff':dark
      shard(c,-side*x,y,side>0?0:PI,170+210*noise(i*9),1.5+4*noise(i*11))
    }
    c.globalAlpha=1
    const image=face.image
    if(image){
      // It drifts on, so that the still picture is alive.
      const size=(width<620?1.25:1.5)*196,drift=side*(n-enters)*(calm?0:.55),w=size*image.width/image.height
      const x=-side*width*(width<620?.20:.24)+drift
      c.drawImage(image,x-w/2,-size/2,w,size)
    }
    c.restore()
    // Its name, larger than anything else that is ever said here.
    const letters=clamp((n-enters+1)/5)*(1-go)
    if(letters<=0)return
    const name=act.skill.name,latin=/^[\x20-\x7e]+$/.test(name),look={font:latin?'en':'ko',color:'#ffffff',edge:dark,width:22}
    const image2=word(name,look),room=width<620?width*.84:width*.56
    const k=Math.min((width<620?74:118)/100,room/image2.width)*(1.35-.35*out(letters))
    const x=side*(width<620?0:width*.19)+(calm?0:side*(n-enters)*(width<620?.25:.8)),y=middle+(width<620?128:50)
    c.save()
    c.translate(x,y);c.rotate(-lean)
    c.globalAlpha=letters
    const glowing=word(name,{...look,color,edge:color,width:34})
    c.drawImage(glowing,-glowing.width*k/2+5*k,-75*k+7*k,glowing.width*k,150*k)
    c.drawImage(image2,-image2.width*k/2,-75*k,image2.width*k,150*k)
    const who=word(roster[act.id-1].name,{font:'ko',color:'#ffffff',edge:dark,width:26}),s=k*.36
    c.drawImage(who,(side>0?-image2.width*k/2:image2.width*k/2-who.width*s)+26*k,-75*k-62*s,who.width*s,150*s)
    c.restore()
    c.globalAlpha=1
  }
  // The last blow of it turns light into dark for a moment.
  function blast(c,state,{width,calm}){
    const e=state.fx?.findLast(e=>e.attacker===act.seat&&(e.type==='hit'||e.type==='ko')&&e.skill&&!e.held&&e.power===2)
    if(!e||act.part!==e.skill&&!act.ended)return
    const n=state.tick-e.tick
    if(n<0||n>=11)return
    const all=color=>{c.fillStyle=color;cover(c,width)}
    if(calm){c.globalAlpha=.3*(1-n/11);all('#ffffff')}
    else if(n<4){
      c.globalCompositeOperation='saturation';all('#808080')
      c.globalCompositeOperation='difference';all('#ffffff')
      c.globalCompositeOperation='source-over'
    }else{c.globalAlpha=.75*(1-(n-4)/7)**2;all('#ffffff')}
    c.globalAlpha=1
  }
  return {look,open,camera,backdrop,aura,front}
}
