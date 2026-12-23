// Shared easing for poses. Nothing here keeps state.
export const clamp=t=>Math.min(1,Math.max(0,t))
export const smooth=t=>{t=clamp(t);return t*t*(3-2*t)}
export const ease=(a,b,t)=>smooth((t-a)/(b-a))
export const mix=(a,b,t)=>a+(b-a)*t
export const blend=(a,b,t)=>a.map((x,j)=>x+(b[j]-x)*t)
