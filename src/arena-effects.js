import { glow } from './arena-sky.js'

const tau=2*Math.PI
const clamp=t=>Math.max(0,Math.min(1,t))
const fade=(t,start,full,end)=>clamp((t-start)/(full-start))*clamp((end-t)/(end-full))
const noise=i=>Math.sin(i*113.73)*.5+.5
const colors=[null,'#d7ff54','#ff9a36','#ff5a93','#ff3048','#cf94ff','#ffcd3d','#ff6d36',
  '#36cfff','#85baff','#ffcd97','#23f6bc','#ff9d26']

function ring(c,color,x,y,rx,ry,w,a=0,b=tau,rot=0){
  c.beginPath();c.ellipse(x,y,rx,ry,rot,a,b)
  c.strokeStyle=color;c.lineWidth=w;c.stroke()
}
function spike(c,x,y,angle,length,thickness,color){
  const u=Math.cos(angle),v=Math.sin(angle)
  c.fillStyle=color
  c.beginPath();c.moveTo(x,y)
  c.lineTo(x+length*u*.24-thickness*v,y+length*v*.24+thickness*u)
  c.lineTo(x+length*u,y+length*v)
  c.lineTo(x+length*u*.24+thickness*v,y+length*v*.24-thickness*u)
  c.closePath();c.fill()
}

function impact(c,event,tick){
  const t=(tick-event.tick)/19
  if(t<0||t>=1)return
  const blocked=event.type==='block',ko=event.type==='ko'
  const color=blocked?'#64caff':colors[event.skill]||'#ff731a'
  const size=ko?1.6:event.skill?1.22:1
  c.save()
  c.translate(event.x,event.y)
  c.scale(size,size)
  c.globalAlpha=(1-t)**1.5
  glow(c,0,0,.45,color+'cc')
  if(blocked){
    for(let i=0;i<3;i++)ring(c,i%2?'#ffffff':color,0,0,.057+t*.156,.09+.28*t+.045*i,.012*(1-t))
  }else{
    ring(c,'#fff2aa',0,0,.09+t*.44,.09+t*.44,.027*(1-t))
    for(let i=0;i<12;i++){
      const a=i*tau/12+.09*noise(i)+event.tick
      spike(c,0,0,a,(.22+.26*noise(3*i))*(1-t),.06*(1-t),color)
      spike(c,0,0,a,(.18+.19*noise(3*i))*(1-t),.035*(1-t),'#fffad7')
    }
  }
  for(let i=0;i<19;i++){
    const a=i*2.47+event.tick
    const r=(1-(1-t)**2)*(.35+.44*noise(4*i))+.074
    spike(c,Math.cos(a)*r,Math.sin(a)*r-t*t*.26,a-t*.18,(1-t)*.19,.015*(1-t),i%2?'#fffac8':color)
  }
  c.restore()
}

function bolt(c,frame,offset,power,color,width){
  c.beginPath();c.moveTo(.89,1.18)
  for(let i=0;i<30;i++){
    const height=.9+.28*clamp(1-i/6)+Math.sin(i*.45+offset)*.058+power*(noise(frame*5+i+offset)-.5)
    c.lineTo(.90+i*.091,height)
  }
  c.lineWidth=width;c.strokeStyle=color;c.stroke()
}

function lightning(c,t,color){
  const charge=fade(t,3,25,35)
  const thrust=clamp((t-21)/5)
  const x=.11+.82*thrust,y=.81+.37*thrust
  c.globalAlpha=charge
  glow(c,x,y,.51*charge+.01,color+'eb')
  for(let j=0;j<8;j++){
    const a=j*tau/8+t*.077
    const d=.21+.14*noise(j+t)
    spike(c,x+d*Math.cos(a),y+d*Math.sin(a),a+Math.PI,d,.014,'#bbfdff')
  }
  if(t<26||t>36)return
  c.globalAlpha=clamp((36-t)/6)
  bolt(c,t,0,.115,'#2f50ff9c',.18)
  bolt(c,t,0,.115,color,.086)
  bolt(c,t,0,.115,'#ecffff',.033)
  for(let i=1;i<=3;i++)bolt(c,t,i*15,.45,color,.012)
  for(let j=0;j<7;j++)glow(c,.93+j*.43,.9,.38,'#47d0ff66')
}

function grail(c,t,color,behind){
  const x=1.28
  if(behind){
    c.globalAlpha=fade(t,4,21,48)
    const radius=.64-.22*Math.max(0,1-Math.abs(t-25)/7)
    for(let i=0;i<3;i++)ring(c,i===1?'#fffbd5':color,x,.02,radius-i*.052,.134-i*.012,.016)
    for(let i=0;i<22;i++){
      const a=i*tau/22+t*.047
      spike(c,x+.45*Math.cos(a),.04+.093*Math.sin(a),a,.05,.018,'#fffbc4')
    }
    glow(c,x,.02,.66,'#ffa92b90')
  }
  if(t<26||t>50)return
  const h=.2+1.44*fade(t,26,32,50)
  c.globalAlpha=fade(t,26,30,50)*(behind?1:.55)
  if(behind){
    const shine=c.createLinearGradient(x,0,x,h)
    shine.addColorStop(0,'#ffffff')
    shine.addColorStop(.28,'#ffef69db')
    shine.addColorStop(1,'#ff963100')
    c.fillStyle=shine;c.fillRect(x-.62,0,1.24,h)
    glow(c,x,h*.33,.7,'#ffcc3694')
  }
  for(let i=0;i<18;i++){
    const dx=noise(i*4+.1)-.5
    const height=h*(.36+noise(i)*.99)
    spike(c,x+dx*1.19,0,Math.PI/2-dx*.21,height*(behind?1:.53),.009+noise(i)*.018,i%2?color:'#fffad4')
  }
}

function slam(c,t,start,x,color){
  const age=t-start
  if(age<0||age>16)return
  c.globalAlpha=1-age/16
  const radius=.3+.05*age
  ring(c,'#fff5ae',x,.05,radius,radius*.155,.031)
  ring(c,color,x,.05,radius*1.13,radius*.18,.018)
  glow(c,x,.11,.56,color+'d8')
  for(let j=0;j<21;j++){
    const k=noise(j*6)-.5
    const y=Math.max(0,age*.11*noise(j)-age*age*.005)
    spike(c,x+2*radius*k,y,Math.PI/2-k,.041+noise(j)*.12,.026,j%3?color:'#ffe8b9')
  }
}

function special(c,f,opponent,behind){
  const {id,frame:t}=f
  if(t>51)return
  const color=colors[id]
  c.save()
  c.translate(f.x,0);c.scale(f.face,1)
  if(behind){
    c.globalAlpha=fade(t,1,7,18)
    glow(c,0,.78,.97,color+'9a')
    for(let i=0;i<12;i++){
      const a=i*tau/12+t*.012,d=.28+.62*clamp(1-t/11)
      spike(c,d*Math.cos(a),.78+d*Math.sin(a),a+Math.PI,.22,.012,color)
    }
  }
  if(id===6)grail(c,t,color,behind)
  else if(id===8&&!behind)lightning(c,t,color)
  else if(id===11&&f.grab&&t>=22&&t<36){
    const x=(opponent.x-f.x)*f.face
    const y=.71+(opponent.lift||0)
    c.globalAlpha=fade(t,21,25,36)
    for(let i=0;i<4;i++){
      const a=behind?0:Math.PI
      ring(c,i%2?color:'#ffdd65',x,y+i*.23-.28,.46,.12,.028,a,a+Math.PI,.2*Math.cos(t*.27+i))
    }
  }else if(id===9&&!behind){
    c.globalAlpha=fade(t,14,22,35)
    for(let j=0;j<5;j++)ring(c,j===2?'#fffaf1':color,.47,.225,.884,.17+j*.019,.016,t*.097-3.8,t*.097-1.64)
    glow(c,1.14,.207,.29,color+'dd')
  }else if(id===12&&!behind){
    c.globalAlpha=fade(t,15,25,32)
    for(let i=0;i<4;i++)ring(c,i%2?'#fff5a1':color,.03,.93,1.01+.06*i,1.22,.019,
      .92-clamp((t-17)/9)*1.53,2.15-clamp((t-17)/9)*1.52)
    slam(c,t,27,.93,color)
  }else if(id===7&&!behind){
    c.globalAlpha=fade(t,11,26,33)
    for(let i=0;i<7;i++){
      spike(c,.19+noise(i)*.65,1.89+noise(i*3)*.41,-1.24,.75+noise(i)*.42,.019,i%2?'#ffdc81':color)
    }
    slam(c,t,26,.77,color)
  }else if(id===10&&t<=17&&!behind){
    c.globalAlpha=fade(t,2,12,19)
    for(let j=0;j<3;j++)ring(c,j===1?color:'#fffadd',.38,1.47,.233+.05*j,.39+.04*j,.014,-1.3,1.25)
  }else if(id===11&&t>=36&&f.grab&&!behind){
    slam(c,t,36,(opponent.x-f.x)*f.face,color)
  }else if(behind){
    const at=id===1?(t<17?12:22):id===3?(t<15?10:t<25?19:32):id===2?18:id===5?24:id===10?20:22
    c.globalAlpha=fade(t,at-10,at,at+8)
    for(let i=0;i<17;i++){
      const y=.14+noise(i*3)*1.58
      spike(c,-.41-noise(i*4),y,.03,.53+noise(i)*.68,.008+noise(i)*.014,i%6?color:'#fff4d1')
    }
    if(id===4||id===3){
      for(let j=1;j<=3;j++)ring(c,color,.24,.89,1.28+.04*j,.68,.022,-.76,.76)
    }
  }
  c.restore()
}

export function effects(c,state,mid,unit,behind){
  if(!state.fx?.length&&!state.fighters.some(f=>f.move==='special'))return
  c.save()
  c.translate(-mid*unit,454)
  c.scale(unit,-unit)
  state.fighters.forEach((f,i)=>{
    if(f.move==='special')special(c,f,state.fighters[1-i],behind)
  })
  if(!behind)for(const event of state.fx||[])impact(c,event,state.tick)
  c.restore()
}
