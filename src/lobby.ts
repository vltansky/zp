import {english,switchLanguage,tr} from './i18n.ts'
import {commitName,savedNick} from './playerProfile.ts'
import {colours,coloursKey,factory,readColours} from './palette.ts'
import {chosenCarKey,playerStore} from './playerSave.ts'
import {season} from './season.ts'
import type {Place,Point} from './types.ts'

// The start lobby: pick a place, then a car and its colour, while the city loads
// behind the pictures. Nothing here needs Three.js, so it answers at once.
type Pick={car:number;colour:number;nick:string}
export type Lobby={
  /** The start of this visit. Undefined keeps the usual one on the avenue. */
  place:Promise<Place|undefined>
  placed:boolean
  ready:Promise<Pick>
  /** Clears the lobby away. True when the flight over the avenue may follow. */
  leave:()=>boolean
}

type Panel={id:string;title:string;note:string;at?:[from:Point,towards:Point]}
// `at`: where the car stands and what it faces. The avenue keeps its own start.
const panels:readonly Panel[]=[
  {id:'april',title:tr('Соборний'),note:tr('Проспект біля 12 Квітня')},
  {id:'dam',title:tr('ДніпроГЕС'),note:tr('Просто на греблі'),at:[[-1453,-1917.6],[-1488.9,-1969.2]]},
  {id:'island',title:tr('Хортиця'),note:tr('Біля Запорозької Січі'),at:[[-2619.5,-796],[-2621,-816]]},
  {id:'bridge',title:tr('Мости'),note:tr('З міста на Хортицю'),at:[[-1610,339.5],[-1748.7,428.6]]}
]
const vaz=english?'VAZ-':'ВАЗ-'
// The seven cars of the garage in its order: what is kept, what is shown.
const cars:readonly (readonly [kept:string,shown:string])[]=[
  ['VAZ-2107',vaz+'2107'],['ВАЗ-2109',vaz+'2109'],['ЗАЗ-1102 Таврія',tr('ЗАЗ-1102 Таврія')],['Daewoo Nexia','Daewoo Nexia'],
  ['ЗАЗ-968М Запорожець',tr('ЗАЗ-968М Запорожець')],['ЗАЗ-965 Запорожець',tr('ЗАЗ-965 Запорожець')],['Daewoo Lanos','Daewoo Lanos']
]
const placeKey='zp-lobby-place'
const picture=(name:string)=>'/zp/lobby/'+name+'.webp'
const read=<T>(get:()=>T)=>{try{return get()}catch{return undefined/* Storage may be blocked. */}}

export function openLobby(tips:()=>void):Lobby{
  const loading=document.getElementById('loading')!
  const root=document.createElement('div')
  root.id='lobby'
  loading.append(root)
  let settlePlace!:(p:Place|undefined)=>void,settleReady!:(p:Pick)=>void
  const lobby:Lobby={placed:false,place:new Promise(r=>settlePlace=r),ready:new Promise(r=>settleReady=r),leave}
  let open=Math.max(0,panels.findIndex(p=>p.id===read(()=>localStorage.getItem(placeKey))))

  function button(parent:Element,className:string,text:string,click:()=>void){
    const b=document.createElement('button')
    b.type='button';b.className=className;b.textContent=text;b.onclick=click
    parent.append(b)
    return b
  }
  function phase(name:'place'|'garage'|'wait'){
    root.replaceChildren()
    loading.dataset.lobby=name
  }

  function places(){
    phase('place')
    const head=document.createElement('header')
    const title=document.createElement('h1')
    title.textContent=tr('Звідки почнемо?')
    head.append(title)
    const languages=document.createElement('div')
    languages.className='languages'
    for(const [id,label] of [['uk',`Українська`],['en','English']] as const)
      button(languages,'',label,()=>switchLanguage(id)).setAttribute('aria-pressed',String((id==='en')===english))
    head.append(languages)
    const row=document.createElement('div')
    row.className='places'
    const items=panels.map((p,i)=>{
      const item=document.createElement('section')
      item.style.backgroundImage=`url(${picture(p.id+'-'+season)})`
      // The whole picture opens a place. Only the open one shows its buttons.
      const name=button(item,'name',p.title,()=>show(i,true))
      const note=document.createElement('p')
      note.textContent=p.note
      const actions=document.createElement('div')
      actions.className='actions'
      const go=button(actions,'go',tr('Грати'),()=>choose(false))
      button(actions,'plain',tr('Грати соло'),()=>choose(true))
      item.append(note,actions)
      row.append(item)
      return {item,name,go,actions}
    })
    function show(i:number,focus=false){
      open=i
      items.forEach(({item,name,actions},k)=>{
        item.classList.toggle('open',k===i)
        name.setAttribute('aria-expanded',String(k===i))
        actions.inert=k!==i
      })
      if(focus)items[i].go.focus({preventScroll:true})
    }
    root.append(head,row)
    root.onkeydown=e=>{
      const step=e.key==='ArrowRight'||e.key==='ArrowDown'?1:e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:0
      if(!step)return
      e.preventDefault()
      show((open+step+panels.length)%panels.length,true)
    }
    show(open,true)
  }
  function choose(solo:boolean){
    const panel=panels[open]
    read(()=>localStorage.setItem(placeKey,panel.id))
    read(()=>sessionStorage.setItem('zp-solo',solo?'1':'0'))
    lobby.placed=true
    settlePlace(panel.at&&{id:panel.id,name:panel.title,current:panel.title,note:'',p:panel.at[0],target:panel.at[1]})
    garage()
  }

  function garage(){
    phase('garage')
    const paints=readColours(read(()=>localStorage.getItem(coloursKey)),read(()=>localStorage.getItem('zp-purse')))
    const colourOf=(i:number)=>colours.findIndex(c=>c.id===paints[factory[i][0]])+1
    const saved=cars.findIndex(([name])=>name===read(()=>playerStore.getItem(chosenCarKey)))
    let car=saved<0?2:saved,colour=colourOf(car)
    const back=document.createElement('div')
    back.className='yard'
    back.style.backgroundImage=`url(${picture(panels[open].id+'-'+season)})`
    const shown=new Image()
    shown.className='car'
    shown.alt=''
    const card=document.createElement('div')
    card.className='card'
    const name=document.createElement('h2')
    const swatches=document.createElement('div')
    swatches.className='paints'
    swatches.setAttribute('role','group');swatches.setAttribute('aria-label',tr('Колір авто'))
    const paint=[tr('Заводський колір'),...colours.map(c=>c.name)].map((label,n)=>{
      const b=button(swatches,n?'':'stock','',()=>{colour=n;draw()})
      b.title=label;b.setAttribute('aria-label',label)
      if(n)b.style.setProperty('--paint','#'+colours[n-1].hex.toString(16).padStart(6,'0'))
      return b
    })
    const nick=document.createElement('input')
    nick.maxLength=20;nick.placeholder=tr('Гість');nick.autocomplete='off';nick.value=savedNick()
    const label=document.createElement('label')
    label.append(tr('Нік у грі'),nick)
    card.append(name,swatches,label)
    const strip=document.createElement('div')
    strip.className='strip'
    strip.setAttribute('role','group');strip.setAttribute('aria-label',tr('Авто'))
    const thumbs=cars.map(([,title],i)=>{
      const b=button(strip,'','',()=>{car=i;colour=colourOf(i);draw()})
      const image=new Image()
      image.alt='';image.src=picture('cars/'+i+'-'+colourOf(i))
      b.append(image,title)
      return b
    })
    const go=button(root,'go',tr('Поїхали'),()=>{
      const all={...paints}
      if(colour)all[factory[car][0]]=colours[colour-1].id
      else delete all[factory[car][0]]
      read(()=>localStorage.setItem(coloursKey,JSON.stringify(all)))
      const pick={car,colour,nick:commitName(nick).nick}
      wait()
      settleReady(pick)
    })
    function draw(){
      shown.src=picture('cars/'+car+'-'+colour)
      name.textContent=cars[car][1]
      thumbs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===car)))
      thumbs[car].scrollIntoView({block:'nearest',inline:'nearest'})
      ;(thumbs[car].firstChild as HTMLImageElement).src=shown.src
      paint[0].style.setProperty('--paint','#'+factory[car][1].toString(16).padStart(6,'0'))
      paint.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===colour)))
      // Keep a colour tried on one car when the player looks at another.
      if(colour)paints[factory[car][0]]=colours[colour-1].id
      else delete paints[factory[car][0]]
    }
    root.onkeydown=e=>{
      const step=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0
      if(e.target===nick){
        if(e.key==='Enter'&&!e.isComposing)go.click()
        return
      }
      if(!step)return
      e.preventDefault()
      thumbs[(car+step+cars.length)%cars.length].click()
    }
    root.append(back,shown,card,strip,go)
    draw()
    go.focus({preventScroll:true})
  }

  // The usual loading screen comes back, over the chosen place.
  function wait(){
    phase('wait')
    root.onkeydown=null
    if(panels[open].id!=='april')root.style.backgroundImage=`url(${picture(panels[open].id+'-'+season)})`
    tips()
  }
  function leave(){
    root.remove()
    delete loading.dataset.lobby
    return panels[open].id==='april'
  }
  places()
  return lobby
}
