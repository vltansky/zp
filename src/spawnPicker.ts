import {icon} from './controlIcons.ts'
import {placeName,tr} from './i18n.ts'
import type {SpawnChoice} from './spawnChoice.ts'
import type {Place,Point} from './types.ts'

type Choice=SpawnChoice|{kind:'home'}
type Options={
  places:readonly Place[]
  initial:Choice
  hasHome:boolean
  search:()=>void
  map:()=>void
}

// Keep the selection local to the car sheet. Only the caller commits it on departure.
export function spawnPicker(root:HTMLElement,options:Options){
  root.classList.add('spawnPicker')
  root.innerHTML=`
    <button type="button" data-spawn-toggle aria-expanded="false" aria-controls="spawnOptions">
      <span>${tr('Почати з')}</span><b></b>${icon('back')}
    </button>
    <div id="spawnOptions" role="group" aria-label="${tr('Почати з')}" hidden></div>
    <label hidden><input type="checkbox" data-spawn-home>${tr('Зберегти як мій дім')}</label>`
  const toggle=root.querySelector('button')!
  const list=root.querySelector<HTMLElement>('#spawnOptions')!
  const title=toggle.querySelector('b')!
  const save=root.querySelector('input')!
  const homeLabel=root.querySelector('label')!
  const buttons=new Map<string,HTMLButtonElement>()
  let choice=options.initial

  function expand(open:boolean){
    list.hidden=!open
    toggle.setAttribute('aria-expanded',String(open))
    if(!open)toggle.focus({preventScroll:true})
    root.scrollIntoView({block:open?'start':'nearest'})
  }
  function select(next:Choice,label?:string){
    choice=next
    const key=next.kind==='place'?next.id:next.kind
    for(const [id,b] of buttons)b.setAttribute('aria-pressed',String(id===key))
    title.textContent=label||buttons.get(key)?.textContent||tr('Точка на мапі')
    homeLabel.hidden=next.kind!=='point'
    save.checked=false
  }
  function button(id:string,label:string,run:()=>void,pic?:string){
    const b=document.createElement('button')
    b.type='button'
    b.dataset.spawn=id
    if(pic)b.innerHTML=icon(pic)
    b.append(label)
    b.onclick=run
    list.append(b)
    return b
  }
  function add(item:Choice,label:string){
    const id=item.kind==='place'?item.id:item.kind
    buttons.set(id,button(id,label,()=>{select(item);expand(false)}))
  }
  add({kind:'default'},tr('Проспект Соборний'))
  if(options.hasHome)add({kind:'home'},tr('Мій дім'))
  add({kind:'random'},tr('Випадкове місце'))
  for(const id of ['island','festival','damba','station']){
    const place=options.places.find(p=>p.id===id)
    if(place)add({kind:'place',id},placeName(place.name))
  }
  button('search',tr('Пошук адреси'),()=>{expand(false);options.search()},'search')
  button('map',tr('На мапі'),()=>{expand(false);options.map()},'map')
  toggle.onclick=()=>expand(!!list.hidden)
  root.onkeydown=e=>{
    if(e.key==='Escape'&&!list.hidden){
      e.preventDefault()
      e.stopPropagation()
      expand(false)
    }
  }
  select(choice)
  return {
    get choice(){return choice},
    get saveAsHome(){return choice.kind==='point'&&save.checked},
    point(p:Point,label:string){
      select({kind:'point',p},label)
      expand(false)
    },
  }
}
