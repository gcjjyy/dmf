// A 20-frame hold sits between the guard raise and release. Samples 10..29
// replay without another windup, including when the guard is held in combat.
// Wrists and elbow poles are relative to each shoulder in the canonical rig.
const tau=Math.PI*2
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
const blend=(a,b,w)=>a.map((v,i)=>v+(b[i]-v)*w)

export function defend(p,f,id){
  const hold=smooth((f-1)/9)*smooth((40-f)/11)
  const preload=smooth((f-1)/3)*smooth((8-f)/5)
  const phase=(f-10)*tau/20
  const sway=Math.sin(phase),breath=Math.cos(phase)
  const beat=(.5-.5*breath)**2
  let hip,body,head,left,right,lead,rear
  switch(id){
    case 1: // Both gloves high. The shoulders alternate over a small knee dip.
      hip=[-.036,.849+.018*breath,.018*sway]
      body=[.075*sway,-.56-.07*sway,-.201-.025*beat]
      head=[-.058*sway,-.12,-.163]
      left=[.169,.129+.022*sway,.1]
      right=[.377,.128-.022*sway,-.024]
      lead=[.156,-.482,.04]
      rear=[.32,-.484,.02]
      break
    case 2: // Turn side-on and hide the jaw behind the lead shoulder plate.
      hip=[-.055,.694+.011*breath,.03]
      body=[.212,-1.329-.044*breath,-.364]
      head=[.017,-.225,-.177]
      left=[.064,-.243,.209]
      right=[.502,.049,-.114]
      lead=[.255,-.31,-.32]
      rear=[.144,-.476,.186]
      break
    case 3: { // Two alternating parries with a hip and head accent on the beat.
      const tap=Math.sin(phase*2)
      hip=[-.058+.029*sway,.861+.02*tap,.042*sway]
      body=[-.115*sway,-.702+.198*sway,-.102+.037*tap]
      head=[.103*sway,-.224,-.067-.073*beat]
      left=[.292+.111*sway,.065+.097*sway,.03+.141*tap]
      right=[.388-.092*sway,.065-.083*sway,-.064+.113*tap]
      lead=[.144,-.434,-.222]
      rear=[.273,-.449,.203]
      break
    }
    case 4: // Sweep the lead forearm from outside the line towards the face.
      hip=[-.067,.855+.013*sway,.061]
      body=[-.076,-1.033+.18*beat,.068-.099*beat]
      head=[.012,-.106,-.058]
      left=[.448-.105*beat,.148+.071*beat,-.165+.348*beat]
      right=[.356,-.159,.018]
      lead=[.246,-.318,-.35+.25*beat]
      rear=[.086,-.452,.233]
      break
    case 5: // Pull the face away, trailing paw high and lead paw loosely out.
      hip=[-.117-.039*beat,.789-.044*beat,.07]
      body=[-.131-.125*beat,-1.008-.117*sway,.196+.145*beat]
      head=[.118+.089*beat,-.21,-.193]
      left=[.315-.085*beat,-.18-.094*beat,-.132]
      right=[.289,.108+.069*beat,.106+.057*sway]
      lead=[.09,-.476,-.26]
      rear=[.097,-.344,.395]
      break
    case 6: // Cross the wrists in two different depth planes above the cup.
      hip=[-.019,.879+.009*breath,.005]
      body=[.008,-.162-.037*breath,-.104]
      head=[.006,-.151,-.064-.054*beat]
      left=[.356,.121+.024*breath,.411]
      right=[.321,.176-.022*sway,-.425]
      lead=[.261,-.328,-.186]
      rear=[.197,-.307,.267]
      break
    case 7: // Duck under the cap. Keep both elbows outside the knees.
      hip=[-.048,.749-.031*beat,.019]
      body=[.029*sway,-.489,-.226-.092*beat]
      head=[-.026*sway,-.178,-.175-.068*beat]
      left=[.242,-.013,.029]
      right=[.371,-.024,-.038]
      lead=[.14,-.313,-.384]
      rear=[.182,-.351,.339]
      break
    case 8: // A two-paw press. The rear arm catches up as the weight follows.
      hip=[-.019+.065*beat,.759-.031*beat,-.016]
      body=[-.028,-.326+.11*beat,-.108-.155*beat]
      head=[0,-.142,-.053]
      left=[.332+.145*beat,.048+.065*beat,.141]
      right=[.398+.181*beat,-.043+.043*beat,-.12]
      lead=[.181,-.306,-.278]
      rear=[.296,-.341,.245]
      break
    case 9: // A compact shell, the head tucked between the upper arms.
      hip=[-.101,.541+.018*breath,.052]
      body=[.056*sway,-.336,-.522-.042*beat]
      head=[.075*sway,-.152,-.271]
      left=[.236,.231,.061]
      right=[.386,.214,-.026]
      lead=[.302,-.311,-.117]
      rear=[.354,-.324,.132]
      break
    case 10: // The rear glove swats a straight punch off the centre line.
      hip=[-.037-.026*beat,.881-.032*beat,.031]
      body=[-.056*beat,-.633+.381*beat,-.137+.048*beat]
      head=[.04,-.136,-.093]
      left=[.195,.083,.08]
      right=[.363+.097*beat,.113+.034*sway,.029-.281*beat]
      lead=[.142,-.452,-.189]
      rear=[.251+.101*beat,-.368,.218]
      break
    case 11: // A serpent crest above the brow and a low ward across the belt.
      hip=[.015*sway,.795+.02*breath,-.044*sway]
      body=[.095*sway,-.232+.116*sway,-.08]
      head=[-.077*sway,-.218,-.081]
      left=[.312+.053*sway,-.232-.053*breath,.316]
      right=[.334-.067*sway,.235+.064*breath,-.179+.105*sway]
      lead=[.071,-.343,-.311]
      rear=[.271,-.125,.317]
      break
    case 12: // Broad twin forearm wall. Brace low behind the knuckles.
      hip=[.032,.697+.017*breath,-.013]
      body=[.034*sway,-.227,-.344-.068*beat]
      head=[.021,-.146,-.188]
      left=[.323,.137,.13]
      right=[.421,.129,-.104]
      lead=[.452,-.194,.033]
      rear=[.489,-.176,-.041]
      break
    default:return p
  }
  p.hip=blend(p.hip,hip,hold)
  p.hip[1]-=.032*preload
  p.body=blend(p.body,body,hold)
  p.head=blend(p.head,head,hold)
  p.leftHand=blend(p.leftHand,left,hold)
  p.rightHand=blend(p.rightHand,right,hold)
  p.leftElbow=blend(p.leftElbow,lead,hold)
  p.rightElbow=blend(p.rightElbow,rear,hold)
  if(id===6){
    // Keep one glove ahead of the other as the forearms cross and uncross.
    const pass=4*hold*(1-hold)
    p.leftHand[1]+=.127*pass
    p.rightHand[1]-=.087*pass
  }
  return p
}
