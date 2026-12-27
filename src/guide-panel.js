// The skill guide beside the stage. Whatever row is selected plays on the stage in
// a loop, and the caption there lights up every arrow and button as it is pressed.
import {createElement,ArrowLeft,ArrowRight,Target} from 'lucide'
import {roster} from './roster.js'
import {typeset} from './arena-brushes.js'
import {wordsOf} from './kits/shows.js'
import {differences,glossary,guide} from './guide.js'
import {perform} from './hands.js'
import {partnerOf} from './measure.js'
import {caps} from './movelist.js'
import {showControls} from './primer.js'
import {write} from './spelling.js'
import {pacer,snapshot,tween} from './pace.js'

export function make(tag,className='',...children){
  const el=document.createElement(tag)
  if(className)el.className=className
  el.append(...children)
  return el
}
export const icon=glyph=>createElement(glyph,{'aria-hidden':'true'})

// What the hands do in a row of steps, one group of key caps for each of them. A
// pause is no step for the eyes.
export function strokes(id,steps,how){
  const list=steps.map((step,i)=>{
    const parts=write(id,step,steps[i-1],{...how,next:steps[i+1]}),el=caps(parts)
    el.classList.add('press')
    el.dataset.step=i
    return parts.length?el:null
  }).filter(Boolean)
  return make('span','caps',...list)
}

export function createGuidePanel({root,caption,portrait,hear,onPractice}){
  let id=0,show,before,chosen,wanted,scene=null,loud=false,lit='',jobs=[]
  const scenes=new Map(),pace=pacer()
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
  const help=button('controls',()=>showControls(document.body,id),'조작법')
  const chapter=make('div','chapter')
  const page=make('div','page',
    make('header','',make('h1','','스킬 가이드'),help,back,forth),faces,chapter)
  page.tabIndex=-1
  for(const el of [root,caption])el.classList.add('lettered')
  root.replaceChildren(page,button('accent practice',()=>onPractice(id),icon(Target),'이 캐릭터로 연습하기'))

  // Demonstrations and numbers are found by trying, which takes a while for a new
  // fighter. The two stand ready until the wanted scene is found, then the numbers
  // fill in from the top of the page down. All of it gets a part of the time between
  // two frames, so that nothing ever stalls.
  function prepared(dt){
    const from=performance.now(),within=share=>performance.now()-from<Math.min(40,Math.max(4,dt*1000*share))
    while(wanted&&within(.6)){
      const {done,value}=wanted.next()
      if(!done)continue
      wanted=null
      scene=value
      scenes.set(chosen,value)
      if(scene)play()
      subtitle()
    }
    while(!wanted&&jobs.length&&within(.35))if(jobs[0].next().done)jobs.shift()
  }

  // One pass from the beginning. The stage cuts instead of blending when the clock
  // it is shown runs backwards.
  function begin(play){
    const seen=show?.state.tick||1e5
    show=perform(play)
    show.state.tick=seen-13
    before=null;lit=''
    hear()
    light()
  }
  const play=()=>begin(scene)
  function select(entry,el,sound=true){
    chosen=entry
    loud=sound
    chapter.querySelectorAll('[aria-pressed=true]').forEach(old=>old.setAttribute('aria-pressed',false))
    el.setAttribute('aria-pressed',true)
    scene=null
    wanted=scenes.has(entry)?function*(){return scenes.get(entry)}():entry.scene()
    subtitle()
  }
  const row=(className,entry,...cells)=>{
    const el=button('row '+className,()=>select(entry,el),...cells)
    el.dataset.key=entry.key
    el.setAttribute('aria-pressed',false)
    return el
  }

  const fact=(label,value)=>make('span','',...label?[make('small','',label)]:[],String(value))
  const told=[['damage','피해'],['start','발동'],['lead','막히면']]
  function facts({level,hits,...values}){
    const list=[]
    if(level)list.push(make('i','level',level))
    if(hits>1)list.push(fact('',hits+'타'))
    for(const [key,label] of told)if(values[key]!==undefined)list.push(fact(label,values[key]))
    return list
  }
  // Who stands where is known as soon as the scene is.
  function subtitle(){
    const entry=chosen,sides=scene?[scene.me,scene.foe].map(side=>make('em','',roster[side.id-1].name)):[]
    const list=make('span','facts',...facts(entry.known||{}))
    caption.replaceChildren(make('div','sides',...sides),make('div','strip',
      make('div','line',strokes(entry.reader||id,entry.steps),...entry.name?[make('strong','',entry.name)]:[],list),
      make('p','',entry.note)))
    lit=''
    light()
  }
  // Light up the arrow or the button that is being pressed, a tap long enough to be
  // seen. Earlier ones stay marked.
  const glow=14
  function light(){
    if(!show||wanted)return
    const {at,beat}=show,on=show.down||show.state.tick<show.pressed+glow,key=[at,beat,on].join()
    if(key===lit)return
    lit=key
    for(const el of caption.querySelectorAll('.press')){
      const step=Number(el.dataset.step),ways=[...el.querySelectorAll('.way-way,.way-hold')]
      el.classList.toggle('now',step===at)
      const mark=(cap,done,now)=>{cap.classList.toggle('done',done);cap.classList.toggle('lit',now)}
      ways.forEach((cap,k)=>{
        // A whole turn of the stick is one sign. Where nothing is counted the
        // direction goes down together with the button.
        const through=beat?ways.length===1?beat>0:k<beat:on,here=beat?ways.length===1||k===beat-1:on
        mark(cap,step<at||step===at&&through,step===at&&through&&here)
      })
      for(const cap of el.querySelectorAll('[data-button]'))mark(cap,step<at||step===at&&show.pressed>0&&on,step===at&&on)
    }
  }

  // Numbers are written into their row once they are known, and into the caption if
  // that row is on the stage.
  function cells(entry,labels=told){
    const el=make('span','cells',...labels.map(()=>make('span')))
    if(entry.facts)jobs.push(function*(){
      entry.known||=yield* entry.facts()
      labels.forEach(([key],i)=>{el.children[i].textContent=entry.known[key]??''})
      if(entry===chosen)caption.querySelector('.facts')?.replaceChildren(...facts(entry.known))
    }())
    return el
  }
  const heads=(labels=told)=>make('span','cells',...labels.map(([,label])=>make('small','',label)))
  const titled=(className,title,labels,...rest)=>make('section',className,make('h3','',title,...labels?[heads(labels)]:[]),...rest)
  const text=note=>make('small','note',note)
  // Only what is pressed after the move it hangs on.
  const further=({steps})=>{
    const el=strokes(id,steps,{any:true})
    el.firstChild.remove()
    return el
  }
  const move=entry=>[
    row('move-'+entry.skill.kind,entry,make('b','',entry.name),cells(entry),strokes(id,entry.steps,{any:true}),text(entry.note)),
    ...entry.parts.map(part=>row('part',part,further(part),make('b','',part.name),...part.note?[text(part.note)]:[]))
  ]
  const worth=[['hits','타수'],['damage','피해']]
  const combo=entry=>row('combo',entry,make('b','',entry.name),cells(entry,worth),strokes(id,entry.steps),text(entry.note))
  const lesson=entry=>row('lesson',entry,make('span','text',entry.note),strokes(entry.reader,entry.steps))
  const blow=entry=>row('blow',entry,strokes(id,entry.steps),make('b','',entry.name),cells(entry),text(entry.note))
  const rule=entry=>row('rule',entry,make('b','',entry.name),strokes(id,entry.steps),text(entry.note))
  const terms=make('details','',make('summary','','용어 풀이'))
  terms.ontoggle=()=>{
    if(terms.children.length===1)terms.append(make('dl','',...glossary().flatMap(([term,said])=>[make('dt','',term),make('dd','',said)])))
  }
  function chapters(){
    const book=guide(id),traits=make('ul','traits')
    jobs=[function*(){traits.append(...differences(id).map(said=>make('li','',said)))}()]
    const parts=[
      ['기술',titled('moves','기술',told,...book.moves.flatMap(move))],
      ['콤보',titled('combos','콤보',worth,...book.combos.map(combo))],
      ['운영',titled('plan','이렇게 싸운다',null,...book.plan.map(lesson))],
      ['상대법',titled('against',book.name+' 상대하기',null,...book.against.map(lesson))],
      ['기본기',make('div','',...book.blows.map(({title,moves})=>titled('blows',title,told,...moves.map(blow))))],
      ['규칙',titled('rules','기본 규칙',null,...book.rules.map(rule))]
    ].filter(([,el])=>el.querySelector('.row'))
    chapter.replaceChildren(
      make('section','who',make('h2','',book.name),make('span','',book.style),make('p','',book.summary),traits),
      make('nav','contents',...parts.map(([name,el])=>button('',()=>el.scrollIntoView({block:'start',behavior:'smooth'}),name))),
      make('p','aside','방향은 상대가 오른쪽에 있을 때를 기준으로 적었다. 왼쪽에 있으면 좌우를 바꾼다.'),
      ...parts.map(([,el])=>el),terms)
    chapter.querySelector('.contents').setAttribute('aria-label','목차')
    return book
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
    const book=chapters(),[first]=book.moves
    typeset(wordsOf(id))
    begin({me:{id},foe:{id:partnerOf(id)},gap:2})
    select(first,chapter.querySelector('.moves .row'))
    page.scrollTop=0
  }
  // The volume sliders use the same keys.
  function browse(e){
    if(e.defaultPrevented||e.target.tagName==='INPUT'||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      e.preventDefault()
      const rows=[...chapter.querySelectorAll('.row')]
      const index=rows.findIndex(row=>row.getAttribute('aria-pressed')==='true')
      const next=rows[index+(e.key==='ArrowUp'?-1:1)]
      if(next){
        next.click()
        next.focus({preventScroll:true})
        next.scrollIntoView({block:'nearest'})
      }
      return
    }
    const arrow={ArrowLeft:back,ArrowRight:forth}[e.key]
    if(!arrow)return
    e.preventDefault()
    arrow.click()
  }

  return {
    open(next){
      caption.hidden=false
      window.addEventListener('keydown',browse)
      turn(next)
      page.focus({preventScroll:true})
    },
    step(dt){
      prepared(dt)
      if(show.over&&scene&&!wanted){
        loud=false
        play()
        return show.state
      }
      for(let n=pace.ticks(dt);n&&(wanted||!scene||!show.over);n--){
        before=snapshot(show.state)
        show.step()
      }
      // Heard once, every repetition is silent. While a new scene is being found the
      // old one still runs, which is no longer what was asked for.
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
