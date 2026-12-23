// Brushes shared by the stage and its effects. The caller sets up the
// coordinates, usually metres with y pointing up.
export const tau=2*Math.PI
export const clamp=(x,min=0,max=1)=>Math.min(max,Math.max(min,x))
export const smooth=t=>{t=clamp(t);return t*t*(3-2*t)}
export const out=t=>1-(1-clamp(t))**3
// Rises from start to full, falls until end.
export const fade=(t,start,full,end)=>clamp((t-start)/(full-start))*clamp((end-t)/(end-full))
// The same number for the same index: a burst keeps its shape for as long as it
// lives, after a rewind and on both screens of an online match.
export const noise=i=>{const x=Math.sin(i*12.9898+4.1414)*43758.5453;return x-Math.floor(x)}

// Pictures painted once and stamped every frame. They are kept in main memory.
// A graphics card that restarts empties every canvas it holds, and nobody would
// paint these again. An ImageBitmap costs less to stamp than a canvas.
export function picture(width,height,paint){
  const w=Math.max(1,Math.ceil(width)),h=Math.max(1,Math.ceil(height))
  const canvas=globalThis.OffscreenCanvas?new OffscreenCanvas(w,h):document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const c=canvas.getContext('2d',{willReadFrequently:true})
  paint(c)
  // Browsers put the work off until a picture is used. Reading a pixel makes
  // them do it now, and not in the first image of a round.
  c.getImageData(0,0,1,1)
  return canvas.transferToImageBitmap?.()||canvas
}
// The backdrop takes longer than an image may, so its painters are generators
// that pause after every layer. This keeps the one that is being worked on.
export function easel(){
  let key,work,result
  function step(next,start){
    if(next!==key){key=next;work=start();result=null}
    if(result)return false
    const {done,value}=work.next()
    if(done)result=value
    return !done
  }
  return {
    // Paints one more layer, tells whether any are left.
    step,
    take(next,start){
      while(step(next,start));
      return result
    }
  }
}

const lamps=new Map()
export function glow(c,x,y,r,color,ry=r){
  let lamp=lamps.get(color)
  if(!lamp)lamps.set(color,lamp=picture(64,64,p=>{
    const g=p.createRadialGradient(32,32,0,32,32,32)
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00')
    p.fillStyle=g;p.fillRect(0,0,64,64)
  }))
  c.drawImage(lamp,x-r,y-ry,r*2,ry*2)
}

// Everything here is filled one convex shape at a time. Browsers hand those to
// the graphics card as they are. A path of many parts is first drawn into a
// mask by the processor, and on some older cards that mask arrives garbled.
export function polygon(c,n,x,y,rx,ry,turn=0){
  c.beginPath()
  for(let i=0;i<n;i++)c.lineTo(x+Math.cos(turn+i*tau/n)*rx,y+Math.sin(turn+i*tau/n)*ry)
  c.closePath()
}
// A splinter starts at a blunt end and runs out into a point.
export function shard(c,x,y,angle,length,width){
  const u=Math.cos(angle),v=Math.sin(angle),a=length*.24
  c.beginPath()
  c.moveTo(x-width*.4*u,y-width*.4*v)
  c.lineTo(x+a*u-width*v,y+a*v+width*u)
  c.lineTo(x+length*u,y+length*v)
  c.lineTo(x+a*u+width*v,y+a*v-width*u)
  c.fill()
}
export function fill(c,color,draw){
  c.fillStyle=color
  draw()
}
export function arc(c,color,x,y,rx,ry,width,from=0,to=tau,turn=0){
  if(rx<=0||ry<=0||width<=0)return
  c.beginPath();c.ellipse(x,y,rx,ry,turn,from,to)
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
