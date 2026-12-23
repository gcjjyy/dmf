// A match runs at 60 ticks per second, screens refresh at 50 to 240 Hz. Drawing
// the latest tick alone makes walking and the camera stutter on most of them, so
// the picture is taken between the two latest ticks. Rules, HUD and sound keep
// using the match itself.
const rate=60

// Turns passing time into ticks. After ticks(seconds) have been played, `share`
// tells how much of the last one belongs on screen, above 0 and up to 1. Screens
// that run at 60 Hz get exactly one tick per refresh and always show the latest.
export function pacer(){
  let beat=1/rate,share=1
  return {
    get share(){return share},
    ticks(seconds){
      const steps=Math.min(.2,Math.max(0,seconds))*rate
      beat+=(Math.min(beat*1.2,Math.max(beat*.8,steps/rate))-beat)*.05
      const locked=Math.abs(beat*rate-1)<.015&&steps>.5&&steps<1.5
      share=locked?Math.min(2,share+1.02):share+steps
      const count=Math.max(0,Math.ceil(share)-1)
      share-=count
      return count
    }
  }
}

// What the picture needs to know about the tick before the latest one.
export const snapshot=s=>({tick:s.tick,round:s.round,
  fighters:s.fighters.map(({x,lift,move,frame})=>({x,lift,move,frame}))})

// The state on the way from `old` to `s`. Everything but place, height and
// frame is taken from `s`. A frozen picture and a leap across the stage are
// shown as they are, and the arena itself spreads the slow motion of a KO.
export function tween(old,s,share){
  if(!old||share>=1||s.stop||s.slow||old.tick!==s.tick-1||old.round!==s.round)return s
  return {...s,tick:old.tick+share,fighters:s.fighters.map((f,i)=>{
    const o=old.fighters[i]
    if(Math.abs(f.x-o.x)>.4)return f
    // A clip may run faster than the match, but it never goes back on its way.
    const step=f.frame-o.frame,running=f.move===o.move&&step>0&&step<4
    return {...f,x:o.x+(f.x-o.x)*share,lift:o.lift+(f.lift-o.lift)*share,frame:running?o.frame+step*share:f.frame}
  })}
}
