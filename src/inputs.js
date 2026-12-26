import {directions} from './commands.js'

// Button changes travel as [tick, mask]: from this simulation tick on, exactly
// these buttons are held. Server and browsers feed them into the simulation
// through this one function. Otherwise a prediction could never come true.

// A client may ask for a tick this far ahead, no further.
export const horizon=30
// So many changes may wait for a tick of their own, see below.
const patient=6

// `side` is {mask,queue:[{seq,tick,mask}],ack}. `last` is what the fighter saw
// on the previous tick. Returns the buttons for `tick`: everything still held,
// plus whatever was tapped and let go again before the tick came.
export function feed(side,tick,last){
  let taps=0,turned=false
  while(side.queue.length&&side.queue[0].tick<=tick){
    const {seq,mask}=side.queue[0],pressed=mask&~side.mask,turns=!!((mask^side.mask)&directions)
    // A second press needs a tick with the button up in between, or it would
    // look like holding on. So presses that come in a bunch follow one another.
    if(pressed&(last|taps))break
    // A thumb that rolls quickly, or a page that was busy: every direction of a
    // motion is there for a tick, or the special move would not come out.
    if(turns&&turned&&!(side.queue[patient]?.tick<=tick))break
    side.queue.shift()
    side.mask=mask
    side.ack=seq
    taps|=pressed
    turned||=turns
  }
  return side.mask|taps
}
