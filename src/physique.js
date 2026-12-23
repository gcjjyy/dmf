// Each segment is measured in units of the original kickboxer's bone or girth.
// Arms and legs have independent lengths. Separate waist and chest circumferences
// keep jackets, belts and shoulder attachments aligned as silhouettes change.
const builds=[
  // legs, spine, arms, shoulders, waist, depth, biceps, thighs, head, feet
  [1,    1,    1,    1,    1,    1,    1,    1,    1,    1   ],
  [.92,  .93,  .95,  .92,  .95,  .93,  .91,  .96,  1.04, .98 ], // 피시키드
  [.83,  1.02, .97,  1.31, 1.25, 1.32, 1.24, 1.27, 1.07, 1.13], // 하늘소
  [.98,  .86,  .9,   .82,  .83,  .84,  .84,  .90,  1,    .88 ], // 다럼쥐
  [1.17, .99,  1.04, .98,  .94,  .94,  .92,  .99,  .99,  1.04], // 레리어리
  [1.04, .91,  1.07, .86,  .8,   .82,  .87,  .84,  .96,  .93 ], // Ospaggi
  [1.03, 1.09, 1.02, 1.18, 1.12, 1.12, 1.07, 1.12, 1.1,  1.06], // pgone
  [.62,  .71,  .74,  .90,  .91,  .94,  .93,  .99,  1.17, 1.03], // 키노피오
  [.86,  .96,  .97,  1.12, 1.18, 1.27, 1.11, 1.15, 1.11, 1.06], // 전기가오리
  [.72,  .83,  .86,  1.14, 1.26, 1.47, 1.02, 1.21, 1.19, 1   ], // 최강맥둥이
  [1.06, 1.06, 1.11, 1.06, .95,  1,    1,    .94,  .98,  1   ], // 다윈의불독
  [1.12, 1.15, 1.17, 1.24, 1.05, 1.12, 1.18, 1.09, 1.12, 1.11], // Mahoraga
  [.85,  1.08, 1.21, 1.33, 1.06, 1.19, 1.38, 1.21, 1.04, 1.18], // 고인돌
].map(([leg,spine,arm,chest,waist,depth,biceps,thigh,head,foot],id)=>({
  leg,spine,arm,chest,waist,depth,biceps,thigh,head,foot,
  // Distance to the front of each sole, before the foot scale is applied.
  toe:[.238,.227,.231,.227,.227,.233,.224,.278,.274,.238,.238,.269,.257][id],
  sole:id===11?.10:id===6?.094:.095
}))

export const physique = id => builds[id] || builds[0]

// Bake local dimensions once. Changing mesh.scale alone would leave both the
// CPU vertex normals and the joint endpoints in the original coordinate frame.
export function sculpt(g,slot,id) {
  if(!id)return g
  const q=physique(id)
  const pos=g.attributes.position
  if(slot==='torso'){
    for(let i=0;i<pos.count;i++){
      const y=pos.getY(i)
      const t=Math.max(0,Math.min(1,(y-.12)/.36))
      const round=Math.max(0,1-((y-.28)/.26)**2)
      const belly=(id===9?.24:id===8?.16:id===2?.07:0)*round
      const width=q.waist+(q.chest-q.waist)*t+belly*.48
      const x=pos.getX(i)
      pos.setXYZ(i,x*(q.depth+(x>0?belly:0)),y*q.spine,pos.getZ(i)*width)
    }
  }else{
    const scales={
      hip:[q.depth,q.spine,q.waist],head:[q.head,q.head,q.head],
      arm:[q.biceps,q.arm,q.biceps],fore:[q.biceps,q.arm,q.biceps],
      thigh:[q.thigh,q.leg,q.thigh],calf:[q.thigh,q.leg,q.thigh],
      foot:[q.foot,q.foot,q.foot]
    }
    g.scale(...scales[slot])
  }
  g.computeVertexNormals()
  return g
}
