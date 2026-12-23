// All wrist and elbow targets are relative to their shoulder. Times are in
// cycles, except for the hops where seconds set the takeoff and landing speed.
const wave = t => Math.sin(2 * Math.PI * t)
function ease(start, end, t) {
  const u = Math.min(1, Math.max(0, (t - start) / (end - start)))
  return u * u * (3 - 2 * u)
}
const pulse = (t, a, b, c) => ease(a,b,t) * (1 - ease(b,c,t))
function turned(yaw, x, y, z) {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  return [x*c + z*s, y, z*c - x*s]
}

// Ospaggi slips back along the rear leg, tilts the head and tests range twice.
// The lead paw snaps back before the weight settles on the rear foot again.
function cat(t) {
  const sway = wave(2*t-.08), breath = wave(3*t)
  const slip = pulse(t,.065,.245,.46) + .55*pulse(t,.64,.775,.94)
  const dip = pulse(t,.17,.31,.405) + .72*pulse(t,.665,.73,.83)
  const paw = pulse(t,.34,.409,.53) + .76*pulse(t,.532,.589,.71)
  const turn = pulse(t,.18,.32,.525)
  const retract = pulse(t,.105,.231,.355)
  return {
    hip: [-.028 + .025*sway - .108*slip + .047*paw, .875 + .013*breath - .065*dip, .045*slip - .013*sway],
    hipYaw: -.68 + .115*slip - .15*paw,
    body: [-.04 + .095*turn, -1.01 + .25*slip - .19*paw, -.095 + .294*slip - .12*dip - .05*paw],
    head: [-.094 + .216*turn - .045*sway, -.215 - .13*slip + .07*paw, -.028 - .08*dip + .023*breath],
    leftHand: [.324 + .195*paw - .084*turn, -.064 + .026*breath + .09*paw + .094*turn, -.052 + .028*sway + .067*turn],
    rightHand: [.236 + .028*sway, -.134 + .082*paw - .123*slip + .019*breath, .053 + .09*slip],
    leftElbow: [.051, -.39, -.28 - .144*paw],
    rightElbow: [-.039, -.445, .203 + .099*slip],
    leftFoot: [.268 - .117*retract, .095 + .119*retract, -.156 - .022*retract], rightFoot: [-.329, .095, .156],
    leftToe: [0,.13,-.277*retract], rightToe: [0,-1.024,0],
    leftKnee: [.42, -.23, -.22], rightKnee: [.162, -.28, .565],
  }
}

// pgone opens both arms in a slow arc above the gold cup, then lowers the
// elbows before returning the hands to either side of the pendant.
function lamb(t) {
  const open = ease(.07,.465,t) - ease(.57,.958,t)
  const rise = pulse(t,.183,.542,.815), breath = wave(t-.098)
  const yaw = -.462 - .052*wave(t+.092)
  const hand = s => turned(yaw, .307 - .147*open, -.305 + .268*rise + .016*breath, s*(-.051 + .447*open))
  const elbow = s => turned(yaw, .057 - .118*open, -.35, s*(.185 + .061*open))
  return {
    hip: [-.011*breath, .933 + .021*breath, .008*wave(t)],
    hipYaw: -.42 - .026*wave(t),
    body: [.013*wave(t), yaw, -.028 + .055*rise],
    head: [.028*wave(t+.04), -.246 - .128*wave(t), -.098 + .176*rise],
    leftHand: hand(-1), rightHand: hand(1),
    leftElbow: elbow(-1), rightElbow: elbow(1),
    leftFoot: [.177,.095,-.252], rightFoot: [-.162,.095,.255],
    leftToe: [0,.095,0], rightToe: [0,-.787,0],
    leftKnee: [.376,-.252,-.232], rightKnee: [.368,-.259,.43],
  }
}

// A short double bounce followed by a single higher hop. The pelvis travels
// ballistically in flight. Knee compression joins the flight arc at matching
// vertical speed, with a short lead-in and a slower recovery after landing.
function sprout(t) {
  const frame = t*192
  let lift=0, tuck=0, coil=0, drive=0, side=0
  for(const [start, length, lead] of [[24,15,-1],[56,18,1],[134,21,-1]]) {
    const f = frame-start, sec = length/60
    if(f < -16 || f > length+16) continue
    const speed = 9.81*sec/2
    const distance = Math.max(0,-f,f-length)
    const u = Math.min(distance/7,1)
    const bend = u*u*(3-2*u)
    // The first landing is also the wind-up for the second jump.
    coil = Math.max(coil, bend*(1-ease(9,16,distance)))
    if(distance>=7) continue
    drive = 1-bend
    lift = speed*f/60 - 4.905*(f/60)**2
    if(distance>0) lift = -speed*(7/60)*u*(1-u)**2
    tuck = wave(Math.max(0, Math.min(1,f/length))*.5)**2
    side = lead*tuck
  }
  const rock=wave(4*t), beat=wave(6*t)
  const y = .826 + .096*drive - .116*coil + lift + .019*beat*(1-drive)
  return {
    flight: Math.max(0,lift),
    hip: [.014*rock, y, .016*wave(2*t)],
    hipYaw: -.447 + .089*rock + .12*side,
    body: [.046*rock + .077*side, -.72 - .136*rock, -.124 - .158*coil + .108*drive],
    head: [.044*wave(4*t-.05), -.221 + .064*rock, -.019 - .084*coil + .04*drive],
    leftHand: [.343 + .062*rock - .062*coil, -.035 - .174*coil + .069*drive - .093*side, .038 - .061*coil],
    rightHand: [.221 - .04*rock + .045*drive, -.142 - .117*coil + .09*drive + .09*side, .101 + .042*rock],
    leftElbow: [.042,-.418,-.218], rightElbow: [-.075,-.446,.169],
    leftFoot: [.251 + .03*tuck, .095 + Math.max(0,lift) + .128*tuck - .059*side, -.161 - .026*tuck],
    rightFoot: [-.223 - .033*tuck, .095 + Math.max(0,lift) + .128*tuck + .059*side, .173 + .029*tuck],
    leftToe: [0,.115,-.304*tuck], rightToe: [0,-.773,-.384*tuck],
    leftKnee: [.431,-.194,-.337], rightKnee: [.257,-.3,.431],
  }
}

// The tiger gathers an imaginary charge between the paws. The rear leg
// straightens as the weight rolls forward into a staggered two-hand press.
function tiger(t) {
  const draw = ease(.09,.446,t) - ease(.507,.697,t)
  const press = pulse(t,.508,.675,.93)
  const settle = pulse(t,.24,.475,.763)
  const rock = wave(2*t)
  const yaw = -.465 - .251*draw + .205*press + .054*rock
  return {
    hip: [.019*rock - .083*draw + .082*press, .787 - .079*settle + .017*rock, .053*draw - .035*press],
    hipYaw: -.47 - .146*draw + .116*press,
    body: [.045 - .104*draw + .069*press, yaw, -.129 + .117*draw - .097*press],
    head: [.036*rock - .058*draw, -.22 - .093*draw + .096*press, -.029 - .127*settle + .078*press],
    leftHand: turned(yaw,.375 - .047*draw + .184*press, -.018 - .072*draw + .03*rock, -.088 + .219*draw + .192*press),
    rightHand: turned(yaw,.316 + .035*draw + .153*press, -.203 - .138*draw + .105*press - .028*rock, .102 - .228*draw - .161*press),
    leftElbow: turned(yaw,.05,-.339,-.34), rightElbow: turned(yaw,.016,-.384,.394),
    leftFoot: [.389,.095,-.238], rightFoot: [-.371,.095,.259],
    leftToe: [0,.21,0], rightToe: [0,-1.054,0],
    leftKnee: [.421,-.236,-.387], rightKnee: [.214,-.263,.619],
  }
}

const stances = {5:cat,6:lamb,7:sprout,8:tiger}
export function stance(id,t) {
  return stances[id](t)
}
