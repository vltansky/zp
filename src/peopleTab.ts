import {busySpots,spotName} from './busySpots.ts'
import {players} from './cityHud.ts'
import {distance} from './geography.ts'
import {tr} from './i18n.ts'
import {metres} from './navigation.ts'
import {telemetry} from './telemetry.ts'
import type {Atlas} from './map.ts'
import type {MapPerson,MapSpot} from './mapPeople.ts'
import type {Point} from './types.ts'

const style=`
#places aside>header{gap:8px;padding:10px 10px 8px 14px}
#mapTabs{display:flex;flex:1;min-width:0;gap:3px;padding:3px;border-radius:12px;background:oklch(.27 .008 265)}
#places #mapTabs button{flex:1 1 auto;min-width:0;min-height:38px;padding:0 8px;border-radius:9px;background:none;color:var(--muted);font-weight:650;font-size:.92rem;white-space:nowrap}
#places #mapTabs button:hover{color:var(--ink)}
#places #mapTabs button[aria-pressed=true]{background:var(--ink);color:#14171d}
#places #mapMake,#places #mapTools:has(#mapGroup option[value=games]:checked)>:not(#mapMake){display:none}
#places #mapTools:has(#mapGroup option[value=games]:checked) #mapMake{display:flex;align-items:center;justify-content:center;background:#c2fb28;color:#102024;font-weight:750;min-height:44px;margin:4px 8px;border-radius:10px}
#mapTools{flex:none;display:flex;flex-direction:column}
#mapGroup{margin:6px 14px 8px}
#places.pickSpawn #mapTabs>:not(#mapPlaces){display:none}
#peopleList{display:none}
#places.people #peopleList{display:block;flex:1;min-height:110px;overflow:auto;overscroll-behavior:contain;padding:0 14px 8px}
#places.people :is(#mapTools,#list,.matchGuide),#places.people:not(.picked) #detail{display:none}
#peopleList .spot{display:flex;align-items:center;gap:11px;padding:8px 0;border-bottom:1px solid var(--line)}
#peopleList .spot[hidden]{display:none}
#places #peopleList .see{flex:1;min-width:0;height:auto;justify-content:flex-start;gap:11px;padding:0;text-align:left}
#peopleList i{flex:none;display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:#ff9ad5;color:#2a0f20;font:800 15px/1 system-ui}
#peopleList .spot:first-child i{background:#ffc24d;color:#1d1608}
#peopleList span{min-width:0}
#peopleList :is(b,small){display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#peopleList b{font-size:.95rem;font-weight:650;line-height:1.3}
#peopleList small{font-size:.8rem;line-height:1.35}
#places #peopleList .ride{flex:none;min-height:40px;padding:0 13px;border-radius:10px;background:oklch(.33 .008 265);font-weight:650;font-size:.88rem}
#places #peopleList .spot:first-child .ride{background:var(--accent);color:#1d1608}
#peopleList p{margin:10px 0 2px}
@media(max-width:790px){#places aside>header{padding:6px 8px 6px 12px}}
.touchUi #places :is(#mapTabs,#peopleList) button{min-height:44px}
@media(max-height:640px){
  .touchUi #places aside>header{padding:2px 8px}
  #mapTools{flex-direction:row;gap:6px;padding:4px 8px}
  #mapTools>*,#places #mapTools #fireworkMap{flex:1 1 0;min-width:0;width:auto;margin:0;padding:0 8px;font-size:.82rem;justify-content:flex-start;overflow:hidden;white-space:nowrap}
}
`

type Self={x:number;y:number;z:number;yaw:number;drive:boolean}
type Row={root:HTMLElement;see:HTMLButtonElement;count:HTMLElement;name:HTMLElement;note:HTMLElement;ride:HTMLButtonElement;p:Point;title:string}

/** «Люди» on the flat map: everyone as an arrow, busy spots aglow, and a list that takes you there. */
export function peopleTab(atlas:Atlas,places:HTMLDialogElement,self:Self,others:()=>readonly MapPerson[],travel:(p:Point,name:string,then:()=>void)=>void){
  const sheet=document.createElement('style')
  sheet.textContent=style
  document.head.append(sheet)
  const group=places.querySelector<HTMLSelectElement>('#mapGroup')!,header=places.querySelector('aside>header')!
  const tabs=document.createElement('div')
  tabs.id='mapTabs'
  tabs.setAttribute('role','group')
  tabs.setAttribute('aria-label',tr('Що показати на мапі'))
  const tab=(id:string,text:string)=>{
    const b=document.createElement('button')
    b.type='button';b.id=id;b.textContent=text
    tabs.append(b)
    return b
  }
  const people=tab('mapCrowd',tr('Люди')),sights=tab('mapPlaces',tr('Місця'))
  const list=document.createElement('section'),rows:Row[]=[],rest=document.createElement('p')
  list.id='peopleList'
  list.setAttribute('aria-label',tr('Де зараз люди'))
  list.append(rest)
  header.prepend(tabs)
  // One row on a low screen, where every line counts.
  const tools=document.createElement('div'),salute=places.querySelector('#fireworkMap')
  tools.id='mapTools'
  tools.append(group,...salute?[salute]:[])
  header.after(tools,list)

  // The player's own choice lasts until the page closes.
  let wanted=true,timer=0
  const everyone=():MapPerson[]=>[{name:'',x:self.x,y:self.y,z:self.z,yaw:self.yaw,drive:self.drive},...others()]
  const press=()=>{
    people.setAttribute('aria-pressed',String(atlas.company))
    sights.setAttribute('aria-pressed',String(!atlas.company&&group.value!=='games'))
  }
  function row(i:number){
    if(rows[i])return rows[i]
    const root=document.createElement('div'),see=document.createElement('button'),ride=document.createElement('button')
    const count=document.createElement('i'),text=document.createElement('span'),name=document.createElement('b'),note=document.createElement('small')
    root.className='spot'
    see.type=ride.type='button';see.className='see';ride.className='ride'
    see.title=tr('Показати на мапі')
    ride.textContent=tr('Поїхати')
    text.append(name,note);see.append(count,text);root.append(see,ride)
    const made:Row={root,see,count,name,note,ride,p:[0,0],title:''}
    see.onclick=()=>{
      telemetry?.used('people','see');
      [atlas.cx,atlas.cz]=made.p
      atlas.zoom=Math.max(.6,atlas.zoom)
      atlas.render()
    }
    ride.onclick=()=>{
      telemetry?.used('people','go')
      travel(made.p,made.title,()=>{telemetry?.used('people','arrived');places.close()})
    }
    rest.before(root)
    return rows[i]=made
  }
  const named=(all:MapPerson[])=>busySpots(all).map(s=>({...s,name:spotName(atlas,[s.x,s.z])}))
  const marked=({x,z,who,nearest,name}:ReturnType<typeof named>[number]):MapSpot=>({x,y:nearest.y,z,count:who.length,name,who:new Set(who.map(p=>p.name))})
  const text=(el:HTMLElement,s:string)=>{if(el.textContent!==s)el.textContent=s}
  function update(){
    const all=everyone(),here:Point=[self.x,self.z]
    text(people,tr('Люди')+(all.length>1?' · '+all.length:''))
    if(!atlas.company)return
    const spots=named(all).map(s=>({...s,mine:s.who.includes(all[0])}))
    atlas.spots=spots.map(marked)
    const fill=(i:number,count:string,title:string,note:string,who:MapPerson,mine=false)=>{
      const r=row(i)
      r.root.hidden=false
      r.p=[who.x,who.z];r.title=title
      text(r.count,count);text(r.name,title);text(r.note,note)
      r.ride.hidden=mine
    }
    spots.forEach(({who,name,nearest,mine},i)=>{
      const cars=who.filter(p=>p.drive).length
      const how=cars===who.length?tr('Усі на авто'):cars?cars+tr(' на авто'):tr('Усі пішки')
      fill(i,String(who.length),name,how+' · '+(mine?tr('ви тут'):metres(distance(here,[nearest.x,nearest.z]))),nearest,mine)
    })
    let shown=spots.length
    // Without a company there is still somebody to meet.
    const one=shown?undefined:others().filter(p=>!p.away).sort((a,b)=>distance(here,[a.x,a.z])-distance(here,[b.x,b.z]))[0]
    if(one)fill(shown++,'1',one.name,tr('Найближчий гравець')+' · '+metres(distance(here,[one.x,one.z])),one)
    rows.forEach((r,i)=>{if(i>=shown)r.root.hidden=true})
    const alone=all.length-spots.reduce((n,s)=>n+s.who.length,0)
    text(rest,all.length<2?tr('Зараз у місті більше нікого немає.'):!spots.length?tr('Гурту поки немає: усі роз’їхалися містом.'):alone?tr('Ще ')+players(alone)+tr(' у місті'):'')
  }
  function mode(on:boolean){
    atlas.company=on
    places.classList.toggle('people',on)
    places.classList.remove('picked')
    press()
    update()
  }
  const turn=(on:boolean)=>{mode(on);atlas.fit();atlas.render()}
  people.onclick=()=>{
    wanted=true
    telemetry?.used('people','tab')
    // The layer of players was switched off, and this tab is about them.
    if(!atlas.people)document.getElementById('mapPlayers')?.click()
    if(group.value==='games'){group.value='main';group.dispatchEvent(new Event('change'))}
    turn(true)
  }
  sights.onclick=()=>{
    wanted=false
    telemetry?.used('people','places')
    if(group.value==='games'){group.value='main';group.dispatchEvent(new Event('change'))}
    else if(atlas.company)turn(false)
  }
  places.addEventListener('close',()=>{clearInterval(timer);timer=0})
  press()
  return {
    /** The map opens on people when there are any to see. */
    opened(){
      const on=wanted&&!!atlas.people&&others().length>0&&!places.classList.contains('pickSpawn')&&group.value==='main'
      mode(on)
      if(on)telemetry?.used('people','spots-'+Math.min(5,atlas.spots.length))
      clearInterval(timer)
      timer=window.setInterval(update,1000)
    },
    /** The same busy spots for the 3D map. */
    spots:()=>atlas.people?named(everyone()).map(marked):[],
    /** A category of places was asked for. */
    leave(){if(atlas.company)mode(false);else press()},
    /** A tap on the map chose somebody or something, so show what it is. */
    picked(){if(places.open&&atlas.company)places.classList.add('picked')}
  }
}
