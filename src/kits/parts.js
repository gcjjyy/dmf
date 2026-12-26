// Small helpers for the clips of the twelve.

// Both hands do the same, one on each side of the body.
export const symmetric=rows=>({rightHand:rows,leftHand:rows.map(([t,x,y,z])=>[t,x,y,-z])})
