import {inFullscreen} from './fullscreen.ts'
import {touchMode} from './joystick.ts'

// Phones play best on their side. A portrait start asks for the turn once per
// session, and a tap turns the screen itself where the browser allows it.
type Orientation={lock?:(to:'landscape')=>Promise<void>}
type Page={fullscreenElement?:Element|null;documentElement:{requestFullscreen?:(options?:FullscreenOptions)=>Promise<void>}}

// ?rotate=1 and ?rotate=0 override the rest. Captures with ?qa stay clean.
export function offersLandscape(search:string,touch:boolean,upright:boolean){
  const params=new URLSearchParams(search),forced=params.get('rotate')
  if(forced==='1'||forced==='0')return forced==='1'
  return touch&&!upright&&!params.has('qa')
}

const key='zp-upright'
let upright=false
function staysUpright(){
  try{return upright||sessionStorage.getItem(key)==='1'}catch{return upright}
}
function stayUpright(){
  upright=true
  try{sessionStorage.setItem(key,'1')}catch{/* The choice lasts until the page closes. */}
}

// Only a fullscreen page may lock its orientation. iOS has no lock at all,
// and desktop Chrome rejects it, so every failure leaves the game as it was.
export async function lockLandscape(orientation:Orientation|undefined=screen.orientation as Orientation|undefined,keep=staysUpright()){
  if(keep)return
  try{await orientation?.lock?.('landscape')}catch{/* The player can still turn the phone. */}
}

export async function enterLandscape(page:Page=document,orientation:Orientation|undefined=screen.orientation as Orientation|undefined,keep=staysUpright()){
  // An iPad has fullscreen without the lock. Its button stays a choice.
  if(keep||typeof orientation?.lock!=='function')return
  try{
    if(!inFullscreen(page))await page.documentElement.requestFullscreen?.({navigationUI:'hide'})
  }catch{/* The gesture was too old or the frame forbids it. */}
  if(inFullscreen(page))await lockLandscape(orientation,keep)
}

const offered=()=>offersLandscape(location.search,
  touchMode(location.search,matchMedia('(pointer:coarse)').matches,navigator.maxTouchPoints,matchMedia('(hover:hover)').matches),staysUpright())

// Call from a click or a lifted finger. Touching down is not yet a gesture
// that may open fullscreen.
export function playLandscape(){
  if(offered())void enterLandscape()
}

// The tap that starts the city also fills the screen.
export function landscapeOnFirstTap(){
  window.addEventListener('pointerup',e=>{
    if(e.pointerType==='touch'&&!(e.target as Element|null)?.closest?.('#rotate'))playLandscape()
  },{capture:true,once:true})
}

// The stylesheet shows the prompt in portrait only, so turning the phone
// hides it at once and turning back shows it again until it is declined.
export function landscapePrompt(){
  if(!offered())return
  const device=Math.min(screen.width,screen.height)<600?'телефон':'планшет'
  const prompt=document.createElement('section')
  prompt.id='rotate'
  prompt.setAttribute('aria-labelledby','rotateTitle')
  prompt.innerHTML=`<svg aria-hidden="true" viewBox="0 0 120 120"><g class="phone"><rect x="40" y="22" width="40" height="76" rx="8"/><path d="M55 30h10"/></g><path class="turn" transform="matrix(-1 0 0 1 120 0)" d="M88 13a54 54 0 0 1 21 25m2-14-2 14-13-4M32 107a54 54 0 0 1-21-25m-2 14 2-14 13 4"/></svg>
    <h2 id="rotateTitle">Поверніть ${device} горизонтально</h2>
    <p>Так зручніше кермувати й видно більше дороги</p>
    <button>Грати вертикально</button>`
  prompt.onclick=()=>playLandscape()
  prompt.querySelector('button')!.onclick=e=>{
    e.stopPropagation()
    stayUpright()
    prompt.remove()
  }
  document.body.append(prompt)
}
