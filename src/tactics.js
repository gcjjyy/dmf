// How the CPU opponent thinks, as numbers. cpu.js and instinct.js hold the
// behaviour, this file the temperament: what each level can do, what every
// option is worth against what the other player tends to do, and what the twelve
// prefer. Worth is counted in points of damage. The tables started as guesses and
// were then corrected by what each option earned on average, up to the next
// decision, in some two thousand matches between two hard ones.

// delay    age of the picture the CPU acts on, in ticks. Nothing beats it.
// late     up to this many more ticks before it answers a jump.
// grace    first ticks of a round without an attack, [least, more].
// rest     footwork after an attack, [least, more].
// calm     what footwork is worth next to the other options. More is slower.
// doubt    chance to hesitate in front of the other player before attacking. It
//          fades for somebody who keeps doing the same thing.
// heat     how loosely it picks. High values choose almost at random.
// aim      how far off its sense of distance can be, in metres.
// study    weight of what it learns about this player: what they tend to do, what
//          works on them, and how soon a repeated move is read.
// guard    chance to raise the guard against a strike it saw coming.
// look     the same against somebody who comes from above.
// cover    chance to wait behind the guard whenever a fist could reach it.
// low      how often it blocks crouched when it can only guess.
// string   how many blows may follow a jab, `confirm` the chance not to drop
//          the string, `blind` to go on without knowing whether it connected.
// turn     chance to act the moment a blocked exchange is over.
// press    chance to meet somebody who is getting up.
// punish, tech, uppercut, reply, wake   chances to punish a recovery, break a
//          throw, meet a jump, interrupt or slip a slow blow, and do more than
//          block when getting up.
// likes    taste for single options, on top of what the character likes.
// check    whether it makes sure that a big swing will arrive.
export const levels=[
  {delay:22,late:14,grace:[100,70],rest:[38,56],calm:6,doubt:.3,heat:6.5,aim:.16,study:.1,guard:.15,look:.35,cover:.20,low:.2,
    string:1,confirm:.2,blind:.30,turn:.1,press:.1,punish:.06,tech:0,uppercut:.12,reply:0,wake:.15,likes:{special:-5},check:0},
  {delay:15,late:8,grace:[46,40],rest:[34,50],calm:8,doubt:.45,heat:5,aim:.10,study:1.2,guard:.18,look:.6,cover:.80,low:.35,
    string:2,confirm:.26,blind:.2,turn:.15,press:.4,punish:.10,tech:.2,uppercut:.25,reply:.12,wake:.2,likes:{special:-3,throw:6,lowkick:1},check:.3},
  {delay:11,late:3,grace:[16,24],rest:[7,14],calm:1.5,doubt:0,heat:2.1,aim:.03,study:2.6,guard:.86,look:.94,cover:.86,low:.70,
    string:4,confirm:.96,blind:.04,turn:.85,press:.8,punish:.92,tech:.68,uppercut:.82,reply:.3,wake:.5,likes:{},check:1},
]

// What the other player may be doing when an option comes out: standing or
// walking up open, guarding high, guarding low, ducking, striking high, mid,
// mid from under a high blow, or low, throwing, jumping, backing off.
export const habits=['still','stand','crouch','squat','high','mid','under','low','throw','jump','back']
// A stranger is expected to do a bit of everything.
export const stranger=[3,1.5,.8,.3,2,1.1,.6,.8,.5,.6,.8]

export const worth={
  //         still stand crouch squat high mid under low throw jump back
  jab:      [ 14,   0,  -1,  -7,  -2,  -1,  -9, -10,   4,  -4,   3],
  body:     [ 16,   2,   0,  11,  13,   1,  3,   5,   6,   2,   6],
  cross:    [ 14,  -1,  -1,  -9,   6,   5,-13, -12,   8,  -4,   7],
  lowkick:  [ 12,  16,  -2,  14,  14,   2,  0,   3,   5,   2,   6],
  hook:     [ 10,  -4,  -3,  12,   0,   1, -5,  -2,   2,  -2,   3],
  front:    [  9,  -4,  -4,   6,   3,   3,  0,   3,   7,  -4,   6],
  high:     [  9,  -8,  -9, -15,  -9,  -8, -12, -14,   3,  -4,   5],
  sweep:    [  6,   5, -12,  13,   7,  -1, -4,  -7,   2,  -2,   3],
  upper:    [  6, -18, -17,   8,  -8, -11,   2, -12,  -2,   8, -10],
  throw:    [  5,   8,   8,   8,  -8,  -5,  -8,  -6,   0,  -1,  -5],
  leap:     [ 20,   3,   6,  10,   8,  14,-10,  20,   6,   0,   2],
  // Guarding crouched and standing, and a step out of reach.
  low:      [  0,   0,   0,   0,   2,   1,  2,   4,  -6,  -3,   0],
  tall:     [  0,   0,   0,   0,   1,   1,  1,  -9,  -6,   2,   0],
  step:     [  0,   0,   0,   0,  -1,   1, -1,   0,   3,   2,  -1],
}

// The same for the signature moves. `from` and `to` bound the distance when they
// are used on their own, `sheltered` is how far they are protected while they
// start, `answer` how readily they meet a blow that is on its way, `meaty` how
// good they are against somebody getting up.
export const signatures=[
  null,
  {from:.6, to:1.85,worth:[19,-1,-3,18,-2,-5,3,3,4,8,12]},
  {from:.6, to:1.75,sheltered:1,answer:2.4,worth:[13,-8,-8,20,7,10,15,16,2,0,9]},
  {from:.6, to:1.30,worth:[18,0,0,17,1,-5,9,3,6,1,8]},
  // Only the tip of the boot lifts them off the floor.
  {from:1.80,to:2.08,meaty:1,worth:[16,3,2,20,12,14,10,6,12,14,16]},
  {from:.6, to:1.55,sheltered:.6,answer:.8,worth:[15,-13,-12,17,-3,-1,8,3,14,3,5]},
  {from:.80,to:1.85,meaty:3,worth:[13,2,2,16,-5,-6,-1,-6,11,-7,12]},
  {from:.6, to:1.85,sheltered:.4,meaty:2,worth:[15,-8,11,16,-4,-5,3,2,3,10,7]},
  // Too far for the palm and too close for the charge.
  {from:.6, to:3.40,gap:[1.14,2.35],meaty:2,worth:[16,3,3,17,0,1,4,0,9,-7,15]},
  {from:.6, to:1.55,sheltered:.5,answer:1.2,meaty:4,worth:[16,16,-5,17,4,-4,0,4,6,-2,7]},
  {from:.6, to:1.45,sheltered:1,answer:3,worth:[4,-9,-9,8,10,7,23,-3,2,9,4]},
  {from:.6, to:1.25,worth:[16,14,14,18,-10,-8,-11,-9,3,4,-1]},
  {from:.6, to:1.85,meaty:3,worth:[11,-15,8,14,-7,-10,-5,-11,3,-3,3]},
]

// Which blow follows which when a string goes on, and how often.
export const ladder={
  jab:{cross:5,lowkick:1.6,hook:3},
  body:{cross:5,lowkick:1.6,upper:2},
  cross:{hook:4,front:2,upper:2.4,high:3.4},
  lowkick:{hook:4,front:2,upper:2.4},
  hook:{high:3.4,upper:2.4,sweep:1},
  front:{high:3.4,upper:2.4},
}
// What waits for somebody getting up. `low` is a guard that baits a reversal.
export const meaty={lowkick:2,sweep:1,body:2,cross:1,throw:3,low:2}

// What sets the twelve apart. `keep` is the distance between exchanges, from
// the reach of their own front kick. `dash` is how readily they run in.
export const styles=[
  null,
  {keep:-.05,dash:.35,likes:{jab:1,cross:1,front:2,leap:-1}},           // 피시키드
  {keep:-.25,dash:.25,likes:{body:1,hook:2,front:1,throw:2,special:1}}, // 하늘소
  {keep:-.15,dash:.60,likes:{jab:2,cross:1,hook:1,special:1}},          // 다럼쥐
  {keep:.02,dash:.15,likes:{front:3,high:2,lowkick:2,special:2}},       // 레리어리
  {keep:.10,dash:.30,likes:{step:3,cross:2,special:1,low:1}},           // Ospaggi
  {keep:-.05,dash:.15,likes:{front:3,high:1,special:3,cross:-1}},       // pgone
  {keep:.30,dash:.70,likes:{leap:2,jab:1,hook:1,sweep:1}},              // 키노피오
  {keep:.60,dash:.15,likes:{special:3,front:2,high:1,jab:1,throw:1}},   // 전기가오리
  {keep:-.15,dash:.75,likes:{lowkick:2,sweep:2,jab:1,cross:1,throw:2}}, // 최강맥둥이
  {keep:-.35,dash:.30,likes:{low:2,jab:2,cross:1,front:2,special:1}},   // 다윈의불독
  {keep:-.45,dash:.45,likes:{throw:4,special:2,body:1,leap:2}},         // Mahoraga
  {keep:-.10,dash:.20,likes:{hook:2,high:2,upper:1,special:2,leap:-1}}, // 고인돌
]
// What changes while the other player's signature move is ready. `keep` moves
// the distance between exchanges.
export const against=[
  null,
  {},                                                    // rush: nothing special
  {jab:-2,cross:-2,body:-1,hook:-1,low:1,tall:1},        // the armour eats a single blow
  {low:1,tall:1},                                        // wait for the third kick
  {keep:-.25,leap:1},                                    // stay out of the tip
  {front:-1,high:-2,low:1},                              // do not chase the step back
  {keep:.25,leap:2},                                     // stand outside the wave or jump in
  {tall:3,low:-2},                                       // the stomp breaks a low guard
  {keep:-.5,leap:3,drift:-2},                            // no use standing far away
  {low:2,tall:-2,high:-2,jab:-1},                        // ducks and goes low
  {jab:-2,cross:-2,hook:-1,front:-1,high:-3,lowkick:2,sweep:2,throw:3}, // lows and throws pass the parry
  {low:-3,tall:-3,step:2,jab:2,leap:2},                  // no guard helps against the coil
  {tall:3,low:-2},                                       // the smash breaks a low guard
]
