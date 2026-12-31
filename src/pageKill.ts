// A phone short of memory closes the page without a word: no error, no
// pagehide, and Safari simply loads it again. So a visible page keeps a mark
// and takes it away whenever it is hidden or left. A mark found at the next
// start means that the page died in the player's hands.
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>
type Mark={tab:string,at:number,since:number,stage:'loading'|'play'}
// sure: the same tab came back within minutes. An in-app browser may close
// without pagehide, and a phone may run out of battery. Those are only reported.
export type Kill={stage:Mark['stage'],seconds:number,sure:boolean}

const markKey='zp-page-open',killsKey='zp-page-kills',tabKey='zp-tab'
const beat=5000,soon=600000,week=7*864e5

function read(local:Store):Mark|undefined{
  try{
    const m=JSON.parse(local.getItem(markKey)??'null')
    if(typeof m?.tab==='string'&&Number.isFinite(m.at)&&Number.isFinite(m.since))return m
  }catch{/* Not our record. */}
}
function kills(local:Store,now:number):number[]{
  try{
    const list=JSON.parse(local.getItem(killsKey)??'[]')
    if(Array.isArray(list))return list.filter(t=>typeof t==='number'&&t<=now&&now-t<week)
  }catch{/* Not our record. */}
  return []
}

export function takeKill(local:Store,session:Store,now=Date.now()):Kill|undefined{
  const m=read(local)
  if(!m)return
  const same=m.tab===session.getItem(tabKey),age=now-m.at
  // Two windows side by side: the other one is alive and still writes its mark.
  if(!same&&age>=0&&age<beat*2)return
  local.removeItem(markKey)
  const sure=same&&age>=0&&age<soon
  if(sure)local.setItem(killsKey,JSON.stringify([...kills(local,now),now].slice(-3)))
  return {stage:m.stage==='play'?'play':'loading',seconds:Math.max(0,Math.round((m.at-m.since)/1000)),sure}
}
// One accident earns one lighter start. After two in a week the phone is too
// small for the full picture, and it stays light until a week has passed.
export const killedOften=(local:Store,now=Date.now())=>kills(local,now).length>1

export function watchPage(page:EventTarget&{hidden:boolean},win:EventTarget,local:Store,session:Store,stage:()=>Mark['stage'],
  every:(run:()=>void,ms:number)=>unknown=setInterval,clock=Date.now){
  let tab=session.getItem(tabKey)
  if(!tab)session.setItem(tabKey,tab=Math.random().toString(36).slice(2))
  const since=clock()
  let open=false
  // Storage can fill up or close later. The game must not notice.
  const quietly=(run:()=>void)=>()=>{try{run()}catch{/* No mark, no recovery. */}}
  const mark=quietly(()=>{
    if(!page.hidden&&open)local.setItem(markKey,JSON.stringify({tab,at:clock(),since,stage:stage()}))
  })
  const show=()=>{open=!page.hidden;mark()}
  const leave=quietly(()=>{
    open=false
    if(read(local)?.tab===tab)local.removeItem(markKey)
  })
  page.addEventListener('visibilitychange',()=>page.hidden?leave():show())
  win.addEventListener('pagehide',leave)
  win.addEventListener('pageshow',show)
  show()
  every(mark,beat)
}
