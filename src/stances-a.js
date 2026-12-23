// A full cycle is eight beats at 150 BPM. The fractions here are phase, not
// elapsed time, so scrubbing or playing the clip backwards preserves contacts.
const tau = Math.PI * 2
const {sin,cos} = Math
const rise = (a,b,t) => {
  const u=Math.max(0,Math.min(1,(t-a)/(b-a)))
  return u*u*(3-2*u)
}
const accent = (t,a,b,c) => rise(a,b,t)*(1-rise(b,c,t))

// Heel roll about the ball of the lead boot. Counter the changing length of
// the projected sole so the toe stays put as weight comes off the heel.
function heel(x,z,yaw,a){
  const advance=.238*(1-cos(a))+.095*sin(a)
  return [x+cos(yaw)*advance,.095*cos(a)+.238*sin(a),z-sin(yaw)*advance]
}

// 피시키드 — six light skips, with two short lead-glove probes on the offbeat.
function kid(t){
  const step=3*tau*t, bob=sin(2*step), sway=sin(step-.7)
  const spring=sin(2*step-.82)
  const probe=accent(t,.14,.205,.29)+accent(t,.78,.85,.95)
  const left=.16*Math.max(0,-sway)**2, right=.24*Math.max(0,sway)**2
  return {
    hip:[.044*sway,.886+.034*bob,-.028*sway],
    hipYaw:-.46-.066*sway,
    body:[.034+.042*sway,-.67-.083*sin(step)-.18*probe,-.093+.036*spring-.052*probe],
    head:[.033*cos(step),-.27+.05*sway,-.045-.04*sin(2*step-.97)],
    leftFoot:heel(.329,-.155,.08,left), leftToe:[0,.08,-left],
    rightFoot:heel(-.31,.178,-.78,right), rightToe:[0,-.78,-right],
    leftHand:[.351+.038*sway+.138*probe,-.048+.052*spring+.073*probe,.046+.026*cos(step)],
    rightHand:[.295-.03*sway,-.094-.045*spring+.056*probe,.019-.035*sin(step)],
    leftElbow:[.126,-.48,-.17-.054*sway],
    rightElbow:[.094,-.51,.121+.052*sway],
  }
}

// 하늘소 — heavy planted stance. Sink, load the rear hip, turn the lead
// shoulder through, then let the arms settle later than the chest plate.
function bull(t){
  const wave=tau*t, shift=sin(wave+.3), breath=cos(2*wave)
  const load=accent(t,.25,.41,.54)
  const shove=accent(t,.435,.55,.8)
  const recover=accent(t,.5,.625,.86)
  return {
    hip:[.039*shift-.075*load+.112*shove,.751+.024*breath-.061*load-.049*shove,.04*load-.046*shove],
    hipYaw:-.27+.104*shift-.19*shove,
    body:[.064*shift+.138*shove,-.315+.079*shift+.12*load-.53*shove,-.193+.037*breath-.119*shove],
    head:[-.045*shift,-.201-.074*shove,.014+.039*breath-.129*load],
    leftFoot:[.391,.095,-.332], leftToe:[0,.49,0],
    rightFoot:[-.384,.095,.341], rightToe:[0,-.99,0],
    leftKnee:[.45,-.28,-.48],rightKnee:[.125,-.3,.61],
    leftHand:[.378+.052*shift-.177*shove,-.259+.046*breath-.098*shove,.007-.063*load+.092*shove],
    rightHand:[.273-.053*shift+.127*recover,-.334-.046*breath+.181*recover,.174+.092*load-.101*recover],
    leftElbow:[.091,-.32,-.391],
    rightElbow:[-.066,-.35,.421],
  }
}

// 다럼쥐 — a toe tap on the downbeat, alternating hip accents and a two-count
// flourish of the free hand. Keep the other fist by the chin like a microphone.
function singer(t){
  t=(t+.153)%1
  const bar=2*tau*t, beat=4*bar, rock=sin(bar)
  const swing=sin(2*bar-.38)
  const lift=(.5-.5*cos(beat))**2
  const tap=lift*(.67+.33*cos(beat*.5))
  const sweep=accent(t,.28,.445,.66)
  const flick=accent(t,.36,.46,.61)
  return {
    hip:[-.055+.037*rock,.919-.022*cos(beat-.52),.036+.051*swing],
    hipYaw:-.57-.155*rock,
    body:[-.041-.083*swing,-.59+.154*rock+.174*sweep,-.018+.033*cos(beat-.96)],
    head:[.049+.107*sin(2*bar-.97),-.28-.096*cos(bar),.011-.049*cos(beat-1.32)],
    leftFoot:[.214-.04*tap,.095+.159*tap,-.155-.038*tap],
    leftToe:[0,.25+.121*tap,-.386*tap],
    rightFoot:[-.195,.095,.18],rightToe:[0,-.62,0],
    leftKnee:[.5,-.2,-.19-.18*tap],
    rightKnee:[.228,-.22,.418],
    leftHand:[.19+.041*rock,.001+.026*sin(beat-.9),.085+.032*swing],
    leftElbow:[.143,-.41,-.218],
    rightHand:[.174-.037*rock+.055*flick,-.369+.046*swing+.478*sweep,.056+.053*rock+.326*sweep],
    rightElbow:[-.131,-.412,.31+.23*flick],
  }
}

// 레리어리 — a bladed stance, weight over the rear boot. A slow knee
// chamber is followed by a measured reach of the front foot before planting.
function lancer(t){
  t=(t+.39)%1
  const wave=tau*t, breath=sin(2*wave)
  const chamber=rise(.10,.34,t)*(1-rise(.60,.845,t))
  const balance=rise(.04,.295,t)*(1-rise(.65,.9,t))
  const measure=accent(t,.55,.7,.84)
  return {
    hip:[-.077-.121*balance,.881+.044*chamber+.012*breath,.041+.069*balance],
    hipYaw:-.989-.132*balance,
    body:[.024+.044*chamber,-1.142-.081*sin(wave)-.161*chamber,-.016+.102*chamber+.02*breath],
    head:[.025*cos(wave),-.162+.042*breath,-.041-.058*chamber],
    leftFoot:[.323-.215*chamber+.098*measure,.095+.421*chamber-.012*measure,-.127+.034*chamber],
    leftToe:[0,.075-.147*chamber,-.735*chamber],
    rightFoot:[-.268,.095,.161],rightToe:[0,-1.183,0],
    leftKnee:[.62,.025,-.16],rightKnee:[.148,-.272,.611],
    leftHand:[.486+.032*breath+.019*chamber,-.148+.025*breath+.178*chamber,.066-.048*chamber],
    leftElbow:[.182,-.427,-.281],
    rightHand:[.344+.044*chamber,-.149-.088*balance+.028*breath,.076+.054*chamber],
    rightElbow:[-.12,-.433,.318],
  }
}

const poses=[kid,bull,singer,lancer]
export function stance(id,t) {
  return poses[id-1](t)
}
