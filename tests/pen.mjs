// A canvas without a browser. It follows the coordinates, remembers what was drawn
// and refuses what a real one would swallow without a word: numbers that are none,
// colours that do not exist, an opacity above 1, a circle with a negative radius.
const colour=/^(#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|(rgb|hsl)a?\([\d\s.,%/-]+\)|[a-z]+)$/i
const operations=new Set(['source-over','source-atop','source-in','source-out','destination-over','destination-in','destination-out','destination-atop',
  'lighter','copy','xor','multiply','screen','overlay','darken','lighten','color-dodge','color-burn','hard-light','soft-light','difference','exclusion','hue','saturation','color','luminosity'])
const starting={fillStyle:'#000000',strokeStyle:'#000000',globalAlpha:1,lineWidth:1,globalCompositeOperation:'source-over',
  font:'10px sans-serif',lineCap:'butt',lineJoin:'miter',miterLimit:10,textAlign:'start',textBaseline:'alphabetic',lineDashOffset:0,
  shadowBlur:0,shadowColor:'#00000000',shadowOffsetX:0,shadowOffsetY:0,filter:'none',imageSmoothingEnabled:true,imageSmoothingQuality:'low'}

// Every letter anybody has painted since this was emptied.
export const written=new Set()
export function pen(width=960,height=540,transform=[1,0,0,1,0,0]){
  let m=[...transform],style={...starting},stack=[],path=[]
  const at=(x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]]
  const times=([a,b,c,d,e,f])=>{m=[m[0]*a+m[2]*b,m[1]*a+m[3]*b,m[0]*c+m[2]*d,m[1]*c+m[3]*d,m[0]*e+m[2]*f+m[4],m[1]*e+m[3]*f+m[5]]}
  const numbers=(name,list)=>{for(const v of list)if(v!==undefined&&!(typeof v==='boolean')&&!Number.isFinite(v))throw new Error(name+' gets '+list.map(String).join(', '))}
  const to=(x,y)=>path.push(at(x,y))
  // [kind, left, top, right, bottom, opacity, colour, width of the picture, its height, way of blending]
  const log=[]
  const paint=(kind,points,image)=>{
    if(!points.length)return
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
    log.push([kind,Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys),style.globalAlpha,
      kind==='stroke'?style.strokeStyle:image?'':style.fillStyle,image?.width||0,image?.height||0,style.globalCompositeOperation])
  }
  const box=(x,y,w,h)=>[at(x,y),at(x+w,y),at(x+w,y+h),at(x,y+h)]
  const round=(name,x,y,rx,ry,turn=0,from=0,end=2*Math.PI)=>{
    numbers(name,[x,y,rx,ry,turn,from,end])
    if(rx<0||ry<0)throw new Error(name+' has a negative radius: '+[rx,ry])
    for(let i=0;i<=16;i++){
      const a=from+(end-from)*i/16,u=Math.cos(a)*rx,v=Math.sin(a)*ry
      to(x+u*Math.cos(turn)-v*Math.sin(turn),y+u*Math.sin(turn)+v*Math.cos(turn))
    }
  }
  const gradient=(name,...list)=>{
    numbers(name,list)
    if(name==='createRadialGradient'&&(list[2]<0||list[5]<0))throw new Error('a gradient has a negative radius: '+list)
    c.gradients++
    const stops=[]
    return {stops,addColorStop(k,color){
      if(!(k>=0&&k<=1))throw new Error('a colour stands at '+k)
      if(!colour.test(color))throw new Error('there is no colour '+color)
      stops.push(color)
    }}
  }
  const c={
    canvas:{width,height},log,gradients:0,
    get depth(){return stack.length},get matrix(){return [...m]},
    // Everything as at the beginning but for the list of what was drawn.
    wipe(){m=[...transform];style={...starting};stack=[];path=[]},
    save(){stack.push([[...m],{...style}])},
    restore(){if(!stack.length)throw new Error('more is restored than was saved');[m,style]=stack.pop()},
    translate(x,y){numbers('translate',[x,y]);times([1,0,0,1,x,y])},
    scale(x,y){numbers('scale',[x,y]);times([x,0,0,y,0,0])},
    rotate(a){numbers('rotate',[a]);times([Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0])},
    transform(...list){numbers('transform',list);times(list)},
    setTransform(...list){numbers('setTransform',list);m=[...list]},
    resetTransform(){m=[1,0,0,1,0,0]},
    getTransform:()=>({a:m[0],b:m[1],c:m[2],d:m[3],e:m[4],f:m[5]}),
    beginPath(){path=[]},closePath(){},
    moveTo(x,y){numbers('moveTo',[x,y]);to(x,y)},lineTo(x,y){numbers('lineTo',[x,y]);to(x,y)},
    quadraticCurveTo(a,b,x,y){numbers('quadraticCurveTo',[a,b,x,y]);to((a+x)/2,(b+y)/2);to(x,y)},
    bezierCurveTo(a,b,d,e,x,y){numbers('bezierCurveTo',[a,b,d,e,x,y]);to((a+d)/2,(b+e)/2);to(x,y)},
    arcTo(a,b,x,y,r){numbers('arcTo',[a,b,x,y,r]);to(a,b)},
    ellipse(x,y,rx,ry,turn,from,end){round('ellipse',x,y,rx,ry,turn,from,end)},
    arc(x,y,r,from,end){round('arc',x,y,r,r,0,from,end)},
    rect(x,y,w,h){numbers('rect',[x,y,w,h]);path.push(...box(x,y,w,h))},
    roundRect(x,y,w,h){numbers('roundRect',[x,y,w,h]);path.push(...box(x,y,w,h))},
    clip(){},fill(){paint('fill',path)},stroke(){paint('stroke',path)},
    fillRect(x,y,w,h){numbers('fillRect',[x,y,w,h]);paint('fill',box(x,y,w,h))},
    strokeRect(x,y,w,h){numbers('strokeRect',[x,y,w,h]);paint('stroke',box(x,y,w,h))},
    clearRect(x,y,w,h){numbers('clearRect',[x,y,w,h])},
    drawImage(image,...list){
      if(!image||!(image.width>0))throw new Error('a picture is missing')
      numbers('drawImage',list)
      const [x,y,w,h]=list.length>4?list.slice(4):list
      paint('image',box(x,y,w??image.width,h??image.height),image)
    },
    fillText(text,x,y){numbers('fillText',[x,y]);for(const letter of String(text))written.add(letter);paint('text',box(x,y-20,String(text).length*20,20))},
    strokeText(text,x,y){numbers('strokeText',[x,y]);paint('text',box(x,y-20,String(text).length*20,20))},
    measureText:text=>({width:[...String(text)].reduce((sum,sign)=>sum+(sign>'\u1100'?.92:sign===' '?.25:.58),0)*(parseFloat(/([\d.]+)px/.exec(style.font)?.[1])||10)}),
    setLineDash(list){numbers('setLineDash',list)},getLineDash:()=>[],
    getImageData:()=>({data:new Uint8ClampedArray(4)}),putImageData(){},
    createLinearGradient:(...list)=>gradient('createLinearGradient',...list),
    createRadialGradient:(...list)=>gradient('createRadialGradient',...list),
    createConicGradient:(...list)=>gradient('createConicGradient',...list),
    createPattern:image=>({image})
  }
  return new Proxy(c,{
    get(target,key){
      if(key in style)return style[key]
      if(key in target)return target[key]
      throw new Error('this canvas has no '+String(key))
    },
    set(target,key,value){
      if(!(key in style))throw new Error('this canvas has no '+String(key))
      if(['fillStyle','strokeStyle','shadowColor'].includes(key)&&!(typeof value==='object'&&value)&&!colour.test(value))throw new Error('there is no colour '+value)
      if(key==='globalAlpha'&&!(value>=0&&value<=1+1e-9))throw new Error('an opacity of '+value)
      if(key==='lineWidth'&&!(value>0))throw new Error('a line as wide as '+value)
      if(key==='globalCompositeOperation'&&!operations.has(value))throw new Error('no way to blend called '+value)
      style[key]=value
      return true
    }
  })
}
// What pages offer to those who paint something once and stamp it later.
export function paper(){
  const canvas={width:300,height:150,getContext:()=>pen()}
  return canvas
}
export function withPaper(run){
  globalThis.document={createElement:paper}
  globalThis.Path2D=class{constructor(){}moveTo(){}lineTo(){}closePath(){}rect(){}ellipse(){}arc(){}quadraticCurveTo(){}bezierCurveTo(){}addPath(){}}
  try{return run()}finally{delete globalThis.document;delete globalThis.Path2D}
}
