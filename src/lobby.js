// Everything about other people: the list, the entry form, the account button,
// the profile card and the challenge banner. battle.js reads the state from
// here, draws the start button and runs the matches.
import {createElement, ArrowRight, Eye, EyeOff, LogOut, Swords, X} from 'lucide'
import {roster} from './roster.js'
import {account,countPeople,createChannel} from './session.js'

const $=id=>document.getElementById(id)
const icon=shape=>createElement(shape,{'aria-hidden':'true'})
// In the order of the list: whoever can be met soonest comes first.
const labels={waiting:'상대 찾는 중',idle:'대기 중',solo:'연습 중',playing:'대전 중'}
const ranks=Object.keys(labels)
const {compare}=new Intl.Collator('ko',{numeric:true})
const record=({wins,losses})=>wins+'승 '+losses+'패'

function make(tag,name='',...children){
  const node=document.createElement(tag)
  if(name)node.className=name
  node.append(...children)
  return node
}
function button(name,press,...children){
  const node=make('button',name,...children)
  node.type='button'
  node.onclick=press
  return node
}
// Many people double-click everything. The second click must not undo what the
// first one did, or hit what has just appeared below the pointer.
function once(node){
  node.addEventListener('click',e=>{if(e.detail>1)e.stopImmediatePropagation()},true)
  unrepeated(node)
}
// A held Enter presses its button some thirty times a second.
function unrepeated(node){
  node.addEventListener('keydown',e=>{if(e.repeat&&e.key==='Enter')e.preventDefault()})
}
// Speaks to a screen reader only.
function createVoice(){
  const node=make('p','spoken')
  node.setAttribute('role','status')
  document.body.append(node)
  return node
}
// Only real changes touch the page. The list is redrawn several times a second.
const put=(node,text)=>{if(node.textContent!==text)node.textContent=text}
const mark=(node,key,value)=>{if(node.dataset[key]!==value)node.dataset[key]=value}

function createFace(portrait){
  const img=make('img')
  img.alt=''
  img.draggable=false
  const node=make('span','face',img)
  let shown
  return {node,show(id){
    if(shown===id)return
    shown=id
    img.src=portrait(id)
    node.style.setProperty('--tone',roster[id-1].color)
  }}
}
function createState(){
  const node=make('span','state')
  return {node,show(state,text=labels[state]){
    mark(node,'state',state)
    put(node,text)
  }}
}

// ---- The list of connected people

// moved holds the rows that are new or have another state, all others are in
// the right order already and must not be touched: the browser keeps the view
// steady at them. Taking the focused row out would drop the focus, even to put
// it back elsewhere, so there the others move around it.
function arrange(list,items,moved){
  const focused=items.find(item=>item.contains(document.activeElement))
  moved.delete(focused)
  let cursor=list.firstChild
  for(const item of items){
    while(cursor!==item&&(item===focused||moved.has(cursor))){
      moved.add(cursor)
      cursor=cursor.nextSibling
    }
    if(item===cursor)cursor=cursor.nextSibling
    else list.insertBefore(item,cursor)
  }
}
function createList(root,{portrait,open,ways}){
  const list=make('ul'),total=make('b'),text=make('p'),rows=new Map()
  const back=button('')
  const note=make('div','note',text,back)
  let holding=0,late=null
  list.setAttribute('aria-label','접속자')
  root.append(make('h2','','접속자 ',total),list,note)

  function createRow(id){
    const face=createFace(portrait),state=createState(),name=make('b'),score=make('small'),tag=make('i','tag','나')
    const press=button('person',()=>open(id),face.node,make('span','about',make('span','',name,tag),score),state.node)
    const item=make('li','',press)
    let place
    press.tabIndex=-1
    // Tells whether the row belongs somewhere else now.
    return {item,draw(person,mine){
      const before=place
      place=person.state+mine
      face.show(person.fighter)
      put(name,person.name)
      put(score,record(person))
      state.show(person.state)
      tag.hidden=!mine
      return place!==before
    }}
  }
  function drop(id){
    const {item}=rows.get(id),near=item.nextSibling||item.previousSibling
    if(item.contains(document.activeElement))near?.firstChild.focus({preventScroll:true})
    item.remove()
    rows.delete(id)
  }
  function drawRows(people,me){
    if(holding){late=[people,me];return}
    const sorted=[...people].sort((a,b)=>(b.id===me)-(a.id===me)||
      ranks.indexOf(a.state)-ranks.indexOf(b.state)||compare(a.name,b.name))
    const gone=new Set(rows.keys()),moved=new Set()
    const items=sorted.map(person=>{
      gone.delete(person.id)
      if(!rows.has(person.id))rows.set(person.id,createRow(person.id))
      const row=rows.get(person.id)
      if(row.draw(person,person.id===me))moved.add(row.item)
      return row.item
    })
    gone.forEach(drop)
    arrange(list,items,moved)
    if(!list.querySelector('[tabindex="0"]')&&list.firstChild)list.firstChild.firstChild.tabIndex=0
  }
  // A hundred people must not stand between the keyboard and the start button:
  // Tab stops at one row, the arrow keys go through the list.
  list.addEventListener('focusin',e=>{
    list.querySelector('[tabindex="0"]')?.setAttribute('tabindex','-1')
    e.target.tabIndex=0
  })
  list.onkeydown=e=>{
    const item=e.target.closest('li')
    const next={ArrowDown:item.nextSibling,ArrowUp:item.previousSibling,Home:list.firstChild,End:list.lastChild}[e.key]
    if(next===undefined)return
    e.preventDefault()
    next?.firstChild.focus()
  }
  // A row that moves between press and release swallows the click. Nothing
  // moves until a moment after the release, a touch makes its click only then.
  // Some releases are never reported, for example below a context menu.
  function hold(ms){
    clearTimeout(holding)
    holding=setTimeout(()=>{
      holding=0
      if(late)drawRows(...late)
      late=null
    },ms)
  }
  const release=()=>{if(holding)hold(80)}
  list.onpointerdown=()=>hold(3000)
  window.addEventListener('pointerup',release)
  window.addEventListener('pointercancel',release)

  return {draw({people,me,message='',link}){
    list.hidden=!people
    total.hidden=!people
    if(people){
      put(total,String(people.length))
      drawRows(people,me)
    }
    put(text,message)
    note.hidden=!message
    const [label,press]=ways[link]||[]
    back.hidden=!label
    put(back,label||'')
    back.onclick=press
    mark(root,'link',people?'live':'down')
  }}
}

// ---- Sign in and sign up

const copy={
  login:{label:'로그인',busy:'확인하는 중',secret:'current-password'},
  join:{label:'회원가입',busy:'만드는 중',secret:'new-password'},
}
// The browser may refuse storage. Then a returning player clicks once more.
const known={
  get(){try{return !!localStorage.getItem('dmf-member')}catch{return false}},
  set(){try{localStorage.setItem('dmf-member','1')}catch{}},
}
function check(op,name,secret){
  if(op==='login')return !name?'아이디를 입력해 주세요.':!secret?'비밀번호를 입력해 주세요.':''
  const {length}=[...secret.normalize('NFC')]
  if(!/^[가-힣A-Za-z0-9_-]{2,12}$/.test(name))return '아이디는 한글, 영문, 숫자, 밑줄(_), 붙임표(-)로 2~12자를 입력해 주세요.'
  if(length<8)return '비밀번호는 8자 이상으로 정해 주세요.'
  if(length>100)return '비밀번호는 100자까지 쓸 수 있습니다.'
  if(secret.normalize('NFC').trim().toLowerCase()===name.toLowerCase())return '비밀번호를 아이디와 다르게 정해 주세요.'
  return ''
}
function createEntry(root,{submit}){
  const count=make('p','count')
  const input=(id,name)=>Object.assign(make('input'),{id,name,spellcheck:false,autocapitalize:'none'})
  const name=input('entryName','username'),secret=input('entrySecret','password')
  name.autocomplete='username'
  secret.type='password'
  const label=(node,text,hint)=>{
    const tip=make('small','',hint),head=make('label','',text)
    head.htmlFor=node.id
    tip.id=node.id+'Hint'
    return {line:make('div','line',head,tip),tip}
  }
  const naming=label(name,'아이디','한글·영문·숫자·_·- 2~12자'),hiding=label(secret,'비밀번호','8~100자')
  const reveal=button('reveal',()=>show(secret.type==='password'))
  const advice=make('p','advice','여기서만 쓸 비밀번호를 정하세요. 잊었다면 운영자에게 재설정을 요청하세요.')
  advice.id='entryAdvice'
  const error=make('p','error')
  error.id='entryError'
  error.setAttribute('role','alert')
  const caption=make('span'),go=make('button','go accent',caption,icon(ArrowRight))
  const form=make('form','',naming.line,name,hiding.line,make('div','secret',secret,reveal),make('div','below',advice,error),go)
  const ops=Object.keys(copy).map(op=>{
    const tab=button('',()=>open(op),copy[op].label)
    tab.dataset.op=op
    return tab
  })
  form.noValidate=true
  unrepeated(form)
  root.append(make('p','why','CPU 대전, 연습, 스토리는 로그인 없이 즐기세요.'),count,make('div','ops',...ops),form)
  let op,busy=false

  function show(plain){
    secret.type=plain?'text':'password'
    reveal.replaceChildren(icon(plain?EyeOff:Eye))
    reveal.title=plain?'비밀번호 숨기기':'비밀번호 보기'
    reveal.setAttribute('aria-label',reveal.title)
  }
  // Each refusal, here and on the server, names the field it is about. A busy
  // server or a dead line says nothing against either of them.
  const blamed=message=>message.includes('비밀번호')?secret:message.includes('아이디')?name:undefined
  // The advice and the error share one place, so the form keeps its height.
  function complain(message='',field){
    put(error,message)
    advice.classList.toggle('away',op!=='join'||!!message)
    for(const node of [name,secret]){
      const wrong=!!message&&field===node
      node.setAttribute('aria-invalid',wrong)
      const hints=[wrong&&error.id,op==='join'&&node.id+'Hint',op==='join'&&node===secret&&advice.id]
      node.setAttribute('aria-describedby',hints.filter(Boolean).join(' '))
    }
    field?.focus()
  }
  function open(next,message){
    op=next
    for(const tab of ops)tab.setAttribute('aria-pressed',tab.dataset.op===op)
    naming.tip.hidden=hiding.tip.hidden=op!=='join'
    secret.autocomplete=copy[op].secret
    put(caption,copy[op].label)
    complain(message)
  }
  form.onsubmit=async e=>{
    e.preventDefault()
    if(busy)return
    // Some systems type Korean as loose letters. The server compares whole ones.
    const id=name.value.normalize('NFC').trim(),wrong=check(op,id,secret.value)
    if(wrong)return complain(wrong,blamed(wrong))
    complain()
    busy=name.readOnly=secret.readOnly=true
    for(const tab of ops)tab.disabled=true
    form.setAttribute('aria-busy','true')
    put(caption,copy[op].busy)
    const inside=root.contains(document.activeElement)
    const answer=await submit(op,{name:id,password:secret.value})
    busy=name.readOnly=secret.readOnly=false
    for(const tab of ops)tab.disabled=false
    form.removeAttribute('aria-busy')
    put(caption,copy[op].label)
    // What was typed stays. A taken name or a wrong password is one edit away.
    if(answer.error)return complain(answer.error,inside&&root.contains(document.activeElement)?blamed(answer.error):undefined)
    secret.value=''
    show(false)
    known.set()
  }
  show(false)
  open(known.get()?'login':'join')
  return {open,count(people){
    count.hidden=people===null
    if(people!==null)count.replaceChildren(...(people?['지금 ',make('b','',String(people)),'명이 접속해 있습니다.']:['지금은 접속한 사람이 없습니다.']))
  }}
}

// ---- The card of one person

function ago(time){
  const minutes=Math.floor((Date.now()-time)/60000)
  if(minutes<1)return '방금'
  if(minutes<60)return minutes+'분 전'
  if(minutes<1440)return Math.floor(minutes/60)+'시간 전'
  if(minutes<43200)return Math.floor(minutes/1440)+'일 전'
  return new Date(time).toLocaleDateString('ko')
}
function createCard(dialog,{portrait,find,obstacle,ask,leave}){
  const face=createFace(portrait),state=createState(),name=make('h2'),style=make('span')
  const wins=make('dd'),losses=make('dd'),rate=make('dd')
  const recent=make('ol'),remark=make('p','remark'),reason=make('p','reason')
  const totals=make('dl','',...[['승',wins],['패',losses],['승률',rate]].map(([term,value])=>make('div','',make('dt','',term),value)))
  const challenge=button('accent',()=>{if(!obstacle(id)){ask(id);close()}},icon(Swords),'대전 신청')
  const exit=button('exit',()=>leave(),icon(LogOut),'로그아웃')
  const cross=button('cross close',close,icon(X))
  cross.title='닫기 (Esc)'
  cross.setAttribute('aria-label','닫기')
  reason.id='profileReason'
  challenge.setAttribute('aria-describedby',reason.id)
  dialog.append(make('section','sheet',cross,
    make('div','person',face.node,make('div','',name,make('p','',style,state.node))),totals,
    make('div','recent',make('h3','','최근 대전'),recent,remark),
    make('div','act',challenge,reason,exit)))
  let id=0,person=null,outside=false

  function match({ended,won,ending,fighter,rounds,opponent}){
    const mine=createFace(portrait),theirs=createFace(portrait)
    mine.show(fighter)
    theirs.show(opponent.fighter)
    const result=make('em',won?'won':'',won?'승':'패')
    return make('li','',result,make('span','pair',mine.node,theirs.node),
      make('span','foe',make('b','',opponent.name),make('small','',roster[fighter-1].name+' vs '+roster[opponent.fighter-1].name)),
      make('span','score',ending==='left'?'기권 ':'',make('b','',rounds.join('–')),make('small','',ago(ended))))
  }
  function draw(){
    if(!dialog.open)return
    const now=find(id)
    // Someone who has just gone keeps the last known name and record.
    if(now)person={...person,...now}
    const {mine,wins:won,losses:lost}=person
    if(person.fighter)face.show(person.fighter)
    put(name,person.name)
    put(style,person.fighter?roster[person.fighter-1].name:'')
    state.show(now?.state||'offline',labels[now?.state]||'접속하지 않음')
    put(wins,String(won))
    put(losses,String(lost))
    put(rate,won+lost?Math.round(won/(won+lost)*100)+'%':'–')
    const trouble=mine?'':obstacle(id)
    challenge.hidden=!!mine
    exit.hidden=!mine
    challenge.disabled=!!trouble
    put(reason,trouble)
    reason.hidden=!trouble
  }
  async function open(next){
    person=find(next)
    if(!person)return
    id=next
    recent.replaceChildren()
    put(remark,'')
    // show() instead of showModal(): a modal dialog would make the challenge
    // banner unreachable. inert keeps everything else out of reach.
    if(!dialog.open)dialog.show()
    document.querySelector('main').inert=document.querySelector('header').inert=true
    draw()
    const answer=await account('profile',{id:next})
    if(id!==next||!dialog.open)return
    if(answer.error)return put(remark,answer.error)
    recent.replaceChildren(...answer.recent.map(match))
    put(remark,answer.recent.length?'':'아직 대전 기록이 없습니다.')
  }
  function close(){
    document.querySelector('main').inert=document.querySelector('header').inert=false
    if(dialog.open)dialog.close()
  }
  once(dialog)
  dialog.onpointerdown=e=>{outside=e.target===dialog}
  dialog.onclick=e=>{if(outside&&e.target===dialog)close()}
  dialog.addEventListener('close',close)
  // Before the game sees it: there Esc leaves the guide or pauses a match.
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||!dialog.open)return
    e.preventDefault()
    e.stopPropagation()
    close()
  },true)
  return {open,close,draw}
}

// ---- Challenges and short messages, above everything else

function createBanner(root,{portrait,answer}){
  const face=createFace(portrait),name=make('b'),detail=make('small'),fuse=make('i','fuse')
  // One press is enough. The second half of a double click would arrive at a
  // challenge that is over, or answer the next one that already stands there.
  const reply=yes=>e=>{
    if(box.hidden||e.timeStamp-answered<600||!answer(from,yes))return
    answered=e.timeStamp
    box.hidden=true
    settle()
  }
  const refuse=button('',reply(false),'거절'),accept=button('accent',reply(true),'수락')
  const box=make('div','challenge',face.node,make('div','about',make('em','','대전 신청'),name,detail),
    make('div','answers',refuse,accept),fuse)
  const notice=make('p','notice'),spoken=createVoice()
  let from=0,ends=0,answered=-Infinity,burning=null,hiding
  root.setAttribute('role','group')
  root.setAttribute('aria-label','알림')
  box.setAttribute('role','group')
  root.append(box,notice)
  box.hidden=notice.hidden=true
  // Space and letters are game keys. A pressed button must not keep them.
  root.onmousedown=e=>e.preventDefault()
  function settle(){
    root.hidden=box.hidden&&notice.hidden
    // The same words a second time are only read out if they were gone.
    if(root.hidden)put(spoken,'')
  }
  // A message on a page in the background waits until somebody can read it.
  function fade(){
    clearTimeout(hiding)
    hiding=setTimeout(()=>{
      if(document.hidden)return
      notice.hidden=true
      settle()
    },5000)
  }
  document.addEventListener('visibilitychange',fade)

  return {
    challenge(invite){
      const now=performance.now()
      if(!invite){
        from=0
        box.hidden=true
        return settle()
      }
      const {left}=invite,person=invite.from,fresh=from!==person.id||Math.abs(now+left-ends)>1500
      // Who waits for an answer may still change to another fighter.
      face.show(person.fighter)
      put(name,person.name)
      put(detail,roster[person.fighter-1].name+' · '+record(person))
      if(!fresh)return
      from=person.id
      ends=now+left
      box.setAttribute('aria-label',person.name+'님의 대전 신청')
      box.hidden=false
      settle()
      burning?.cancel()
      burning=fuse.animate([{transform:'scaleX(1)'},{transform:'scaleX(0)'}],{duration:left,fill:'forwards'})
      put(spoken,person.name+'님이 대전을 신청했습니다. '+detail.textContent)
      return true
    },
    say(text){
      put(notice,text)
      put(spoken,text)
      notice.hidden=false
      settle()
      fade()
    }
  }
}

// ---- All of it together

export function createLobby({portrait,cue,fighter,ready,onMatch,onUpdate}){
  const title=document.title,begun=new Set()
  // link: wait (first contact), live, late (just lost, still shown as it was),
  // down, full, replaced, version.
  let user=null,asked=false,link='wait',picture=null,shown=false,solo=false
  let since=0,askedAt=0,askEnds=0,said='',told='',heard='',met=false,patience,picking=0
  let wish='',wishSent=0,wishEnds=0,carried=false,beat=Date.now(),woke=0,pressed=0

  const linked=()=>link==='live'||link==='late'
  const status=()=>user&&picture&&linked()?picture.state:'offline'
  const people={
    get user(){return user},
    // What the button was pressed for last counts until the server shows it, so
    // the next press takes just that back, also while there is no line.
    get state(){
      const now=status()
      return !wish||now==='playing'?now:wish==='start'?'waiting':'idle'
    },
    get waited(){return people.state==='waiting'?Math.max(0,(performance.now()-since)/1000):0},
    get asking(){
      const open=linked()&&picture?.ask
      return open?{name:open.to.name,left:Math.max(0,(askEnds-performance.now())/1000)}:null
    },
    show(on){shown=on;draw()},
    toggle,
    pick(){picking||=setTimeout(tellFighter,100)},
    solo(on){
      if(solo===on)return
      solo=on
      send('solo',{on})
    }
  }
  const channel=createChannel({hello:()=>({fighter:fighter()}),onSnapshot,onLink})
  const list=createList($('people'),{portrait,open:id=>card.open(id),
    ways:{replaced:['이 창에서 접속',connect],version:['새로고침',reload]}})
  const entry=createEntry($('entry'),{async submit(op,data){
    const answer=await account(op,data)
    if(answer.user)signIn(answer.user)
    return answer
  }})
  const banner=createBanner($('invite'),{portrait,answer:(from,yes)=>tell('answer',{from,yes})})
  const card=createCard($('profile'),{portrait,obstacle,
    find(id){
      const person=picture?.people.find(p=>p.id===id)
      return id===user?.id?{...user,fighter:fighter(),state:status(),...person,mine:true}:person
    },
    ask(to){
      ready(()=>{
        askedAt=performance.now()
        tell('ask',{to})
      })
    },
    // The line goes first. Otherwise it reports the end of the sign-in as news.
    async leave(){
      channel.close()
      const answer=await account('logout')
      if(!answer.error)return signOut()
      connect()
      banner.say(answer.error)
    }
  })
  const badge={face:createFace(portrait),name:make('b'),score:make('small')},voice=createVoice()
  $('account').append(badge.face.node,badge.name,badge.score)
  $('account').title='내 전적'
  $('account').onclick=()=>card.open(user.id)
  once($('start'))

  // A held arrow key runs through the fighters faster than the server listens.
  // Only the last one counts, and whatever else is said takes it along.
  function tellFighter(){
    clearTimeout(picking)
    picking=0
    channel.send('pick',{fighter:fighter()})
  }
  function send(op,msg){
    if(picking)tellFighter()
    return channel.send(op,msg)
  }
  function tell(op,msg){
    const sent=send(op,msg)
    if(!sent)banner.say('연결이 잠시 끊겼습니다. 다시 눌러 주세요.')
    return sent
  }
  const elsewhere=()=>status()==='playing'&&!picture.match
  // Why this person cannot be challenged now, or '' when nothing is in the way.
  function obstacle(id){
    const person=picture?.people.find(p=>p.id===id),open=people.asking
    if(link==='replaced')return '다른 창에서 접속해 있습니다.'
    if(!linked())return '서버에 다시 접속하는 중입니다.'
    if(!person)return '지금은 접속해 있지 않습니다.'
    if(status()==='playing')return '대전이 끝난 뒤에 신청할 수 있습니다.'
    if(open)return open.name+'님의 응답을 기다리는 중입니다.'
    if(person.state==='playing')return '대전 중에는 신청할 수 없습니다.'
    return ''
  }
  // A search that a broken line interrupted goes on afterwards, and pressing
  // the button without a line counts as soon as there is one. For a minute:
  // nobody expects a match from a page that was asleep all night.
  function hope(next,over=false){
    wish=next
    carried=over
    wishSent=Date.now()
    wishEnds=wishSent+60000
  }
  // No timer runs while a device sleeps, and a hidden page still gets one a
  // minute. The break of the line is noticed before that or after it, and a
  // search from before the nap ends either way. One from after it goes on.
  function pulse(){
    const now=Date.now()
    if(now-beat>90000)woke=now
    beat=now
    if(carried&&pressed<woke)wishEnds=0
  }
  function expire(){
    pulse()
    if(!wish||Date.now()<wishEnds)return
    const search=wish==='start'
    wish=''
    refresh()
    if(search)banner.say('연결이 오래 끊겨 상대 찾기를 멈췄습니다.')
  }
  function toggle(){
    if(link==='version')return reload()
    // On a phone this button lies below the one that sent the challenge, and a
    // double tap hits both.
    if(people.asking)return performance.now()-askedAt>600&&send('unask')
    if(channel.live&&elsewhere())return banner.say('다른 창에서 대전 중입니다.')
    const next=people.state==='waiting'?'stop':'start'
    if(next==='start')since=performance.now()
    // A line that breaks before the answer keeps the wish.
    pulse()
    pressed=Date.now()
    hope(next)
    // Also right after a match, while the room is still closing. The server
    // remembers it for that moment.
    if(channel.live)send(next)
    else if(link==='replaced')connect()
    else channel.retry()
    refresh()
  }
  function reload(){
    location.reload()
  }
  function connect(){
    link='wait'
    channel.open()
    refresh()
  }
  function signIn(me){
    user=me
    picture=null
    connect()
  }
  function signOut(message){
    user=picture=null
    wish=''
    channel.close()
    card.close()
    banner.challenge(null)
    entry.open('login',message)
    // The number is from before the sign-in.
    entry.count(null)
    refresh()
    countUp()
  }
  function onLink(reason){
    // Refused right after signing in: the cookie never came back.
    if(reason==='login')return signOut(picture?'로그아웃되었습니다. 다시 로그인해 주세요.':
      '브라우저가 쿠키를 막고 있어 로그인할 수 없습니다. 쿠키를 허용해 주세요.')
    if(reason!=='down')link=reason
    else if(link==='live'){
      // Most drops last a moment. Do not tear the screen down for them.
      if(picture.state==='waiting'&&wish!=='stop')hope('start',true)
      link='late'
      clearTimeout(patience)
      patience=setTimeout(()=>{
        if(link!=='late')return
        link='down'
        banner.challenge(null)
        refresh()
      },1500)
    }
    else if(link!=='late')link='down'
    // Here the search is over: another page goes on with it, or this one has to
    // be loaded again.
    if(link==='replaced'||link==='version')wish=''
    if(!linked())banner.challenge(null)
    refresh()
  }
  function onSnapshot(data,first){
    const now=performance.now()
    link='live'
    picture=data
    user=data.me
    // Uneven delivery must not make the clock jump back and forth.
    if(Math.abs(now-data.waited-since)>700)since=now-data.waited
    if(data.ask)askEnds=now+data.ask.left
    if(first){
      // An answer that got lost with the old line can be given again.
      banner.challenge(null)
      send('solo',{on:solo})
      if(data.fighter!==fighter())tellFighter()
      expire()
      if(wish==='start'&&(data.state==='idle'||data.state==='solo'))send('start')
      if(wish==='stop'&&data.state==='waiting')send('stop')
    }
    if(data.state==='playing'||(data.state==='waiting')===(wish==='start'))wish=''
    if(banner.challenge(data.invite))cue('start')
    const news=data.notice?data.notice.id+data.notice.text:said
    if(news!==said){
      said=news
      banner.say(data.notice.text)
    }
    const {match}=data
    if(match&&!begun.has(match.token)){
      begun.add(match.token)
      met=document.hidden
      card.close()
      onMatch({...match,ws:channel.ws})
    }
    refresh()
  }

  // What is wrong with the line, or nothing.
  function trouble(){
    const text={wait:'접속하는 중입니다.',
      down:picture?'연결이 끊겼습니다. 다시 접속하는 중입니다.':'서버에 연결할 수 없습니다. 다시 시도하는 중입니다.',
      full:'접속자가 가득 찼습니다. 자리가 나면 자동으로 접속합니다.',
      replaced:'다른 창에서 접속해 이 창의 연결을 끊었습니다.',
      version:'새 버전이 나왔습니다. 새로고침하면 바로 접속합니다.'}[link]||''
    return text&&wish==='start'?text+' 접속하면 이어서 상대를 찾습니다.':text
  }
  function draw(){
    const inside=shown&&(user||!asked)
    $('people').hidden=!inside
    $('entry').hidden=!shown||!!inside
    // A hidden list costs nothing during a match. It is drawn when it returns.
    if(!inside||$('people').closest('[hidden]'))return
    const others=linked()&&picture?picture.people:null
    list.draw({people:others,me:user?.id,link,message:trouble()||(elsewhere()?'다른 창에서 대전 중입니다.':
      others.length<2?'아직 다른 접속자가 없습니다. 대전 시작을 눌러 두면 연습하는 동안에도 계속 상대를 찾습니다.':'')})
  }
  // The list and the button show these changes, but a screen reader keeps quiet
  // about a place where the focus is not.
  function announce(){
    if(link==='wait')return
    const state=status(),searching='상대를 찾는 중입니다.'
    const next=!user&&asked||state==='playing'?'':trouble()||(people.state==='waiting'?searching:'')
    if(next===heard)return
    put(voice,next||(!user?'':heard!==searching?'다시 접속했습니다.':state==='playing'?'상대를 찾았습니다.':'상대 찾기를 멈췄습니다.'))
    heard=next
  }
  function drawAccount(){
    $('account').hidden=!user
    if(!user)return
    badge.face.show(fighter())
    put(badge.name,user.name)
    put(badge.score,record(user))
    $('account').setAttribute('aria-label',user.name+', '+record(user)+', 내 전적 보기')
  }
  function drawTitle(){
    if(!document.hidden)met=false
    const invite=linked()&&picture?.invite
    const next=!document.hidden?title:met?'상대를 찾았습니다 · 도스박물관 파이터즈':invite?invite.from.name+'님의 대전 신청 · 도스박물관 파이터즈':title
    if(document.title!==next)document.title=next
  }
  function report(){
    const {state,waited,asking}=people
    const key=JSON.stringify([user,state,Math.floor(waited),asking&&[asking.name,Math.ceil(asking.left)]])
    if(key===told)return
    told=key
    onUpdate()
  }
  function refresh(){
    draw()
    drawAccount()
    drawTitle()
    card.draw()
    announce()
    report()
  }
  async function countUp(){
    if(!document.hidden&&!$('entry').closest('[hidden]'))entry.count(await countPeople())
  }
  async function greet(delay=1000){
    const answer=await account('me')
    if(answer.offline){
      link='down'
      refresh()
      return setTimeout(greet,delay,Math.min(8000,delay*2))
    }
    asked=true
    if(answer.user)signIn(answer.user)
    else refresh()
    countUp()
  }
  document.addEventListener('visibilitychange',()=>{drawTitle();countUp()})
  setInterval(()=>{
    expire()
    // A request can fail while a socket takes over. Then nobody has heard it.
    if(wish&&channel.live&&Date.now()-wishSent>3000){
      wishSent=Date.now()
      send(wish)
    }
    report()
  },250)
  setInterval(countUp,10000)
  entry.count(null)
  greet()
  return people
}
