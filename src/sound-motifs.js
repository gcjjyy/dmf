// Twelve signature moves, each with a motif of its own. A step is
// [frame, gain, recipe, condition]: it sounds when the fighter gets to that
// frame, so a held button, a short tap or a parry changes the sound with the
// picture. Frames follow the pulses in arsenal.js.
import {between,pitch} from './sound-voice.js'
import {cues,glass,plate} from './sound-effects.js'

const swing=(power,frames,kind='punch')=>v=>cues.swing(v,{power,kind,lead:frames/60})
const bowl=[[1],[1.004,.8],[2.71,.5,.8],[5.15,.22,.6],[8.43,.1,.4]]
const spoken={aa:[[720,5,1],[1150,7,.7],[2600,8,.35]],uh:[[560,5,1],[930,7,.6],[2350,8,.25]]}
// Brass-like stab for the singer on her stage.
const stab=(v,hz,length=.24)=>{
  const hot=v.crush(1.6,.34,200,v.sweep('lowpass',900,{to:3400,over:.05}))
  for(const [ratio,share] of [[1,1],[1.006,.8],[1.5,.6]])v.tone(hz*ratio,{type:'sawtooth',attack:.008,hold:.03,length,level:.3*share},hot)
}
// A plucked bass string that slides: bright under the finger, dull right after.
const string=(v,hz,to,at=0)=>{
  const body=v.sweep('lowpass',2600,{at,to:620,over:.13})
  for(const [ratio,share] of [[1,.7],[2.004,.5]])v.tone(hz*ratio,{to:to*ratio,over:.12,type:'sawtooth',at,attack:.003,length:.32,level:.5*share},body)
  v.air(1900,{at,q:2,length:.02,level:.4,attack:.001})
}

export const motifs=[null,
  // 피시키드, 부팅 러시: a drive seeks, the speaker beeps, the machine is up.
  [[1,.67,v=>{
    for(let i=0;i<5;i++)v.air(950,{at:i*.021,q:2.4,length:.016,level:.5,attack:.001})
    v.tone(1000,{type:'square',at:.01,attack:.002,hold:.05,length:.02,level:.13})
    for(const [i,hz] of [1046.5,1318.5,1568,2093].entries())
      v.tone(hz,{type:'square',at:.095+i*.034,attack:.002,hold:.018,length:i===3?.12:.02,level:.13})
  }],[7,1,swing(0,5)],[16,1,swing(1,6)]],
  // 하늘소, 한 칸 전진: a horn, two square steps, plates closing.
  [[1,.42,v=>{
    const horn=v.crush(3,.42,170,v.sweep('lowpass',700,{to:2600,over:.2}))
    for(const ratio of [1,1.008,1.5])v.tone(98*ratio,{to:131*ratio,over:.16,type:'sawtooth',attack:.025,hold:.13,length:.24,level:.4},horn)
    v.tone(98,{to:131,over:.16,attack:.025,hold:.1,length:.2,level:.16})
    for(const [i,hz] of [262,392].entries())v.tone(hz,{type:'square',at:i*.085,attack:.002,hold:.04,length:.03,level:.12})
  }],[5,.9,v=>{
    for(const [at,hz] of [[0,392],[.03,540]])v.ring(hz,plate,{at,length:.22,level:.12})
    v.air(1200,{to:500,q:.8,length:.09,level:.45})
  }],[10,1,swing(2,8,'kick')]],
  // 다럼쥐, 앙코르: a count on the hi-hat, then one stab per blow.
  [[1,1.2,v=>{
    for(const at of [0,.075])v.air(7800,{type:'highpass',at,length:.045,level:.4,attack:.001})
    v.air(2500,{at:.075,q:4,length:.02,level:.5,attack:.001})
  }],[6,.72,(v,{root})=>{swing(0,4)(v);stab(v,pitch(root+31))}],
  [15,.8,(v,{root})=>{swing(0,4)(v);stab(v,pitch(root+34))}],
  // The ribbon flies up when she makes the audience wait.
  [26,.55,v=>{
    v.tone(620,{to:1750,over:.16,type:'triangle',swell:.12,length:.14,level:.3})
    v.air(2200,{via:6400,to:3800,q:1.6,swell:.14,length:.16,level:.45})
  },f=>f.wait>1],
  [28,.75,(v,{root})=>{
    swing(2,4,'kick')(v)
    stab(v,pitch(root+36),.5)
    v.air(5600,{type:'highpass',at:.03,length:.7,level:.3,attack:.002})
  }]],
  // 레리어리, 홍옥의 쐐기: light on a cut stone, a cape, a long thrust.
  [[1,.7,v=>{
    v.ring(2637,glass,{attack:.002,length:.5,level:.17})
    v.ring(3520,glass,{at:.06,attack:.002,length:.4,level:.12})
    v.air(520,{via:1500,to:700,q:.9,swell:.1,length:.16,level:.36})
  }],[13,.47,v=>{
    v.air(1300,{via:4300,to:1500,q:3.2,swell:.15,length:.12,level:.7})
    v.air(420,{via:1150,to:400,q:1,swell:.15,length:.2,level:.45})
  }],
  // Struck with the tip: the follow-up is open.
  [22,.85,v=>{
    for(const [i,hz] of [2637,3136,3951].entries())v.ring(hz,glass,{at:.05+i*.05,attack:.002,length:.45,level:.12})
  },f=>f.tipped]],
  // Ospaggi, 사뿐 한 걸음: a snap of the fingers, a cat on the strings.
  [[1,.6,v=>{
    v.air(2300,{q:3.4,length:.035,level:.9,attack:.001})
    v.air(1500,{at:.004,q:2,length:.06,level:.4})
    string(v,196,147,.05)
    v.air(1400,{via:900,to:300,at:.02,q:.9,swell:.05,length:.16,level:.3})
  }],[13,.6,v=>{
    string(v,147,220)
    v.air(3800,{to:2400,q:.8,attack:.02,length:.2,level:.26})
  }],[17,1,swing(1,7)]],
  // pgone, 금잔의 울림: the cup hums louder until the circle bursts.
  [[1,.5,(v,{root})=>{
    v.ring(pitch(root+36),glass,{attack:.002,length:.3,level:.2})
    v.ring(pitch(root+24),bowl,{swell:.48,length:1.3,level:.2})
  }],[30,.52,(v,{root})=>{
    const hot=v.crush(2.4,.36,150)
    v.tone(92,{to:34,length:.62,level:.28})
    v.air(1700,{to:260,q:.6,length:.42,level:.9},hot)
    v.tone(210,{to:80,type:'triangle',length:.24,level:.5},hot)
    v.ring(pitch(root+31),bowl,{attack:.003,length:1.1,level:.16})
  }]],
  // 키노피오, 통통 스텝: squash, spring, fall, pop.
  [[1,1.1,v=>{
    v.tone(420,{to:230,type:'triangle',attack:.004,length:.12,level:.34})
    v.air(1100,{to:600,q:1.4,length:.08,level:.45})
  }],[11,.5,v=>{
    for(const [ratio,share] of [[1,1],[2.02,.5],[3.1,.26]])
      v.tone(240*ratio,{to:690*ratio,over:.13,attack:.004,length:.42,level:.34*share,wobble:[31,140]})
    v.air(700,{via:2100,to:1500,q:1.1,swell:.05,length:.16,level:.4})
  }],[17,.6,v=>{
    v.tone(1480,{to:470,over:.24,attack:.02,hold:.05,length:.2,level:.13})
    swing(1,5,'kick')(v)
  }],[33,.55,v=>{
    cues.land(v)
    v.tone(780,{to:260,over:.06,type:'triangle',attack:.002,length:.14,level:.36})
  }]],
  // 전기가오리, 찌릿 장풍: a charge that climbs, then the discharge or, after a
  // short tap, only a spark in the palm.
  [[2,.62,v=>{
    const buzz=v.sweep('bandpass',700,{to:2600,over:.4,q:1.3})
    v.tone(58,{to:118,over:.4,type:'sawtooth',swell:.38,length:.1,level:1},buzz)
    v.tone(87,{to:178,over:.4,type:'square',swell:.38,length:.1,level:.5},buzz)
    for(let i=0;i<13;i++)v.air(between(2400,6800),{at:.03+.37*Math.sqrt(i/13),q:5,length:.022,level:.1+.032*i,attack:.001})
  }],[20,1,v=>{
    v.fm(1250,{to:420,ratio:1.37,index:4,fade:.08,attack:.002,length:.14,level:.24})
    v.crumbs(7,{at:.01,over:.1,low:2600,high:6800,q:5,length:.016,level:.6})
    swing(1,4)(v)
  },f=>f.quick],[26,.7,v=>{
    const hot=v.crush(3,.26,300)
    v.fm(1900,{to:190,over:.26,ratio:1.37,index:6,fade:.3,attack:.002,length:.42,level:.6},hot)
    v.tone(120,{to:60,over:.2,type:'sawtooth',length:.34,level:.8},hot)
    v.crumbs(20,{over:.34,low:2200,high:8200,q:4,length:.02,level:.7,early:1})
    v.air(5200,{type:'highpass',length:.22,level:.3,attack:.001})
    v.tone(96,{to:42,length:.34,level:.24})
  },f=>!f.quick]],
  // 최강맥둥이, 한숨 돌리기: a sigh that sinks, then a foot along the floor.
  [[1,.42,v=>{
    const throat=v.mouth(spoken.aa)
    v.air(1500,{type:'lowpass',swell:.07,hold:.05,length:.42,level:1.1},throat)
    v.tone(196,{to:104,over:.36,type:'sawtooth',attack:.05,hold:.05,length:.36,level:.34},throat)
    v.tone(560,{to:255,over:.36,attack:.03,hold:.06,length:.3,level:.1,wobble:[6,35]})
  }],[14,.42,v=>{
    v.air(300,{via:980,to:320,q:1,swell:.13,length:.24,level:.7})
    v.air(4200,{to:2600,q:.7,attack:.05,length:.26,level:.2})
  }]],
  // 다윈의불독, 반증: the bell of the ring, a raised finger on the harpsichord,
  // and a full cadence when the proof succeeds.
  [[1,.65,(v,{root})=>{
    v.ring(1174,[[1],[2.76,.5,.6],[5.4,.25,.35]],{attack:.002,length:.55,level:.17})
    for(const [i,step] of [31,36].entries())v.fm(pitch(root+step),{ratio:3,index:2.2,fade:.09,at:.07+i*.07,attack:.002,length:.2,level:.24})
  }],[4,.65,(v,{root})=>{
    for(const [i,step] of [31,36,43,48].entries())v.fm(pitch(root+step),{ratio:3,index:2.2,fade:.1,at:.1+i*.055,attack:.002,length:i===3?.5:.16,level:.26})
  },f=>f.parry],[14,1,swing(2,6)]],
  // Mahoraga, 똬리 뒤집기: a temple drum, a hiss, scales tightening.
  [[1,.55,v=>{
    const skin=v.crush(2.2,.3,150)
    v.tone(224,{to:138,over:.1,type:'triangle',length:.26,level:.6},skin)
    v.air(760,{to:300,q:.8,length:.14,level:.8,attack:.001},skin)
    v.tone(112,{to:64,over:.12,length:.5,level:.26})
    v.air(5600,{q:1.6,at:.07,swell:.14,hold:.05,length:.22,level:.36})
  }],[9,.5,v=>{
    for(let i=0;i<9;i++)v.air(6300,{at:.2*Math.sqrt(i/9),q:2.6,length:.03,level:.16+.03*i,attack:.002})
    v.air(640,{via:1400,to:800,q:.9,swell:.2,length:.12,level:.55})
  }],[23,.45,v=>{
    v.tone(98,{to:233,over:.2,type:'sawtooth',swell:.17,length:.08,level:.6},v.sweep('lowpass',900,{to:2400,over:.2}))
    v.air(500,{via:1500,to:420,q:1,swell:.2,length:.1,level:.6})
    for(let i=0;i<7;i++)v.air(5600,{at:i*.026,q:2.6,length:.024,level:.24,attack:.002})
  },f=>f.grab]],
  // 고인돌, 바위 쪼개기: a grunt, a leap, and stone that gives way.
  [[1,.52,v=>{
    const throat=v.mouth(spoken.uh)
    v.tone(118,{to:84,over:.2,type:'sawtooth',attack:.015,hold:.07,length:.24,level:1.4},throat)
    v.air(900,{type:'lowpass',attack:.01,length:.2,level:.5},throat)
    v.crumbs(6,{at:.02,over:.22,low:320,high:900,q:2,length:.045,level:.4})
  }],[15,1,swing(2,10)],[26,.65,v=>{
    const hot=v.crush(3,.32,130)
    v.tone(104,{to:33,length:.55,level:.26})
    v.air(850,{to:210,q:.6,length:.3,level:1},hot)
    v.crumbs(18,{over:.46,low:380,high:2100,q:3,length:.055,level:.75,early:1.7})
  }]],
]
