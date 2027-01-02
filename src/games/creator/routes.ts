import {tr} from '../../i18n.ts'
import {telemetry} from '../../telemetry.ts'
import type {Place} from '../../types.ts'
import type {Game} from './catalog.ts'
import {isTrack,validTrack,type Track} from './course.ts'
import {complete,valid,type Layout} from './gold.ts'

export const sample:Layout={points:{cops:[710,-298],robbers:[750,35],gold:[898.68,-145.35]},seconds:120,speed:7}
export const title=(g:Game)=>(isTrack(g.design)?tr('Перегони №'):tr('Заїзд №'))+g.id.slice(0,6).toUpperCase()
function routes(bounds:number[],games:Game[]):Place[]{
  const pin=(name:string,d:Layout|Track,id:string,note:string):Place=>{
    const p=isTrack(d)?d.stops[0]:d.points.gold
    return {id:'game/'+id,name,current:name,note,p,target:p}
  }
  return [pin(tr('Поліція та грабіжники'),sample,'demo',tr('Заберіть золото й поверніться на свою базу.')),
    ...games.filter(g=>isTrack(g.design)?validTrack(g.design,bounds):valid(g.design,bounds)&&complete(g.design)).map(g=>
      pin(title(g),g.design,g.id,(isTrack(g.design)?tr('Перегони'):tr('Поліція та грабіжники'))+' · '+tr('Гравці')+' '+g.players+' · ♥ '+g.likes))]
}

export function gameMap(bounds:number[],launch:(id:string)=>void,city:()=>readonly Place[]){
  const group=document.querySelector<HTMLSelectElement>('#mapGroup')!
  const places=document.querySelector<HTMLDialogElement>('#places')!
  const button=document.createElement('button')
  button.id='mapGames'
  button.textContent=tr('Ігри')
  // One of the map's tabs, next to people and places.
  ;(document.getElementById('mapTabs')??group.parentElement!).append(button)
  const make=document.createElement('button')
  make.id='mapMake'
  make.textContent='+ '+tr('Створити гру')
  make.onclick=()=>{
    telemetry?.used('gold','map-create')
    places.close()
    for(const id of ['settings','cityMenu'])document.querySelector<HTMLDialogElement>('#'+id)?.close()
    launch('new')
  }
  group.after(make)
  group.add(new Option(tr('Ігри спільноти'),'games'))
  const change=()=>group.dispatchEvent(new Event('change'))
  let retry=false
  button.onclick=()=>{
    group.value=group.value==='games'&&!retry?'main':'games'
    change()
  }
  let list=routes(bounds,[]),loading=false
  const refresh=async()=>{
    if(loading||group.value!=='games'||!places.open)return
    loading=true
    telemetry?.used('gold','map')
    try{
      const {api}=await import('./catalog.ts')
      const result=await api('list')
      list=routes(bounds,result.games)
      // Rebuild the native rows only if the player is still looking at games.
      if(places.open&&group.value==='games')change()
    }catch{
      if(places.open&&group.value==='games'){retry=true;button.textContent=tr('Повторити')}
    }finally{loading=false}
  }
  group.addEventListener('change',()=>{
    retry=false
    button.setAttribute('aria-pressed',String(group.value==='games'))
    button.textContent=tr('Ігри')
    void refresh()
  })
  places.addEventListener('close',()=>{
    if(!places.open&&group.value==='games'){group.value='main';change()}
  })
  return {
    /** The city's own games first, then those that players made. */
    get list():readonly Place[]{return [...city(),...list]},
    play(id:string){telemetry?.used('gold','map-play');launch(id.slice(5))}
  }
}
