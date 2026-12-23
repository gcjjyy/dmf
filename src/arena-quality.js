// Old graphics chips and the software renderer cannot fill a large window sixty
// times a second, and a jab lands after six frames. Sharpness has to go before
// speed does. This watches how long the images take and says what share of the
// full resolution the machine can keep up with.
const shares=[1,.8,.64,.5]
const slow=1/52, even=1/57
// A verdict takes this many images, or as many as a slow machine draws in this
// many seconds, but not fewer than `least`. One in eleven may be a hiccup.
const span=45, seconds=1.2, least=12, hiccup=.09
// What does not count: seconds while the page is loading, images after a change.
const loading=1.5, settle=6

export function governor(){
  let level=0,early=loading,skip=0,good=0,rest=0,times=[],total=0
  // Verdicts to wait before the next try to go up, or down again in vain.
  let patience=20,vain=60
  // Seconds per image at each level on the way down, and whether the last step
  // was one up.
  let paid=null,raised=false
  const go=to=>{level=to;skip=settle;return true}
  return {
    get share(){return shares[level]},
    // Takes the seconds an image has taken, tells whether the share changed.
    feed(took){
      if(took<.002)return false
      if(early>0){early-=took;return false}
      if(skip-->0)return false
      total+=took
      const n=times.push(took)
      if(n<span&&(n<least||total<seconds))return false
      const usual=times.sort((a,b)=>a-b).slice(0,-Math.round(n*hiccup))
      const mean=usual.reduce((sum,t)=>sum+t)/usual.length,up=raised
      times=[];total=0;raised=false
      if(mean<=slow){
        paid=null
        if(mean>even||!level||++good<patience)return false
        good=0;raised=true
        return go(level-1)
      }
      good=0
      if(up)patience=Math.min(160,patience*2)
      if(rest>0){rest--;return false}
      paid||=[]
      paid[level]=mean
      if(level<shares.length-1)return go(level+1)
      // Sharpness is only given up for speed. Where fewer pixels were not much
      // faster something else is in the way, a screen that runs at 50 Hz or a
      // busy processor.
      const best=paid.findIndex(time=>time<mean*1.12)
      if(best===level)return false
      paid=null;rest=vain;vain*=2
      return go(best)
    }
  }
}
