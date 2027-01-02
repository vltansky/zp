import {closeMark,keyCap} from '../cardKeys.ts'
import {icon} from '../controlIcons.ts'
import {tr} from '../i18n.ts'
import {telemetry} from '../telemetry.ts'
import {coming,evening,notice,sayComing,signUp,startTime} from './evening.ts'

/** The sign-up for five-a-side, src/modes/lobby.ts. */
export type Pitch={readonly joined:boolean;readonly playing:boolean;offer():{use():void}|undefined}
const clock=(ms:number)=>{const s=Math.ceil(Math.max(0,ms)/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
/** The card stays this long when it comes, and comes again for the last minutes. */
const first=40_000,last=120_000
/** Nobody is signed up later than this after the start. */
const late=5*60_000

// Ten minutes before the big match the city calls everybody who is online. Saying
// yes brings the player to the pitch when it starts; until then they go on driving.
export function eveningCard(touch:boolean,pitch:()=>Pitch|undefined){
  const card=document.createElement('div')
  card.id='eveningCard';card.className='newsCard';card.hidden=true
  card.innerHTML=icon('star')+'<span><small></small><b></b></span><button type="button" class="go">'+keyCap('KeyB',touch)+tr('Прийду')+'</button><button type="button" class="x">'+closeMark(touch)+'</button>'
  document.getElementById('news')!.prepend(card)
  const part=(s:string)=>card.querySelector<HTMLElement>(s)!,[note,title,go,x]=['small','b','.go','.x'].map(part)
  let refused=0,began=0,shown=0,asked=0,said=false
  const quiet=()=>!document.querySelector('#loading,#driveStart,dialog[open],body:is(.learning,.photograph,.clean)')
  go.onclick=()=>{
    telemetry?.used('evening','going')
    sayComing(evening().day);began=Date.now();tick()
  }
  x.onclick=()=>{
    const {day}=evening()
    telemetry?.used('evening',coming(day)?'not-going':'close')
    sayComing(undefined);refused=day;tick()
  }
  function tick(){
    const now=Date.now(),{day,start,left}=evening(now),lobby=pitch()
    if(!lobby){card.hidden=true;return}
    const open=!!lobby.offer()&&!lobby.joined&&!lobby.playing&&quiet()&&refused!==day&&left<=notice&&left>-late
    if(!open){card.hidden=true;return}
    const mine=coming(day)
    if(mine&&left<=signUp){
      card.hidden=true
      // A task first comes to its end.
      if(document.hidden||now-asked<20_000||document.body.classList.contains('gaming'))return
      asked=now
      if(!said){said=true;telemetry?.used('evening','sign-up')}
      lobby.offer()?.use()
      return
    }
    // After the start the card of the match itself speaks.
    if(left<=0){card.hidden=true;return}
    if(shown!==day){shown=day;began=now;telemetry?.used('evening','card')}
    card.hidden=now-began>first&&left>last
    title.textContent=mine?tr('Ви йдете на матч · ')+clock(left):tr('Великий матч о ')+startTime(start)+' · '+clock(left)
    note.textContent=mine?tr('Перенесемо на поле самі. Поки їздіть далі.'):tr('5 на 5 · переможцям 300 грн, усім 150')
    go.hidden=mine
    x.title=x.ariaLabel=mine?tr('Не піду'):tr('Закрити')
  }
  tick()
  setInterval(tick,1000)
}
