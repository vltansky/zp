import {tr} from './i18n.ts'
import {players} from './cityHud.ts'
import {distance} from './geography.ts'
import {metres} from './navigation.ts'
import type {Point} from './types.ts'

// Another online player, or the local one, where a map should show them.
export type MapPerson={peer?:string;name:string;x:number;y:number;z:number;yaw:number;drive:boolean;away?:boolean}
/** A place where several people are, in metres. */
export interface MapSpot{x:number;z:number;count:number;name:string}
type Track={to:MapPerson;from:MapPerson;at:number;span:number}
type Rect=[left:number,top:number,right:number,bottom:number]
// How a map draws the ground: where a person falls on it, how far the map is
// turned, and which way on screen a person outside the picture lies.
export interface MapView {
  width:number
  height:number
  turn:number
  // Room for the map's own buttons, so a mark at the rim stays readable.
  inset:Rect
  project:(p:MapPerson)=>Point|undefined
  toward:(p:MapPerson)=>Point
}

const angle=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
function shown({from,to,at,span}:Track,now:number):MapPerson{
  const t=Math.min(1,(now-at)/span),mix=(a:number,b:number)=>a+(b-a)*t
  return {...to,x:mix(from.x,to.x),y:mix(from.y,to.y),z:mix(from.z,to.z),yaw:from.yaw+angle(to.yaw-from.yaw)*t}
}

// The relay sends a player across the city only once in two seconds. Each mark
// crosses that gap at an even pace instead of hopping.
export class PeopleTracks{
  private tracks=new Map<string,Track>()
  clear(){this.tracks.clear()}
  frame(people:readonly MapPerson[],now:number){
    const names=new Set(people.map(p=>p.name))
    for(const name of this.tracks.keys())if(!names.has(name))this.tracks.delete(name)
    return people.map(to=>{
      const old=this.tracks.get(to.name)
      if(old&&old.to.x===to.x&&old.to.z===to.z&&old.to.yaw===to.yaw&&old.to.y===to.y){
        old.to=to
        return shown(old,now)
      }
      const from=old&&shown(old,now),gap=old?now-old.at:0
      // A long gap means they stood still. Three hundred metres is a teleport.
      const track={to,from:from&&Math.hypot(from.x-to.x,from.z-to.z)<300?from:to,at:now,span:gap>2600?250:Math.max(60,gap)}
      this.tracks.set(to.name,track)
      return shown(track,now)
    })
  }
}

// People whose labels would cover each other share one.
export function together<T extends {x:number;y:number}>(list:readonly T[],across:number,down:number):T[][]{
  const groups:T[][]=[]
  for(const item of list){
    const group=groups.find(([first])=>Math.abs(first.x-item.x)<across&&Math.abs(first.y-item.y)<down)
    if(group)group.push(item)
    else groups.push([item])
  }
  return groups
}

// Where a ray from the middle of the picture leaves the box.
export function rim([dx,dy]:Point,cx:number,cy:number,[l,t,r,b]:Rect):Point{
  const k=Math.min(dx?((dx>0?r:l)-cx)/dx:Infinity,dy?((dy>0?b:t)-cy)/dy:Infinity)
  return Number.isFinite(k)?[cx+dx*k,cy+dy*k]:[cx,t]
}

const rimMarks=6
type Rimmed={x:number;y:number;angle:number;far:number;who:MapPerson}

// Marks over a map: a dot for each person, a name beside it, and a button at
// the rim for those outside the picture. Dots let a click through to the map.
export class MapPeople{
  private layer=document.createElement('div')
  private tracks=new PeopleTracks()
  private dots=new Map<string,HTMLElement>()
  private labels:HTMLElement[]=[]
  private rims:HTMLButtonElement[]=[]
  private glows:HTMLElement[]=[]
  private signs:HTMLElement[]=[]
  private targets:Point[]=[]
  private go:(x:number,z:number)=>void
  // Takes the focus back when a focused button leaves the picture.
  private rest:()=>HTMLElement|null

  constructor(host:HTMLElement,go:MapPeople['go'],rest:MapPeople['rest']){
    this.go=go;this.rest=rest
    this.layer.className='map-people'
    this.layer.hidden=true
    host.append(this.layer)
  }

  has(element:Element){return this.rims.some(button=>button.contains(element))}

  hide(){
    if(this.layer.hidden)return
    this.layer.hidden=true
    this.tracks.clear()
  }

  frame(people:readonly MapPerson[],self:MapPerson|undefined,here:Point,view:MapView,now:number,spots?:readonly MapSpot[]){
    if(!people.length){this.hide();return}
    this.layer.hidden=false
    this.layer.toggleAttribute('data-busy',!!spots)
    const {width,height,inset}=view
    const box:Rect=[inset[0],inset[1],width-inset[2],height-inset[3]]
    const inside:{x:number;y:number;who:MapPerson}[]=[],outside:Rimmed[]=[]
    for(const who of this.tracks.frame(people,now)){
      const at=view.project(who)
      if(at&&at[0]>8&&at[0]<width-8&&at[1]>8&&at[1]<height-8){inside.push({x:at[0],y:at[1],who});continue}
      const toward=view.toward(who),[x,y]=rim(toward,width/2,height/2,box)
      outside.push({x,y,angle:Math.atan2(toward[0],-toward[1]),far:distance([who.x,who.z],here),who})
    }
    const seen=new Set<string>()
    const dot=(x:number,y:number,who:MapPerson,me:boolean)=>{
      // A guest cannot be called this, so the local mark never collides.
      const key=me?'':who.name
      let el=this.dots.get(key)
      if(!el){
        el=document.createElement('i')
        el.toggleAttribute('data-me',me)
        el.append(document.createElement('b'))
        this.layer.append(el)
        this.dots.set(key,el)
      }
      seen.add(key)
      el.toggleAttribute('data-drive',who.drive)
      place(el,`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${(who.yaw-view.turn).toFixed(3)}rad)`)
    }
    for(const {x,y,who} of inside)dot(x,y,who,false)
    this.crowd(spots??[],view)
    // Over the whole city only busy spots are named, and the crowd itself stays in sight.
    const texts=together(spots?[]:inside,64,24).map(group=>({
      x:group.reduce((sum,p)=>sum+p.x,0)/group.length,y:Math.min(...group.map(p=>p.y))-13,
      text:group.length>1?players(group.length):group[0].who.name,me:false
    }))
    const mine=self&&view.project(self)
    if(self&&mine){
      dot(mine[0],mine[1],self,true)
      // Below the mark: others who stand here are named above it.
      if(!spots)texts.push({x:mine[0],y:mine[1]+33,text:tr('Ви'),me:true})
    }
    for(const [key,el] of this.dots)if(!seen.has(key)){el.remove();this.dots.delete(key)}
    texts.forEach(({x,y,text,me},i)=>{
      const el=this.labels[i]??=this.layer.appendChild(document.createElement('span'))
      if(el.textContent!==text)el.textContent=text
      el.toggleAttribute('data-me',me)
      el.hidden=false
      place(el,`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`)
    })
    for(const el of this.labels.slice(texts.length))el.hidden=true

    outside.sort((a,b)=>a.far-b.far)
    const groups=together(spots?[]:outside,136,38).slice(0,rimMarks)
    groups.forEach((group,i)=>{
      const [{x,y,angle,far,who}]=group,button=this.rims[i]??=this.rimButton(i)
      const text=(group.length>1?players(group.length):who.name)+' · '+metres(far)
      const [arrow,name]=button.children as unknown as HTMLElement[]
      if(name.textContent!==text){name.textContent=text;button.title=tr('Показати на мапі')}
      place(arrow,`rotate(${angle.toFixed(2)}rad)`)
      place(button,`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`)
      this.targets[i]=[who.x,who.z]
      button.hidden=false
    })
    for(const button of this.rims.slice(groups.length)){
      if(button.hidden)continue
      if(button===document.activeElement)this.rest()?.focus()
      button.hidden=true
    }
  }

  // The more people, the wider the glow. The largest company comes first and is amber.
  private crowd(spots:readonly MapSpot[],view:MapView){
    const taken:Rect[]=[],small=view.width<560
    spots.forEach(({x,z,count,name},i)=>{
      const at=view.project({name,x,y:0,z,yaw:0,drive:false})!,r=(small?24:40)+Math.min(count,40)*(small?1:1.7)
      const glow=this.glows[i]??=this.behind('u'),sign=this.signs[i]??=this.behind('em')
      glow.hidden=false
      glow.style.width=glow.style.height=2*r+'px'
      place(glow,`translate(${(at[0]-r).toFixed(1)}px,${(at[1]-r).toFixed(1)}px)`)
      if(sign.dataset.text!==count+name){
        sign.dataset.text=count+name
        const b=document.createElement('b')
        b.textContent=String(count)
        sign.replaceChildren(b,name)
      }
      // Under the crowd, or over it where another name already stands.
      const half=Math.min(230,name.length*7.6+46)/2,drop=small?15:26
      const box=(y:number):Rect=>[at[0]-half,y,at[0]+half,y+28]
      const free=[at[1]+drop,at[1]-drop-28].map(box).find(a=>!taken.some(b=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1]))
      sign.hidden=!free
      if(!free)return
      taken.push(free)
      place(sign,`translate(${at[0].toFixed(1)}px,${free[1].toFixed(1)}px) translate(-50%,0)`)
    })
    for(const el of [...this.glows.slice(spots.length),...this.signs.slice(spots.length)])el.hidden=true
  }
  private behind(tag:string){
    const el=document.createElement(tag)
    this.layer.append(el)
    return el
  }

  private rimButton(i:number){
    const button=document.createElement('button')
    button.type='button'
    button.append(document.createElement('b'),document.createElement('span'))
    let start:Point|undefined
    button.onpointerdown=e=>{start=[e.clientX,e.clientY]}
    button.onclick=e=>{
      // A drag that began here moved the map instead.
      if(e.detail>0&&start&&distance(start,[e.clientX,e.clientY])>=6)return
      this.go(...this.targets[i])
    }
    this.layer.append(button)
    return button
  }
}
function place(el:HTMLElement,transform:string){
  if(el.dataset.at===transform)return
  el.dataset.at=transform
  el.style.transform=transform
}
