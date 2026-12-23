// Punch-specific paths, in canonical shoulder space. The first three points
// cock the lead, rear and hook punches. The fourth sets the other hand at
// impact. The last columns give the hook rise, shoulder turn and hip drop.
const lines=[
  [[.26,-.04,.05],[.16,-.08,.074],[.32,.051,-.19],[.298,.072,.06],.066,.06,.03], // quick double pump
  [[.17,-.22,-.17],[.121,-.26,.224],[.16,-.236,-.38],[.222,-.243,.17],-.11,.23,.137], // low armored battering ram
  [[.25,.135,.039],[.154,.121,.21],[.282,.155,-.261],[.139,.081,.062],.085,-.17,.037], // downbeat snaps
  [[.32,.04,-.17],[.101,-.081,.247],[.301,-.06,-.31],[.231,-.216,.18],.017,.294,.01], // bladed long extension
  [[.168,.18,.09],[.31,.167,.184],[.225,.229,-.304],[.262,.123,.148],-.109,-.19,.088], // descending cat paw
  [[.239,-.212,.18],[.302,-.276,-.03],[.345,-.147,-.12],[.328,-.2,-.056],.126,-.272,.027], // rising from cup
  [[.187,-.226,.044],[.166,-.199,.075],[.255,-.278,-.211],[.285,-.028,.142],.189,.161,.142], // coiled upward launch
  [[.346,-.1,.17],[.368,-.188,-.094],[.315,.07,-.382],[.432,-.082,-.059],-.038,-.24,.088], // palm thrust
  [[.188,-.292,-.084],[.216,-.337,.142],[.248,-.31,-.27],[.169,-.358,.079],-.091,.067,.173], // low body shots
  [[.227,.052,.113],[.182,.069,.029],[.118,.042,-.153],[.284,.111,.021],.114,.163,.018], // tight high guard
  [[.263,.126,-.288],[.14,.165,.32],[.23,.067,-.416],[.336,-.104,.214],-.047,.32,.071], // coiling outward arc
  [[.152,.213,-.191],[.089,.234,.293],[.219,.242,-.353],[.191,-.306,.265],-.158,.172,.116] // heavy hammer
]
const lerp=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k)
const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)}
const peak=(f,a,b,c)=>smooth((f-a)/(b-a))*smooth((c-f)/(c-b))
const bound=v=>v.map(x=>x/Math.max(1,Math.hypot(...v)/.618))
export function punch(p,move,f,id){
  const [jab,cross,hook,shield,rise,turn,drop]=lines[id-1]
  const [start,end]=move.active
  const rear=move.id==='cross',curved=move.id==='hook',side=rear?'right':'left',s=rear?1:-1
  const arm=side+'Hand',elbow=side+'Elbow',other=rear?'leftHand':'rightHand'
  const load=peak(f,1,Math.round(start*.55),start)
  const snap=smooth((f-1)/(start-1))*smooth((move.frames-f)/(move.frames-end))
  const pull=peak(f,end,Math.round((end+move.frames)*.5),move.frames)
  const strike=peak(f,Math.round(start*.56),(start+end)/2,end+5)
  const coil=curved?hook:rear?cross:jab
  const reach=curved?.84:.72
  const [x,y,z]=lerp(p[arm],coil,load*reach)
  const arc=curved?rise:rise*.43
  p[arm]=bound([x,y+arc*strike+.49*coil[1]*pull,z+s*(turn*.21*strike+.12*pull)])
  p[other]=lerp(p[other],[shield[0],shield[1],-s*shield[2]],snap*.82)
  const pole=[.12+(curved?.13:0),-.46+Math.abs(turn)*.51,s*(.13+Math.abs(coil[2]))]
  p[elbow]=lerp(p[elbow],pole,.63*load+.51*pull)
  p.hip=[p.hip[0],p.hip[1]-drop*(.62*load+(id===9?1:.34)*snap+.41*pull),p.hip[2]]
  p.body[0]+=s*arc*(load-.82*strike)
  p.body[1]+=s*turn*(strike-.85*load-.65*pull)
  p.body[2]+=arc*.72*strike-drop*load
  p.head[2]-=.45*arc*strike
  p.hipYaw+=s*turn*.43*(strike-load)
}

// Per-fighter angles in degrees. Rotate the entire chamber, including the
// knee pole. A high kick always unfolds along its original anatomical hinge.
const legs=[
  // front elevation, sweep, high heading, high lift, roll, added flex, lean
  [  4,  0,  4,  1,  1,  1, .03],
  [-11,-13, -9,-10,  9, 13,-.13],
  [ 12,  9,  8,  8,-11,  3, .16],
  [  7, 19,  9,  4, 10, -3, .23],
  [ 15,-11, 12, 10,-14,  4, .08],
  [ -4, 13, -7, -6, -8,  8,-.18],
  [ 19, -7, -6, 12,-10, 17, .11],
  [ -9, -6,  7, -4,  7,  6,-.04],
  [-23, 17, -8,-16,  4,  9,-.25],
  [ -2,  2,  2, -5,  6, 12,-.08],
  [  9, 16, 15,  3, 15,  2, .18],
  [-17,-15,-11,-12, 16,  6,-.16]
]
const rad=Math.PI/180
export function roundhouse(id,t,heading,lift,roll,flex){
  if(!id||!legs[id-1])return [heading,lift,roll,flex]
  const [,,yaw,up,bank,bend]=legs[id-1]
  const open=smooth((t-10)/10)*smooth((38-t)/11)
  const turn=peak(t,8,15,23)-peak(t,23,31,40)
  return [heading+rad*yaw*(open-turn),lift+rad*up*open,
    roll+rad*bank*open,flex+rad*bend*(open+.25*turn)]
}
export function kick(p,move,f,id){
  const [angle,swivel,,,,,lean]=legs[id-1]
  const high=move.id==='high'
  const [a,b]=move.active
  const k=smooth((f-a*.54)/(a*.46))*smooth((b+12-f)/12)
  const chamber=peak(f,4,a-4,a+2)
  const [,,,[x,y,z],rise,turn]=lines[id-1]
  p.leftHand=lerp(p.leftHand,[x,y,-z],.87*k)
  p.body[2]+=lean*k
  p.body[1]+=turn*.76*chamber
  p.head[2]-=lean*.4*k
  if(high)return
  // A thrust from a lifted knee, a low stomp and a rising snap all have a
  // different striking line despite sharing anticipation and recovery timing.
  const angleZ=rad*angle*k,angleY=rad*swivel*(k-.63*chamber)
  const pivot=[.11*Math.sin(p.hipYaw),0,.11*Math.cos(p.hipYaw)]
  for(const key of ['rightFoot','rightKnee']){
    const origin=key==='rightFoot'?pivot.map((x,i)=>x+p.hip[i]):pivot
    const [u,v,w]=p[key].map((x,i)=>x-origin[i])
    const c=u*Math.cos(angleZ)-v*Math.sin(angleZ)
    p[key]=[c*Math.cos(angleY)+w*Math.sin(angleY),u*Math.sin(angleZ)+v*Math.cos(angleZ),
      w*Math.cos(angleY)-c*Math.sin(angleY)].map((x,i)=>x+origin[i])
  }
  p.rightToe=[p.rightToe[0],p.rightToe[1]+angleY,p.rightToe[2]+angleZ-rise*k]
}
