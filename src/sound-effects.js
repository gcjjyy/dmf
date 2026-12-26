// Every sound of a match and of the menus, built from layers. A blow is always
// a snap, a smack in the middle of the range, a knock and a thump. Weight moves
// energy downwards and lengthens it, it does not just turn up the volume.
import {pitch} from './sound-voice.js'
import {airborne,crouching,kicks} from './arsenal.js'

const legs=new Set(kicks.flatMap(name=>[name,crouching[name],airborne[name]]))
export const kindOf=move=>legs.has(move)?'kick':move==='toss'?'slam':'punch'
// The same for a blow of somebody's own: by the part of the body that lands it,
// and like a whole body if he lets go of the one he has been holding.
export const limbOf=(skill,power)=>{
  const hits=skill?.hits||[],hit=hits.at(power>1?-1:0)
  return hit?.held&&power>1&&skill.carry?.style!=='stand'?'slam':String([hit?.limb||''].flat().at(-1)).endsWith('Foot')?'kick':'punch'
}
// Partials that are no harmonics of each other: [ratio, share, life].
export const plate=[[1],[1.52,.8,.8],[2.27,.7,.6],[3.11,.5,.45],[4.63,.35,.3]]
const blade=[[1],[1.34,.7,.9],[1.87,.8,.7],[2.62,.5,.55],[3.41,.4,.4],[4.9,.25,.3]]
export const glass=[[1],[2.003,.5,.7],[3.01,.28,.5],[4.17,.16,.35]]
const gong=[[1,.7,1.2],[1.18,.9],[1.51,.8,.9],[1.94,.8,.8],[2.43,.6,.7],[2.98,.5,.6],[3.71,.4,.45],[4.6,.3,.35]]

// Fist on a body.
const punch=[
  v=>{
    const hot=v.crush(1.8,.5,240)
    v.air(3300,{q:.8,length:.03,level:.6,attack:.001},hot)
    v.air(1700,{to:1000,q:1.1,length:.1,level:.8},hot)
    v.tone(480,{to:190,type:'triangle',length:.085,level:.36},hot)
    v.tone(205,{to:98,length:.1,level:.21})
  },
  v=>{
    const hot=v.crush(2.6,.33,210)
    v.air(2900,{q:.7,length:.04,level:.75,attack:.001},hot)
    v.air(1300,{to:620,q:.9,length:.17,level:.95},hot)
    v.crumbs(4,{at:.006,over:.05,low:1500,high:3400,level:.9},hot)
    v.tone(360,{to:118,type:'triangle',length:.16,level:.42},hot)
    v.tone(165,{to:60,length:.2,level:.2})
  },
  v=>{
    const hot=v.crush(4,.26,180)
    v.air(2600,{q:.6,length:.05,level:.8,attack:.001},hot)
    v.air(1050,{to:360,q:.75,length:.3,level:.8},hot)
    v.air(2200,{at:.026,q:.9,length:.08,level:.7},hot)
    v.crumbs(8,{at:.012,over:.1,low:1100,high:3200,length:.026,level:1},hot)
    v.tone(290,{to:70,type:'triangle',length:.28,level:.5},hot)
    v.tone(132,{to:38,length:.42,level:.21})
    v.air(500,{to:130,type:'lowpass',length:.65,level:.12})
  },
]
// Shin or sole on a body: a broader slap, a second contact a moment later.
const kick=[
  v=>{
    const hot=v.crush(1.8,.46,260)
    v.air(2500,{q:.8,length:.026,level:.6,attack:.001},hot)
    v.air(1250,{to:760,q:1.3,length:.075,level:.8},hot)
    v.air(2300,{at:.02,q:1.3,length:.055,level:.9},hot)
    v.tone(390,{to:210,type:'triangle',length:.07,level:.3},hot)
    v.tone(180,{to:96,length:.08,level:.17})
  },
  v=>{
    const hot=v.crush(2.6,.31,170)
    v.air(2000,{q:.6,length:.04,level:.75,attack:.001},hot)
    v.air(820,{to:350,q:.8,length:.2,level:.9},hot)
    v.air(1600,{at:.034,to:900,q:1.2,length:.1,level:1.15},hot)
    v.tone(250,{to:86,type:'triangle',length:.18,level:.42},hot)
    v.tone(138,{to:50,length:.26,level:.2})
  },
  v=>{
    const hot=v.crush(4,.23,150)
    v.air(1800,{q:.55,length:.05,level:.8,attack:.001},hot)
    v.air(690,{to:230,q:.7,length:.36,level:.85},hot)
    v.air(1450,{at:.046,to:700,q:1.1,length:.18,level:1.15},hot)
    v.crumbs(6,{at:.05,over:.11,low:800,high:2300,length:.032,level:1},hot)
    v.tone(210,{to:54,type:'triangle',length:.32,level:.5},hot)
    v.tone(114,{to:32,length:.5,level:.19})
    v.air(400,{to:105,type:'lowpass',length:.75,level:.12})
  },
]
// A whole body meets the roof tiles.
function slam(v,power=2){
  const big=power>1,hot=v.crush(3,big?.28:.2,140)
  v.air(1500,{q:.5,length:.05,level:.75,attack:.001},hot)
  v.air(760,{to:190,q:.6,length:big?.38:.24,level:.9},hot)
  v.air(620,{at:.085,to:260,q:.8,length:.14,level:.6},hot)
  v.tone(180,{to:66,type:'triangle',length:.2,level:.5},hot)
  v.tone(big?100:124,{to:big?31:44,length:big?.6:.34,level:big?.235:.17})
  v.crumbs(big?14:7,{at:.05,over:.34,low:1700,high:4800,q:5,length:.035,level:big?.3:.18})
}

// Hz at the start, at contact and after it, width, seconds of tail, edge.
const swishes={
  punch:[[1100,2700,1300,1.5,.07,.4],[760,2000,900,1.3,.11,.34],[480,1450,560,1.1,.17,.28]],
  kick:[[820,2050,900,1.3,.09,.34],[560,1500,620,1.1,.14,.28],[340,1100,380,.95,.22,.22]],
}

export const cues={
  hit(v,{power=1,kind='punch'}){
    if(kind==='slam')slam(v,power)
    else (kind==='kick'?kick:punch)[power](v)
  },
  // The opponent was caught in the middle of an attack.
  counter(v){
    v.ring(1870,blade,{at:.008,length:.4,level:.12})
    v.ring(2805,blade,{at:.062,length:.42,level:.1})
    v.air(5200,{q:.9,at:.004,length:.09,level:.42})
  },
  // What follows the last blow. The boom falls for as long as the picture is
  // slowed down, and the blow comes back three times from farther away.
  ko(v,{root=40}){
    const low=pitch(root-12),hot=v.crush(5,.4,130,v.sweep('lowpass',4600,{to:420,over:1.7}))
    for(const [step,share] of [[0,1],[7,.55],[12.08,.8]])
      v.tone(low*2**(step/12),{type:'sawtooth',attack:.008,hold:.35,length:2.2,level:.3*share},hot)
    v.tone(118,{to:29,over:1.1,length:1.8,level:.27})
    v.air(1900,{to:300,q:.5,over:1.6,length:2.6,level:.3})
    v.ring(205,gong,{length:2.6,level:.075,attack:.008,to:201,over:1.4})
    for(const [i,at] of [.3,.62,.98].entries()){
      const far=.4/(i+1.4)
      v.air(1300-260*i,{to:330,at,q:.8,length:.3,level:far*1.5,attack:.01})
      v.tone(150-18*i,{to:52,at,length:.36,level:far,attack:.006})
    }
  },
  // Forearms: a hollow knock on one note, without the snap and the noise of a
  // clean hit, so that the ear can tell the two apart. The harder the blow, the
  // longer the guard rings.
  block(v,{power=0}){
    const hz=820-110*power
    v.air(hz*1.1,{to:hz*.8,q:4,length:.05+.02*power,level:.75})
    v.tone(hz,{to:hz*.86,type:'triangle',length:.08+.04*power,level:.32})
    v.tone(hz*1.52,{to:hz*1.4,length:.06+.03*power,level:.2})
    if(!power)return
    v.ring(hz*2.05,plate,{at:.002,length:.18+.1*power,level:.075+.02*power})
    v.tone(150-15*power,{to:88-12*power,length:.09+.05*power,level:.06+.1*power})
  },
  just(v){
    v.air(5600,{type:'highpass',length:.03,level:.3,attack:.001})
    v.ring(1568,glass,{length:.32,level:.22,attack:.002})
    v.ring(2349,glass,{at:.055,length:.5,level:.2,attack:.002})
    v.tone(520,{to:780,over:.05,type:'triangle',length:.1,level:.3})
  },
  parry(v){
    v.air(3600,{to:1500,q:1,length:.1,level:.6,attack:.001})
    v.ring(690,blade,{length:.62,level:.17,to:716,over:.3})
    v.ring(1042,blade,{at:.03,length:.5,level:.09})
    v.tone(230,{to:104,length:.16,level:.3})
    v.air(900,{swell:.12,at:.05,via:2600,to:1200,q:1.5,length:.2,level:.3})
  },
  // The match stands still: everything is drawn in, then it breaks loose. `lead`
  // is how long the picture waits.
  super(v,{root=40,lead=.72}){
    const hot=v.crush(3,.34,120,v.sweep('lowpass',700,{to:5200,over:lead}))
    v.ring(pitch(root+31),blade,{attack:.002,length:.9,level:.16})
    v.air(5600,{type:'highpass',length:.5,level:.34,attack:.001})
    v.tone(110,{to:38,length:.6,level:.32})
    for(const [step,share] of [[0,1],[7,.8],[12,.8],[12.09,.7]])
      v.tone(pitch(root+step),{to:pitch(root+step+12),over:lead,type:'sawtooth',swell:lead,length:.16,level:.2*share},hot)
    v.air(600,{via:5200,to:2600,swell:lead,q:.7,length:.3,level:.5})
    v.crumbs(10,{at:lead*.35,over:lead*.6,low:2600,high:7200,q:7,length:.03,level:.3,early:.6})
  },
  // Two shots have met.
  clash(v){
    v.air(2600,{to:700,q:.7,length:.18,level:.9,attack:.001})
    v.ring(1240,blade,{length:.4,level:.12});v.ring(880,blade,{at:.025,length:.4,level:.12})
    v.tone(170,{to:52,length:.24,level:.32})
  },
  // A shot has run its course.
  fade(v){v.air(1900,{to:600,q:1.2,length:.12,level:.4})},
  // Gone, and there again.
  warp(v){
    v.air(700,{via:3400,to:500,q:2,swell:.09,length:.14,level:.6})
    v.tone(880,{to:196,over:.09,type:'triangle',length:.08,level:.24})
    v.tone(196,{to:784,at:.10,over:.07,type:'triangle',length:.10,level:.24})
  },
  heal(v,{root=40}){
    for(const [i,step] of [43,48,52,55].entries())v.ring(pitch(root+step),glass,{at:i*.05,attack:.004,length:i===3?.5:.2,level:.2})
  },
  reflect(v){
    v.ring(980,blade,{length:.5,level:.18,to:1460,over:.09})
    v.air(1500,{via:5200,to:2400,q:1.2,swell:.05,length:.14,level:.5})
    v.tone(260,{to:520,over:.07,type:'triangle',length:.12,level:.3})
  },
  swallow(v){
    v.air(2600,{to:420,q:2,swell:.08,length:.10,level:.6})
    v.tone(620,{to:150,over:.12,type:'triangle',length:.12,level:.34})
    v.tone(150,{to:240,at:.13,length:.12,level:.3})
  },
  armor(v,{power=0}){
    v.ring(352,plate,{length:.3,level:.24})
    v.ring(531,plate,{at:.012,length:.2,level:.16})
    v.air(1500,{to:760,q:.9,length:.09,level:.7})
    v.tone(130,{to:58,length:.16+.05*power,level:.28})
  },
  grab(v){
    v.air(1500,{q:.9,attack:.012,length:.08,level:.4})
    v.air(950,{at:.05,q:.9,attack:.008,length:.12,level:.6})
    v.tone(230,{to:125,at:.05,type:'triangle',length:.13,level:.32})
    v.crumbs(5,{at:.02,over:.14,low:1800,high:3400,q:1.5,length:.03,level:.3})
  },
  tech(v){
    for(const at of [0,.036])v.air(1900,{at,to:1300,q:1.1,length:.05,level:.7,attack:.001})
    v.tone(420,{to:840,at:.04,over:.08,type:'triangle',length:.18,level:.32})
    v.ring(1480,plate,{at:.036,length:.2,level:.09})
    v.tone(160,{to:82,length:.12,level:.22})
  },
  // The loudest moment of a swing is the moment it would connect.
  swing(v,{power=0,kind='punch',lead=.08}){
    const [before,peak,after,q,tail,edge]=(swishes[kind]||swishes.punch)[power],swell=Math.max(.012,lead)
    v.air(before,{via:peak,to:after,q,swell,length:tail,level:.25})
    v.air(peak*2.3,{via:peak*3.1,to:peak*1.6,q:.7,swell,length:tail*.6,level:.31*edge})
    if(power)v.air(before*.5,{via:peak*.32,to:after*.4,q:1.2,swell,length:tail*1.3,level:.06+.045*power})
  },
  reach(v){
    v.air(700,{via:1300,to:900,q:.9,swell:.07,length:.1,level:.6})
    v.crumbs(3,{at:.03,over:.06,low:1600,high:2600,q:1.4,length:.03,level:.3})
  },
  leap(v){
    v.air(700,{via:1900,to:4200,q:1.9,swell:.07,length:.22,level:.62})
    v.tone(165,{to:470,over:.11,type:'triangle',attack:.008,length:.13,level:.3})
    v.air(3400,{q:1.2,length:.02,level:.35,attack:.002})
  },
  land(v){
    v.tone(140,{to:66,length:.13,level:.34})
    v.air(1000,{to:320,q:.7,length:.1,level:.75})
    v.air(2300,{at:.012,to:1500,q:.8,length:.07,level:.45})
    v.air(1300,{at:.034,to:600,q:.9,length:.06,level:.4})
  },
  thud(v,{power=1}){
    slam(v,power)
    v.tone(120,{to:52,at:.13,length:.14,level:.12})
    v.air(900,{to:380,at:.13,q:.8,length:.1,level:.22})
  },
  dash(v){
    for(const at of [0,.055])v.crumbs(5,{at,over:.03,low:1500,high:3000,q:1.4,length:.022,level:.55,early:1})
    v.air(1500,{via:900,to:300,q:.9,swell:.05,length:.24,level:.8})
    v.tone(128,{to:62,length:.1,level:.34})
  },
  retreat(v){
    v.air(1700,{via:1150,to:330,q:.9,swell:.035,length:.18,level:.7})
    v.air(3000,{q:.8,at:.16,length:.05,level:.3,attack:.003})
  },
  // As many drum strokes as the round has a number, then a horn and a rise that
  // peaks when FIGHT appears, `lead` seconds later.
  round(v,{round=1,root=40,lead=1.3}){
    const strokes=Math.min(3,round),last=.17*(strokes-1)
    for(let i=0;i<strokes;i++){
      const at=i*.17
      v.tone(168+14*i,{to:70,at,length:.34,level:.32})
      v.air(1150+200*i,{to:420,at,q:.7,length:.12,level:.62,attack:.001})
      v.tone(330+30*i,{to:180,type:'triangle',at,length:.12,level:.24})
    }
    const horn=v.crush(2.2,.34,120,v.sweep('lowpass',900,{at:last,to:4600,over:.4}))
    for(const [step,share] of [[12,.8],[19,.8],[24,.8],[24.08,.6],[31,.4]])
      v.tone(pitch(root+step),{type:'sawtooth',at:last,attack:.03,hold:.22,length:.7,level:.24*share},horn)
    v.air(900,{via:5200,to:2600,at:.35,swell:Math.max(.1,lead-.35),q:.6,length:.3,level:.34})
  },
  fight(v,{root=40}){
    const hot=v.crush(3.4,.36,150,v.sweep('lowpass',6200,{to:900,over:.9}))
    v.air(4200,{type:'highpass',length:1.1,level:.3,attack:.002})
    v.air(1500,{to:520,q:.6,length:.2,level:.8,attack:.001})
    v.tone(132,{to:46,length:.5,level:.3})
    for(const [step,share] of [[0,.8],[7,.8],[12,1],[19,.6],[24,.6]])
      v.tone(pitch(root+step),{type:'sawtooth',attack:.004,hold:.12,length:.95,level:.26*share},hot)
    v.ring(pitch(root+19),gong,{length:1.9,level:.085,attack:.003,to:pitch(root+19.3),over:1})
  },
  hurry(v,{root=40}){
    for(const at of [0,.13,.26])v.fm(pitch(root+48),{ratio:1,index:1.2,at,hold:.03,attack:.004,length:.09,level:.4})
    v.tone(pitch(root+36),{type:'triangle',attack:.004,length:.5,level:.3})
  },
  tick(v,{left=5,root=40}){
    const late=left<6
    v.air(late?2600:2000,{q:6,length:.03,level:.4,attack:.001})
    v.tone(pitch(root+(late?43:36)),{type:'triangle',attack:.003,length:late?.16:.06,level:late?.4:.3})
  },
  timeup(v,{root=40}){
    v.ring(pitch(root+19),gong,{length:1.8,level:.24,attack:.003})
    for(const at of [0,.24])v.fm(pitch(root+31),{ratio:1.41,index:2.5,at,attack:.003,length:.5,level:.3})
    v.tone(130,{to:58,length:.4,level:.3})
  },
  // One stroke for each of them.
  double(v,{root=40}){
    for(const [at,step] of [[0,24],[.17,19]]){
      v.tone(176,{to:58,at,length:.42,level:.42})
      v.air(1500,{to:480,at,q:.7,length:.1,level:.6,attack:.001})
      v.ring(pitch(root+step),gong,{at,attack:.002,length:.8,level:.2})
    }
  },
  won(v,{root=40}){
    for(const [i,step] of [31,36,43].entries())
      v.fm(pitch(root+step),{ratio:2,index:1.6,at:i*.1,attack:.004,hold:i===2?.12:0,length:i===2?.7:.22,level:.36})
    v.tone(pitch(root+24),{type:'triangle',at:.2,attack:.006,length:.6,level:.3})
    v.air(5200,{type:'highpass',at:.2,length:.5,level:.12,attack:.01})
  },
  lost(v,{root=40}){
    for(const [i,step] of [36,34,31].entries()){
      const last=i===2,hz=pitch(root+step)
      v.fm(hz,{ratio:1,index:1.3,at:i*.17,attack:.006,hold:.04,length:last?.8:.24,level:.36,to:last?hz*.985:hz})
    }
    v.tone(pitch(root+12),{type:'triangle',at:.34,attack:.01,length:.7,level:.4})
  },
  draw(v,{root=40}){
    for(const at of [0,.2])v.fm(pitch(root+36),{ratio:1,index:1.3,at,attack:.005,length:.3,level:.34})
    v.tone(pitch(root+24),{type:'triangle',at:.2,attack:.006,length:.5,level:.3})
  },
  // A handful of light once the verdict has been heard: a round without a scratch.
  perfect(v,{root=40,after=.34}){
    for(const [i,step] of [48,55,62,67].entries())
      v.fm(pitch(root+step),{ratio:3.5,index:1.1,fade:.1,at:after+i*.065,attack:.002,length:i===3?.9:.34,level:.22})
    v.crumbs(20,{at:after+.2,over:.9,low:5200,high:9600,q:18,length:.1,level:.34,early:1})
  },
  // The top lines of the two endings that the music plays along with them.
  victory(v){
    for(const [at,midi,hold] of [[0,67,0],[.167,67,0],[.333,67,0],[.5,72,.2],[.833,76,.1],[1,79,.5]])
      v.fm(pitch(midi),{ratio:1,index:1.8,fade:.3,at,attack:.006,hold,length:hold>.3?1.4:.3,level:.34})
    for(const at of [.5,1])v.air(4800,{type:'highpass',at,length:.9,level:.14,attack:.004})
    v.crumbs(16,{at:1,over:1.2,low:4200,high:8200,q:18,length:.12,level:.3,early:1})
  },
  defeat(v){
    for(const [at,midi,hold] of [[0,76,.1],[.5,74,.1],[1,71,.1],[1.5,69,.5]])
      v.fm(pitch(midi),{ratio:1,index:1,fade:.4,at,attack:.01,hold,length:hold>.3?1.4:.5,level:.34,wobble:[4.6,9]})
    v.tone(220,{type:'triangle',at:1.5,length:1.4,level:.3,attack:.02})
  },
  ready(v,{root=40}){
    for(const [i,step] of [36,43,48].entries())
      v.ring(pitch(root+step),glass,{at:i*.055,attack:.003,length:i===2?.5:.16,level:.26})
    v.air(2400,{via:7000,to:5200,swell:.13,q:1.4,length:.22,level:.25})
  },
  move(v){
    v.fm(1318.5,{ratio:3,index:.9,fade:.04,attack:.003,length:.12,level:.4})
    v.air(3800,{q:1.4,length:.014,level:.25,attack:.001})
  },
  confirm(v){
    v.fm(880,{ratio:2,index:1.4,fade:.08,attack:.003,length:.16,level:.4})
    v.fm(1318.5,{ratio:2,index:1.6,fade:.12,at:.075,attack:.003,length:.42,level:.42})
    v.tone(330,{to:220,type:'triangle',length:.1,level:.3})
  },
  back(v){
    v.fm(987.8,{ratio:1,index:1.1,fade:.08,attack:.004,length:.12,level:.4})
    v.fm(659.3,{ratio:1,index:1.1,fade:.08,at:.07,attack:.004,length:.22,level:.42})
  },
}
