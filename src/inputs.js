// Button changes travel as [tick, mask]: from this simulation tick on, exactly
// these buttons are held. Server and browsers feed them into the simulation
// through this one function. Otherwise a prediction could never come true.

// A client may ask for a tick this far ahead, no further.
export const horizon=30

// `side` is {mask,queue:[{seq,tick,mask}],ack}. `last` is what the fighter saw
// on the previous tick. Returns the buttons for `tick`: everything still held,
// plus whatever was tapped and let go again before the tick came.
export function feed(side,tick,last){
  let taps=0
  while(side.queue.length&&side.queue[0].tick<=tick){
    const {seq,mask}=side.queue[0],pressed=mask&~side.mask
    // A second press needs a tick with the button up in between, or it would
    // look like holding on. So presses that come in a bunch follow one another.
    if(pressed&(last|taps))break
    side.queue.shift()
    side.mask=mask
    side.ack=seq
    taps|=pressed
  }
  return side.mask|taps
}
