import {tr} from './i18n.ts'
import {ilyushin} from './labourParkMemory.ts'
import {panelCentre} from './labourRecreationPlan.ts'
import {balkaCentre} from './labourParkPlan.ts'
import type {Controls} from './control.ts'
import {spot,type Spot} from './changeRequests.ts'
import type {Point} from './types.ts'

type Mode='voice'|'text'
export type MemoryMark={place:Spot,mode:Mode,frame:()=>HTMLCanvasElement}

// The same centre is used for the map cursor, the exported image and the request.
// Copy only the map canvas, never the dialog controls or multiplayer name tags.
function markedMap(map:HTMLCanvasElement){
  const image=document.createElement('canvas')
  image.width=map.width;image.height=map.height
  const g=image.getContext('2d')!
  g.drawImage(map,0,0)
  g.translate(image.width/2,image.height/2)
  const unit=Math.min(image.width,image.height)/400
  g.scale(unit,unit)
  g.lineWidth=3;g.strokeStyle='white';g.fillStyle='#cb4026'
  g.beginPath();g.arc(0,0,10,0,2*Math.PI);g.fill();g.stroke()
  g.fillStyle='white';g.beginPath();g.arc(0,0,2,0,2*Math.PI);g.fill()
  return image
}

export function mapMemory(ui:Controls,open:(mark:MemoryMark)=>void,mic:string){
  const {atlas,player}=ui
  const places=document.querySelector<HTMLDialogElement>('#places')!
  const side=atlas.map.parentElement!
  const root=document.createElement('div')
  root.id='memoryTools'
  root.innerHTML=`<style>${memoryStyle}</style><button id="mapMemory">${mic} ${tr('Додати спогад')}</button>
    <div class="memoryPicker" hidden>
      <button id="memoryBack">${tr('‹ До мапи')}</button>
      <span class="memoryPin" aria-hidden="true"></span>
      <div class="memoryBar">
        <div class="memoryJumps"></div>
        <strong id="memoryHint" role="status">${tr('Торкніться місця на мапі')}</strong>
        <div><button id="memoryText">${tr('Текст')}</button><button id="memoryVoice">${mic} ${tr('Записати голос')}</button></div>
        <small>${tr('Після надсилання спогад буде публічним на GitHub')}</small>
      </div>
    </div>`
  side.append(root)
  const el=(id:string)=>root.querySelector<HTMLButtonElement>('#'+id)!
  const start=el('mapMemory'),picker=root.querySelector<HTMLElement>('.memoryPicker')!
  const hint=root.querySelector<HTMLElement>('#memoryHint')!
  let previous:{cx:number,cz:number,zoom:number,satellite:boolean}|undefined
  function move([x,z]:Point){
    atlas.cx=x;atlas.cz=z;atlas.render()
    hint.textContent=tr('Перетягніть мапу, щоб уточнити місце')
  }
  // Shortcuts use the game's landmarks. A tap or drag can correct their estimated positions.
  const jumps=root.querySelector<HTMLElement>('.memoryJumps')!
  function nearby(){
    jumps.replaceChildren()
    const dk=atlas.city.places.find(place=>place.id==='dk')
    if(!dk||Math.abs(atlas.cx-balkaCentre[0])>230||atlas.cz<dk.p[1]-120||atlas.cz>ilyushin.p[1]+120)return
    const stops:[string,Point][]=[[tr('ДК'),dk.p],[tr('Фонтан'),balkaCentre],[tr('Кличко'),panelCentre],[tr('Іл-18'),ilyushin.p]]
    for(const [name,p] of stops){
      const button=document.createElement('button')
      button.textContent=name
      button.onclick=()=>{atlas.zoom=3;move(p)}
      jumps.append(button)
    }
  }
  function enter(){
    if(previous||!places.open)return
    const {cx,cz,zoom,satellite}=atlas
    previous={cx,cz,zoom,satellite}
    start.hidden=true;picker.hidden=false
    places.classList.add('memory')
    ui.memoryTap=move
    atlas.refreshSize(false)
    // An overview has no usable metre scale. Preserve a deliberate close-up.
    if(zoom<.4){atlas.cx=player.x;atlas.cz=player.z;atlas.zoom=2}
    nearby()
    hint.textContent=tr('Торкніться місця на мапі')
    atlas.render()
    el('memoryBack').focus({preventScroll:true})
  }
  function leave(){
    if(!previous)return
    ui.memoryTap=undefined
    Object.assign(atlas,previous);previous=undefined
    document.getElementById('layer')!.textContent=atlas.satellite?tr('Вулиці'):tr('Супутник')
    places.classList.remove('memory')
    start.hidden=false;picker.hidden=true
    if(places.open){atlas.refreshSize(false);atlas.render();start.focus({preventScroll:true})}
  }
  function note(mode:Mode){
    const {cx:x,cz:z,city}=atlas
    const [l,t,r,b]=city.bounds
    if(x<l||x>r||z<t||z>b){hint.textContent=tr('Виберіть точку в межах міста');return}
    const street=player.world.street(x,z,true,true).edge?.r.name
    const place=spot({x,z,yaw:0,drive:player.drive},undefined,street,tr('Позначка на мапі'))
    open({place,mode,frame:()=>markedMap(atlas.map)})
  }
  start.onclick=enter
  el('memoryBack').onclick=leave
  el('memoryText').onclick=()=>note('text')
  el('memoryVoice').onclick=()=>note('voice')
  places.addEventListener('close',leave)
  // Wait for the normal arrival to release its loading overlay. A shared link
  // opens only the map. Microphone access always requires a separate gesture.
  if(new URL(location.href).searchParams.get('memory')==='1'){
    const ready=()=>{
      if(document.getElementById('loading'))return
      observer.disconnect()
      if(!document.querySelector('dialog[open]')){
        document.getElementById('radar')!.click()
        enter()
      }
    }
    const observer=new MutationObserver(ready)
    observer.observe(document.body,{childList:true,subtree:true})
    ready()
  }
}

const memoryStyle=`
#mapMemory,#memoryBack,.memoryBar{position:absolute;z-index:2;background:var(--bg);border:1px solid var(--line);border-radius:12px;box-shadow:0 3px 12px #0004}
#mapMemory,#memoryBack{top:12px;left:12px;padding:0 14px;font-size:.93rem;font-weight:600}
#mapMemory svg{color:var(--accent)}
#places.memory[open]{grid-template-columns:1fr;grid-template-rows:100%}
#places.memory aside,#places.memory .map-people{display:none}
#places.memory #zoom{left:auto;right:12px;top:12px;bottom:auto}
.memoryPin,.memoryPin:after{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);pointer-events:none;border-radius:50%}
.memoryPin{width:24px;height:24px;background:#cb4026;border:3px solid white;box-shadow:0 1px 6px #0009}
.memoryPin:after{content:"";width:5px;height:5px;background:white}
.memoryBar{bottom:max(14px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:min(360px,calc(100% - 24px));padding:12px}
.memoryBar strong{display:block;font-size:.94rem;text-align:center;margin-bottom:10px}
.memoryBar div{display:flex;gap:8px}
.memoryBar button{border-radius:8px;padding:0 12px;font-weight:600}
#memoryVoice{background:var(--accent);color:var(--bg);flex:1}
#memoryText{background:oklch(.30 .008 265);flex:.4}
@media(max-width:390px){#places.memory #zoom button{width:36px}#places.memory #zoom #layer{width:auto;padding:0 8px}#memoryBack{padding:0 8px}}
@media(max-width:355px){#places.memory #fit{display:none}.memoryJumps button{padding:0 4px}}
@media(max-height:440px){.memoryBar{display:flex;width:auto;align-items:center;white-space:nowrap;gap:12px;padding:6px 10px;bottom:6px}.memoryBar strong{margin:0;font-size:.85rem}}

.memoryBar small{display:block;text-align:center;margin-top:8px;color:var(--muted)}
.memoryBar .memoryJumps:not(:empty){margin-bottom:10px;justify-content:center;gap:4px}
.memoryJumps button{font-size:.84rem;padding:0 7px;background:#ffffff12}
@media(max-height:440px){.memoryBar{display:grid;grid-template-columns:auto auto;gap:4px 10px}.memoryBar strong{display:none}.memoryBar small{grid-column:1/-1;margin:0}.memoryBar .memoryJumps:not(:empty){margin:0}.memoryBar .memoryJumps:empty{display:none}}
@media(max-height:440px) and (max-width:660px){.memoryBar{display:block}.memoryBar .memoryJumps{display:none}}
`
