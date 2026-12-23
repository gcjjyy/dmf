// Stable one-based IDs are used in share links, geometry and portraits.
export const roster = [
  ['피시키드',   '균형형 킥복서',     '#abc75e'],
  ['하늘소',     '구석 압박형',       '#bf8d64'],
  ['다럼쥐',     '박자 연타형',       '#ef9587'],
  ['레리어리',   '중거리 발차기형',   '#9eaabc'],
  ['Ospaggi',    '회피 반격형',       '#9288b2'],
  ['pgone',      '공간 장악형',       '#839bbf'],
  ['키노피오',   '도약 기습형',       '#64b4b5'],
  ['전기가오리', '충전 견제형',       '#75bdeb'],
  ['최강맥둥이', '낮은 자세의 기습형','#b4a9d0'],
  ['다윈의불독', '받아치기형 복서',   '#cdac7b'],
  ['Mahoraga',   '근접 잡기형',      '#57aa94'],
  ['고인돌',     '강타형',            '#e7ac53'],
].map(([name,style,color],i)=>({id:i+1,name,style,color}))

export function fighterId(url) {
  const n=Number(new URL(url).searchParams.get('fighter'))
  return Number.isInteger(n) && n>0 && n<=roster.length ? n : 0
}
