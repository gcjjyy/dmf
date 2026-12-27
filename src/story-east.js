import {birds,blocks,dot,fade,glints,glow,lantern,line,noise,poly,rect,ridge,sky,streamers,sun,traffic,water} from './story-brushes.js'
const {sin}=Math

// Every tile runs from the ridge down to a point on the curved eaves.
function roof(c,x,y,w,korean){
  const tile=korean?'#126265':'#413459',rim=korean?'#88cab8':'#e0a2a7'
  const depth=w*.27
  c.save();c.translate(x,y)
  const at=t=>[t*w,-Math.pow(Math.abs(t),3)*depth*.53]
  for(let i=-14;i<14;i++){
    const a=i/14,b=(i+1)/14,[u,v]=at(a),[l,m]=at(b)
    poly(c,'#171932',u,v+11,l+1,m+11,l,m-2,u,v-2)
    poly(c,tile,u,v,l+1,m,l*.58,-depth,u*.58,-depth)
    line(c,'#171831',2,u*.58,-depth,u,v)
    line(c,rim,.7,u*.58+1,-depth,u+1,v)
    line(c,rim,2.5,u,v,l,m)
    line(c,korean?'#3b9184':'#ba5355',2,u,v+6,l,m+6)
    if(i%2===0)dot(c,'#ffce85',u,v+4,1.5)
  }
  rect(c,'#211c3a',-w*.63,-depth-5,w*1.26,5)
  rect(c,rim,-w*.63,-depth-6,w*1.26,2)
  for(const s of [-1,1]){
    poly(c,tile,w*s,-depth*.52,w*s*1.04,-depth*.84,w*s*.89,-depth*.44)
    if(korean)poly(c,'#17404a',s*w*.58,-depth-1,s*w*.68,-depth-16,s*w*.7,-depth-24,s*w*.72,-depth-3)
    dot(c,'#ffc97a',s*w*.63,-depth-6,3)
  }
  c.restore()
}
function temple(c,x,y,w,korean){
  const wood=korean?'#8a343c':'#c13a48',beam=korean?'#21454a':'#671e45'
  c.save()
  c.translate(x,y)
  rect(c,'#301934',-w*.71,0,w*1.42,385)
  for(let i=-2;i<2;i++){
    const a=w*i*.33
    rect(c,'#ffad65',a+3,14,w*.30,31)
    for(let j=0;j<4;j++)rect(c,beam,a+6+j*w*.066,14,2,31)
    rect(c,beam,a+2,32,w*.32,2)
  }
  for(let i=-2;i<=2;i++){
    const a=w*i*.33
    rect(c,wood,a-4,1,8,95);rect(c,'#e58558',a-4,8,2,84)
    rect(c,beam,a-9,3,18,14);rect(c,'#ff9853',a-7,10,14,3)
    if(korean)dot(c,'#56a79b',a,11,3)
  }
  rect(c,beam,-w*.76,44,w*1.52,6)
  for(let i=-8;i<=8;i++)rect(c,wood,i*w*.09-1,36,3,12)
  rect(c,'#eb6950',-w*.76,37,w*1.52,2)
  roof(c,0,0,w,korean)
  c.restore()
}

function tokyoTower(c,x){
  c.save();c.translate(x,0)
  const red='#d13c42',white='#ffecd2'
  const levels=[[97,2],[124,3],[154,6],[178,9],[194,11],[211,15],[228,21],[244,29],[260,40],[276,55],[292,72]]
  for(let i=1;i<levels.length;i++){
    const [y,u]=levels[i-1],[end,v]=levels[i],color=[1,3,6].includes(i)?white:red
    for(const s of [-1,1]){
      const a=s*u,b=s*v
      line(c,color,3.2,a,y,b,end)
      line(c,color,2,a*.68,y,b*.68,end)
      line(c,color,1.4,a,y,b*.68,end)
      line(c,color,1.4,a*.68,y,b,end)
      line(c,'#ffbc75',1,a-1,y,b-1,end)
      if(i<9)line(c,color,1.45,a,y,-b,end)
    }
    if(i<9)rect(c,color,-v,end-2,2*v,2)
  }
  rect(c,red,-1,50,2,60)
  for(let i=0;i<9;i++)rect(c,i%2?white:red,-2,66+5*i,4,5)
  for(const [y,w] of [[116,8],[184,24],[252,33]]){
    rect(c,'#9a2841',-w,y,2*w,10)
    rect(c,red,-w,y-2,2*w,4)
    rect(c,'#ffdc8a',-w,y+1,2*w,2)
    for(let j=-w+2;j<w;j+=4)rect(c,white,j,y+5,2,3)
    glow(c,0,y+4,w*1.45,'#ffac4077',12)
  }
  c.restore()
}

function blossoms(c,r){
  const ink='#361938'
  poly(c,ink,0,120,45,143,120,93,175,97,125,106,52,162,0,166)
  for(let i=0;i<15;i++){
    const x=26+r()*142,y=164-x*.42,u=x+r()*82,v=y-32+r()*71
    line(c,ink,4,x,y,u,v)
    for(let j=0;j<28;j++){
      const bx=u+r()*65-38,by=v+r()*42-28
      const color=j<8?'#9a4265':j<20?'#e1668e':'#ffa1b7'
      dot(c,color,bx,by,4+r()*9,5+r()*4)
      if(j>16)for(let a=0;a<5;a++)dot(c,'#ffe0c5',bx+r()*12-7,by+r()*9-9,1.7)
    }
  }
}

export const tokyo={
  sky(c,r,w){
    sky(c,r,w,['#35275e','#8e5699','#fc8c9b','#ffce92'],true)
    sun(c,-128,172,58,'#ff9356','#ffffdd','#fff0ac')
    streamers(c,r,w,'#a3428236','#ffd9b960')
    // Snowfield, then the volcanic gullies cutting up into it.
    poly(c,'#946492',-570,281,-332,204,-266,162,-231,162,-169,209,-20,268,-20,329,-570,329)
    poly(c,'#fdd2d0',-338,206,-266,162,-231,162,-169,210,-225,188,-209,207,-239,191,-254,209,-258,181,-300,213,-289,191)
    ridge(c,r,w,257,18,'#895683')
  },
  land(c,r,w){
    blocks(c,r,w,284,74,['#965685','#c26483','#a95577'],['#ffcfaa91','#f5b69a9c'])
    tokyoTower(c,32)
    blocks(c,r,w,315,60,['#614066','#7c4564','#70456e'],['#ffab7a','#f1aca475','#66395a'],1.2)
    blocks(c,r,w,393,87,['#453458','#392c4d'],['#ed7a72a1','#72486c'],1.5)
    rect(c,fade(c,283,390,'#7f355500','#38294f'),-w,283,w*2,451)
    for(let x=-w;x<w;x+=60){
      rect(c,'#2d254a',x,287,6,130)
      line(c,'#392847',4,x,299,x+21,280)
      line(c,'#392847',4,x,299,x-21,280)
      rect(c,'#3e2f50',x,245,2,37)
    }
    rect(c,'#3e2f50',-w,247,2*w,1)
    rect(c,'#33243d',-w,276,2*w,9)
    rect(c,'#ff986d',-w,277,2*w,1)
  },
  edge(c,r,sign){
    if(sign<0){
      rect(c,'#514060',94,68,3,122)
      for(let k=0;k<9;k++)dot(c,'#39284a',95,89+4*k,3+k*.7,1.8)
      temple(c,95,155,77,false)
      temple(c,95,209,98,false)
      temple(c,95,269,118,false)
      temple(c,95,341,142,false)
      lantern(c,185,297,'#ff3738','#ffad56')
    }else{
      blossoms(c,r)
      line(c,'#481c40',2,0,130,243,100)
      for(let i=0;i<4;i++)lantern(c,49+i*53,155-i*6,'#ff4260','#ffbe6d')
      temple(c,65,274,142,false)
      temple(c,64,346,168,false)
    }
  },
  animate(c,t,h){
    const lead=(t*.72+523)%(2*h+340)-h
    for(let i=0;i<4;i++){
      const x=lead-i*80
      rect(c,'#382845',x-77,259,78,17)
      rect(c,'#ffd2b3',x-76,260,76,13)
      rect(c,'#dc3e4a',x-76,269,76,2)
      for(let j=0;j<9;j++)rect(c,j%4?'#684368':'#fffcba',x-74+j*8,262,6,5)
    }
    if(t%90<43)glow(c,32,51,11,'#ff3b4cdd')
    for(let i=0;i<44;i++){
      const y=(noise(4*i)*350+t*(.24+.32*noise(i+3)))%350
      const x=(noise(i+91)*h*2+t*.38)%(2*h)-h+sin(t*.025+i)*12
      dot(c,i%3?'#ffd7dddb':'#ff85b1',x,y,2.9,1.1,sin(i+t*.04)*2)
    }
  }
}

function namsan(c,x){
  c.save();c.translate(x,0)
  const navy='#332741',white='#ffecbb'
  rect(c,navy,-1,51,2,88)
  for(let j=0;j<10;j++)rect(c,j%2?'#f06b55':white,-2,62+j*5,4,5)
  poly(c,navy,-5,131,5,131,10,235,-10,235)
  rect(c,'#ffd094',-4,131,4,94)
  for(const [y,width] of [[132,17],[119,22],[112,15],[161,12],[170,9]]){
    poly(c,navy,-width,y,width,y,width*.72,y+8,-width*.72,y+8)
    rect(c,'#442944',-width,y-4,width*2,5)
    rect(c,'#ffb36b',-width,y-4,width*2,1)
    for(let i=-width+1;i<width;i+=4)rect(c,white,i,y-2,2,2)
  }
  glow(c,0,119,44,'#ff873173',24)
  c.restore()
}
function pine(c,r){
  const leaf='#1c253d'
  line(c,leaf,16,19,386,62,148)
  line(c,leaf,8,48,216,151,160)
  for(let k=0;k<15;k++){
    const x=20+r()*142,y=100+r()*86
    line(c,leaf,3,61,166,x,y)
    for(let i=0;i<16;i++){
      const u=x+r()*54-27,v=y-r()*18
      dot(c,'#d3644c',u,v-2,13,5)
      dot(c,leaf,u,v,14,6)
      poly(c,leaf,u-13,v,u-2,v-12,u+9,v)
    }
  }
}
export const seoul={
  sky(c,r,w){
    sky(c,r,w,['#341638','#b22e53','#ff6249','#ffbd68'])
    sun(c,46,152,74,'#ff9642','#fff6ca','#ffab43',true)
    streamers(c,r,w,'#60224860','#ffb967b0',92)
    for(const side of [-1,1]){
      c.save();c.scale(side,1)
      poly(c,'#9e3452',90,272,241,196,274,156,289,159,312,201,358,132,382,141,440,191,687,278)
      poly(c,'#c4515c',325,199,358,132,374,138,361,151,361,176,350,161)
      c.restore()
    }
    ridge(c,r,w,227,14,'#84334d')
  },
  land(c,r,w){
    blocks(c,r,w,254,64,['#a44455','#8e334e'],['#feb77a94','#ffa87376'])
    namsan(c,-57)
    const hill=[-260,266]
    for(let x=-260;x<145;x+=3){
      const y=263-51*Math.exp(-((x+57)**2)/9000)-r()*5
      hill.push(x,y)
      if(r()<.14)rect(c,'#ffbf5f',x,y+6,3,1)
    }
    poly(c,'#513049',...hill,145,266)
    // The curved glass supertall on the east bank.
    poly(c,'#4a2f50',225,263,226,185,232,144,241,109,248,104,255,176,257,263)
    poly(c,'#ff936c',225,247,226,185,232,144,241,109,238,172,237,241)
    for(let j=0;j<18;j++)rect(c,'#ffa973',241,146+j*6,8,1)
    blocks(c,r,w,268,37,['#302947','#4c3048','#3c3153'],['#ffc261','#ff9879','#684159'],1.25)
    water(c,r,w,267,['#eb5854','#633053','#302340'],'#ffb26d9e')
    for(let x=-w;x<w;x+=73){
      rect(c,'#292445',x,281,7,16)
      rect(c,'#f5865c',x,281,2,16)
      for(let i=0;i<=73;i+=2){
        const y=281-sin(i/73*Math.PI)*16
        rect(c,'#e85b41',x+i,y,2,4)
        if(!(i%8))line(c,'#61273c',1,x+i,y+3,x+i,280)
      }
    }
    rect(c,'#302440',-w,280,w*2,6)
    rect(c,'#ffbd64',-w,284,w*2,1)
  },
  edge(c,r,sign){
    if(sign>0)pine(c,r)
    temple(c,sign<0?69:48,sign<0?235:288,sign<0?170:165,true)
    temple(c,76,sign<0?321:352,201,true)
    if(sign<0)for(let i=0;i<3;i++)lantern(c,169-i*37,261,'#fa4035','#fed257')
  },
  animate(c,t,h){
    traffic(c,t,h,278)
    birds(c,t,41,130,6,'#702637')
    glints(c,t,h,291,68,'#ffb166b0')
    if(t%89<39)glow(c,-57,51,12,'#ff4a4ac2')
  }
}
