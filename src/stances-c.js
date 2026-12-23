// Stance coordinates are relative to the canonical hip and shoulder sockets.
// A beat has independently timed anticipation, hold and release.
const tau = Math.PI * 2
const {sin,cos} = Math
function ease(t, from, to) {
  const k = Math.max(0,Math.min(1,(t-from)/(to-from)))
  return k*k*(3-2*k)
}
function beat(t, a,b,c,d) {
  return ease(t,a,b)*(1-ease(t,c,d))
}

// The torso sags first. The chin drops a little later, snaps up on the
// double take, and the loose hands only come to guard after the head rises.
function sleepy(t) {
  const a=t*tau, sway=sin(a), drag=sin(a-.56)
  const sag=beat(t,.07,.43,.48,.566)
  const nod=beat(t,.20,.49,.50,.564)
  const pop=beat(t,.49,.586,.615,.858)
  const blink=beat(t,.523,.58,.59,.667)
  const guard=beat(t,.532,.646,.684,.955)
  return {
    hip:[-.046-.032*sway, .696-.086*sag+.134*pop+.013*sin(2*a), .038+.034*sway],
    hipYaw:-.4-.063*sway,
    body:[.077+.077*drag-.08*pop,-.57-.08*drag+.095*sag,-.31-.166*sag+.218*pop],
    head:[.13+.14*drag-.216*pop,-.235-.09*sway+.105*blink,-.088-.291*nod+.095*pop+.09*blink],
    leftFoot:[.333,.095,-.239],rightFoot:[-.315,.095,.235],
    leftToe:[0,.27,0],rightToe:[0,-1.12,0],
    leftKnee:[.56,-.25,-.46],rightKnee:[.212,-.2,.62],
    leftHand:[.27+.036*drag+.044*guard,-.353-.081*nod+.345*guard,-.096+.094*guard],
    rightHand:[.113+.046*drag+.178*guard,-.51-.037*nod+.369*guard,.146+.034*sway-.084*guard],
    leftElbow:[-.044,-.398,-.325],rightElbow:[-.205,-.325,.326],
  }
}

// A pair of slips around an imaginary jab, then a quiet adjustment to the
// bow tie. Keep the lead glove out while the rear glove is at the collar.
function gentleman(t) {
  const a=t*tau, rock=sin(2*a), bounce=sin(4*a+.23)
  const inside=beat(t,.082,.149,.164,.24), outside=beat(t,.195,.278,.29,.411)
  const slip=inside-outside, duck=inside+outside
  const straighten=beat(t,.474,.59,.777,.895)
  const tie=beat(t,.537,.635,.742,.842), tug=beat(t,.641,.682,.69,.753)
  const feint=beat(t,.328,.39,.404,.49)
  return {
    hip:[.026*rock+.021*duck,.922+.009*bounce-.076*duck+.01*straighten,.032*slip-.009*rock],
    hipYaw:-.59+.04*rock+.085*slip,
    body:[.022+.132*slip,-.75+.161*slip-.109*feint+.036*rock,-.081-.128*duck+.095*straighten],
    head:[-.083*slip-.044*tug,-.189+.063*slip-.055*tie,-.076-.038*duck+.158*straighten-.05*tug],
    leftFoot:[.293,.095,-.164],rightFoot:[-.286,.095,.18],
    leftToe:[0,.075,0],rightToe:[0,-.744,0],
    leftHand:[.316+.022*rock+.16*feint,.024+.018*bounce-.101*straighten,.033+.024*slip],
    rightHand:[.272-.015*rock+.045*tie,.006-.012*bounce-.081*tie+.019*tug,.07-.045*tie+.014*tug],
    leftElbow:[.103,-.521,-.148],rightElbow:[.112,-.504,.172],
  }
}

// A slow coil travels from the feet to the shoulders, with delayed waves
// at the wrists. The arm with the small bronze-eyed serpent leads.
function guardian(t) {
  const a=t*tau, coil=sin(a), rise=cos(2*a-.65), turn=sin(a-.61)
  const reach=sin(a-1.15), lift=cos(a-1.15)
  return {
    hip:[.051*coil,.838+.038*rise,-.069*coil],
    hipYaw:-.24+.15*coil,
    body:[.108*turn,-.266+.213*turn,-.097+.059*cos(a-.38)],
    head:[-.137*reach,-.243-.182*turn,.007+.079*sin(2*a-1.24)],
    leftFoot:[.296,.095,-.375],rightFoot:[-.237,.095,.392],
    leftToe:[0,.46,0],rightToe:[0,-1.13,0],
    leftKnee:[.454,-.225,-.519],rightKnee:[.249,-.225,.62],
    leftHand:[.291-.092*reach,-.205-.128*lift,-.145-.096*reach],
    rightHand:[.429+.114*reach,-.112+.124*lift,.097+.13*cos(a-.29)],
    leftElbow:[-.04,-.325,-.44],rightElbow:[.016,-.37,.351],
  }
}

// Wide, planted feet carry a loose alternating knuckle swing. Compress
// into a crouch, then open the chest and pull both elbows back.
function cave(t) {
  const a=t*tau, load=beat(t,.38,.504,.539,.636)
  const brace=beat(t,.285,.404,.499,.629)
  const boast=beat(t,.54,.675,.73,.947), arms=beat(t,.586,.703,.76,.982)
  const sway=sin(2*a)*(1-.85*boast), swing=sin(2*a-.728)*(1-.9*arms)
  return {
    hip:[.069*sway-.051*load,.756+.024*cos(4*a)-.096*load+.087*boast,-.062*sway],
    hipYaw:-.356+.112*sway,
    body:[.118*sway,-.48-.202*swing+.07*boast,-.274-.17*load+.35*boast+.04*cos(4*a-.32)],
    head:[.096*swing,-.265+.088*sway,-.039-.119*load+.23*boast],
    leftFoot:[.379,.095,-.305],rightFoot:[-.337,.095,.332],
    leftToe:[0,.287,0],rightToe:[0,-1.24,0],
    leftKnee:[.525,-.231,-.486],rightKnee:[.213,-.28,.611],
    leftHand:[.288+.117*swing-.101*arms+.146*brace,-.389+.067*swing+.09*brace+.281*arms,-.112-.217*arms],
    rightHand:[.241-.145*swing-.082*arms,-.433-.069*swing-.032*load+.292*arms,.141+.197*arms],
    leftElbow:[-.171,-.284,-.363],rightElbow:[-.184,-.26,.388],
  }
}

const styles=[sleepy,gentleman,guardian,cave]
export function stance(id,t) {
  return styles[id-9](t)
}
