// Geographic coordinates in degrees. Seoul is both home and the final.
export const tour=[
  ['tokyo','도쿄','TOKYO','일본','시바 공원',139.69,35.68,0,'3타 이상 콤보 성공'],
  ['hongkong','홍콩','HONG KONG','홍콩','빅토리아항',114.17,22.29,1,'잡기 한 번 성공'],
  ['cairo','카이로','CAIRO','이집트','기자 고원',31.23,30.04,0,'한 콤보로 피해 20 이상'],
  ['rio','리우','RIO','브라질','보타포구 해변',-43.18,-22.91,2,'마지막 체력 50 이상'],
  ['newyork','뉴욕','NEW YORK','미국','브루클린교',-74.01,40.71,1,'필살기 발동'],
  ['seoul','서울','SEOUL','대한민국','한강 옥상 특설링',126.98,37.56,0,'한 라운드도 내주지 않기']
].map(([id,name,en,country,venue,lon,lat,hour,task])=>({id,name,en,country,venue,lon,lat,hour,task}))

// Follow the short great-circle arc. Keep the longitude continuous when
// crossing the edge of a flat chart, so the plane never flies backwards.
const rad=Math.PI/180
function globe({lon,lat}){
  const x=lon*rad,y=lat*rad
  return [Math.cos(y)*Math.cos(x),Math.cos(y)*Math.sin(x),Math.sin(y)]
}
export function leg(index){
  const from=tour.at(index-1),to=tour[index],a=globe(from),b=globe(to)
  const angle=Math.acos(a.reduce((sum,v,i)=>sum+v*b[i],0))
  const path=[[from.lon,from.lat]]
  for(let n=1;n<=128;n++){
    const t=n/128
    const [x,y,z]=a.map((v,i)=>v*Math.sin(angle*(1-t))+b[i]*Math.sin(angle*t))
    const lon=Math.atan2(y,x)/rad,lat=Math.atan2(z,Math.hypot(x,y))/rad
    path.push([lon+360*Math.round((path.at(-1)[0]-lon)/360),lat])
  }
  return {from,to,path,km:Math.round(6371*angle)}
}

// Only a local story match keeps these facts. Its two rounds share the goal.
export function track(match){
  for(const {tick,type,attacker} of match.fx){
    if(tick!==match.tick||attacker!==0)continue
    if(type==='grab')match.grabbed=true
    if(type==='super')match.usedSuper=true
  }
}
export function challenge(index,{fighters:[me,foe],grabbed,usedSuper}){
  return [me.best>=3,!!grabbed,me.peak>=20,me.hp>=50,!!usedSuper,foe.wins===0][index]
}
