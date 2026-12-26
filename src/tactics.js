// How the CPU opponent thinks, as numbers. cpu.js and instinct.js hold the
// behaviour, this file the temperament: what each level can do, what every
// option is worth against what the other player tends to do, and what the twelve
// prefer. Worth is counted in points of damage. The tables started as guesses and
// were then corrected by what each option earned on average, up to the next
// decision, in some two thousand matches between two hard ones. What the moves of
// somebody's own are worth is not written down here, repertoire.js tries them out.

// delay    age of the picture the CPU acts on, in ticks. Nothing beats it.
// late     up to this many more ticks before it answers a jump or a shot.
// twist    ticks a thumb needs to get from one side to the other.
// beat     ticks on each direction of a motion, [least, more].
// slip     chance to lose a direction on the way, so that something else comes out.
// grace    first ticks of a round without an attack, [least, more].
// rest     footwork after an attack, [least, more].
// calm     what footwork is worth next to the other options. More is slower.
// doubt    chance to hesitate in front of the other player before attacking. It
//          fades for somebody who keeps doing the same thing.
// heat     how loosely it picks. High values choose almost at random.
// aim      how far off its sense of distance can be, in metres.
// study    weight of what it learns about this player: what they tend to do, what
//          works on them, and how soon a repeated move is read.
// curious  what a move of its own gains for not having been shown yet.
// guard    chance to guard a strike it saw coming.
// look     the same against somebody who comes from above or runs in.
// cover    chance to wait behind the guard whenever a fist could reach it.
// low      how often it blocks crouched when it can only guess.
// string   how many blows may follow a jab, `confirm` the chance not to drop
//          the string, `blind` to go on without knowing whether it connected.
// cancel   chance to end a string with a move of its own.
// turn     chance to act the moment a blocked exchange is over.
// press    chance to meet somebody who is getting up.
// punish, tech, uppercut, reply, wake   chances to punish a recovery, break a
//          throw, meet a jump, interrupt or slip a slow blow, and do more than
//          block when getting up.
// burst    chance to spend a full gauge when the moment is right, `wild` to do so
//          for no reason, each time it wonders what to do next.
// shots    how it meets something that flies at it: not at all, behind the guard,
//          with a jump over it, or with a move that takes care of it.
// likes    taste for single options, on top of what the character likes.
// check    whether it makes sure that a big swing will arrive.
export const levels=[
  {delay:22,late:14,twist:6,beat:[4,1],slip:.22,grace:[100,70],rest:[38,56],calm:6,doubt:.3,heat:6.5,aim:.16,study:.1,curious:1,
    guard:.15,look:.35,cover:.20,low:.2,string:1,confirm:.2,blind:.30,cancel:.08,turn:.1,press:.1,punish:.06,tech:0,uppercut:.12,reply:0,wake:.15,
    burst:.05,wild:.05,shots:{none:5,guard:3,leap:1.5,pass:0},likes:{special:-4},check:0},
  {delay:15,late:8,twist:4,beat:[2,1],slip:.07,grace:[46,40],rest:[60,84],calm:8,doubt:.45,heat:5.5,aim:.10,study:1.2,curious:2,
    guard:.16,look:.55,cover:.70,low:.35,string:2,confirm:.22,blind:.2,cancel:.14,turn:.12,press:.3,punish:.10,tech:.2,uppercut:.22,reply:.10,wake:.2,
    burst:.36,wild:.02,shots:{none:1,guard:5,leap:2.5,pass:.7},likes:{special:-2,throw:6,lowkick:1},check:.3},
  {delay:11,late:3,twist:2,beat:[1,1],slip:0,grace:[16,24],rest:[7,14],calm:1.5,doubt:0,heat:2.1,aim:.03,study:2.6,curious:3,
    guard:.86,look:.94,cover:.86,low:.70,string:4,confirm:.96,blind:.04,cancel:.9,turn:.85,press:.8,punish:.92,tech:.68,uppercut:.82,reply:.3,wake:.5,
    burst:.92,wild:0,shots:{none:0,guard:3,leap:3,pass:4},likes:{},check:1},
]

// What the other player may be doing when an option comes out: standing or
// walking up open, guarding high, which is also how he walks away, guarding low,
// ducking, striking high, mid, mid from under a high blow, or low, throwing,
// jumping, hopping away, sending something across the stage.
export const habits=['still','stand','crouch','squat','high','mid','under','low','throw','jump','back','shot']
// A stranger is expected to do a bit of everything. The last one only counts for
// somebody who has such a move.
export const stranger=[3,1.5,.8,.3,2,1.1,.6,.8,.5,.6,.8,1.2]

export const worth={
  //         still stand crouch squat high mid under low throw jump back shot
  jab:      [ 14,   0,  -2,  -7,  -9,  -6, -11, -13,   3,  -4,   3,   9],
  shin:     [  9,  -2,  -4,   9,  -1,   1,  -4,  -3,   4,  -4,   4,   9],
  body:     [ 14,   0,  -1,  10,   8,  -3,   0,   1,   5,   2,   6,   9],
  toe:      [  9,  10,  -3,  10,   9,  -1,   1,   2,   4,   2,   4,   9],
  cross:    [ 14,  -1,  -1,  -9,   6,   5, -13, -12,   8,  -4,   7,   9],
  dig:      [ 10,   0,  -3,  12,   9,   1,   0,   4,   6,   0,   6,   8],
  lowkick:  [  9,  15,   0,  13,  10,   0,   0,   4,   4,   1,   4,   8],
  hook:     [ 10,  -4,  -3,  12,   0,   1,  -5,  -2,   2,  -2,   3,   5],
  front:    [  9,  -4,  -4,   6,   3,   3,   0,   3,   7,  -4,   6,   6],
  high:     [  9,  -8,  -9, -15,  -9,  -8, -12, -14,   3,  -4,   5,   2],
  sweep:    [  6,   5, -12,  13,   7,  -1,  -4,  -7,   2,  -2,   3,   4],
  upper:    [  6, -18, -17,   8,  -8, -11,   2, -12,  -2,   8, -10,  -2],
  throw:    [  4,   7,   8,   8, -13, -10, -11, -10,   0,  -2,  -5,   2],
  leap:     [ 13,   0,   4,   8,   5,  10, -10,  16,   6,   1,   1,  14],
  // Guarding crouched and standing, and a step out of reach.
  low:      [  3,   2,   1,   0,  -2,   0,  -1,   1,  -6,  -3,   0,   2],
  tall:     [  3,   3,   2,   0,  -2,   0,  -2,  -9,  -6,   3,   0,   2],
  step:     [  2,   0,   0,   0,  -2,   1,  -2,  -2,   3,   2,  -1,  -1],
}

// What a move of somebody's own counts for as long as it has not been tried out,
// by its sort.
export const hunches={
  //         still stand crouch squat high mid under low throw jump back shot
  shot:     [  9,   1,   1,   8,  -2,  -4,   0,  -2,   6,  -9,   8,   1],
  trap:     [  4,   2,   2,   3,  -6,  -8,  -5,  -6,  -4,   2,   2,  -3],
  rush:     [ 15,  -5,  -5,  10,   2,   0,  -5,  -5,   2,  -3,   4,   4],
  riser:    [ 12, -12, -12,  14,  13,  13,  11,  11,  -8,  10,  -6,   2],
  blow:     [ 13,  -4,  -4,   9,   1,  -2,  -4,  -4,   2,  -4,   3,   3],
  grab:     [ 14,  14,  14,  14,  -7,  -6,  -8,  -8,   2, -10,  -6,   2],
  counter:  [ -6,  -5,  -5,  -5,  10,  10,   9,   2, -12,   4,  -2,  -4],
  mirror:   [ -4,  -3,  -3,  -4,  -8,  -8,  -8,  -8,  -6,  -5,   0,  12],
  warp:     [ -2,   0,   0,  -2,   1,   1,   1,   1,   2,   0,   0,   5],
  boon:     [ -1,   1,   1,   0, -12, -12, -10, -12, -10, -10,   2,  -9],
  stance:   [  6,   0,   0,   5,   0,  -2,  -3,  -3,   0,  -3,   0,   0],
}

// Which blow follows which when a string goes on, and how often. What an own blow
// leads to is written under its place in a string.
export const ladder={
  jab:{cross:5,lowkick:1.6,hook:3},
  shin:{front:3,cross:3,lowkick:1.6,hook:2},
  body:{cross:4,dig:2.4,lowkick:1.6,upper:2},
  toe:{dig:4,lowkick:3,hook:1.5,upper:1.5},
  cross:{hook:4,front:2,upper:2.4,high:3.4},
  dig:{hook:4,front:1.5,upper:3,sweep:1.5},
  lowkick:{hook:4,front:2,upper:2.4},
  hook:{high:3.4,upper:2.4,sweep:1},
  front:{high:3.4,upper:2.4},
  3:{high:3,upper:2.4,sweep:1},
}
// What waits for somebody getting up. `low` is a guard that baits a reversal.
export const meaty={lowkick:2,toe:.7,sweep:1,body:2,cross:1,throw:3,low:2}
// The blows of a jump, by what they are for: the strong ones to come down with,
// the quick ones for somebody who is in the air as well.
export const dives=['airheel','airhammer','airkick','airpunch'], flaps=['airjab','airtoe','airpunch']

// What sets the twelve apart. `keep` is the distance between exchanges, from
// the reach of their own front kick. `dash` is how readily they run in. The taste
// for `special` is one for all moves of their own.
export const styles=[
  null,
  {keep:-.05,dash:.35,likes:{jab:1,cross:1,front:2,leap:-1}},                         // 피시키드
  {keep:-.25,dash:.25,likes:{jab:1,body:1,hook:2,front:1,throw:2,special:-1}},        // 하늘소
  {keep:-.15,dash:.60,likes:{jab:2,cross:1,hook:1,special:1}},                        // 다럼쥐
  {keep:.02,dash:.15,likes:{front:3,high:2,lowkick:2,special:1}},                     // 레리어리
  {keep:.10,dash:.30,likes:{step:3,cross:2,low:1}},                                   // Ospaggi
  {keep:-.05,dash:.15,likes:{front:3,high:1,cross:-1}},                               // pgone
  {keep:.30,dash:.70,likes:{leap:2,jab:1,hook:1,sweep:1}},                            // 키노피오
  {keep:.40,dash:.15,likes:{jab:2,body:1,front:2,high:1,throw:1,special:-1}},         // 전기가오리
  {keep:-.15,dash:.75,likes:{lowkick:2,jab:1,cross:1}},                               // 최강맥둥이
  {keep:-.35,dash:.30,likes:{low:2,jab:2,cross:1,front:2,special:1}},                 // 다윈의불독
  {keep:-.45,dash:.45,likes:{throw:4,special:2,body:1,leap:2}},                       // Mahoraga
  {keep:-.10,dash:.20,likes:{jab:1,body:1,hook:2,high:2,upper:1,leap:-1,special:-1}}, // 고인돌
]
// What changes in front of somebody who has a move of some sort. `keep` moves the
// distance between exchanges.
export const against={
  shot:{leap:2,drift:-1},
  trap:{leap:1},
  rush:{low:.5,tall:.5},
  riser:{leap:-2,low:1},
  grab:{keep:.12,low:-2,tall:-2,step:1,jab:1,leap:2},
  counter:{jab:-1,cross:-1,hook:-1,high:-2,lowkick:1,sweep:1,throw:2},
}
