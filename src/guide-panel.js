// The skill guide beside the stage. Whatever row is selected plays on the
// stage in a loop, and the caption there lights up each key as it is pressed.
import {createElement,ArrowLeft,ArrowUp,ArrowDown,ArrowRight,Check,X,Swords,Shield,Target} from 'lucide'
import {commands,keyName} from './controls.js'
import {roster} from './roster.js'
import {guide,glossary,levels,prepare} from './guide.js'
import {plan,search,partner,perform} from './demo.js'
import {pacer,snapshot,tween} from './pace.js'

export function make(tag,className='',...children){
  const el=document.createElement(tag)
  if(className)el.className=className
  el.append(...children)
  return el
}
export const icon=glyph=>createElement(glyph,{'aria-hidden':'true'})

// Key caps. A keyboard shows letters, a touch pad has only names, so every cap
// carries both and the style sheet picks one.
const arrows={ArrowLeft,ArrowUp,ArrowDown,ArrowRight}
const keys=new Map(commands.map(([action,code,label])=>[action,{code,label}]))
export function cap(action){
  const {code,label}=keys.get(action),el=make('kbd','cap '+action)
  if(arrows[code])el.append(icon(arrows[code]))
  else el.append(make('b','',keyName(code)),make('span','',label))
  return el
}
const real=chord=>chord.filter(action=>action!=='hold')
export function caps(chords){
  const el=make('span','caps',...chords.map(chord=>{
    const press=make('span','press')
    for(const [i,action] of real(chord).entries())press.append(...i?[make('i','','+')]:[],cap(action))
    if(chord.includes('hold'))press.append(make('em','','길게'))
    return press
  }))
  el.setAttribute('role','img')
  el.setAttribute('aria-label',chords.map(chord=>real(chord).map(action=>keys.get(action).label).join('+')).join(', '))
  return el
}

// Never more than the blow reaches.
const metres=x=>(Math.floor(x*10+1e-6)/10).toFixed(1)+'m'
export function createGuidePanel({root,caption,portrait,hear,onPractice}){
  let id=0,show,before,chosen,wanted,loud=false,lit='',jobs=[]
  const pace=pacer()
  const button=(className,onclick,...children)=>{
    const el=make('button',className,...children)
    el.type='button'
    el.onclick=onclick
    return el
  }
  const beside=by=>(id+by+roster.length-1)%roster.length+1
  const arrow=(by,glyph,label)=>{
    const el=button('',()=>turn(beside(by)),icon(glyph))
    el.setAttribute('aria-label',label)
    return el
  }
  const back=arrow(-1,ArrowLeft,'이전 캐릭터'),forth=arrow(1,ArrowRight,'다음 캐릭터')
  const faces=make('div','faces',...roster.map(({name,color},i)=>{
    const image=make('img'),el=button('',()=>turn(i+1),image)
    image.src=portrait(i+1);image.alt='';image.draggable=false
    el.style.setProperty('--tone',color)
    el.setAttribute('aria-label',name)
    el.title=name
    return el
  }))
  faces.setAttribute('role','group')
  faces.setAttribute('aria-label','캐릭터')
  const chapter=make('div','chapter')
  const page=make('div','page',
    make('header','',make('h1','','스킬 가이드'),back,forth),faces,chapter)
  page.tabIndex=-1
  root.replaceChildren(page,button('accent practice',()=>onPractice(id),icon(Target),'이 캐릭터로 연습하기'))

  // Demonstrations and numbers are found by trying, which takes a while for a
  // new fighter. The two stand ready until the wanted scene is found, then the
  // numbers fill in from the top of the page down. All of it gets a part of the
  // time between two frames, so that nothing ever stalls.
  function prepared(dt){
    const from=performance.now(),within=share=>performance.now()-from<Math.min(40,Math.max(4,dt*1000*share))
    while(wanted&&within(.6))if(wanted.next().done){wanted=null;play();subtitle(true)}
    while(!wanted&&jobs.length&&within(.35))if(jobs[0].next().done)jobs.shift()
  }
  const later=job=>jobs.push(job())
  function number(entry,read){
    const el=make('span')
    later(function*(){yield* prepare(id,entry.row);el.textContent=read()})
    return el
  }

  // One pass from the beginning. The stage cuts instead of blending when the
  // clock it is shown runs backwards.
  function begin(scene){
    const seen=show?.state.tick||1e5
    show=perform(scene)
    show.state.tick=seen-13
    before=null;lit=''
    hear()
    caption.querySelectorAll('.press').forEach(el=>el.classList.remove('now','done'))
  }
  const play=()=>begin(plan(id,chosen.row))
  function select(entry,el,sound=true){
    chosen=entry
    loud=sound
    chapter.querySelectorAll('[aria-pressed=true]').forEach(old=>old.setAttribute('aria-pressed',false))
    el.setAttribute('aria-pressed',true)
    wanted=search(id,entry.row)
    subtitle(false)
  }
  function playable(entry,el){
    el.setAttribute('aria-pressed',false)
    el.onclick=()=>select(entry,el)
    return el
  }

  const fact=(label,value)=>make('span','',...label?[make('small','',label)]:[],String(value))
  function facts({level,damage,counter,start,reach,hits}){
    const list=[]
    if(level)list.push(make('i','level '+level,levels[level]))
    if(hits>1)list.push(fact('',hits+'타'))
    if(damage)list.push(fact(counter?'카운터 피해':'피해',damage))
    if(start)list.push(fact('발동',start+'프레임'))
    if(reach)list.push(fact('거리',metres(reach)))
    return list
  }
  // The facts and who stands where are known as soon as the scene is.
  function subtitle(found){
    const sides=found?[show.play.me,show.play.foe].map(side=>make('em','',roster[side.id-1].name)):[]
    caption.replaceChildren(make('div','sides',...sides),make('div','strip',
      make('div','line',caps(chosen.keys),make('strong','',chosen.name),make('span','facts',...found?facts(chosen):[])),
      make('p','',chosen.note)))
  }
  // Light up the press that is happening, a tap long enough to be seen.
  // Earlier ones stay marked.
  const glow=14
  function light(){
    const on=show.down||show.state.tick<show.pressed+glow,key=show.beat+(on?'+':'')
    if(key===lit)return
    lit=key
    caption.querySelectorAll('.press').forEach((el,i)=>{
      el.classList.toggle('now',i===show.beat&&on)
      el.classList.toggle('done',i<=show.beat)
    })
  }

  const row=(entry,...cells)=>playable(entry,button('row',null,caps(entry.keys),...cells))
  const told=entry=>row(entry,make('b','',entry.name),make('small','',entry.note))
  // One line. The note belongs to the caption, a phone shows it here instead.
  const cells=m=>make('span','cells',make('i','level '+m.level,levels[m.level]||''),number(m,()=>m.damage||''),number(m,()=>m.start||''))
  const table=({title,moves:list})=>{
    const hits=list.some(m=>m.level)
    return make('section','table',
      make('h3','',title,...hits?[make('span','cells',...['판정','피해','발동'].map(label=>make('small','',label)))]:[]),
      ...list.map(m=>row(m,make('b','',m.name),...hits?[cells(m)]:[],make('small','',m.note))))
  }
  const combo=c=>row(c,make('b','',c.name),make('small','',number(c,()=>c.hits+'타'),number(c,()=>'피해 '+c.damage)))
  function way(entry){
    const el=playable(entry,button('way',null,entry.name))
    later(function*(){
      yield* prepare(id,entry.row)
      el.prepend(icon(entry.works?Check:X))
      el.classList.add(entry.works?'yes':'no')
      el.setAttribute('aria-label',entry.name+(entry.works?', 통한다':', 통하지 않는다'))
    })
    return el
  }
  function card(skill){
    const {name,description,keys:chords,level,cooldown,show:{use,counter},ways,forms}=skill
    const stat=(label,value)=>make('div','',make('dt','',label),make('dd','',value))
    const special={row:'special'},why=make('p','why'),list=ways.map(way)
    // On a phone the caption has no room for the reason.
    list.forEach((el,i)=>el.addEventListener('click',()=>{why.textContent=ways[i].note}))
    return make('section','card',
      make('div','title',caps(chords),make('h3','',name),make('i','level '+level,levels[level])),
      make('p','',description),
      make('dl','stats',
        stat('피해',number(special,()=>skill.damage.join(' + '))),stat('발동',number(special,()=>skill.start+'프레임')),
        stat('거리',number(special,()=>metres(skill.reach))),stat('쿨타임',cooldown+'초')),
      make('div','teach',playable(use,button('',null,icon(Swords),'쓰는 법')),make('p','',use.note)),
      ...forms.map(told),
      make('div','teach',playable(counter,button('',null,icon(Shield),'막는 법')),make('p','',counter.note)),
      make('div','ways',...list),why)
  }
  const terms=make('details','',make('summary','','용어 풀이'))
  terms.ontoggle=()=>{
    if(terms.children.length===1)terms.append(make('dl','',...glossary().flatMap(([term,text])=>[make('dt','',term),make('dd','',text)])))
  }
  function write(){
    const book=guide(id),traits=make('ul','traits')
    jobs=[function*(){traits.append(...book.traits.map(text=>make('li','',text)))}()]
    chapter.replaceChildren(
      make('section','who',make('h2','',book.name),make('span','',book.style),make('p','',book.summary),traits),
      card(book.skill),
      make('section','learn',make('h3','','먼저 익힐 기술'),...book.picks.map(told)),
      make('section','combos',make('h3','','콤보'),make('p','',book.combos[0].note),...book.combos.map(combo)),
      ...book.groups.map(table),
      make('p','aside','방향은 상대가 오른쪽에 있을 때를 기준으로 적었다. +로 이어진 버튼은 함께 누른다.'),terms)
  }

  // The address names the open chapter, so it can be passed on.
  function address(value){
    const url=new URL(location.href)
    if(value)url.searchParams.set('guide',value)
    else url.searchParams.delete('guide')
    // Safari refuses more than a hundred changes in half a minute.
    try{history.replaceState(history.state,'',url)}catch{}
  }
  function turn(next){
    id=next
    address(id)
    const heads=[...faces.children]
    heads.forEach((el,i)=>el.setAttribute('aria-pressed',i+1===id))
    // Enter and Space press whatever has the focus, so it goes along.
    if(heads.includes(document.activeElement))heads[id-1].focus()
    write()
    begin({me:{id},foe:{id:partner(id)},gap:2})
    select(guide(id).skill.show.use,chapter.querySelector('.teach button'))
  }
  // The volume sliders use the same keys.
  function browse(e){
    const arrow={ArrowLeft:back,ArrowRight:forth}[e.key]
    if(!arrow||e.target.tagName==='INPUT'||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return
    e.preventDefault()
    arrow.click()
  }

  return {
    open(next){
      caption.hidden=false
      window.addEventListener('keydown',browse)
      turn(next)
      page.scrollTop=0
      page.focus({preventScroll:true})
    },
    step(dt){
      prepared(dt)
      if(show.over&&!wanted){
        loud=false
        play()
        return show.state
      }
      for(let n=pace.ticks(dt);n&&(wanted||!show.over);n--){
        before=snapshot(show.state)
        show.step()
      }
      // Heard once, every repetition is silent. While a new scene is being
      // found the old one still runs, which is no longer what was asked for.
      if(loud&&!wanted)hear(show.state)
      light()
      return tween(before,show.state,pace.share)
    },
    close(){
      window.removeEventListener('keydown',browse)
      caption.hidden=true
      caption.replaceChildren()
      jobs=[];wanted=null
      address()
    }
  }
}
