import {placeName,tr} from './i18n.ts'
import {AddressIndex,formatDistance,type AddressData,type Category,type Hit} from './addressSearch.ts'
import {arrivalSpot,clear,type Spot} from './arrivalSpot.ts'
export {matchTravel as travelToMatch} from './matchday/travel.ts'
import {outsideStreets,type OutsideRow} from './outsideStreets.ts'
import {icon} from './controlIcons.ts'
import type {Player} from './motion.ts'
import type {Place,Point} from './types.ts'

const badges:Record<Category,string>={address:tr('Адреса'),street:tr('Вулиця'),crossing:tr('Перехрестя'),landmark:tr('Місце')}
const examples=[tr('Соборний 152'),tr('пр. Леніна 166'),tr('Маяковського 11'),tr('Сталеварів 15'),tr('пл. Фестивальна'),tr('Соборний / Сталеварів')]

// Arrive at a search result. The static survey picks a first spot so the
// right cells stream in; the spot is then checked again against parked
// cars, street furniture and landmarks. A driver keeps the car, stopped,
// in the lane nearest the target. Returns the final spot, if any.
export function travel(player:Player,jump:(p:Place)=>void,hit:Pick<Hit,'label'|'detail'|'target'>,driving=player.drive&&!player.trip):Spot|undefined{
  const world=player.world
  const first=arrivalSpot(world,hit.target,driving)
  if(!first)return undefined
  const place=(s:Spot):Place=>({id:'address',name:hit.label,current:hit.detail,p:[s.x,s.z],target:hit.target,note:''})
  jump(place(first))
  const live=(x:number,z:number,d:boolean,yaw:number)=>clear(world,x,z,d,yaw)&&player.free(x,z,d,yaw)
  let spot=live(first.x,first.z,driving,first.yaw)?first:arrivalSpot(world,hit.target,driving,live)
  // No clear lane for the car: arrive on foot rather than inside traffic.
  if(!spot&&driving)spot=arrivalSpot(world,hit.target,false,live)
  if(!spot)return undefined
  if(Math.hypot(spot.x-first.x,spot.z-first.z)>30)jump(place(spot))
  // Player.place already cleared speed, slip and steering.
  player.x=spot.x;player.z=spot.z;player.yaw=spot.yaw;player.drive=spot.drive
  player.view=0;player.rear=false;player.pitch=spot.drive?-.035:.07
  player.y=world.ground(player.x,player.z)
  return spot
}

export function addressPanel(ui:HTMLElement,places:Place[],from:()=>Point,pick:(hit:Hit)=>void){
  ui.insertAdjacentHTML('beforeend',`<dialog id="search" aria-label="${tr('Пошук адреси')}">
    <div id="searchBar"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M10.5 17a6.5 6.5 0 1 1 0-13 6.5 6.5 0 0 1 0 13ZM15.5 15.5 21 21"/></svg>
    <input id="searchInput" type="search" role="combobox" aria-expanded="true" aria-controls="searchList" aria-autocomplete="list" autocomplete="off" spellcheck="false" enterkeyhint="go" placeholder="${tr('Адреса, вулиця, перехрестя або місце')}"><kbd>Esc</kbd><button class="close touch" aria-label="${tr('Закрити пошук')}">${icon('close')}</button></div>
    <ul id="searchList" role="listbox" aria-label="${tr('Результати')}"></ul>
    <p id="searchBeyond" role="status" hidden></p>
    <footer id="searchHint"><span><kbd>↑</kbd><kbd>↓</kbd> ${tr('вибір ·')} <kbd>Enter</kbd> ${tr('перейти')}</span><span>${tr('Назви 2015–2016 · укр · рос · lat')}</span></footer></dialog>`)
  const dialog=ui.querySelector<HTMLDialogElement>('#search')!
  const input=dialog.querySelector<HTMLInputElement>('#searchInput')!
  const list=dialog.querySelector<HTMLUListElement>('#searchList')!
  const beyond=dialog.querySelector<HTMLParagraphElement>('#searchBeyond')!
  let index:AddressIndex|undefined,outsideData:OutsideRow[]|undefined,loading:Promise<void>|undefined
  let hits:Hit[]=[],selected=0
  const loadIndex=()=>{
    if(index)return Promise.resolve()
    return loading??=Promise.all([
      import('../data/addresses.json'),
      import('../data/outsideStreets.json'),
    ]).then(([addresses,outside])=>{
      index=new AddressIndex(addresses.default as unknown as AddressData,places)
      outsideData=outside.default as OutsideRow[]
    }).catch(error=>{
      loading=undefined
      throw error
    })
  }
  const option=(id:string,html:string,onclick:()=>void)=>{
    const li=document.createElement('li')
    li.id=id;li.setAttribute('role','option');li.innerHTML=html;li.onclick=onclick
    list.append(li)
    return li
  }
  const text=(s:string)=>{const span=document.createElement('span');span.textContent=s;return span.innerHTML}
  const mark=()=>{
    ;[...list.children].forEach((li,i)=>li.setAttribute('aria-selected',String(i===selected)))
    const li=list.children[selected]
    if(li){input.setAttribute('aria-activedescendant',li.id);li.scrollIntoView({block:'nearest'})}
    else input.removeAttribute('aria-activedescendant')
  }
  const render=()=>{
    const query=input.value.trim()
    list.replaceChildren()
    beyond.replaceChildren()
    beyond.hidden=true
    list.hidden=false
    selected=0
    if(!query){
      hits=[]
      list.dataset.state='examples'
      examples.forEach((q,i)=>option('searchOpt'+i,'<span class="badge">'+tr('Приклад')+'</span><span class="what"><b>'+text(q)+'</b></span>',()=>{input.value=q;render();input.focus()}))
      mark();return
    }
    if(!index){
      hits=[]
      list.dataset.state='loading'
      input.removeAttribute('aria-activedescendant')
      const li=document.createElement('li');li.className='none';li.textContent=tr('Завантаження адрес…')
      list.append(li)
      void loadIndex().then(()=>{
        if(dialog.open&&input.value.trim())render()
      },()=>{
        if(dialog.open&&input.value.trim()){
          list.replaceChildren()
          list.dataset.state='empty'
          const err=document.createElement('li');err.className='none';err.textContent=tr('Не вдалося завантажити базу адрес.')
          list.append(err)
        }
      })
      return
    }
    hits=index.search(query,from())
    // A street past the map edge that matches better than anything
    // reachable is named with its side, instead of a silent near-miss.
    const far=outsideStreets(outsideData!,query).filter(o=>!hits.length||o.score>hits[0].score)
    for(const o of far){
      const line=document.createElement('span')
      line.textContent=`${placeName(o.name)} ${tr('— за межею мапи,')} ${formatDistance(o.metres)} ${tr('на')} ${placeName(o.side)} ${tr('від краю')}`
      beyond.append(line)
    }
    beyond.hidden=!far.length
    list.dataset.state=hits.length?'hits':'empty'
    if(!hits.length&&far.length){list.hidden=true;return}
    if(!hits.length){
      const li=document.createElement('li');li.className='none';li.textContent=tr('Нічого не знайдено. Спробуйте іншу назву або номер будинку.')
      list.append(li);return
    }
    hits.forEach((h,i)=>{
      const li=option('searchOpt'+i,`<span class="badge ${h.category}">${badges[h.category]}</span>`+
        `<span class="what"><b>${text(h.label)}${h.approximate?' <i title="'+tr('Номер не нанесено на мапу')+'">≈</i>':''}</b><small>${text(h.detail)}</small></span>`+
        `<span class="far">${h.distance===undefined?'':formatDistance(h.distance)}</span>`,()=>pick(h))
      li.onpointermove=()=>{if(selected!==i){selected=i;mark()}}
    })
    mark()
  }
  input.oninput=render
  // Typing must never reach the game's shortcuts (M, C, B, Escape, WASD).
  dialog.addEventListener('keydown',e=>{
    e.stopPropagation()
    if(e.isComposing)return
    // A non-empty search field would spend the first Escape on clearing
    // itself; one press closes the panel.
    if(e.key==='Escape'){e.preventDefault();dialog.close();return}
    const n=list.children.length
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault()
      if(n&&(list.dataset.state==='examples'||list.dataset.state==='hits')){selected=(selected+(e.key==='ArrowDown'?1:n-1))%n;mark()}
    }else if(e.key==='Enter'){
      e.preventDefault()
      if(!e.repeat&&(list.dataset.state==='examples'||list.dataset.state==='hits'))(list.children[selected] as HTMLElement|undefined)?.click()
    }
  })
  dialog.querySelector<HTMLButtonElement>('.close')!.onclick=()=>dialog.close()
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
  return {dialog,opened(){void loadIndex().catch(()=>{});render();input.focus();input.select()}}
}
