import {blocks,dot,fade,glints,glow,line,poly,rect,ridge,sky,streamers,sun,traffic,water} from './story-brushes.js'
import {picture} from './arena-paint.js'

const {sin,cos}=Math
const cyan='#58faff',pink='#ff418b',gold='#ffc570',navy='#141635'
const pick=(r,colors)=>colors[Math.floor(r()*colors.length)]
function offices(c,r,x,y,w,h,hue,shade,colors){
  rect(c,shade,x,y,w,h)
  rect(c,'#14163270',x+.72*w,y,w*.28,h)
  for(let i=0;i<w-3;i+=4){
    rect(c,'#170f3959',x+i,y,1,h)
    for(let j=4;j<h-4;j+=5)if(r()<.57)rect(c,pick(r,colors),x+i+1,y+j,2,2)
  }
  rect(c,hue,x,y,w,2);rect(c,hue,x,y,1,h)
}
function beacon(c,x,y,hue){
  glow(c,x,y,13,hue+'9c')
  rect(c,hue,x-1,y-1,3,3)
  rect(c,'#fff',x,y,1,1)
}
function bank(c,r,x,y){
  c.save();c.translate(x,y)
  const colours=['#34a0cb','#349cdb','#633780','#fe78d8']
  offices(c,r,-27,28,52,149,cyan,'#142660',colours)
  offices(c,r,-52,119,26,58,cyan,'#162146',colours)
  poly(c,'#214486',-27,28,0,4,24,29,0,57)
  for(const side of [-1,1]){
    line(c,cyan,1,side*8,13,side*8,-21)
    beacon(c,side*8,-21,pink)
  }
  c.shadowBlur=8;c.shadowColor=cyan
  for(const dy of [29,76,123]){
    line(c,cyan,1.8,-26,dy,24,dy+47)
    line(c,'#fff5ff',1.9,24,dy,-26,dy+47)
  }
  line(c,'#8dfffa',2,-26,29,0,4)
  line(c,'#8dfffa',2,0,4,24,29)
  line(c,cyan,2,24,29,24,170)
  line(c,cyan,2,-52,119,-26,144)
  line(c,cyan,2,-52,119,-26,95)
  c.restore()
}
function skyline(c,r,w){
  const lights=['#76f9f8','#3da3ff','#9774ee','#ffa1b9','#ffdb82']
  blocks(c,r,w,245,92,['#253377','#2b296c','#35318a'],['#fed573bc','#32deff7e','#bc58cd'],.9)
  for(let x=-w;x<w;x+=28+Math.floor(28*r())){
    const h=31+Math.floor(65*r()),y=239-h,width=18+Math.floor(28*r()),tone=pick(r,[cyan,pink,gold,'#8977ff'])
    offices(c,r,x,y,width,h,tone,'#14123a',lights)
    if(r()<.63){
      rect(c,tone,x+width-5,y,2,h)
      rect(c,tone,x,y+9,width,1)
      glow(c,x+width-4,y,18,tone+'8f')
    }
  }
  bank(c,r,-90,69)
  // IFC: the glass curtain bulges near the top and ends in a split crown.
  for(const [x,y,k] of [[162,54,1],[300,127,.72]]){
    c.save();c.translate(x,y);c.scale(k,k)
    offices(c,r,-25,29,51,191,cyan,'#153b6a',lights)
    for(let side=-1;side<=1;side+=2)for(let i=0;i<6;i++){
      const dx=i*4
      rect(c,'#235084',side*dx-2,5+i*i*.88,4,40)
      line(c,i%2?cyan:'#569ff9',i===1?2:1,side*dx,8+i*i*.88,side*(dx+3),177)
      beacon(c,side*dx,5+i*i*.88,cyan)
    }
    rect(c,'#fda5fe',-25,56,51,2)
    rect(c,'#e7fdff',-25,112,51,2)
    c.restore()
  }
  // Central Plaza's triangular crown and clock.
  offices(c,r,-305,136,50,106,gold,'#2b2057',lights)
  poly(c,'#62326c',-305,137,-280,102,-255,137)
  for(const x of [-305,-283,-273,-255])line(c,gold,2,x,137,-280,102)
  line(c,pink,2,-280,102,-280,73)
  beacon(c,-280,73,pink)
  for(let j=0;j<3;j++)rect(c,pink,-305,142+j*5,50,2)
  blocks(c,r,w,247,45,['#171331','#1c1e4f'],[pink,cyan,gold])
  for(let x=-w;x<w;x+=22+r()*44){
    const color=pick(r,[cyan,pink,'#e83cc5','#3d8eff'])
    rect(c,color,x,238,14,3)
    glow(c,x,237,31,color+'88')
  }
  rect(c,'#131333',-w,245,w*2,5)
}
let vessel
function junk(c){
  c.translate(68,108)
  for(const [at,yaw,h] of [[-31,1,57],[31,-1,45],[-3,1,90]]){
    c.save();c.translate(at,0);c.scale(yaw*h/88,h/88)
    line(c,'#261638',3,0,0,0,-100)
    poly(c,'#c61850',-1,-95,20,-92,0,-89)
    const red=fade(c,-92,-10,'#ff8665','#f33152','#a41847')
    for(let i=0;i<8;i++){
      const y=-85+i*9,dx=19+sin(i*.52)*10+i*.7
      poly(c,red,-11,y,dx,y-6,dx+2,y+5,-11,y+12)
      line(c,'#521440',1.4,-11,y-.4,dx,y-6)
      line(c,'#ffa75a',1,dx,y-6,dx+2,y+4)
    }
    line(c,'#491133',1,-6,-82,-7,-10)
    c.restore()
  }
  poly(c,'#28142e',-60,-15,-39,-9,42,-11,63,-18,43,4,-39,4)
  rect(c,'#411833',-32,-16,51,10)
  for(let i=-28;i<26;i+=8)rect(c,'#ffce88',i,-13,4,4)
  line(c,'#f67163',2,-48,-5,47,-6)
  for(const u of [-46,46])beacon(c,u,-12,'#ff7d49')
}
export const hongkong={
  sky(c,r,w){
    sky(c,r,w,['#0e1038','#342078','#762691','#ff6196'],true)
    sun(c,37,112,30,'#628aff','#fffaff','#9edfff')
    streamers(c,r,w,'#45276e67','#bc58f265',138)
    ridge(c,r,w,166,29,'#4c267d')
    ridge(c,r,w,174,24,'#301f63')
    for(const x of [-341,-176,68,293]){
      glow(c,x,205,155,x<0?'#ff2fa978':'#634dff96')
      poly(c,fade(c,31,207,'#67dde000','#67dde028'),x-40,23,x+2,207,x+18,203,x+80,23)
    }
  },
  land(c,r,w){
    vessel||=picture(136,116,junk)
    skyline(c,r,w)
    water(c,r,w,249,['#143f8b','#25215b','#121236'],'#6ffaf88a')
    for(let x=-w;x<w;x+=37){
      const color=pick(r,['#ff3599','#67ffe8','#ffb567','#9e63ff'])
      for(let i=0;i<25;i++)rect(c,color+'9a',x+(r()-.5)*21,250+i*2,3+r()*16,1)
    }
  },
  edge(c,r,s){
    // A neon-trimmed quay. The outer gantry and multicolour ropes frame the water.
    rect(c,'#161333',0,306,195,260)
    rect(c,'#472150',0,305,198,5)
    rect(c,s<0?pink:cyan,0,307,194,1)
    for(let x=12;x<195;x+=39){
      rect(c,navy,x,256,5,51)
      line(c,'#171335',2,x,260,x+38,284)
      line(c,'#472150',1,x+39,260,x,284)
      beacon(c,x,254,s<0?pink:cyan)
    }
    rect(c,'#2e2042',0,264,175,6)
    if(s<0){
      rect(c,'#161331',46,44,11,238)
      rect(c,'#20133c',33,74,51,141)
      rect(c,'#f6459f',39,80,2,130);rect(c,'#f6459f',77,80,2,130)
      for(let i=0;i<3;i++){
        const y=109+i*36
        glow(c,59,y,34,'#ff36a9cc')
        for(let j=0;j<6;j++){
          const a=j*Math.PI/3
          dot(c,i===1?cyan:'#ffcd95',59+cos(a)*9,y+sin(a)*9,6,2,a)
        }
        dot(c,'#fff5ac',59,y,3)
      }
    }
  },
  animate(c,t,h){
    for(const x of [-293,162,367]){
      const lean=sin(t*.014+x)*133
      poly(c,'#41fff41f',x,167,x-2,167,x+lean-35,-180,x+lean+35,-180)
    }
    glints(c,t,h,251,80,'#bedbff9f')
    const x=12+sin(t*.0027)*88,y=292+sin(t*.046)*2
    for(let i=0;i<14;i++)rect(c,'#ff686092',x-35+sin(t*.045+i)*17,y+11+i*2,50-i*3,1)
    c.drawImage(vessel,x-68,y-108)
  }
}

// The Manhattan skyline in warm light behind the steel and brownstone.
function empire(c,r){
  const glass=['#f9e7b5','#ffd08e','#5986ab','#f8b17c']
  c.save();c.translate(15,0)
  line(c,'#ec7874',1.6,0,47,0,118)
  beacon(c,0,47,'#fc4f53')
  for(let i=0;i<4;i++)rect(c,i%2?'#fff3b6':'#9fdcff',-3,69+6*i,6,6)
  for(const [y,w] of [[91,7],[105,12],[114,18],[137,22],[198,31],[217,39]]){
    offices(c,r,-w,y,2*w,260-y,'#ffc783','#17233f',glass)
    rect(c,'#ffdc98',-w,y,2*w,3)
    for(let i=-w+2;i<w;i+=7)rect(c,'#f6b574a1',i,y,1,260-y)
    if(y<120)glow(c,0,y,w*2.5,'#ffb6415e')
  }
  c.restore()
}

function brooklyn(c,w){
  // The pointed double arches are holes in the masonry, open to the skyline.
  const stone='#8a4e42',rim='#ffa059',beam='#1a1932'
  for(const x of [-286,286]){
    c.save();c.translate(x,0)
    rect(c,stone,-57,85,114,38)
    for(const dx of [-45,0,45]){
      rect(c,stone,dx-10,99,20,214)
      rect(c,beam,dx+4,105,6,205)
      rect(c,rim,dx-10,104,2,173)
      for(let i=0;i<20;i++)rect(c,'#9c515171',dx-9,112+i*7,13,1)
    }
    for(const a of [-23,23]){
      for(const side of [-1,1]){
        poly(c,stone,a,118,a+side*14,118,a+side*14,174,a+side*10,148,a,125)
        line(c,rim,1.5,a,124,a+side*10,148)
        line(c,rim,1.5,a+side*10,148,a+side*13,165)
      }
    }
    for(const y of [85,99,119,213,265]){
      rect(c,beam,-58,y,116,6)
      rect(c,rim,-58,y,116,1)
    }
    for(let i=-47;i<48;i+=47){
      rect(c,stone,i-11,79,22,9)
      rect(c,gold,i-11,79,22,1)
      beacon(c,i,77,gold)
    }
    rect(c,beam,-64,286,128,24)
    rect(c,'#734453',-63,289,125,2)
    c.restore()
  }
  // Suspension cables, vertical hangers, and the fan of diagonal stays.
  for(const side of [-1,1]){
    for(const bank of [-1,1]){
      const end=286*side
      for(let n=1;n<=12;n++)line(c,'#e8976044',1,end,93,end+bank*n*13,270)
      const at=x=>89+128*(1-(1-x/286)**2)
      for(let i=0;i<286;i+=5){
        const x=end+i*side*bank,y=at(i),u=end+(i+5)*side*bank,v=at(i+5)
        if(!(i%10))line(c,'#292342',1.4,x,y,x,268)
        line(c,'#171936',4,x,y,u,v)
        line(c,'#ffb36e',1.5,x,y-1,u,v-1)
        line(c,'#b67664',.9,x,y+9,u,v+9)
        if(i%20===0)beacon(c,x,y-1,gold)
      }
    }
  }
  rect(c,beam,-w,267,2*w,18)
  for(let x=-w;x<w+5;x+=18){
    line(c,'#825364',1.7,x,268,x+9,282)
    line(c,'#825364',1.7,x+9,282,x+18,268)
  }
  rect(c,'#fb976b',-w,267,w*2,2)
  rect(c,'#be5a51',-w,282,w*2,1)
}

export const newyork={
  sky(c,r,w){
    sky(c,r,w,['#061530','#12295c','#29598a','#b26875'],true)
    sun(c,-106,101,41,'#b1d9ff','#fcf5e6','#f9ceb9')
    streamers(c,r,w,'#26396851','#6b96cd30')
    glow(c,0,230,315,'#ff95667a',126)
  },
  land(c,r,w){
    const lights=['#ffe0a7','#fea674','#fae6be','#65acde']
    blocks(c,r,w,258,133,['#1e3463','#233059','#202d56'],['#9babbdb5','#efa47895'])
    for(let x=-w;x<w;x+=50+Math.floor(r()*64)){
      const y=130+r()*70
      offices(c,r,x,y,42,242-y,'#ef9968','#172643',lights)
      rect(c,'#1d2449',x+6,y-7,30,8)
      beacon(c,x+13,y-9,'#f1474b')
    }
    empire(c,r)
    poly(c,'#223a63',111,239,120,101,150,101,162,239)
    poly(c,'#7192a6',111,239,120,101,150,101)
    line(c,'#93b9c9',2,135,50,135,105)
    beacon(c,135,50,'#ff6058')
    for(let i=0;i<28;i++)rect(c,'#d7e2cf95',120-i*.2,107+i*4,30+i*.4,1)
    blocks(c,r,w,261,65,['#181834','#241f3b','#14223b'],lights,1.27)
    water(c,r,w,260,['#324367','#172846','#161533'],'#fcab83aa')
    brooklyn(c,w)
  },
  edge(c,r){
    // Steel lattice of the walkway, with sodium lamps.
    for(let i=0;i<4;i++){
      const x=i*58
      rect(c,navy,x,304,8,185)
      line(c,'#16162a',4,x,307,x+58,366)
      line(c,'#574051',3,x,366,x+58,307)
    }
    rect(c,navy,0,306,240,6)
    rect(c,'#bb705a',0,306,240,1)
    rect(c,navy,60,200,6,120)
    line(c,navy,4,63,202,95,186)
    rect(c,navy,88,183,31,8)
    glow(c,105,194,58,'#ff7d3494')
    rect(c,'#ffe7a5',90,189,26,3)
  },
  animate(c,t,h){
    traffic(c,t,h,264)
    glints(c,t,h,286,80,'#ffc77eae')
    const x=(t*.55+112)%(h*2)-h
    line(c,'#ede2c488',1,x-42,63,x,60)
    rect(c,'#fecc9b',x,59,8,2)
    if(t%64<25)beacon(c,x,60,'#ff5942')
  }
}
