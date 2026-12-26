// 다윈의불독 gives a lecture. What he says himself is chalk, what he corrects is red
// pencil, as in any school: a stroke through what is wrong, a circle around what is
// right. What he shows are drawings in old ink, from the first fish to the boxer.
import {arc,clamp,fade,fill,fonts,noise,out,picture,polygon,puffs,shard,smooth,tau} from '../arena-brushes.js'
import {combatPose} from '../contact.js'
import {own} from '../kits.js'
import {physique} from '../physique.js'
import {cues} from '../sound-effects.js'
import {pitch} from '../sound-voice.js'
import {pages,verdict} from './10-bulldog.js'

const {abs,atan2,ceil,cos,floor,hypot,max,min,round,sin,PI}=Math
const chalk='#f8f5e9', slate='#2d4c3e', night='#16271f', wood='#b9834e', paper='#eedfb8', shade='#cdb482', sepia='#35231d', red='#d8362a'

// ------------------------------------------------------------------- pen and ink
// Drawings are lists of shapes in their own units, y down: `d` the points x y x y,
// `open` for a line, `wash` the colour under it, `sharp` for corners, `pivot` and
// `swing` for what moves when it walks. They are painted once.
const list=text=>{const n=text.trim().split(/\s+/).map(Number);return n.reduce((all,v,i)=>i%2?all:[...all,[v,n[i+1]]],[])}
// The curve through all points in short steps.
function curve(points,open,sharp){
  const n=points.length,at=i=>points[open?clamp(i,0,n-1):(i+n)%n],line=[],steps=sharp?3:7
  for(let i=0;i<n-(open?1:0);i++){
    const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2)
    for(let j=0;j<steps;j++){
      const t=j/steps
      line.push([0,1].map(k=>sharp?b[k]+(c[k]-b[k])*t:.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(3*b[k]-a[k]-3*c[k]+d[k])*t*t*t)))
    }
  }
  return open?[...line,at(n-1)]:line
}
// A nib is broad one way and fine the other, and no hand is quite steady. The whole
// line is one shape, that is much quicker to paint than all its bits.
function nib(p,line,width,{open,color=sepia,seed=0}={}){
  const n=line.length,far=[],near=[]
  for(let i=0;i<(open?n:n+2);i++){
    const [x,y]=line[i%n],[x0,y0]=line[open?max(0,i-1):(i-1+n)%n],[x1,y1]=line[open?min(n-1,i+1):(i+1)%n],long=hypot(x1-x0,y1-y0)||1
    const w=width*.5*(.42+.95*abs(sin(atan2(y1-y0,x1-x0)-.6)))*(.80+.40*noise(seed+floor(i/3)))*(open&&(!i||i===n-1)?.6:1),u=(y1-y0)/long*w,v=(x1-x0)/long*w
    far.push([x-u,y+v]);near.push([x+u,y-v])
  }
  p.fillStyle=color;p.beginPath()
  for(const [x,y] of far)p.lineTo(x,y)
  for(const [x,y] of near.reverse())p.lineTo(x,y)
  p.fill()
}
const along=(p,line,dx=0,dy=0)=>{line.forEach(([x,y],i)=>i?p.lineTo(x+dx,y+dy):p.moveTo(x+dx,y+dy));p.closePath()}
function ink(p,shapes,{phase=0,width=3,base=paper}={}){
  shapes.forEach((shape,n)=>{
    const {open,sharp,pivot,swing=0,wash,w=1,hatch=.16,eye}=shape
    if(eye){
      const [x,y,r]=eye
      fill(p,sepia,()=>{p.beginPath();p.arc(x,y,r,0,tau);p.fill()});fill(p,base,()=>{p.beginPath();p.arc(x+r*.3,y-r*.35,r*.34,0,tau);p.fill()})
      return
    }
    // The second drawing of the same thing is never quite the first one.
    let points=(shape.p||list(shape.d)).map(([x,y],i)=>[x+(noise(phase*31+i+n*7)-.5)*1.8,y+(noise(phase*17+i*3+n*5)-.5)*1.8])
    if(pivot){
      const a=swing*phase,[px,py]=pivot
      points=points.map(([x,y])=>[px+(x-px)*cos(a)-(y-py)*sin(a),py+(x-px)*sin(a)+(y-py)*cos(a)])
    }
    const line=curve(points,open,sharp)
    if(!open){
      p.fillStyle=base;p.beginPath();along(p,line);p.fill()
      p.save();p.beginPath();along(p,line);p.clip()
      if(wash){p.globalAlpha=.78;p.fillStyle=wash;p.beginPath();along(p,line,width*.8,width*.7);p.fill();p.globalAlpha=1}
      // Shadow is a crescent of hatching on the side away from the light.
      if(hatch){
        const xs=line.map(v=>v[0]),ys=line.map(v=>v[1]),l=min(...xs),r=max(...xs),t=min(...ys),b=max(...ys),size=min(r-l,b-t)
        p.beginPath();p.rect(l-9,t-9,r-l+18,b-t+18);along(p,line,-size*hatch*.6,-size*hatch);p.clip('evenodd')
        p.strokeStyle=sepia;p.globalAlpha=.62;p.lineWidth=width*.34;p.beginPath()
        for(let x=l-(b-t);x<r+9;x+=width*1.7){p.moveTo(x,b+4);p.lineTo(x+(b-t)*.8,t-4)}
        p.stroke()
        p.globalAlpha=1
      }
      p.restore()
    }
    nib(p,line,width*w,{open,seed:n*13+phase*5})
  })
}

// Each: width, height, shapes. All of them look to the right, on the way to today.
const wheel=(x,y,r)=>[{d:Array.from({length:10},(_,i)=>`${x+r*cos(i*tau/10)} ${y+r*sin(i*tau/10)}`).join(' '),wash:'#8d7a66',hatch:0},
  ...[0,1,2].map(i=>({d:`${x+r*cos(i*PI/3)} ${y+r*sin(i*PI/3)} ${x-r*cos(i*PI/3)} ${y-r*sin(i*PI/3)}`,open:1,w:.6}))]
// Somebody on two legs, `skin` first, then what he wears.
const strider=(skin,legs,trunk)=>[
  {d:'64 124 78 150 84 176 98 206 114 208 112 216 88 216 74 186 62 158 52 132',pivot:[60,126],swing:-.42,wash:legs},
  {d:'46 124 46 152 40 180 26 206 24 216 48 216 50 208 56 186 66 156 72 128',pivot:[58,126],swing:.42,wash:legs},
  {d:'50 64 42 94 42 124 58 134 74 126 78 96 74 70 62 60',wash:trunk},
  {d:'54 40 56 24 68 15 82 20 87 34 92 43 84 47 80 59 66 63 56 55',wash:skin}]
const drawings={
  fish:[210,130,[
    {d:'124 36 114 12 98 8 90 18 86 38',wash:'#6d9aa0'},{d:'76 44 68 28 56 28 56 48',wash:'#6d9aa0'},
    {d:'194 64 182 50 160 38 130 30 98 32 70 42 50 54 36 46 18 18 10 20 18 46 24 64 18 84 8 112 18 112 38 86 52 74 74 86 102 96 134 95 164 86 184 76',wash:'#a9c3ba'},
    {d:'138 82 134 102 120 118 106 118 108 100 120 84',wash:'#6d9aa0'},{d:'88 88 80 108 66 116 58 108 66 92 76 82',wash:'#6d9aa0'},
    {d:'194 65 184 70 172 71',open:1,w:.7},{d:'150 42 142 58 147 82',open:1,w:.8},
    ...['122 46 116 54 121 62','104 44 98 54 104 64','86 48 80 57 86 66','124 68 118 76 124 84','106 70 100 78 106 86','70 54 66 62 70 70'].map(d=>({d,open:1,w:.5})),
    {eye:[166,56,6]}]],
  newt:[226,134,[
    {d:'172 80 190 88 198 102 194 114 206 118 212 110 206 94 194 80',pivot:[178,80],swing:-.30,wash:'#7f8a4c'},
    {d:'98 82 110 94 110 108 104 118 118 120 124 112 122 96 114 82',pivot:[106,82],swing:.30,wash:'#7f8a4c'},
    {d:'100 50 76 33 44 25 8 34 20 50 48 54 80 56',wash:'#7f8a4c',hatch:0,w:.8},
    {d:'212 68 200 54 180 47 166 38 156 46 136 49 106 45 78 48 46 50 14 48 40 62 60 74 80 84 110 89 138 86 164 87 190 83 208 78',wash:'#b5b36a'},
    {d:'144 78 158 90 160 104 150 116 138 122 152 126 162 121 174 126 171 116 175 102 173 86 162 77',pivot:[154,78],swing:.32,wash:'#b5b36a'},
    {d:'74 72 63 87 53 95 53 108 44 120 57 122 67 119 78 124 74 112 72 100 84 90 92 78',pivot:[82,76],swing:-.32,wash:'#b5b36a'},
    {d:'212 70 198 74 184 74',open:1,w:.7},{eye:[184,56,5]},
    ...[[128,60],[112,56],[96,62],[80,58],[62,64],[142,58],[104,70]].map(([x,y],i)=>({eye:[x,y,2.2+i%2]}))]],
  beast:[232,150,[
    {d:'142 92 152 108 146 124 140 138 154 140 160 128 166 108 162 90',pivot:[152,92],swing:-.26,wash:'#9a6b41'},
    {d:'78 96 88 110 84 126 78 138 92 140 98 126 100 106 94 96',pivot:[88,98],swing:.26,wash:'#9a6b41'},
    {d:'220 74 206 64 190 52 182 36 170 32 166 46 148 47 122 37 90 37 62 47 46 62 30 60 12 42 5 46 18 70 38 82 48 94 70 101 102 102 134 99 158 92 178 86 202 84 216 82',wash:'#c79a66'},
    {d:'176 36 168 18 182 20 188 40',wash:'#9a6b41',hatch:0},
    {d:'122 92 122 110 114 126 106 138 122 140 130 128 138 110 142 92',pivot:[132,94],swing:.28,wash:'#c79a66'},
    {d:'44 78 42 100 50 114 42 128 34 140 50 142 60 130 68 114 76 98 74 82',pivot:[60,84],swing:-.28,wash:'#c79a66'},
    {d:'220 76 204 80 192 78',open:1,w:.7},{eye:[192,58,5]},{eye:[220,74,3.5]},
    ...['64 58 74 54','82 50 94 47','102 48 114 47','72 70 84 66','96 62 110 59','120 60 132 58','140 62 150 60'].map(d=>({d,open:1,w:.5}))]],
  ape:[206,190,[
    {d:'114 98 126 120 128 146 122 166 138 168 146 154 144 124 136 100',pivot:[124,100],swing:-.24,wash:'#6f4f3a'},
    {d:'86 120 102 138 100 156 92 170 112 172 118 156 116 134 108 116',pivot:[98,122],swing:.24,wash:'#6f4f3a'},
    {d:'174 48 168 30 152 20 134 23 124 36 104 46 78 64 56 90 44 114 52 132 76 132 102 122 126 114 142 96 152 84 166 80 178 70 182 58',wash:'#94694a'},
    {d:'172 42 178 52 182 60 176 72 162 76 152 66 152 52 160 42',wash:'#d9b98c',hatch:0,w:.8},
    {d:'132 74 148 96 152 122 158 150 152 168 168 171 178 162 174 142 172 112 162 86 150 68',pivot:[142,78],swing:.22,wash:'#94694a'},
    {d:'52 98 44 122 57 140 50 158 38 172 62 176 76 164 80 144 92 126 86 102',pivot:[68,108],swing:-.24,wash:'#94694a'},
    {d:'150 44 162 38 174 42',open:1},{d:'180 64 168 67 158 64',open:1,w:.7},{eye:[166,48,3.6]},{d:'138 38 131 45 137 54',open:1,w:.8}]],
  // Where it all leads to, in his opinion.
  boxer:[180,250,[
    {d:'82 156 96 186 112 208 116 226 112 238 140 238 136 228 126 220 124 196 112 170 104 152',pivot:[94,156],swing:-.16,wash:'#4a4754'},
    {d:'108 98 126 106 138 96 144 102 130 118 108 114',wash:'#f3ead2',hatch:0},{d:'136 98 134 82 146 73 160 79 162 94 152 104',wash:'#b4502f'},
    {d:'68 154 62 184 48 208 38 228 36 240 62 242 60 232 66 214 80 192 92 172 96 154',pivot:[82,156],swing:.16,wash:'#4a4754'},
    {d:'74 92 65 118 65 152 82 160 102 156 109 128 107 100 92 90',wash:'#7d2439'},
    {d:'80 62 80 44 94 36 110 40 117 54 122 62 114 66 112 78 98 84 84 76',wash:'#e2b48c',hatch:.1},
    {d:'84 48 82 68 92 82 104 80 98 70 96 56',wash:'#5b3823',hatch:0},{d:'74 48 86 28 106 26 118 40 124 46 108 45 90 46',wash:'#5b3823',hatch:0},
    {eye:[109,56,3]},{d:'92 88 84 82 84 94 92 90 101 82 101 94',wash:'#35231d',hatch:0,w:.8},
    {d:'74 98 60 80 58 58 66 40 78 44 74 62 80 78 92 96',wash:'#f3ead2',hatch:0},{d:'56 42 52 24 62 11 78 12 84 26 78 42 66 48',wash:'#b4502f'},
    {d:'88 104 88 146',open:1,w:.7},{eye:[93,112,2]},{eye:[93,124,2]},{eye:[93,136,2]}]],
  finch:[210,150,[
    {d:'14 140 80 134 140 138 200 128',open:1,w:2},{d:'94 108 98 128 90 136',open:1},{d:'108 106 114 126 108 136',open:1},
    {d:'152 42 140 28 121 25 108 35 100 50 80 62 52 80 24 102 6 114 10 122 34 116 60 110 86 113 112 106 132 88 144 68 150 56',wash:'#b98a4e'},
    {d:'150 40 176 52 151 58',sharp:1,wash:'#5c4a3a',hatch:0},{d:'114 58 92 70 62 91 40 107 66 104 94 98 114 81 120 66',wash:'#7a5a3a'},
    {d:'104 76 80 90 60 100',open:1,w:.6},{d:'110 84 90 94 74 100',open:1,w:.6},{eye:[136,42,4]}]],
  beetle:[170,190,[
    ...[['54 74 28 60 12 66'],['116 74 142 60 158 66'],['46 100 20 100 8 114'],['124 100 150 100 162 114'],['54 128 30 146 28 168'],['116 128 140 146 142 168']].map(([d])=>({d,open:1,w:1.4})),
    {d:'74 24 62 10 66 2',open:1},{d:'96 24 108 10 104 2',open:1},{d:'85 18 70 24 68 38 85 42 102 38 100 24',wash:'#35231d',hatch:0},
    {d:'85 36 60 40 50 58 85 66 120 58 110 40',wash:'#4c7a5c'},{d:'85 62 54 64 42 90 46 124 64 152 85 162',wash:'#2f6b52'},{d:'85 62 116 64 128 90 124 124 106 152 85 162',wash:'#4c8a68'},
    {d:'70 74 62 96 68 128',open:1,w:.6},{d:'100 74 108 96 102 128',open:1,w:.6}]],
  skull:[160,180,[
    {d:'62 118 70 146 92 158 116 154 122 136 114 126 92 128 76 116',wash:'#d9c496'},
    {d:'126 74 128 46 108 21 74 12 40 22 19 52 22 88 40 110 62 116 74 122 96 130 118 126 122 112 130 102 126 88',wash:'#e8d8ac'},
    {d:'108 72 92 68 84 80 92 93 108 90',wash:'#35231d',hatch:0},{d:'124 94 114 98 121 107',wash:'#35231d',hatch:0},
    ...[90,97,104,111,117].map(x=>({d:`${x} 124 ${x+1} 134`,open:1,w:.7})),{d:'46 40 62 34 76 40',open:1,w:.5},{d:'62 104 58 92 66 84',open:1,w:.6}]],
}
// Swimmers, giants, walkers and what they built.
Object.assign(drawings,{
  jelly:[156,214,[
    ...['44 84 30 118 48 148 32 190','60 88 54 126 68 158 54 204','96 88 104 122 90 154 102 202','114 84 126 116 112 148 126 186'].map(d=>({d,open:1,w:.8})),
    {d:'66 82 58 108 70 130 60 158 74 174 88 156 80 130 92 108 88 82',wash:'#c0776c',hatch:0,w:.8},
    {d:'18 80 18 48 38 21 76 10 114 21 136 48 138 80 124 90 110 78 94 92 77 81 60 92 44 79 30 91',wash:'#e0a994'},
    {d:'38 46 52 30 72 22',open:1,w:.6},{d:'60 72 62 50 70 38',open:1,w:.5},{d:'96 72 96 50 88 38',open:1,w:.5}]],
  shell:[214,150,[
    ...['136 78 164 70 188 78 206 66','138 90 168 92 192 102 208 94','136 100 162 112 182 122 202 118','130 108 150 126 168 138 184 138'].map(d=>({d,open:1,w:1.3})),
    {d:'116 64 146 66 158 82 152 102 134 114 114 108',wash:'#d9a184'},{eye:[140,84,6]},
    {d:'128 72 124 42 102 21 72 14 40 25 20 52 18 84 34 112 62 127 96 123 120 104',wash:'#c98b57'},
    {d:'120 102 98 112 70 112 44 96 37 70 50 46 76 37 100 49 106 72 92 90 70 88 62 72 74 60 86 68',open:1},
    ...Array.from({length:13},(_,i)=>{const a=.5+i*tau/14;return {d:`${72+37*cos(a)} ${72+36*sin(a)} ${72+53*cos(a+.12)} ${72+52*sin(a+.12)}`,open:1,w:.6}})]],
  crawler:[200,90,[
    ...[52,74,96,118,140].map((x,i)=>({d:`${x} 60 ${x-5} 72 ${x+4} 82`,open:1,w:.9,pivot:[x,60],swing:i%2?.4:-.4})),{d:'164 48 180 34 194 38',open:1,w:.7},{d:'162 56 180 50 194 56',open:1,w:.7},
    {d:'172 60 164 38 138 23 98 16 58 22 28 36 8 58 28 66 60 68 100 70 142 68',wash:'#a58a5c'},
    ...[46,64,82,100,118].map(x=>({d:`${x} 23 ${x+7} 44 ${x+2} 66`,open:1,w:.7})),{d:'136 24 147 46 142 67',open:1},{eye:[156,45,5]}]],
  dragonfly:[214,130,[
    {d:'104 64 88 30 62 10 46 16 60 42 92 64',pivot:[104,64],swing:.16,wash:'#c9d8cc',hatch:0,w:.7},{d:'114 64 126 28 150 8 164 14 150 42 122 66',pivot:[114,64],swing:.16,wash:'#c9d8cc',hatch:0,w:.7},
    {d:'102 68 76 80 46 98 54 108 86 95 108 76',pivot:[104,68],swing:-.16,wash:'#dfe6d4',hatch:0,w:.7},{d:'116 70 138 84 162 96 158 106 130 96 110 76',pivot:[114,70],swing:-.16,wash:'#dfe6d4',hatch:0,w:.7},
    {d:'186 62 160 57 120 57 84 64 40 74 8 88 11 95 44 84 88 76 124 74 164 74',wash:'#4f8a6a'},{eye:[186,66,10]},
    ...[40,60,80,100].map((x,i)=>({d:`${x} ${76-i*4} ${x+2} ${84-i*3}`,open:1,w:.5}))]],
  longneck:[650,384,[
    {d:'382 266 390 310 386 350 380 368 420 368 422 312 428 264',pivot:[404,268],swing:-.17,wash:'#a5744a'},{d:'300 268 296 312 288 354 284 368 326 368 330 314 342 268',pivot:[320,270],swing:.17,wash:'#a5744a'},
    {d:'612 66 602 50 578 43 558 52 546 82 531 128 500 162 456 177 400 164 330 156 258 164 196 190 130 228 66 254 6 266 8 277 72 273 140 260 196 247 216 264 262 278 330 284 398 282 448 272 490 246 526 210 558 166 576 114 584 84 604 80',wash:'#d3a267'},
    {d:'420 246 424 300 416 340 408 370 460 372 460 340 468 300 478 246',pivot:[448,254],swing:.17,wash:'#d3a267'},{d:'212 232 222 290 206 332 198 370 248 372 250 338 264 296 280 244',pivot:[244,246],swing:-.17,wash:'#d3a267'},
    {d:'610 68 596 74 584 72',open:1,w:.7},{eye:[590,59,4.5]},
    ...['226 186 250 178','290 170 316 166','352 168 378 172','244 206 268 200','310 192 336 190','384 194 408 198','280 222 304 220','352 220 376 222','536 134 544 112','516 160 528 142'].map(d=>({d,open:1,w:.55}))]],
  plated:[440,262,[
    ...[[120,112,34],[158,88,44],[200,68,54],[244,60,58],[288,70,52],[326,94,40],[86,140,24]].map(([x,y,r])=>({d:`${x-r*.42} ${y+12} ${x-r*.34} ${y-r*.5} ${x+r*.10} ${y-r} ${x+r*.44} ${y-r*.42} ${x+r*.42} ${y+10}`,wash:'#b4502f'})),
    {d:'298 186 306 214 302 240 298 252 330 252 334 216 340 184',pivot:[318,186],swing:-.22,wash:'#7d7348'},{d:'196 192 190 220 182 244 180 252 214 252 218 222 230 192',pivot:[212,194],swing:.22,wash:'#7d7348'},
    {d:'40 160 20 134 30 164',sharp:1,wash:'#efe0bb',hatch:0},{d:'60 156 48 126 52 160',sharp:1,wash:'#efe0bb',hatch:0},
    {d:'424 176 408 160 380 152 350 130 304 98 246 82 184 92 130 122 78 150 28 164 4 162 10 174 46 184 92 182 134 178 158 196 212 204 272 202 322 194 356 184 386 190 416 188',wash:'#a89a5e'},
    {d:'326 172 328 206 322 236 316 252 356 254 354 222 362 176',pivot:[344,178],swing:.22,wash:'#a89a5e'},{d:'152 168 148 206 134 234 128 252 172 254 176 224 194 178',pivot:[170,180],swing:-.22,wash:'#a89a5e'},
    {d:'420 180 404 182 392 178',open:1,w:.7},{eye:[396,167,4]}]],
  glider:[280,140,[
    {d:'132 62 104 28 60 12 8 22 48 40 82 62 118 76',pivot:[128,68],swing:.22,wash:'#c79a66'},
    {d:'150 66 184 40 226 28 272 34 232 52 196 76 158 84',pivot:[150,72],swing:-.22,wash:'#c79a66'},
    {d:'112 78 100 92 92 108 112 96 130 86 152 82 170 70 188 66 224 74 190 58 170 48 146 34 156 54 142 64 124 68',wash:'#a5744a'},{eye:[176,60,3.5]}]],
  mammoth:[390,292,[
    {d:'196 196 202 230 198 262 194 280 230 280 232 250 236 200',pivot:[214,200],swing:-.20,wash:'#6e4a34'},{d:'112 196 118 226 114 256 110 278 146 280 148 244 156 202',pivot:[132,200],swing:.20,wash:'#6e4a34'},
    {d:'44 130 28 158 32 196',open:1,w:1.4},
    {d:'302 120 320 96 314 66 290 43 260 39 236 56 214 44 180 35 140 44 100 64 64 96 44 136 40 176 56 202 90 206 140 208 190 210 232 206 262 198 288 178 298 150',wash:'#9a6b46'},
    {d:'300 92 324 112 336 144 338 180 331 212 342 234 356 228 354 243 336 250 319 235 316 200 316 164 304 140 290 130',wash:'#9a6b46'},
    {d:'232 188 230 228 224 262 218 284 264 286 266 262 270 228 278 184',pivot:[254,194],swing:.20,wash:'#9a6b46'},{d:'58 176 70 218 62 250 54 284 98 286 104 252 114 218 124 188',pivot:[92,190],swing:-.20,wash:'#9a6b46'},
    {d:'294 136 310 166 336 189 366 191 376 172 372 202 340 210 308 190 284 152',wash:'#f3e8cc',hatch:.1},{d:'256 78 238 92 240 122 260 130 276 108 272 84',wash:'#7a5238'},{eye:[294,92,4.5]},
    ...['84 186 80 214','108 192 104 218','134 194 132 222','160 196 160 224','186 196 188 222','212 192 216 216','70 120 62 142','96 92 86 114','128 72 118 92','162 62 154 82','196 64 190 82','120 128 112 150','160 120 154 144','200 118 196 140'].map(d=>({d,open:1,w:.6}))]],
  walker:[140,232,[
    ...strider('#a8683f','#a8683f','#a8683f').slice(0,3),{d:'40 104 34 138 56 148 80 140 82 108 60 118',wash:'#8a6a3a'},...strider('#a8683f').slice(3),
    {d:'50 48 46 28 58 9 78 6 90 20 74 26 66 42 60 58',wash:'#35231d',hatch:0},{eye:[81,35,2.8]},
    {d:'104 14 96 222',open:1,w:1.5},{d:'105 5 96 28 113 28',sharp:1,wash:'#8d7a66',hatch:0},{d:'52 70 64 94 82 102 100 100 100 110 80 114 56 106 44 84',wash:'#a8683f'}]],
  citizen:[140,240,[
    ...strider('#e2b48c','#4a4754','#5c5346').slice(0,2),{d:'46 66 38 108 32 152 56 160 82 154 86 110 78 70 62 60',wash:'#5c5346'},...strider('#e2b48c').slice(3),
    {d:'48 34 52 14 68 5 86 13 90 30 100 35 82 39 56 40',wash:'#35231d',hatch:0},{d:'58 42 60 58 72 62 76 50',wash:'#5b3823',hatch:0},{eye:[82,39,2.6]},
    {d:'108 126 98 226',open:1,w:1.2},{d:'54 76 66 106 86 120 106 118 108 130 82 134 56 118 46 90',wash:'#5c5346'}]],
  balloon:[130,200,[
    {d:'66 8 24 24 9 64 24 104 50 130 78 130 106 104 121 64 106 24',wash:'#c65b46'},{d:'66 8 44 62 54 130',open:1,w:.7},{d:'66 8 88 62 76 130',open:1,w:.7},{d:'24 26 66 34 108 26',open:1,w:.6},
    {d:'52 130 50 160',open:1,w:.6},{d:'77 130 78 160',open:1,w:.6},{d:'46 160 82 160 78 188 50 188',sharp:1,wash:'#b9834e'}]],
  engine:[340,184,[
    {d:'240 74 236 38 227 28 268 28 259 38 256 74',sharp:1,wash:'#35231d',hatch:0},{d:'162 76 166 54 184 47 202 54 206 76',wash:'#d8a13c'},
    {d:'110 74 272 74 292 90 295 132 110 132',wash:'#3f6a58'},{d:'24 134 24 46 114 46 114 134',sharp:1,wash:'#7d2439'},{d:'12 46 17 32 121 32 126 46',sharp:1,wash:'#35231d',hatch:0},{d:'42 62 42 92 92 92 92 62',sharp:1,hatch:0},
    {d:'292 122 326 154 284 154 284 130',sharp:1,wash:'#35231d',hatch:0},{d:'20 134 296 134 296 142 20 142',sharp:1,wash:'#b9834e',hatch:0},
    ...wheel(60,148,26),...wheel(122,148,26),...wheel(178,156,18),...wheel(226,156,18),...wheel(270,158,16),{d:'60 154 226 158',open:1,w:1.4}]],
  bell:[170,196,[
    {d:'85 6 72 13 74 27 96 27 98 13',wash:'#35231d',hatch:0},{eye:[85,170,12]},{d:'85 22 60 34 50 76 42 116 18 146 152 146 128 116 120 76 110 34',wash:'#e0a93f'},{d:'20 142 17 156 153 156 150 142',wash:'#c98b2f',hatch:0},{d:'70 48 64 84 58 112',open:1,w:.7}]],
})

const things=new Map()
// `k` dots for every unit, for what is looked at from close up.
const once=(key,w,h,paint,k=1)=>{let image=things.get(key);if(!image)things.set(key,image=picture(w*k,h*k,p=>{p.scale(k,k);paint(p)}));return image}
// A drawing at rest or with one leg further, on nothing. What is never shown large
// gets fewer dots, or the zoo would not fit into a phone.
const dots={longneck:1.25,plated:1,glider:1,mammoth:1.25,ape:1,walker:1.4,citizen:1.3,crawler:1,shell:1,dragonfly:1.1,engine:1.2}
function plate(name,phase=0){
  const [w,h,shapes]=drawings[name]
  return once(name+phase,w,h,p=>ink(p,shapes,{phase}),dots[name]||1.5)
}

// ----------------------------------------------------------------- chalk and pencil
// One long stroke, painted once: ragged edges, and gaps where the board was smooth.
const stroke=(color,edge)=>once('stroke'+color+edge,512,40,p=>{
  const body=(h,paint,rough)=>fill(p,paint,()=>{
    const wide=i=>h*min(1,.35+i/4,.35+(64-i)/4)
    p.beginPath()
    for(let i=0;i<=64;i++)p.lineTo(6+i*7.8,20-wide(i)-rough*noise(i+h))
    for(let i=64;i>=0;i--)p.lineTo(6+i*7.8,20+wide(i)+rough*noise(i*3+h))
    p.fill()
  })
  body(13,edge,4);body(7.5,color,2.5)
  p.globalCompositeOperation='source-atop';p.strokeStyle=edge
  for(let i=0;i<54;i++){
    const x=noise(i)*490,y=11+noise(i*3)*18
    p.globalAlpha=.25+.5*noise(i*7);p.lineWidth=.8+1.7*noise(i*5)
    p.beginPath();p.moveTo(x,y);p.lineTo(x+8+38*noise(i*9),y+noise(i)*2);p.stroke()
  }
})
// One that gathers on its way, for whatever goes fast: dry where it begins, broad and
// wet where it ends.
const streak=(color,edge)=>once('streak'+color+edge,512,40,p=>{
  const body=(h,paint,rough)=>fill(p,paint,()=>{
    const wide=i=>h*(i/64)**.8*min(1,.45+(64-i)/5)
    p.beginPath()
    for(let i=0;i<=64;i++)p.lineTo(4+i*7.9,20-wide(i)-rough*noise(i+h)*i/64)
    for(let i=64;i>=0;i--)p.lineTo(4+i*7.9,20+wide(i)+rough*noise(i*3+h)*i/64)
    p.fill()
  })
  body(13,edge,4);body(8.5,color,3)
  p.globalCompositeOperation='destination-out';p.lineCap='round'
  for(let i=0;i<70;i++){
    const x=470*noise(i)**1.6,y=8+24*noise(i*3)
    p.globalAlpha=.9*(1-x/500);p.lineWidth=.8+1.9*noise(i*5)
    p.beginPath();p.moveTo(x,y);p.lineTo(x+30+90*noise(i*9),y+noise(i)*1.5);p.stroke()
  }
})
// From one point to another, `part` of the way.
function line(c,x0,y0,x1,y1,width,{alpha=1,part=1,color=chalk,edge=night,fast}={}){
  if(alpha<=0||part<=0)return
  const long=hypot(x1-x0,y1-y0)||1e-6,u=(x1-x0)/long,v=(y1-y0)/long,image=(fast?streak:stroke)(color,edge)
  c.save();c.globalAlpha=min(1,alpha);c.transform(u,v,-v,u,x0,y0)
  c.drawImage(image,0,0,512*min(1,part),40,0,-width/2,long*min(1,part),width)
  c.restore()
}
// The same around a bend. `swing` lets it grow from nothing, as a blow does.
function bend(c,points,width,{alpha=1,color=chalk,edge=night,dash,swing}={}){
  const n=points.length
  if(alpha<=0||n<2)return
  const run=(paint,w,a,off=0)=>{
    c.globalAlpha=min(1,a);c.strokeStyle=paint;c.lineWidth=w
    c.beginPath()
    points.forEach(([x,y],i)=>{
      const [x0,y0]=points[max(0,i-1)],[x1,y1]=points[min(n-1,i+1)],long=hypot(x1-x0,y1-y0)||1
      c.lineTo(x-(y1-y0)/long*off,y+(x1-x0)/long*off)
    })
    c.stroke()
  }
  c.lineCap='round';c.lineJoin='round'
  if(swing){
    // One blade from its thin end to its thick one and back on the other side.
    const sides=points.map(([x,y],i)=>{
      const [x0,y0]=points[max(0,i-1)],[x1,y1]=points[min(n-1,i+1)],long=hypot(x1-x0,y1-y0)||1
      return [x,y,(x1-x0)/long,(y1-y0)/long,width*.5*(.08+.92*(i/(n-1))**.8)]
    })
    c.globalAlpha=min(1,alpha)
    for(const [paint,more] of [[edge,width*.26],[color,0]]){
      const [x,y,u,v,r]=sides.at(-1),far=r+more
      c.fillStyle=paint;c.beginPath()
      for(const [x,y,u,v,r] of sides)c.lineTo(x-v*(r+more),y+u*(r+more))
      c.lineTo(x+u*far*.7-v*far*.6,y+v*far*.7+u*far*.6);c.lineTo(x+u*far*.7+v*far*.6,y+v*far*.7-u*far*.6)
      for(const [x,y,u,v,r] of sides.toReversed())c.lineTo(x+v*(r+more),y-u*(r+more))
      c.fill()
    }
  }else{
    if(dash)c.setLineDash(dash)
    run(edge,width*1.75,alpha*.9);run(color,width,alpha)
  }
  // Where the board shows through.
  if(width>.045&&!dash){
    c.lineCap='butt'
    for(const [off,...gaps] of [[-.27,.05,.09,.02,.05],[.06,.10,.07,.03,.13],[.30,.03,.06,.08,.08]]){c.setLineDash(gaps);run(edge,width*.11,alpha*.42,width*off*(swing?.6:1))}
  }
  c.setLineDash([]);c.lineCap='butt'
}
const round2=(x,y,rx,ry,from,to,n=18)=>Array.from({length:n+1},(_,i)=>{const a=from+(to-from)*i/n;return [x+cos(a)*rx,y+sin(a)*ry]})
// Stamps something painted once. Its middle stands at x, y.
function stamp(c,image,x,y,w,h,{turn=0,alpha=1,sx=1}={}){
  if(alpha<=0||!w||!h)return
  c.save();c.translate(x,y);c.rotate(turn);c.scale(sx,-1);c.globalAlpha=min(1,alpha)
  c.drawImage(image,-w/2,-h/2,w,h);c.restore()
}
// Words in chalk with their underlines, drawn from left to right for whoever reads.
function says(d,text,x,y,size,{alpha=1,part=1,lines=1,color=chalk,turn=0}={}){
  if(alpha<=0)return
  const {c,f}=d,half=size*.50*text.length,way=f.face
  d.text(text,x,y,size,{color,edge:night,width:22,alpha,turn})
  for(let i=0;i<lines;i++){
    const low=y-size*(.62+.24*i),k=half*(1-.14*i),lean=size*.05
    line(c,x-way*k,low-lean,x+way*k,low+lean,size*.24,{alpha,part:clamp(part*lines-i),color})
  }
}
const dust=(c,x,y,u,more)=>puffs(c,['#aebdb0',chalk],x,y,u,{count:6,size:.075,spread:.26,rise:.05,...more})
// Short strokes around the end of a blow.
function ticks(c,x,y,size,alpha,{from=-1,to=1,count=4,color=chalk}={}){
  for(let i=0;i<count;i++){const a=from+(to-from)*(count>1?i/(count-1):.5);line(c,x+cos(a)*size*.55,y+sin(a)*size*.55,x+cos(a)*size*(1.25+.3*(i%2)),y+sin(a)*size*(1.25+.3*(i%2)),.05,{alpha,color})}
}

// ------------------------------------------------------------------- his belongings
const board=()=>once('board',300,220,p=>{
  const box=(m,r,paint)=>fill(p,paint,()=>{p.beginPath();p.roundRect(m,m,300-2*m,220-2*m,r);p.fill()})
  box(2,16,'#1a1030');box(8,12,wood);box(11,10,'#d2a06a')
  fill(p,wood,()=>{p.fillRect(14,20,276,186);p.fillRect(20,14,264,192)})
  box(26,5,'#1a1030');box(30,3,slate)
  p.strokeStyle='#8a5c33';p.lineWidth=1.5
  for(const [x,y,w] of [[40,17,90],[160,21,70],[60,203,110],[200,199,50]]){p.beginPath();p.moveTo(x,y);p.lineTo(x+w,y+1);p.stroke()}
  // What was written here before.
  p.save();p.beginPath();p.rect(30,30,240,160);p.clip()
  for(let i=0;i<9;i++){p.globalAlpha=.05+.05*noise(i);p.strokeStyle=chalk;p.lineWidth=14+16*noise(i*3);p.beginPath();p.moveTo(20+noise(i*5)*90,40+i*17);p.lineTo(140+noise(i*7)*150,30+i*18);p.stroke()}
  p.restore()
})
// A sheet of paper with a drawing on it, `name` as in the list above.
const card=name=>{
  const [w,h]=drawings[name][1]>drawings[name][0]?[160,210]:[210,160]
  return once('card'+name,w,h,p=>{
    const image=plate(name),k=min((w-32)/image.width,(h-32)/image.height)
    fill(p,'#1a1030',()=>{p.beginPath();p.roundRect(2,2,w-4,h-4,7);p.fill()})
    fill(p,paper,()=>{p.beginPath();p.roundRect(7,7,w-14,h-14,4);p.fill()})
    fill(p,shade,()=>{p.fillRect(7,h-14,w-14,7);p.fillRect(w-14,7,7,h-14)})
    p.drawImage(image,w/2-image.width*k/2,h/2-2-image.height*k/2,image.width*k,image.height*k)
  })
}
// A page out of a book: lines of writing and perhaps a small picture.
const leaf=n=>once('leaf'+n,150,200,p=>{
  fill(p,sepia,()=>p.fillRect(0,0,150,200));fill(p,n%2?'#fbf2d8':'#f0dfb2',()=>p.fillRect(7,7,136,186));fill(p,shade,()=>p.fillRect(7,184,136,9))
  const name=[,'finch','beetle','skull','fish'][n],top=name?96:18
  if(name){const image=plate(name),k=min(100/image.width,72/image.height);p.drawImage(image,75-image.width*k/2,14,image.width*k,image.height*k)}
  p.strokeStyle='#6a5040';p.lineWidth=3
  for(let y=top;y<186;y+=11){p.setLineDash([9+9*noise(y),4,16,3,6,5]);p.beginPath();p.moveTo(16,y);p.lineTo(y>170?70:134,y);p.stroke()}
})
const leaves=5
// A shoe print on the floor.
function print(c,x,alpha,way=1){
  c.globalAlpha=alpha
  for(const [paint,g] of [[night,.014],[chalk,0]])fill(c,paint,()=>{
    polygon(c,10,x+.03*way,.018,.088+g,.020+g*.5);c.fill();polygon(c,8,x-.105*way,.018,.040+g,.017+g*.5);c.fill()
  })
}

// ------------------------------------------------------------------------ his ways
// Where a part of him was at a frame of this move, seen from where he stands now.
const roads=new Map()
function road(skill,foe){
  const key=skill.tag+'/'+foe.id
  let rows=roads.get(key)
  if(rows)return rows
  const q=physique(skill.fighter),f={id:skill.fighter,move:'special',skill:skill.id,force:skill.force,face:1,x:0,lift:0}
  let high=0,up=0,fall=0,forward=0,x=0
  rows=[null]
  for(let n=1;n<=skill.frames;n++){
    const go=skill.leap.find(([at])=>at===n)
    if(go){up=go[1];forward=go[2];fall=go[3]??.0052}
    if(go||high>0){high=max(0,high+up);up-=fall;x+=forward}
    for(const [from,to,way] of skill.travel)x+=way*(smooth((n-from)/(to-from))-smooth((n-1-from)/(to-from)))
    const p=combatPose({...f,frame:n},foe),{hip,body}=p
    rows.push({x,high,leftHand:p.leftHand,rightHand:p.rightHand,leftFoot:p.leftFoot,rightFoot:p.rightFoot,hip,
      head:[hip[0]-sin(body[2])*.80*q.spine*cos(body[1]),hip[1]+cos(body[2])*.80*q.spine+.06*q.head]})
  }
  roads.set(key,rows)
  return rows
}
function trail(d,part,from,to=d.t){
  const rows=road(d.skill,d.foe),end=clamp(floor(to),1,rows.length-1),now=rows[clamp(floor(d.t),1,rows.length-1)],list=[]
  for(let n=max(1,from);n<=end;n++)list.push([rows[n][part][0]+rows[n].x-now.x,rows[n][part][1]+rows[n].high-(d.f.lift||0)])
  return list
}
// What the match remembers of a blow: ticks since then, and where it was.
function memory({state,f},types,mine,skill){
  const seat=state.fighters.indexOf(f),e=state.fx?.findLast(e=>types.includes(e.type)&&(e.attacker===seat)===mine&&(!skill||e.skill===skill))
  return e&&{n:state.tick-e.tick,x:(e.x-f.x)*f.face,y:e.y-(f.lift||0)}
}

// ------------------------------------------------------------------------- the moves
// The height he waits for: the slate says it, a bracket of chalk stands there.
const waits=[{word:'상단',x:.16,y:1.72,lean:.42,at:[-.82,2.02]},{word:'중단',x:.40,y:1.14,lean:.0,at:[-.98,1.56]},{word:'하단',x:.34,y:.44,lean:-.10,at:[-1.00,.80]}]
function placard(d,word,{come=1,gone=0,turned=0}={}){
  const {c,force}=d,[x,y]=waits[force].at,fall=.9*gone*gone,sx=(.55+.45*out(come))*max(.04,abs(cos(turned*PI)))
  stamp(c,board(),x,y-fall,.66,.48,{turn:.05-gone*.5,alpha:(1-gone)*min(1,come*2),sx})
  if(sx>.35)d.text(word,x,y-fall,.21,{color:chalk,edge:null,alpha:(1-gone)*clamp(come*3-1),turn:.05-gone*.5})
}
// A blow that gathers chalk behind the arm and ends in short strokes. Only those are
// painted over the two of them.
function thrust(d,n,{y=d.high(n),from=-.42,lift=0,width=.10,count=4,big=.17,color=chalk}={}){
  const {c,k,edge,behind,calm}=d,a=k(n)
  if(!a)return
  const x=edge(n)
  if(!behind){ticks(c,x-.03,y,big,a,{count,color});return}
  line(c,from,y-lift,x,y,width*2.6,{alpha:a,color,fast:true})
  if(!calm)for(const way of [-1,1])line(c,from+.12*way,y-lift+way*width*2.1,x-.36,y+way*width*1.7,width*.8,{alpha:a*.75,color,fast:true})
}
// Streaks of chalk behind him on a rush.
function hurry(d,strength,seed=0){
  if(strength<=0)return
  for(let i=0;i<4;i++){
    const x=-.26-.34*noise(seed+i),y=.30+i*.38+.12*noise(seed+i*3),long=.55+.60*noise(seed+i*5)
    line(d.c,x-long,y,x,y,.085+.04*(i%2),{alpha:strength*.85,fast:true})
  }
}

const moves={
  rebuttal(d){
    const {c,t,behind,skill,force,calm,tick}=d,{from,to}=skill.parry,{word,x,y,lean}=waits[force]
    if(behind){placard(d,word,{come:clamp(t/5),gone:clamp((t-to-1)/12)});return}
    // Bright for exactly as long as a blow is answered here.
    const on=t>=from&&t<to+1,a=on?1:.32*clamp(t/3)*clamp((to+7-t)/6)
    if(a<=0)return
    const breath=on&&!calm?.012*sin(tick*.5):0
    for(const [r,w,wide] of [[.46,.065,.78],[.35,.030,.60]])bend(c,round2(x,y,r+breath,r+breath,lean-wide,lean+wide),w,{alpha:a,dash:!on&&[.07,.06]})
    if(on)for(const way of [-.5,0,.5]){const u=lean+way,r=.55+breath*2;line(c,x+cos(u)*r,y+sin(u)*r,x+cos(u)*(r+.13),y+sin(u)*(r+.13),.055)}
  },
  rebuttal2(d){
    const {c,t,behind,force,k,edge,at}=d
    answered(d)
    if(!force){
      // The hand over his head, or the long left at once.
      const a=max(k(0),k(1));if(a&&!behind){bend(c,round2(.03,1.96,.56,.56,.30,PI-.30),.07,{alpha:a});ticks(c,.03,1.98,.62,a,{from:.6,to:PI-.6,count:5})}
      thrust(d,2,{width:.13,big:.20})
    }else if(force===1){
      const y=at('rightHand')[1]
      if(behind)hurry(d,fade(t,4,8,17),3)
      // The flat hand says: one moment.
      else if(k(0)){const [x,y]=at('leftHand');for(const r of [.13,.21])bend(c,round2(x-.03,y,r,r*1.5,-1.1,1.1),.045,{alpha:k(0)})}
      thrust(d,1,{y,width:.17,big:.26,count:6})
    }else rising(d)
  },
  rebuttal3(d){
    const {c,t,behind,force,k,edge,at}=d
    answered(d)
    if(!force){
      // The way out from under it stays on the floor.
      if(behind){const rows=road(d.skill,d.foe),here=rows[clamp(floor(t),1,rows.length-1)].x;for(const [i,x] of [.22,-.02,-.26].entries())if(t>2+i*2)print(c,x-here,.9*clamp((30-t)/10))}
      thrust(d,0,{y:at('leftHand')[1],lift:.34,width:.13,big:.22,count:5});return
    }
    const y=at('rightHand')[1]
    thrust(d,0,{y,width:.17,big:.26,count:6})
    if(k(0)&&!behind)bend(c,round2(edge(0)-.22,y,.22,.38,-1.25,1.25),.075,{alpha:k(0)})
  },
  points(d){point(d,'첫째',1,[.20,.24,.28][d.force])},
  points2(d){point(d,'둘째',2,.25)},
  points3(d){
    point(d,'셋째',3,.29)
    const {c,t,behind,skill,at}=d,from=skill.hits[0].at,[lx,ly]=at('leftHand'),[rx,ry]=at('rightHand'),u=(t-from)/22
    if(behind)return
    // He holds it with both hands, open until he strikes with it.
    const held=fade(t,2,6,31),x=(lx+rx)/2,y=(ly+ry)/2,shut=out((t-8)/5),push=clamp((t-8)/5)
    if(held){
      if(shut<1)stamp(c,cover(),x+.02,y+.05,.46*(1-.4*shut),.58,{alpha:held*(1-shut),turn:.25})
      stamp(c,tome(),x+.10*push,y+.03,.24,.62,{alpha:held*min(1,shut*3),turn:.10*(1-push)})
    }
    if(u<0||u>=1)return
    dust(c,x+.24,y,u,{size:.11,spread:.42,count:8,seed:4})
    // Therefore.
    const px=d.edge(0)+.54+.08*out(u),py=d.high(0)+.72+.10*u,s=.14+.06*out(u)
    for(const [i,j] of [[0,1],[-1,-.72],[1,-.72]])for(const [paint,r] of [[night,.068],[chalk,.046]]){c.globalAlpha=clamp((1-u)*3);fill(c,paint,()=>{polygon(c,9,px-.30+i*s,py+j*s,r,r);c.fill()})}
  },
  points4(d){
    const {c,t,behind,k,skill}=d,from=skill.hits[0].at
    if(behind){
      // The step out of the line is drawn on the floor.
      const a=fade(t,5,9,34)
      if(a){print(c,-.36,a*.9);print(c,-.02,a*.9);for(let i=0;i<4;i++)line(c,-.62+i*.11,.02,-.55+i*.11,.02,.03,{alpha:a*.8})}
      return
    }
    says(d,'그러나',-.34,2.30,.27,{alpha:fade(t,5,8,36),part:(t-7)/7,lines:1})
    // Everybody sees where it comes from, and that it comes from above.
    const path=curve(trail(d,'rightHand',17,min(t,28)),true),a=t<from?.45*fade(t,17,20,60):k(0)
    bend(c,path,t<from?.045:.15,{alpha:a,dash:t<from&&[.05,.05],swing:t>=from})
    if(k(0)){const [x,y]=path.at(-1);ticks(c,x,y,.24,k(0),{from:-1.9,to:.5,count:6})}
  },
  evolve(d){
    const {c,t,behind,force,skill,k,f,at}=d,hands=['rightHand','leftHand','rightHand']
    // From the water on, one picture for every step of the way up.
    const row=[['fish',4,-1.02,.42],['newt',8,-.84,.90],...force?[['beast',13,-.70,1.40],['ape',18,-.52,1.94]]:[],...force===2?[['boxer',25,-.20,2.42]]:[]]
    if(behind){
      const rows=road(skill,d.foe),here=rows[clamp(floor(t),1,rows.length-1)].x,end=skill.land
      for(const [i,[name,n,x,y]] of row.entries()){
        if(t<n)continue
        // They stay where they were until he comes down, then the first one falls first.
        const size=.40+.05*i,come=out((t-n)/3),u=clamp((t-end+8-i*2)/14)
        stamp(c,card(name),x-here,y-(f.lift||0)-.5*u*u,...name==='boxer'?[size*1.16*come,size*1.52*come]:[size*1.31*come,size*come],{turn:(i%2?-.09:.11)+(d.calm?0:.03*sin(t*.35+i))-u*.5,alpha:1-u})
      }
      return
    }
    // The fist draws a scale of time after it.
    skill.hits.forEach((hit,n)=>{
      const a=k(n)
      if(!a)return
      const way=curve(trail(d,hands[n],hit.at-3,min(t,hit.at+6)),true)
      if(way.length<9)return
      ribbon(c,way,a)
      const [x,y]=way.at(-1),last=n===skill.hits.length-1
      ticks(c,x,y,.17+.03*n+(last?.04:0),a,{from:.35,to:2.5,count:last?6:4})
    })
    if(t<6){const [x,y]=at('rightHand');dust(c,x-.05,.10,(t-2)/9,{size:.09,seed:3})}
  },
  weave(d){
    const {c,t,behind,skill,force}=d,[from,to]=skill.duck,on=t>=from&&t<to+1
    if(behind){
      const head=trail(d,'head',1,min(t,to+4))
      bend(c,head,.055,{alpha:.95*clamp((to+12-t)/8),dash:[.10,.055]})
      hurry(d,[.4,.7,1][force]*fade(t,3,8,to+4),force*7)
      return
    }
    // What is above the line goes past.
    if(on){line(c,-.62,1.36,.78,1.36,.05);for(const x of [-.40,.0,.40])line(c,x,1.42,x,1.56,.035)}
    says(d,'실례',-.05,1.78,.21,{alpha:fade(t,4,7,to+9),part:(t-5)/8,lines:0})
  },
  weave2(d){
    const {c,t,behind,k,edge,high,skill}=d,hit=memory(d,['hit','ko'],true,skill.id)
    if(behind)return
    if(k(0)){
      const x=edge(0),y=high(0)
      bend(c,round2(x-.62,y,.62,.24,-1.9,.35),.13,{alpha:k(0),swing:true});ticks(c,x,y,.17,k(0),{from:-.8,to:1.1})
    }
    // As on the chart in the anatomy room.
    if(hit&&hit.n<40){
      const a=clamp((40-hit.n)/10),u=out(hit.n/6),x=hit.x,y=hit.y,s=.42*u
      c.globalAlpha=a;fill(c,night,()=>{polygon(c,9,x,y,.05,.05);c.fill()});fill(c,chalk,()=>{polygon(c,9,x,y,.032,.032);c.fill()})
      line(c,x,y,x-.30*u,y+s,.035,{alpha:a});line(c,x-.30*u,y+s,x-.56*u,y+s,.035,{alpha:a})
      d.text('간',x-.68,y+.42,.26,{color:chalk,edge:night,width:22,alpha:a*clamp(hit.n/4)})
    }
  },
  weave3(d){
    const {c,t,behind,skill}=d,rows=road(skill,d.foe),here=rows[clamp(floor(t),1,rows.length-1)].x
    if(!behind)return
    const a=fade(t,2,5,27)
    for(const [i,x] of [.10,-.34,-.78].entries())if(t>3+i*3)print(c,x-here,a*(.95-.2*i))
    dust(c,.12-here,.08,(t-1)/16,{size:.10,spread:.34,seed:5})
    if(t>8)says(d,'이만',-.16,2.10,.19,{alpha:fade(t,8,11,26),lines:0})
  },
  cite(d){
    const {c,t,behind,k,edge,skill,at}=d,from=skill.hits[0].at,[lx,ly]=at('leftHand'),[rx,ry]=at('rightHand'),on=fade(t,5,9,from+13),marks=d.f.face>0?'“”':'”“'
    if(!on)return
    if(behind){
      // The marks stand where his hands are, in the order in which they are read.
      d.text(marks[0],rx-.06,ry+.36,.60,{color:chalk,edge:night,width:18,alpha:on*clamp((t-8)/5)})
      if(k(0))line(c,rx,ry-.02,edge(0),ly,.30,{alpha:k(0),fast:true})
      return
    }
    // What he quotes comes off one roll and onto the other as his arms open.
    const long=hypot(lx-rx,ly-ry)||1e-6,low=-.13
    c.save();c.globalAlpha=on;c.transform((lx-rx)/long,(ly-ry)/long,-(ly-ry)/long,(lx-rx)/long,rx,ry)
    const part=min(1,long/1.70)
    c.save();c.scale(1,-1);c.drawImage(passage(),0,0,420*part,60,0,-low-.12,long,.24);c.restore()
    for(const x of [0,long])for(const [paint,g] of [[night,.018],[shade,0]]){c.fillStyle=paint;c.beginPath();c.roundRect(x-.036-g,low-.15-g,.072+2*g,.30+2*g,.03);c.fill()}
    c.restore()
    if(k(0)){d.text(marks[1],edge(0)+.10,ly+.28,.54,{color:chalk,edge:night,width:18,alpha:k(0)});ticks(c,edge(0),ly,.17,k(0),{from:-1,to:1})}
  },
  check(d){
    const {c,t,behind,k,skill,at}=d,rows=road(skill,d.foe),here=rows[clamp(floor(t),1,rows.length-1)].x,a=fade(t,13,16,36)
    if(behind){
      // Where he stood, and which way he left.
      if(a){print(c,.28-here,a);print(c,-.30-here,a);const x=-.42-here;line(c,x,.03,x-.40,.03,.05,{alpha:a,part:(t-15)/8});if(t>23)for(const s of [-1,1])line(c,x-.40,.03,x-.30,.03+s*.025,.04,{alpha:a})}
      // A high blow passes in front of his nose.
      const [from,to]=skill.duck,lean=fade(t,from-1,from+1,to+4)
      if(lean)for(const [i,y] of [1.52,1.66].entries())line(c,.62,y,-.04-.10*i,y,.075,{alpha:lean*.8,part:(t-from+1)/3,fast:true})
      return
    }
    // The flat hand, as everybody knows it from the edge of a road.
    const [x,y]=at('leftHand'),from=skill.hits[0].at,open=out((t-from+3)/3),on=fade(t,from-3,from,from+12)
    if(on){
      const s=(.42+.16*open)*(1+.10*k(0)*(1-clamp((t-from)/3)))
      stamp(c,palm(),x+.05,y+.06,s*.82,s,{alpha:on,turn:-.06})
      if(k(0))for(const r of [.40,.52])bend(c,round2(x-.06,y,r*.62,r,-.75,.75),.045,{alpha:k(0)})
    }
    says(d,'잠시',-.42,2.10,.24,{alpha:fade(t,8,11,32),part:(t-10)/6})
  },
  origin(d){
    const {c,t,behind,k,edge,high,calm}=d
    if(behind){
      // Loose pages follow him, the older ones further back.
      const a=fade(t,3,8,40)
      if(a)for(let i=0;i<(calm?6:13);i++){
        const u=((t-3)*.055+noise(i))%1,x=-.15-1.5*u-.25*noise(i*3),y=.35+1.75*noise(i*7)+.22*sin(u*5+i)
        stamp(c,leaf(i%leaves),x,y,.24,.32,{turn:-.5+u*1.8+i,alpha:a*clamp((1-u)*4)*clamp(u*7),sx:cos(t*.22+i*2)||.1})
      }
      hurry(d,fade(t,7,11,22),11);thrust(d,0,{width:.17})
      return
    }
    thrust(d,0,{big:.24,count:6})
    if(k(0))bend(c,round2(edge(0)-.24,high(0),.24,.36,-1.2,1.2),.07,{alpha:k(0)})
  },
  origin2(d){
    const {c,t,behind,f,foe,calm}=d,x=(foe.x-f.x)*f.face-.16
    if(behind)return
    for(const [i,{at,way}] of [...pages,{at:verdict,way:'last'}].entries()){
      const last=way==='last',u=(t-at)/(last?26:11)
      if(u<0||u>=1)continue
      const y={low:1.04,straight:1.40,rise:1.50,hook:1.42,last:1.42}[way],n=last?16:7,reach=last?1.15:.46
      // Ink splashes out of the page, and scraps of it fly.
      for(let j=0;j<n;j++){
        const a=j*tau/n+noise(i*9+j)*.9,r=reach*out(u*1.3)*(.45+.55*noise(i*5+j)),px=x+cos(a)*r,py=y+sin(a)*r-(last?.9:.35)*u*u,s=(last?.085:.055)*(1-u*.7)*(.6+.6*noise(j+i))
        c.globalAlpha=clamp((1-u)*3)
        if(j%3===2)stamp(c,leaf(0),px,py,s*3.4,s*4.2,{turn:a+t*.2,alpha:clamp((1-u)*3),sx:cos(t*.4+j)||.1})
        else{fill(c,'#f7ecd0',()=>{polygon(c,8,px,py,s*1.35,s*1.35);c.fill()});fill(c,sepia,()=>{polygon(c,8,px,py,s,s);c.fill()})}
      }
      if(last)bend(c,round2(x,y,.35+.75*out(u*1.5),.35+.75*out(u*1.5),0,tau,28),.06*(1-u)+.004,{alpha:1-u,color:paper,edge:sepia})
      else if(u<.55)ticks(c,x-.05,y,.20,1-u*1.8,{from:-1.2,to:1.2,color:paper})
    }
  },
}
// What was said is wrong, his own answer is right. The slate says which one it was and
// turns around, the red pencil marks both. All of it goes by the tick on which the blow was
// caught, because the answer has two parts.
function answered(d){
  const {c,t,behind,f,force,skill}=d,way=f.face,wrong=memory(d,['parry'],false),right=memory(d,['hit','ko'],true,skill.id),n=wrong?wrong.n:t+11
  if(behind){placard(d,n<16?waits[force].word:'반증',{turned:clamp((n-11)/9),gone:clamp((n-54)/14)});return}
  if(wrong&&n<24)pencil(c,range(13,i=>{const v=i/12;return [wrong.x+way*(.33-.66*v+.05*sin(v*PI)),wrong.y+.46-.92*v]}),.105,clamp(n/5),clamp((24-n)/8))
  if(!right||right.n>27)return
  // A box blow is noted where it enters the body, the fist from the floor where it leaves it.
  const [[hand,high]]=trail(d,'rightHand',skill.hits.at(-1).at,skill.hits.at(-1).at),[x,y]=force===2?[hand,high]:[right.x+.18,right.y],from=way>0?1.9:PI-1.9
  pencil(c,round2(x,y,.32,.36,from,from-way*6.9,44),.068,clamp((right.n-1)/7),clamp((28-right.n)/10))
}
// The red pencil presses first and flies off the paper at the end.
function pencil(c,points,width,part,alpha){
  const n=points.length,end=max(3,ceil(n*part))
  if(alpha<=0||part<=0)return
  const side=(more,way)=>points.slice(0,end).map(([x,y],i)=>{
    const [x0,y0]=points[max(0,i-1)],[x1,y1]=points[min(n-1,i+1)],long=hypot(x1-x0,y1-y0)||1,v=i/(n-1),r=way*(width*.5*min(1,.45+v*5)*(1-.8*v*v)+more)
    return [x-(y1-y0)/long*r,y+(x1-x0)/long*r]
  })
  c.globalAlpha=alpha
  for(const [paint,more] of [['#4a1210',.017],[red,0]]){c.fillStyle=paint;c.beginPath();for(const at of [...side(more,1),...side(more,-1).toReversed()])c.lineTo(...at);c.fill()}
}
// The way of the right fist from the floor up, for the low answer.
function rising(d){
  const {c,t,behind,k}=d,a=k(0)*clamp((t-6)/2)
  if(behind){hurry(d,fade(t,1,4,13),5);return}
  const way=curve(trail(d,'rightHand',5,min(t,14)),true)
  if(!a||way.length<3)return
  bend(c,way,.16,{alpha:a,swing:true});const [x,y]=way.at(-1);ticks(c,x,y,.22,a,{from:.5,to:2.4,count:5})
}
// One of the three numbered points.
function point(d,word,lines,size){
  const {c,t,behind,skill,force}=d,at=skill.hits[0].at,rush=skill.travel[0]
  if(behind){
    if(!skill.part)hurry(d,fade(t,rush[0],rush[0]+4,rush[1]+3)*[.6,.8,1][force],at)
    if(!skill.part&&force)dust(c,-.42,.10,(t-3)/15,{size:.08+.03*force,seed:2,count:5+force})
    thrust(d,0,{width:.12+.02*lines});return
  }
  // The word is said, and the blow draws the line under it.
  says(d,word,.12,(skill.part?2.02:2.20)-(skill.hits[0].limb==='rightHand'?.10:0),size,{alpha:fade(t,at-5,at-2,at+19),part:(t-at+1)/3,lines})
  thrust(d,0,{big:.15+.03*lines,count:3+lines})
}
// A strip of paper with the marks of a ruler.
function ribbon(c,points,alpha){
  c.lineCap='butt';c.lineJoin='round'
  for(const [paint,w] of [['#1a1030',.155],[paper,.115],[shade,.030]]){
    c.globalAlpha=alpha;c.strokeStyle=paint;c.lineWidth=w
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()
  }
  c.strokeStyle=sepia;c.lineWidth=.014
  let gone=0
  for(let i=1;i<points.length;i++){
    const [x0,y0]=points[i-1],[x1,y1]=points[i],long=hypot(x1-x0,y1-y0)
    if(!long)continue
    for(let s=.05-gone%.05;s<long;s+=.05){
      const u=s/long,x=x0+(x1-x0)*u,y=y0+(y1-y0)*u,nx=-(y1-y0)/long,ny=(x1-x0)/long,big=round((gone+s)/.05)%4===0?.055:.030
      c.beginPath();c.moveTo(x+nx*.057,y+ny*.057);c.lineTo(x+nx*(.057-big),y+ny*(.057-big));c.stroke()
    }
    gone+=long
  }
}
// A flat hand with its fingers apart, in chalk.
const palm=()=>once('palm',130,158,p=>{
  p.lineCap='round';p.lineJoin='round'
  for(const [paint,more] of [[night,12],[chalk,5],['#3f6a55',-4]]){
    p.strokeStyle=p.fillStyle=paint;p.lineWidth=17+more
    for(const line of [[46,86,33,34],[62,80,58,19],[79,80,83,21],[94,88,106,38],[48,116,18,82]]){p.beginPath();p.moveTo(line[0],line[1]);p.lineTo(line[2],line[3]);p.stroke()}
    p.beginPath();p.roundRect(40-more/2,78-more/2,62+more,64+more,18+more/2);p.fill()
  }
  p.strokeStyle=chalk;p.globalAlpha=.75;p.lineWidth=3
  for(const [x0,y0,x1,y1,x2,y2] of [[50,104,70,96,94,100],[48,116,72,112,90,120],[52,126,58,110,74,104]]){p.beginPath();p.moveTo(x0,y0);p.quadraticCurveTo(x1,y1,x2,y2);p.stroke()}
})
// The big book: its cover as he lifts it, and shut from the side as it lands.
const leather='#8c3a28'
const cover=()=>once('cover',150,190,p=>{
  p.fillStyle='#1a1030';p.beginPath();p.roundRect(0,0,150,190,10);p.fill()
  p.fillStyle=leather;p.beginPath();p.roundRect(6,6,138,178,6);p.fill();p.fillStyle='#6b2a1f';p.fillRect(6,6,20,178)
  p.strokeStyle='#e2b75c';p.lineWidth=4;p.strokeRect(38,20,92,150)
  const image=plate('finch'),k=70/image.width;p.drawImage(image,84-35,95-image.height*k/2,70,image.height*k)
})
const tome=()=>once('tome',78,200,p=>{
  p.fillStyle='#1a1030';p.beginPath();p.roundRect(0,0,78,200,8);p.fill()
  p.fillStyle=leather;p.beginPath();p.roundRect(5,5,68,190,5);p.fill()
  p.fillStyle=sepia;p.fillRect(16,10,46,180);p.fillStyle=paper;p.fillRect(19,13,40,174)
  p.strokeStyle=shade;p.lineWidth=2.5;for(let x=24;x<58;x+=6){p.beginPath();p.moveTo(x,14);p.lineTo(x+noise(x),186);p.stroke()}
  p.fillStyle='#e2b75c';for(const y of [5,181])for(const x of [5,59])p.fillRect(x,y,14,14)
})
// A strip with two lines of somebody else's words.
const passage=()=>once('passage',420,60,p=>{
  fill(p,'#1a1030',()=>p.fillRect(0,0,420,60));fill(p,paper,()=>p.fillRect(4,4,412,52));fill(p,shade,()=>p.fillRect(4,50,412,6))
  p.strokeStyle=sepia;p.lineWidth=5
  for(const [y,n] of [[19,1],[37,7]]){p.setLineDash([14+10*noise(n),6,26,7,10,5,20,8]);p.beginPath();p.moveTo(18,y);p.lineTo(y>30?330:402,y);p.stroke()}
})

// ----------------------------------------------------------------- the great old book
// Its pages are the place. Every one is a landscape in ink with a little wash: `far`
// painted once, the floor in tiles, and what lives there drawn anew all the time.
const M=30, brink=372, tile=720
// A window that grows by a few dots needs no new pictures.
const room=w=>ceil(w/60)*60, fine=w=>w<620?1.5:1.15
// Words in the book and on its last board are set directly: as pictures they would weigh
// more than the zoo. `size` is their height.
function letter(c,text,x,y,size,{color=sepia,wide=1e4,alpha=1,turn=0}={}){
  if(alpha<=0)return
  c.save();c.font=fonts.ko;c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.globalAlpha=alpha
  const k=min(size/100,wide/c.measureText(text).width)
  c.translate(x,y);c.rotate(turn);c.scale(k,k);c.fillText(text,0,3);c.restore()
}
const wash=(p,color,alpha,x,y,w,h)=>{p.globalAlpha=alpha;p.fillStyle=color;p.fillRect(x,y,w,h);p.globalAlpha=1}
const grade=(p,y0,y1,...stops)=>{const g=p.createLinearGradient(0,y0,0,y1);stops.forEach((color,i)=>g.addColorStop(i/(stops.length-1),color));return g}
// Lines as an engraver lays them: broken, and closer where it is darker.
function lay(p,x0,x1,y0,y1,step,{alpha=.5,color=sepia,wave=0,width=1.3,seed=0,closer=1}={}){
  p.strokeStyle=color;p.lineCap='round'
  for(let y=y0,i=0;y<y1;y+=step*(1+(closer-1)*(y-y0)/(y1-y0)),i++)for(let x=x0+70*noise(seed+i);x<x1;){
    const long=40+150*noise(seed+i*7+x*.01),end=min(x1,x+long)
    p.globalAlpha=alpha*(.5+.5*noise(x+i));p.lineWidth=width*(.6+.7*noise(x*.1+i))
    p.beginPath();for(let j=0;j<=4;j++){const X=x+(end-x)*j/4;p.lineTo(X,y+wave*sin(X*.045+i*1.7))}p.stroke()
    x+=long+10+46*noise(seed+i*5+x*.013)
  }
  p.globalAlpha=1
}
const land=(p,points,look,width=2.4)=>ink(p,[{p:points,...look}],{width})
const pen=(p,points,width,seed=0)=>nib(p,curve(points,true),width,{open:true,seed})
// Many short strokes at once: [x, y, x, y, x, y] each.
const strokes=(p,rows,width,color=sepia)=>{
  p.strokeStyle=color;p.lineWidth=width;p.lineCap='round';p.beginPath()
  for(const [x,y,u,v,s,t] of rows){p.moveTo(x,y);p.quadraticCurveTo(u,v,s,t)}
  p.stroke()
}
const range=(n,make)=>Array.from({length:n},(_,i)=>make(i))
// A frond with its leaves, from x, y on along an angle that sinks.
function frond(p,x,y,angle,long,sink,color,seed){
  const spine=[[x,y]];let a=angle
  for(let i=0;i<12;i++){a+=sink*(.3+i/9);const [u,v]=spine.at(-1);spine.push([u+cos(a)*long/12,v+sin(a)*long/12])}
  p.lineCap='round'
  for(const [paint,w] of [[color,2.6],[sepia,1]]){
    p.strokeStyle=paint;p.lineWidth=w*(long/110);p.beginPath()
    for(let i=1;i<spine.length;i++)for(const way of [-1,1]){
      const [u,v]=spine[i],b=atan2(v-spine[i-1][1],u-spine[i-1][0])+way*(1.0+.2*noise(seed+i)),l=long*.23*sin(PI*(i+1.5)/14.5)
      p.moveTo(u,v);p.quadraticCurveTo(u+cos(b)*l*.6,v+sin(b)*l*.6,u+cos(b)*l,v+sin(b)*l+l*.22)
    }
    p.stroke()
  }
  pen(p,spine.filter((_,i)=>i%3===0),2.2*long/110,seed)
}
// A few of them are painted, the wood is made of prints.
function treefern(p,x,y,h,n,mirror){
  const image=once('fern'+n,430,480,q=>grow(q,215,476,300,n*19+7,'#8d9a52')),k=h/300
  p.save();p.translate(x,y);if(mirror)p.scale(-1,1);p.drawImage(image,-215*k,-476*k,430*k,480*k);p.restore()
}
function grow(p,x,y,h,seed,color){
  const w=h*.055,bend=(noise(seed)-.5)*h*.12
  land(p,[[x-w*1.5,y],[x-w+bend*.5,y-h*.5],[x-w*.8+bend,y-h],[x+w*.8+bend,y-h],[x+w+bend*.5,y-h*.5],[x+w*1.6,y]],{wash:'#a07a4c'},h/130)
  for(let i=1;i<11;i++){const v=i/11,m=x+bend*v;pen(p,[[m-w*.9,y-h*v],[m,y-h*v+w*.5],[m+w*.9,y-h*v]],h/170,i)}
  for(let i=0;i<9;i++)frond(p,x+bend,y-h,-PI/2+(i-4)*.36+(noise(seed+i)-.5)*.2,h*(.52+.14*noise(seed+i*3)),(i-4)*.055+(i<4?-.02:.02),color,seed+i)
}
function acacia(p,x,y,h,seed){
  for(const [a,b] of [[-.42,-.78],[.05,-.86],[.46,-.74]])pen(p,[[x,y],[x+h*.03,y-h*.4],[x+h*a*.6,y-h*.62],[x+h*a,y+h*b]],h/26,seed)
  land(p,[[x-h*.82,y-h*.72],[x-h*.60,y-h*.92],[x-h*.12,y-h*1.03],[x+h*.42,y-h*.98],[x+h*.84,y-h*.78],[x+h*.40,y-h*.70],[x-h*.10,y-h*.76],[x-h*.44,y-h*.69]],{wash:'#8f8d4a'},h/52)
  strokes(p,range(16,i=>{const u=noise(seed+i)*1.4-.7,v=.76+.18*noise(seed+i*3)*(1-abs(u));return [x+h*u,y-h*v,x+h*(u+.05),y-h*(v+.06),x+h*(u+.10),y-h*v]}),h/90)
}
function house(p,x,y,w,h,seed,far){
  const gable=noise(seed)>.45,top=y-h,color=far?'#b7a7ad':['#c9a07c','#b98a78','#a99a86','#c2ab8a'][seed%4]
  const walls=gable?[[x,y],[x,top],[x+w/2,top-w*.42],[x+w,top],[x+w,y]]:[[x,y],[x,top],[x+w*.08,top-w*.24],[x+w*.92,top-w*.24],[x+w,top],[x+w,y]]
  if(far){fill(p,color,()=>{p.beginPath();along(p,walls);p.fill()});p.strokeStyle=sepia;p.lineWidth=1.1;p.stroke();return}
  land(p,walls,{sharp:1,wash:color,hatch:.10},2)
  land(p,[[x+w*.68,top-w*.14],[x+w*.68,top-w*.52],[x+w*.84,top-w*.52],[x+w*.84,top-w*.06]],{sharp:1,wash:'#8d5a48',hatch:0},1.7)
  const rows=max(1,floor(h/34)),columns=max(1,floor(w/26))
  for(let i=0;i<rows;i++)for(let j=0;j<columns;j++){
    const u=x+(j+.5)*w/columns-5.5,v=top+12+i*33
    fill(p,sepia,()=>p.fillRect(u-1.6,v-1.6,14.2,20.2));fill(p,noise(seed*3+i*5+j)>.45?'#f2c65a':'#8b8794',()=>p.fillRect(u,v,11,17))
  }
}

const ages=[
  // The title.
  {name:'',far(p,W,H){
    const m=W<800?9:26
    p.strokeStyle=sepia;p.globalAlpha=.75
    for(const [d,wide] of [[0,3],[8,1.2]]){p.lineWidth=wide;p.beginPath();for(const [l,r] of [[M+m,W/2-m],[W/2+m,W-M-m]])p.rect(l+d,78+d,r-l-2*d,H-104-2*d);p.stroke()}
    p.globalAlpha=1
    const x=M+(W/2-M)/2+2,k=min(1,(W-2*M)/900)
    for(const [name,u,v,s] of [['finch',0,142,.95],['beetle',-86,250,.72],['skull',84,252,.80]]){const [W,H]=drawings[name],q=s*k*1.05;p.drawImage(plate(name),x+u*k*1.1-W*q/2,86+(v-86)*(.55+.45*k)-H*q/2,W*q,H*q)}
  }},
  {name:'제1장 물',floor:'#8fb0a4',far(p,W,H){
    p.fillStyle=grade(p,60,H,'#dfe3c4aa','#8dbab4cc','#4f8d95d8');p.fillRect(0,0,W,H)
    // Light falls down from above.
    for(let i=0;i<7;i++){const x=W*(i+.3*noise(i))/7;p.globalAlpha=.20;fill(p,'#fff6d8',()=>{p.beginPath();p.moveTo(x,96);p.lineTo(x+34,96);p.lineTo(x-80,H);p.lineTo(x-190,H);p.fill()})}
    p.globalAlpha=1
    lay(p,0,W,92,112,8,{alpha:.75,wave:4,width:1.8});lay(p,0,W,126,H,15,{alpha:.42,closer:.55,wave:1.5,seed:9,color:'#234a52'})
    for(const [u,w,h,c] of [[.04,190,130,'#6f9f9c'],[.30,150,64,'#7fada6'],[.74,170,84,'#7fada6'],[.97,230,170,'#6f9f9c']]){
      const x=u*W;land(p,[[x-w*.5,H+14],[x-w*.42,H-h*.4],[x-w*.22,H-h*.9],[x-w*.05,H-h],[x+w*.12,H-h*.72],[x+w*.30,H-h*.78],[x+w*.44,H-h*.3],[x+w*.55,H+14]],{wash:c},2)}
  }},
  {name:'제2장 땅',floor:'#b3b178',far(p,W,H){
    p.fillStyle=grade(p,60,H,'#e9deb0aa','#cdd29acc','#a9bb8ad0');p.fillRect(0,0,W,H)
    p.globalAlpha=.8;fill(p,'#fbefc4',()=>{polygon(p,26,W*.62,168,44,44);p.fill()});p.globalAlpha=1
    lay(p,0,W,104,H-60,17,{alpha:.26,seed:4})
    p.globalAlpha=.45;for(let i=0;i<9;i++)treefern(p,W*(i+.5)/9+20*noise(i),H-20,120+46*noise(i*3),i%2,i%3);p.globalAlpha=1
    // The water they come from.
    wash(p,'#8db3a4',.75,0,H-34,W,48);lay(p,0,W,H-32,H+4,7,{alpha:.7,wave:1.2,seed:2})
    for(const [u,h,n] of W<700?[[.10,236,0],[.93,250,1],[.62,150,1]]:[[.135,300,0],[.90,330,1],[.42,210,1]])treefern(p,W*u,H+4,h,n,n===1&&u<.5)
  }},
  {name:'제3장 모래',floor:'#dcae68',far(p,W,H){
    p.fillStyle=grade(p,60,H,'#f0dfb0aa','#efc98acc','#e6ac66d0');p.fillRect(0,0,W,H)
    const x=W*.30
    fill(p,'#e07a43',()=>{polygon(p,30,x,176,52,52);p.fill()})
    p.strokeStyle=sepia;p.lineWidth=1.6;for(let r=62;r<190;r+=13){p.globalAlpha=.5*(1-r/200);p.beginPath();for(let a=0;a<30;a++){const b=a*tau/30+r;p.moveTo(x+cos(b)*r,176+sin(b)*r);p.arc(x,176,r,b,b+.13)}p.stroke()}
    p.globalAlpha=1;lay(p,0,W,300,H-10,13,{alpha:.26,seed:6})
    for(const [y,h,color,seed] of [[H-34,74,'#e2b676',3],[H-10,62,'#d6a05a',8]]){
      const top=Array.from({length:13},(_,i)=>[W*i/12,y-h*(.35+.65*noise(seed+i))])
      land(p,[[-20,H+20],[-20,y],...top,[W+20,y],[W+20,H+20]],{wash:color,hatch:0},2.4)
      // The side away from the sun.
      strokes(p,top.slice(1,12).flatMap(([u,v],i)=>v<top[i+2][1]?range(9,j=>[u+4+j*8,v+4+j*4,u+14+j*8,v+22+j*3,u+16+j*8,v+38+j*2]):[]),1.2)
    }
  }},
  {name:'제4장 들',floor:'#c4b06a',far(p,W,H){
    p.fillStyle=grade(p,60,H,'#e6c7a4aa','#e2a27ccc','#f0c878e0');p.fillRect(0,0,W,H)
    const x=W*.66,y=H-26
    fill(p,'#f6dd92',()=>{polygon(p,34,x,y,70,70);p.fill()})
    for(let i=1;i<32;i++){const a=-PI*i/32,l=150+120*noise(i);p.globalAlpha=.55;p.strokeStyle='#9c4a34';p.lineWidth=1.8;p.beginPath();p.moveTo(x+cos(a)*86,y+sin(a)*86);p.lineTo(x+cos(a)*l,y+sin(a)*l);p.stroke()}
    p.globalAlpha=1;lay(p,0,W,108,250,19,{alpha:.30,seed:8,color:'#7a3f34'})
    land(p,[[-20,H+20],[-20,y-24],[W*.12,y-52],[W*.27,y-20],[W*.46,y-34],[W*.63,y-8],[W*.82,y-40],[W+20,y-18],[W+20,H+20]],{wash:'#b48a62',hatch:0},2)
    lay(p,0,W,y+2,H,7,{alpha:.45,seed:3})
    for(const [u,h] of [[.10,170],[.36,92],[.52,70],[.88,190]])acacia(p,W*u,H+2,h,floor(u*50))
    strokes(p,range(floor(W/6),i=>{const u=i*6+6*noise(i);return [u,H+4,u+1,H-7,u+5,H-12-9*noise(i*5)]}),1.3)
  }},
  {name:'제5장 도시',floor:'#a3968f',far(p,W,H){
    p.fillStyle=grade(p,60,H,'#d9cbb4aa','#b3a3b4cc','#c9aeb0d8');p.fillRect(0,0,W,H)
    lay(p,0,W,104,300,16,{alpha:.28,seed:5})
    p.globalAlpha=.72;for(let i=0,x=-10;x<W;i++){const w=34+40*noise(i*3);house(p,x,H,w,120+120*noise(i*7+2),i,true);x+=w-2}p.globalAlpha=1
    // The clock tower.
    const x=W*(W<700?.80:.90);land(p,[[x-24,H],[x-24,146],[x,90],[x+24,146],[x+24,H]],{sharp:1,wash:'#a98a72'},2.2)
    fill(p,'#f8efd2',()=>{polygon(p,20,x,166,16,16);p.fill()});p.strokeStyle=sepia;p.lineWidth=2.4;p.beginPath();p.arc(x,166,16,0,tau);p.moveTo(x,155);p.lineTo(x,166);p.lineTo(x+9,171);p.stroke()
    // Rails run over the arches.
    const y=300;fill(p,'#b39a86',()=>p.fillRect(0,y,W,H-y));fill(p,sepia,()=>{p.fillRect(0,y-3,W,3.4);p.fillRect(0,y+12,W,1.6)})
    for(let u=-20;u<W;u+=74){land(p,[[u+8,H+6],[u+8,y+44],[u+18,y+27],[u+37,y+20],[u+56,y+27],[u+66,y+44],[u+66,H+6]],{wash:'#6f6474',hatch:0},1.9)}
    for(let i=0,u=-24;u<W;i++){const w=70+46*noise(i*5);if(i%3!==1)house(p,u,H+6,w,64+66*noise(i*9),i*3+1);u+=w+(i%3?6:26)}
  }},
  {name:'',far(p,W,H){pen(p,[[M+40,H],[W*.3,H+2],[W*.7,H-1],[W-M-40,H]],2.6,3)}},
]
const last=ages.length-1
// One old sheet lies under all of them. Its stains have no edges, a few dots will do.
const parchment=()=>once('parchment',1280,560,p=>{
  fill(p,'#ecdcb2',()=>p.fillRect(0,0,1280,560))
  for(let i=0;i<34;i++){p.globalAlpha=.05+.07*noise(i*3);fill(p,i%3?'#c79f58':'#fff5d8',()=>{polygon(p,14,noise(i)*1280,noise(i*7)*560,14+80*noise(i*5),10+50*noise(i*11),i);p.fill()})}
},.4)
const sheet=(p,W)=>{const image=parchment(),q=image.width/1280;p.drawImage(image,(640-W/2)*q,0,W*q,image.height,0,0,W,560)}
// The picture sinks for whoever flies high: above its edge the first rows go on, upside down.
const above=(c,image,x,w)=>{c.save();c.translate(0,-10);c.scale(1,-1);c.drawImage(image,0,0,image.width,60*image.width/w,x,0,w,100);c.restore()}
const top=-110
const far=(k,w)=>once('far'+k+'/'+w,w+2*M,brink+12,p=>{sheet(p,w+2*M);ages[k].far(p,w+2*M,brink+12)},fine(w))
// The ground they stand on, on a strip that goes round.
const row=i=>7+i*i*1.35
const soil=k=>once('soil'+k,tile,190,p=>{
  const color=ages[k].floor
  fill(p,'#ecdcb2',()=>p.fillRect(0,0,tile,190));p.fillStyle=grade(p,0,190,color+'f0',color+'b0',color+'70');p.fillRect(0,0,tile,190)
  fill(p,sepia,()=>{p.globalAlpha=.8;p.fillRect(0,0,tile,2)});p.globalAlpha=1
  const round3=(x,run)=>{for(const m of [-tile,0,tile]){p.save();p.translate(x+m,0);run();p.restore()}}
  p.globalAlpha=.62;p.strokeStyle=sepia;p.lineCap='round'
  for(let i=1;i<11;i++){
    const y=row(i),n=k===5?round(26-i*1.3):round(17-i),s=.5+i*.12
    p.lineWidth=1.1+s*.6;p.beginPath()
    for(let j=0;j<n;j++)for(const m of [-tile,0,tile]){
      const x=(j+(i%2)*.5+(k===5?0:.5*noise(i*31+j)))*tile/n+m,u=k===5?tile/n*.42:(18+26*noise(i*7+j))*s
      if(x+u<0||x-u>tile)continue
      if(k===5){p.moveTo(x-u,y+u*.30);p.quadraticCurveTo(x-u,y-u*.28,x,y-u*.28);p.quadraticCurveTo(x+u,y-u*.28,x+u,y+u*.30)}
      else if(k===4){for(const q of [-5,0,5]){p.moveTo(x+q*s*.5,y);p.lineTo(x+q*s,y-(9+5*noise(i+j))*s)}}
      else{p.moveTo(x-u,y);p.quadraticCurveTo(x,y+(k===3?-7:6)*s,x+u,y)}
    }
    p.stroke()
  }
  const lies=[[],[['star',120,60],['cone',330,120],['star',560,150],['cone',640,40]],[['foot',90,110],['foot',190,96],['foot',290,112],['foot',390,97],['foot',490,111],['foot',590,98],['foot',690,112]],[['paw',140,118],['paw',420,96],['bone',600,140]],[['stone',90,120],['stone',400,70],['stone',610,150]],[]][k]
  for(const [what,x,y] of lies)round3(x,()=>{
    p.globalAlpha=.9
    if(what==='star')land(p,Array.from({length:10},(_,i)=>{const a=i*tau/10,r=i%2?7:19;return [cos(a)*r,y+sin(a)*r*.42]}),{sharp:1,wash:'#c98b57',hatch:0},2)
    if(what==='cone')land(p,[[-22,y+3],[8,y-9],[20,y-2],[14,y+9]],{wash:'#e6c79a',hatch:.2},2)
    if(what==='foot')for(const a of [-.7,-.1,.5]){p.strokeStyle=sepia;p.lineWidth=3;p.beginPath();p.moveTo(0,y);p.lineTo(cos(a)*15,y+sin(a)*8);p.stroke()}
    if(what==='paw')land(p,[[-46,y],[-20,y-13],[30,y-13],[52,y-4],[38,y+3],[50,y+10],[20,y+12],[-24,y+13]],{wash:'#a87238',hatch:0},2)
    if(what==='bone')land(p,[[-40,y-3],[-48,y-9],[-34,y-9],[-28,y-3],[28,y-1],[36,y-8],[46,y-3],[40,y+3],[45,y+9],[32,y+8],[-30,y+4],[-42,y+9]],{wash:'#f3e8cc',hatch:0},2)
    if(what==='stone')land(p,[[-26,y+6],[-20,y-8],[2,y-14],[22,y-6],[28,y+6]],{wash:'#9a8f78'},2)
  })
  p.globalAlpha=1
},1.15)

// What lives on a page: `n` ticks after it was opened, `l` to `r` the part that is
// looked at. Pictures change every few ticks, like drawings in a flip-book, and what is
// heavy takes its time.
function life(c,k,w,n,{shift,calm,l,r}){
  const slim=w<620,s=slim?.60:clamp(w/960,.8,1.12),step=calm?0:[0,1,0,-1][floor(n/5)%4],beat=calm?0:floor(n/4)%2,slow=!calm&&floor(n/9)%2?-.8:.8,run=calm?n*.35:n
  const put=(name,x,y,size,{phase=step,turn=0,alpha=1,mirror}={})=>{
    const image=plate(name,phase),W=drawings[name][0]*size*s,H=drawings[name][1]*size*s,X=x*w-shift*.5
    if(X+W*.62<l||X-W*.62>r)return
    c.save();c.translate(X,y);if(turn)c.rotate(turn);if(mirror)c.scale(-1,1);c.globalAlpha=alpha
    c.drawImage(image,-W/2,-H,W,H);c.restore();c.globalAlpha=1
  }
  if(k===1){
    for(const [x,i] of [[-.43,0],[-.37,1],[.30,2],[.37,3],[.44,4]]){
      const X=x*w-shift*.6
      if(X+40<l||X-40>r)continue
      for(const [paint,wide] of [[sepia,13],['#7f9a4e',8.5]]){
        c.strokeStyle=paint;c.lineWidth=wide*s;c.lineCap='round';c.beginPath();c.moveTo(X,brink+16)
        for(let j=1;j<=6;j++)c.lineTo(X+sin(j*.95+i*2+run*.09)*j*3.4*s,brink+16-j*(24+7*(i%3))*s)
        c.stroke()
      }
    }
    put('fish',-.27+run*.0026,206+5*sin(run*.12),1.12);put('jelly',.155,(slim?252:196)+12*sin(run*.07),.92,{turn:.06*sin(run*.07)});put('jelly',-.44,176-10*sin(run*.08),.55,{turn:-.08})
    for(let i=0;i<5;i++)put('fish',.03+.055*i+run*.0040-.03*(i%2),(slim?148:118)+16*(i%3)+4*sin(run*.2+i),.27,{phase:(step+i)%2})
    put('shell',.43-run*.0008,330+5*sin(run*.1),.66,{mirror:1});put('crawler',-.10+run*.0010,brink+26,.62)
  }else if(k===2){
    put('dragonfly',-.24+run*.0016,168+7*sin(run*.16),.72,{phase:beat*2-1,turn:-.08});put('dragonfly',(slim?.30:.17)-run*.0010,(slim?178:82)+5*sin(run*.2),.45,{phase:1-beat*2,mirror:1})
    put('newt',-.12+run*.0010,brink+16,.70);put('newt',.265+run*.0016,brink+28,1.26)
  }else if(k===3){
    put('glider',-.42+run*.0030,134+6*sin(run*.1),.62,{phase:step});put('glider',(slim?.26:.40)+run*.0022,slim?152:196,.42,{phase:-step})
    put('longneck',-.12+run*.0010,brink+16,1.02,{phase:slow});put('plated',.335+run*.0008,brink+28,.62,{phase:-slow})
  }else if(k===4){
    put('mammoth',-.37+run*.0009,brink+18,.86,{phase:slow});put('mammoth',-.04+run*.0007,brink+4,.40,{phase:-slow})
    for(const [i,[name,x,size]] of [['ape',.185,.56],['walker',.265,.60],['walker',.345,.68],['walker',.43,.78]].entries())put(name,x+run*.0014,brink+24,size,{phase:i%2?step:-step})
  }else if(k===5){
    const x=-.42+run*.0052
    for(let i=0;i<5;i++){const u=((run*.02+i/5)%1),X=(x+.115*s)*w-u*95*s-shift*.5,Y=296-150*s-u*46;if(X>l-40&&X<r+40){c.globalAlpha=.85*(1-u);fill(c,sepia,()=>{polygon(c,9,X,Y,(11+20*u)*s+2,(10+16*u)*s+2);c.fill()});fill(c,'#efe6d2',()=>{polygon(c,9,X,Y,(11+20*u)*s,(10+16*u)*s);c.fill()})}}
    c.globalAlpha=1
    put('engine',x,300,.74,{phase:0});put('balloon',.185,(slim?222:186)-run*.30,.80,{phase:0,turn:.04*sin(run*.05)});put('balloon',-.44,126-run*.2,.40,{phase:0})
    for(const [i,[px,size]] of [[-.22,.78],[.24,.86],[.42,.80]].entries())put('citizen',px+run*.0013*(i===2?-1:1),brink+24,size,{phase:i%2?step:-step,mirror:i===2})
  }
}
// The caption hangs on the page on a slip of its own.
function slip(c,w,text,alpha=1){
  const slim=w<620,X=w*(slim?.25:.34),W=slim?112:176,H=slim?27:40,y=slim?92:98
  c.globalAlpha=alpha
  c.fillStyle=sepia;c.fillRect(X-W/2-2.5,y-H/2-2.5,W+5,H+5);c.fillStyle='#f6ebca';c.fillRect(X-W/2,y-H/2,W,H)
  c.globalAlpha=1;letter(c,text,X,y+1,slim?18:28,{alpha})
}
// One page as far as it lies between `l` and `r`.
function page(c,k,w,n,{shift=0,calm,l=-w/2-20,r=w/2+20}={}){
  const W=room(w)+2*M,blank=!k||k===last
  c.globalAlpha=1
  if(blank){c.save();c.translate(-w/2-M,-10);c.save();c.scale(1,-1);sheet(c,w+2*M);c.restore();sheet(c,w+2*M);ages[k].far(c,w+2*M,brink+12);c.restore()}
  else{const image=far(k,room(w)),x=-W/2-clamp(shift*.14,-10,10);above(c,image,x,W);c.drawImage(image,x,-10,W,brink+12)}
  const slim=w<620,seen=l<w/2&&r>0,put=(text,x,y,size)=>letter(c,text,x,y,size,{wide:slim?w/2-34:w*.27})
  life(c,k,w,n,{shift,calm,l,r})
  if(!k&&r>0){
    // Clear of the one who stands in front of it.
    const x=w*(slim?.25:.325)
    if(slim){put('종의',x,160,52);put('기원',x,218,52)}else put('종의 기원',x,186,88)
    if(seen){c.fillStyle='#9c2f24';c.fillRect(x-w*.11,slim?256:246,w*.22,3)}
    put('다윈의불독',x,284,slim?18:26)
  }else if(k<last&&seen)slip(c,w,ages[k].name)
  if(blank){
    if(k)return
    // The lines of a title page run on to where they stand.
    c.fillStyle=sepia;c.globalAlpha=.8;c.fillRect(-w/2-20,brink,w+40,2)
    c.globalAlpha=.34;c.beginPath();for(let i=1;i<11;i++)c.rect(-w/2-20,brink+row(i)-.5-.06*i,w+40,1+.12*i);c.fill()
    c.globalAlpha=1;return
  }
  const image=soil(k)
  for(let x=-w/2-30-((shift%tile)+tile)%tile;x<w/2+30;x+=tile)if(x<r&&x+tile>l)c.drawImage(image,x,brink,tile,190)
}

// ------------------------------------------------------------------ turning the pages
const gutter=()=>once('gutter',120,8,p=>{
  const g=p.createLinearGradient(0,0,120,0);for(const [k,a] of [[0,'00'],[.36,'2c'],[.485,'8c'],[.5,'c0'],[.515,'70'],[.66,'20'],[1,'00']])g.addColorStop(k,'#2a1a10'+a)
  p.fillStyle=g;p.fillRect(0,0,120,8)
})
const rim=()=>once('rim',26,8,p=>{for(const [x,a] of [[24,.75],[19,.5],[14,.4],[9,.3],[4,.2]]){p.globalAlpha=a;fill(p,'#5d4024',()=>p.fillRect(x,0,1.8,8))}})
function binding(c,w){
  const wide=min(120,w*.22),side=w<620?13:26
  c.globalAlpha=1;c.drawImage(gutter(),-wide/2,top,wide,670)
  c.drawImage(rim(),w/2-side+2,top,side,670);c.save();c.scale(-1,1);c.drawImage(rim(),w/2-side+2,top,side,670);c.restore()
}
// Which page is open after so many blows, for how long, and how far they have walked on it.
function open(i,frame,d){
  let k=1,start=1,step=0
  for(let j=0;j<=i;j++)if(pages[j].turn){k++;start=pages[j].at;step=0}else step++
  const rows=road(own(10,'origin2'),d.foe),way=n=>rows[clamp(floor(n),1,rows.length-1)].x
  return {k,n:frame-start+step*13,shift:(way(frame)-way(start))*d.unit*d.f.face}
}
function turning(d,old,fresh,u){
  const {c,width:w,calm}=d,L=w/2+20,look=({k,n,shift},l,r)=>page(c,k,w,n,{shift,calm,l,r})
  const part=(l,r,run)=>{c.save();c.beginPath();c.rect(l,top,r-l,670);c.clip();run();c.restore()}
  if(calm){
    // Nothing flies about: the new page comes in from the side.
    const x=L-2*L*smooth(u);part(-L,x,()=>look(old,-L,x));part(x,L,()=>look(fresh,x,L));return
  }
  part(-L,0,()=>look(old,-L,0));part(0,L,()=>look(fresh,0,L))
  // The sheet stands up, bows and falls to the other side: five strips of it, each at
  // an angle of its own. Its back shows the next page.
  // They meet on whole dots of the screen, or the seams would show.
  const n=5,turn=PI*smooth(u),{a:dot=1,e:left=0}=c.getTransform?.()||{},snap=x=>(round(x*dot+left)-left)/dot;let X=snap(0)
  const rows=range(n,i=>{const a=clamp(turn+1.5*sin(turn)*((i+.5)/n-.42),0,PI),from=X;X=snap(X+cos(a)*L/n);return {i,a,from,to:X}})
  const edge=X
  c.globalAlpha=.20*sin(turn);c.fillStyle='#2a1a10';c.fillRect(min(edge,0)-34,top,abs(edge)+68,670);c.globalAlpha=1
  for(const {i,a,from,to} of turn<PI/2?rows:rows.toReversed()){
    const wide=abs(to-from),front=to>from
    if(wide<.6)continue
    const l=front?i*L/n:-(i+1)*L/n,r=l+L/n,k=wide/(L/n)
    c.save();c.transform(k,0,0,1,min(from,to)-l*k,0)
    c.beginPath();c.rect(l,top,L/n,670);c.clip()
    look(front?old:fresh,l,r)
    c.globalAlpha=clamp(.42*(1-abs(cos(a)))+(front?.02:.05));c.fillStyle='#3a2414';c.fillRect(l,top,L/n,670)
    c.restore()
  }
  c.globalAlpha=1;c.fillStyle='#fff6dc';c.fillRect(edge-1.5,top,3,670);c.fillStyle='#5d4024';c.fillRect(edge+(edge>0?1.5:-2.7),top,1.2,670)
}

// ----------------------------------------------------------------- the last page
const since=(frame,{stop})=>frame<verdict?-1:frame<verdict+1?max(0,22-stop):22+frame-verdict
// Behind the paper: the lecture hall, and on its blackboard the fist as a figure.
const hall=w=>once('hall/'+w,w+60,560,p=>{
  const W=w+60,H=brink+6,slim=w<620,q=slim?.90:min(1.6,w/600),x=W/2-(slim?0:w*.06),y=slim?196:226
  p.fillStyle=grade(p,0,H,'#35594a','#284637','#223c30');p.fillRect(0,0,W,H)
  for(let i=0;i<26;i++){p.globalAlpha=.035+.04*noise(i);p.strokeStyle=chalk;p.lineCap='round';p.lineWidth=20+50*noise(i*3);const u=noise(i*5)*W,v=noise(i*7)*H;p.beginPath();p.moveTo(u,v);p.quadraticCurveTo(u+90,v-40*noise(i),u+140+190*noise(i*9),v+30*noise(i*2));p.stroke()}
  p.globalAlpha=1
  // The figure: outline, seams, the line of the blow and its measures.
  const P=text=>list(text).map(([u,v])=>[x+(u-142)*q,y+(v-98)*q]),draw=(text,width=1,closed)=>{const line=curve(P(text),!closed);nib(p,line,5.2*width*(slim?.62:1),{open:!closed,color:chalk,seed:text.length});p.globalAlpha=.55;nib(p,line.map(([u,v],i)=>[u+2*noise(i),v+3-2*noise(i*3)]),1.7*width,{open:!closed,color:chalk,seed:3});p.globalAlpha=1}
  // A glove from the side: cuff and laces, the back of the hand, the round knuckles,
  // and the thumb laid along it.
  draw('84 58 118 40 160 26 206 24 244 42 264 76 262 114 242 144 206 160 160 162 118 152 86 140',1.2)
  draw('84 56 76 98 84 142',1.1);draw('84 56 24 50 14 98 22 150 84 142',1.1);draw('40 54 32 98 40 146',.6)
  draw('122 118 130 84 152 62 186 56 214 66 222 88 208 106 180 110 160 122 150 140',1.05);draw('152 84 176 76 198 82',.6)
  for(const v of [70,86,102,118,132])draw(`48 ${v} 60 ${v+5} 72 ${v}`,.6)
  draw('240 58 250 78 252 102',.6);draw('128 48 160 40 192 38',.5)
  for(let i=0;i<10;i++)draw(`${118+i*12} ${148+4*sin(i*.4)} ${127+i*12} ${136+4*sin(i*.4)}`,.42)
  p.setLineDash([16,10]);p.strokeStyle=chalk;p.lineWidth=slim?1.5:2.6;p.globalAlpha=.85
  {const [[a,b],[u,v]]=P('-40 98 336 98');p.beginPath();p.moveTo(a,b);p.lineTo(u,v);p.stroke()}
  p.setLineDash([]);p.globalAlpha=1
  draw('316 84 338 98 316 112',1)
  // Dry chalk leaves gaps.
  p.fillStyle='#2b4a3b';for(let i=0;i<2400;i++){p.globalAlpha=.6;p.fillRect(noise(i)*W,noise(i*3+1)*(H-14),1.2+3.4*noise(i*5),1.3)}
  p.globalAlpha=1
  // The ledge with what is needed, and the boards of the floor.
  fill(p,'#1a1030',()=>p.fillRect(0,H-12,W,24));fill(p,wood,()=>p.fillRect(0,H-9,W,12));fill(p,'#d7a66d',()=>p.fillRect(0,H-9,W,3.5))
  for(const [u,wide,color] of [[.12,34,chalk],[.17,22,chalk],[.83,30,chalk],[.88,46,'#7c2338']]){fill(p,'#1a1030',()=>p.fillRect(W*u-2,H-19,wide+4,11));fill(p,color,()=>p.fillRect(W*u,H-17,wide,8))}
  p.fillStyle=grade(p,H+6,560,'#6e4a30','#9a6d45');p.fillRect(0,H+6,W,560-H)
  p.strokeStyle='#3a2414';p.lineWidth=2;p.globalAlpha=.75
  for(let i=-14;i<=14;i++){p.beginPath();p.moveTo(W/2+i*50,H+6);p.lineTo(W/2+i*118,562);p.stroke()}
  strokes(p,range(30,i=>{const v=H+12+170*noise(i*3)**1.4,u=noise(i*7)*W;return [u,v,u+20,v+1,u+30+40*noise(i),v]}),1.4,'#3a2414')
  p.globalAlpha=1
},fine(w))
// Where the paper gives way, from top to bottom.
const jag=range(50,i=>[(noise(floor(i/4)*7+2)-.5)*46+(noise(i*5+1)-.5)*22,-122+i*14+(noise(i*3)-.5)*9])
function torn(d,n){
  const {c,width:w,ground,unit,x,f}=d,L=w/2+24,X=x(f.x+f.face*1.42),slim=w<620
  const W=room(w)+60
  c.save();c.scale(f.face,1);above(c,hall(room(w)),-W/2,W);c.drawImage(hall(room(w)),-W/2,-10,W,560);c.restore()
  // He signs it.
  const put=(text,u,v,size,alpha)=>letter(c,text,u,v,size,{color:chalk,alpha,wide:w*.42,turn:-.035})
  put('그림 1. 바른 주먹',slim?0:-w*.20*f.face,slim?98:92,slim?22:32,clamp((n-12)/8))
  put('다윈의불독',(slim?w*.08:w*.225)*f.face,slim?312:318,slim?24:42,clamp((n-22)/8))
  const u=out((n-27)/12),long=slim?50:92,sx=(slim?w*.08:w*.225)*f.face-long,sy=slim?331:347,rise=slim?5:9,wave=slim?2.5:4
  if(n>27){c.lineCap='round';for(const [paint,wide] of [['#1d342a',7],[chalk,3.6]]){c.strokeStyle=paint;c.lineWidth=slim?wide*.7:wide;c.beginPath();for(let i=0;i<=12*u;i++){const v=i/12;c.lineTo(sx+long*2*v+(v>.8?-(v-.8)*long*1.6:0),sy-rise*v+wave*sin(v*9))}c.stroke()}c.lineCap='butt'}
  if(n>=74)return
  // Two halves of paper drift apart and hang at the sides.
  const part=out((n-4)/26),shift=part*w*(slim?.42:.41),far=n>52?smooth((n-52)/22)*w*.22:0,reach=n<5?(n+1)/5:1,hit=ground-1.36*unit
  for(const way of [-1,1]){
    c.save();c.translate(way*(shift+far),part*16);c.rotate(way*.055*part+way*.1*(far/w))
    const line=jag.map(([u,v])=>[X+u,v]),seen=reach>=1?line:line.filter(([,v])=>abs(v-hit)<=reach*440)
    if(part>0){c.globalAlpha=.30;c.strokeStyle='#0d1c15';c.lineWidth=20;c.beginPath();for(const [u,v] of line)c.lineTo(u-way*7,v+5);c.stroke();c.globalAlpha=1}
    c.save();c.beginPath();c.moveTo(way*(L+w*.6),-122);for(const [u,v] of line)c.lineTo(u,v);c.lineTo(way*(L+w*.6),564);c.closePath();c.clip()
    page(c,last,w,0,{l:way<0?-L:X-30,r:way<0?X+30:L});c.fillStyle='#ecdcb2';c.fillRect(way<0?-L-w*.6:L-6,-122,w*.6+6,688)
    binding(c,w);c.restore()
    // Its fibres are lighter than its face.
    if(seen.length>1)for(const [paint,wide,off] of [['#5d4024',3,-1],['#fffaf0',9,-5],[shade,2,-11]]){c.strokeStyle=paint;c.lineWidth=wide;c.lineJoin='round';c.beginPath();for(const [u,v] of seen)c.lineTo(u+way*off*(part>0?1:.3),v);c.stroke()}
    c.restore()
  }
  c.globalAlpha=1
}
function scene(d){
  const {c,width:w,part,frame,calm}=d,L=w/2+20
  prepare(room(w))
  const act=part==='origin2',n=act?since(frame,d.state):-1
  if(n>=0){torn(d,n);return}
  if(!act){page(c,0,w,0,{calm});binding(c,w);return}
  const at=pages.findLastIndex(p=>frame>=p.at),begun=at<0?1:pages[at].at,time=min(9,(pages[at+1]?.at??999)-begun-1),u=(frame-begun)/time
  const now=open(at,frame,d),old=at<0?{k:0,n:0,shift:0}:open(at-1,begun,d)
  if(u<=0)page(c,old.k,w,old.n,{shift:old.shift,calm})
  else if(u<1)turning(d,old,now,u)
  else page(c,now.k,w,now.n,{shift:now.shift,calm})
  binding(c,w)
  if(now.k<last||frame<118)return
  // Species and bell are the same word. After that nothing is left to show.
  const a=fade(frame,118,122,142),slim=w<620,size=slim?.62:.86,hang=slim?-32:0,swing=calm?0:.46*sin((frame-124)*.52)*clamp((frame-121)/4)*clamp((146-frame)/14),y=slim?64:58
  if(!a)return
  c.save();c.translate(hang,y);c.rotate(swing);c.globalAlpha=a;c.fillStyle=sepia;c.fillRect(-2,-180,4,186)
  const [W,H]=drawings.bell;c.drawImage(plate('bell'),-W*size/2,0,W*size,H*size);c.restore()
  slip(c,w,'제6장 종',a)
  for(const [i,from] of [126,133].entries())for(const [j,r] of [1,1.26,1.52].entries()){
    const on=fade(frame,from+j*2,from+2+j*2,from+13),R=(slim?62:92)*r
    if(on){c.globalAlpha=on;for(const way of [-1,1]){const from=way>0?-.42:PI-.42;arc(c,sepia,hang,y+H*size*.55,R,R,3.4-j*.8,from,from+.84)}}
  }
  c.globalAlpha=1
}
// Small things between the page and whoever looks at it.
function front(d){
  const {c,width:w,part,frame,calm,t}=d
  if(part!=='origin2')return
  const n=since(frame,d.state),run=calm?0:t
  if(n>=3){
    const u=n-3,X=d.x(d.f.x+d.f.face*1.42)
    if(u<60)for(let i=0;i<(calm?7:18);i++){
      const way=i%2?1:-1,x=X+way*(16+(60+260*noise(i*3))*out(u/44)*(w<620?.45:1)),y=30+400*noise(i*5)-90*sin(min(1,u/26)*PI)*noise(i*7)+.13*u*u*(.5+noise(i)),s=(9+17*noise(i*11))*(w<620?.62:1),a=i+u*.11*way,k=cos(u*.17+i)
      c.save();c.translate(x,y);c.rotate(a);c.scale(1,abs(k)*.8+.2);c.globalAlpha=clamp((60-u)/14)
      for(const [paint,g] of [['#5d4024',2.2],[i%3?'#f3e5bf':'#fffaf0',0]])fill(c,paint,()=>{c.beginPath();c.moveTo(-s-g,-s*.5-g);c.lineTo(s*.7+g,-s*.7-g);c.lineTo(s+g,s*.4+g);c.lineTo(-s*.4,s*.7+g);c.closePath();c.fill()})
      c.restore()
    }
    c.globalAlpha=1;return
  }
  const {k}=open(pages.findLastIndex(p=>frame>=p.at+5),frame,d)
  if(k>=last||frame<6)return
  for(let i=0;i<9;i++){
    const wide=w+80,go=[0,.6,.7,5.5,2.2,1.1][k]*(.6+noise(i*3)),x=((noise(i*7+k)*wide-run*go)%wide+wide)%wide-wide/2,y0=noise(i*13+k*5),s=.7+noise(i*5)
    c.globalAlpha=.75
    if(k===1){const y=560-((y0*580+run*(1.6+1.8*noise(i)))%580);arc(c,'#234a52',x+6*sin(run*.1+i),y,5*s,5*s,2);arc(c,'#f4fbf4',x-1.4*s+6*sin(run*.1+i),y-1.6*s,2*s,2*s,1.5,PI,PI*1.7)}
    else if(k===2){const y=80+430*y0+8*sin(run*.09+i);fill(c,'#fffbe0',()=>{polygon(c,7,x,y,2.6*s,2.6*s);c.fill()})}
    else if(k===3){fill(c,'#8a5a28',()=>shard(c,x,110+420*y0,0,34*s,1.7))}
    else if(k===4){const y=90+420*y0+10*sin(run*.07+i);c.strokeStyle='#7a5428';c.lineWidth=1.6;c.beginPath();c.moveTo(x-6*s,y-5*s);c.lineTo(x,y);c.lineTo(x+2*s,y-8*s);c.moveTo(x,y);c.lineTo(x+1,y+9*s);c.stroke()}
    else{const y=(y0*560+run*.9*s)%560;fill(c,'#4a3c44',()=>{polygon(c,5,x,y,2.6*s,1.9*s,run*.05+i);c.fill()})}
  }
  c.globalAlpha=1
}
// Everything is painted before it is needed, one picture at a time. A phone that is
// turned keeps both sets.
let waiting=[],widths=[]
function prepare(w){
  if(widths.at(-1)!==w){
    if(!widths.includes(w)){
      const cast=[['finch','beetle','skull'],['fish','jelly','shell','crawler'],['dragonfly','newt'],['longneck','plated','glider'],['mammoth','ape','walker'],['engine','balloon','citizen'],['bell']]
      waiting=[parchment,...cast.flatMap((names,k)=>[...k&&k<last?[()=>far(k,w),()=>soil(k)]:[],...names.flatMap(name=>(['longneck','mammoth','plated'].includes(name)?[.8,-.8]:name==='dragonfly'?[1,-1]:k&&!['engine','balloon','bell'].includes(name)?[0,1,-1]:[0]).map(phase=>()=>plate(name,phase)))]),gutter,rim,()=>hall(w)]
    }
    widths=[...widths.filter(old=>old!==w),w]
    if(widths.length>2){const old='/'+widths.shift();for(const key of [...things.keys()])if(key.endsWith(old))things.delete(key)}
  }
  waiting.shift()?.()
}

// ------------------------------------------------------------------- the lecture, heard
// Chalk on a board, a harpsichord that asks and answers, paper, and the bell.
const tap=(v,at=0,level=1)=>{v.air(4100,{at,q:2,length:.014,level:.85*level,attack:.001});v.tone(820,{to:430,at,type:'triangle',attack:.001,length:.045,level:.26*level})}
const scratch=(v,at,long,level=1,rise=1.25)=>{for(let i=0;i<4;i++)v.air(3300*rise**(i/2),{to:3700*rise**(i/2),at:at+i*long*.25,q:3,swell:long*.12,length:long*.22,level:.5*level})}
const pluck=(v,root,step,at=0,{long=.24,level=1}={})=>{
  v.fm(pitch(root+step),{ratio:3,index:2.2,fade:.09,at,attack:.002,length:long,level:.24*level})
  v.fm(pitch(root+step+12),{ratio:2,index:1.3,fade:.05,at:at+.004,attack:.002,length:long*.6,level:.08*level})
}
const rustle=(v,at=0,level=1)=>{
  v.air(1500,{via:4300,to:2100,at,q:.7,swell:.075,length:.10,level:.62*level});v.crumbs(8,{at:at+.02,over:.14,low:2400,high:6400,q:1.6,length:.014,level:.5*level,early:1})
  v.air(620,{to:240,at:at+.15,q:.8,length:.06,level:.5*level,attack:.002})
}
const bell=(v,at=0,level=1,long=.62)=>v.ring(1174,[[1],[1.19,.18,.7],[2.76,.5,.6],[5.4,.25,.35]],{at,attack:.002,length:long,level:.17*level})
const shoe=(v,at,level=1)=>{v.air(1500,{to:600,at,q:.9,length:.05,level:.55*level,attack:.002});v.tone(170,{to:90,at,length:.06,level:.26*level})}
const swing=(power,frames)=>v=>cues.swing(v,{power,kind:'punch',lead:frames/60})
const force=n=>f=>f.force===n

export const show={moves,scene,front,words:'상중하단반증첫둘셋째그러나실례이만잠시간제장물땅모래들도시그림바른주먹“”123456.',
  face:{frame:8,turn:.55,rise:.02,near:1.02},
  // Every blow of his leaves a dot of chalk.
  mark:v=>{v.air(4600,{at:.02,q:2.4,length:.022,level:.52,attack:.001});v.tone(1568,{to:1175,at:.02,type:'triangle',attack:.001,length:.06,level:.085})},
  sounds:{
    // A raised finger asks, as high as what he waits for.
    rebuttal:[43,34,24].map((step,n)=>[1,.62,(v,{root})=>{tap(v);pluck(v,root,step-2,.03,{long:.07});pluck(v,root,step,.09,{long:.42,level:1.15})},force(n),.7]),
    // The red pencil, the bell of the ring and a full cadence.
    rebuttal2:[[1,.62,(v,{root})=>{scratch(v,0,.10,1.5,.7);bell(v,.05);for(const [i,step] of [31,36,43,48].entries())pluck(v,root,step,.07+i*.055,{long:i===3?.42:.12,level:1.1})},undefined,.9],
      [2,1,swing(1,5),force(0)],[3,1,swing(2,5),force(1)],[2,1,swing(2,6),force(2)]],
    // Two steps out from under it, or the flat hand first. Then the blow.
    rebuttal3:[[1,.55,v=>{shoe(v,.03);shoe(v,.10,.8);v.air(1500,{via:900,to:420,q:1,swell:.04,length:.12,level:.5})},force(0),.4],[1,.5,v=>{v.air(1200,{to:520,q:.9,length:.07,level:.6,attack:.002});shoe(v,.09,.9)},force(1),.3],
      [3,1,swing(2,6),force(1)],[4,1,swing(1,6),force(0)]],
    // He counts aloud: one, one two, one two three, and that is that. Or not quite.
    points:[[2,.6,(v,{root})=>{tap(v);pluck(v,root,36,.02,{long:.30})},undefined,.5],[5,1,swing(0,6),force(0)],[3,.6,v=>{shoe(v,0);shoe(v,.09,.8)},force(1),.4],[6,1,swing(1,6),force(1)],
      [3,.8,v=>{shoe(v,0);shoe(v,.075,.9);shoe(v,.15,.8)},force(2),.4],[8,1,swing(2,7),force(2)]],
    points2:[[1,.6,(v,{root})=>{for(const i of [0,1]){tap(v,i*.055);pluck(v,root,36+5*i,.02+i*.055,{long:i?.30:.06})}},undefined,.5],[4,1,swing(1,6)]],
    points3:[[1,.62,(v,{root})=>{for(const [i,step] of [36,41,43,48].entries()){if(i<3)tap(v,i*.05);pluck(v,root,step,.02+i*.05+(i===3?.05:0),{long:i===3?.44:.05,level:i===3?1.2:1})}},undefined,.8],[5,1,swing(2,8)],
      // The book is shut.
      [13,.6,v=>{v.tone(128,{to:50,length:.18,level:.55});v.air(820,{to:280,q:.6,length:.10,level:.8,attack:.002});rustle(v,.06,.5)},undefined,.4]],
    points4:[[2,.62,(v,{root})=>{for(const [i,step] of [36,41,42].entries()){tap(v,i*.055);pluck(v,root,step,.02+i*.055,{long:i===2?.40:.05,level:i===2?1.15:1})}},undefined,.7],[7,.7,v=>{v.air(2500,{via:1500,to:520,q:1.2,swell:.05,length:.16,level:.6});shoe(v,.19)},undefined,.6],[17,1,swing(2,8)]],
    // Bubbles, and a run that climbs one octave for every age.
    evolve:[[1,.66,(v,{root})=>{for(let i=0;i<4;i++)v.tone(240+90*i,{to:620+190*i,over:.035,at:i*.036,attack:.004,length:.035,level:.30});for(const [i,step] of [24,31,36].entries())pluck(v,root,step,.05+i*.04,{long:i===2?.24:.06})},undefined,.6],[1,1,swing(1,5)],
      [8,.66,(v,{root})=>{for(const [i,step] of [36,43,48].entries())pluck(v,root,step,i*.04,{long:i===2?.28:.06})},f=>f.force>0,.6],[8,1,swing(1,5),f=>f.force>0],
      [17,.7,(v,{root})=>{for(const [i,step] of [48,55,60].entries())pluck(v,root,step,i*.04,{long:i===2?.46:.06});tap(v,.10)},f=>f.force>1,.8],[17,1,swing(2,6),f=>f.force>1]],
    // Something passes over his head: the air sinks and rises again.
    weave:[.10,.15,.20].map((long,n)=>[1,.62,(v,{root})=>{v.air(1900,{to:560,q:1.3,attack:.02,length:long,level:.7});v.air(520,{via:760,to:2100,at:long*.7,q:1.3,swell:long*.6,length:.12,level:.75});shoe(v,.02,.8);shoe(v,long+.05,.7);pluck(v,root,43,.02,{long:.07,level:.8});pluck(v,root,38,.09,{long:.22,level:.8})},force(n),.8]),
    weave2:[[1,.5,v=>{v.tone(210,{to:150,type:'sawtooth',attack:.01,length:.05,level:.16},v.sweep('bandpass',900,{q:2}));shoe(v,.02,.8)},undefined,.3],[3,1,swing(1,6)]],
    weave3:[[1,.6,(v,{root})=>{shoe(v,0);shoe(v,.10,.8);v.air(1700,{via:1150,to:330,q:.9,swell:.035,length:.16,level:.5});pluck(v,root,43,.03,{long:.06,level:.8});pluck(v,root,36,.09,{long:.20,level:.9})},undefined,.5]],
    // Two ticks open the quotation, two close it, and between them the paper runs.
    cite:[[3,.7,v=>{tap(v);tap(v,.06,.9)},undefined,.3],[9,1,swing(1,7)],[10,.55,v=>{for(const i of [0,1,2])rustle(v,i*.045,.8-.15*i)},undefined,.4],[21,.6,v=>{tap(v,0,.9);tap(v,.06)},undefined,.3]],
    check:[[2,.6,v=>{v.air(2700,{via:1700,to:700,q:1.5,swell:.05,length:.13,level:.62});scratch(v,.02,.12,.7,.8)},undefined,.4],[5,1,swing(1,6)]],
    // The place opens after two thirds of a second: a heavy cover falls, pages run.
    origin:[[1,.52,(v,{root})=>{
        v.tone(118,{to:46,at:.60,length:.34,level:.5});v.air(760,{to:240,at:.60,q:.6,length:.14,level:.8,attack:.002});for(let i=0;i<4;i++)rustle(v,.66+i*.07,.55-.08*i)
        for(const [i,step] of [12,19,24,31,36].entries())pluck(v,root,step,.62+i*.03,{long:.5,level:.7})
      },undefined,1.5],[10,1,swing(2,6)],[4,.6,v=>{for(const i of [0,1,2,3])shoe(v,i*.055,.9-.1*i)},undefined,.5]],
    origin2:[
      ...pages.map(({at,turn},i)=>[at,.56+.02*i,(v,{root})=>{
        pluck(v,root,24+[0,3,5,7,10,12,15,17,19,22,24][i],0,{long:turn?.40:.20,level:1.1});if(turn){pluck(v,root,12+[0,0,7,7,5,5,3,3,7,7,12][i],.01,{long:.55});rustle(v,.10)}
      },undefined,.8]),
      // Species or bell, the word is the same.
      [126,.62,v=>{bell(v,0,1.4,1.1);v.tone(587,{length:.8,level:.08})},undefined,1.5],[133,.46,v=>{bell(v,0,1.4,1.1);v.tone(587,{length:.8,level:.08})},undefined,1.5],
      [139,.62,v=>{v.air(420,{via:2600,to:2600,q:1.1,swell:.17,length:.04,level:.6});v.tone(82,{to:165,over:.17,type:'triangle',swell:.16,length:.04,level:.5},v.crush(2,.5,60))},undefined,.5],
      [verdict,.62,(v,{root})=>{
        const wide=v.crush(2,.45,120)
        v.tone(104,{to:34,length:.8,level:.42});v.air(1500,{to:380,q:.5,length:.5,level:.7},wide)
        // The page tears from top to bottom.
        v.air(5200,{via:3400,to:1300,at:.02,q:.8,swell:.10,length:.50,level:.75});v.crumbs(46,{at:.03,over:.62,low:1900,high:7000,q:1.8,length:.018,level:.95,early:1.1})
        for(const [i,step] of [12,24,31,36,43,48].entries())pluck(v,root,step,.05+i*.022,{long:1.1,level:.85})
        // Chalk: the signature and the line under it.
        for(let i=0;i<5;i++)scratch(v,.98+i*.085,.07,.62,i%2?.8:1.25);scratch(v,1.46,.16,.75,1.1);tap(v,1.66)
      },undefined,2]],
  },
  view:{origin:[[1,1,.1],[16,1.10,.3],[66,1,0]],origin2:[[1,1.10,.1],[60,1.16,.1],[116,1.20,.1],[127,1.36,-.2],[145,1.40,-.1],[152,1.04,.35],[190,1,.3]]},
}
