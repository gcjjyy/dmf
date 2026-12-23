// Two sliders and a switch. Every panel on the page shows the same settings.
import './sound-panel.css'

const panels=new Set()
window.addEventListener('soundchange',()=>{
  for(const ref of panels){
    const show=ref.deref()
    if(show)show()
    else panels.delete(ref)
  }
})

export function panel({volume,soundOn,cue}){
  const el=document.createElement('div')
  el.className='sound-panel'
  el.setAttribute('role','group')
  el.setAttribute('aria-label','소리 설정')
  const slider=(bus,label)=>{
    const row=document.createElement('label'),input=document.createElement('input'),value=document.createElement('output')
    const name=document.createElement('span')
    name.textContent=label
    Object.assign(input,{type:'range',min:0,max:100,step:5})
    let heard=0
    input.addEventListener('input',()=>{
      // Whoever moves a slider wants to hear something.
      soundOn(true)
      volume({[bus]:input.value/100})
      if(bus==='effects'&&performance.now()-heard>110){
        heard=performance.now()
        cue('hit')
      }
    })
    row.append(name,input,value)
    el.append(row)
    return ()=>{
      const percent=Math.round(volume()[bus]*100)
      if(+input.value!==percent)input.value=percent
      input.setAttribute('aria-valuetext',percent+'%')
      input.style.setProperty('--at',percent+'%')
      value.textContent=percent
    }
  }
  const rows=[slider('effects','효과음'),slider('music','음악')]
  const all=document.createElement('button'),text=document.createElement('span')
  all.type='button'
  all.setAttribute('role','switch')
  text.textContent='소리'
  all.append(text,document.createElement('i'))
  all.addEventListener('click',()=>{if(soundOn(!soundOn()))cue('move')})
  el.append(all)
  // The page ignores keys typed into a control. Escape is meant for the page.
  el.addEventListener('keydown',e=>{
    if(e.code!=='Escape'||e.target.localName!=='input')return
    e.stopPropagation()
    e.target.blur()
    document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true}))
  })
  function show(){
    const on=soundOn()
    all.setAttribute('aria-checked',on)
    all.lastChild.textContent=on?'켜짐':'꺼짐'
    el.classList.toggle('off',!on)
    for(const row of rows)row()
  }
  // Kept alive by the element alone, so a panel that is thrown away is gone.
  el.show=show
  panels.add(new WeakRef(show))
  show()
  return el
}
