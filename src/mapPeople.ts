import {tr} from './i18n.ts'
import {players} from './cityHud.ts'
import {distance} from './geography.ts'
import {metres} from './navigation.ts'
import type {Point} from './types.ts'

// Another online player, or the local one, where a map should show them.
export type MapPerson={peer?:string;name:string;x:number;y:number;z:number;yaw:number;drive:boolean;away?:boolean}
/** A place where several people are, in metres, and who they are. */
export interface MapSpot{x:number;y:number;z:number;count:number;name:string;who:ReadonlySet<string>}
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
  // Buttons in the middle of an edge, which names keep clear of.
  solid?:readonly Rect[]
  project:(p:MapPerson)=>Point|undefined
  toward:(p:MapPerson)=>Point
  // A map that shows only a part of the city names whoever is on their own,
  // and points at the busy spots outside the picture. Close up it names all.
  part?:'high'|'close'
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

// On the 3D map so few people fit by name, which says more than a count.
const friends=6
const rimMarks=6,rimWidth=250
// How far a mark may slide along the edge to keep clear of a larger one.
const shifts=Array.from({length:21},(_,i)=>(i%2?1:-1)*Math.ceil(i/2)*13)
const overlaps=(a:Rect,b:Rect)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1]
const standing=({name,x,y,z}:MapSpot):MapPerson=>({name,x,y,z,yaw:0,drive:false})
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
  private targets:[x:number,z:number,crowd:boolean][]=[]
  private go:(x:number,z:number,crowd:boolean)=>void
  /** Where the names of busy spots stand, so that other labels keep clear. */
  readonly taken:Rect[]=[]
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
    const {width,height,inset,part}=view,busy=!!spots&&part!=='close'
    this.layer.toggleAttribute('data-busy',busy)
    this.taken.splice(0,Infinity,...view.solid??[])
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
    const within=(at:Point|undefined)=>!!at&&at[0]>8&&at[0]<width-8&&at[1]>8&&at[1]<height-8
    const far=part&&spots?spots.filter(s=>!within(view.project(standing(s)))):[]
    this.crowd(busy?spots.filter(s=>!far.includes(s)):[],view,spots?.[0])
    const alone=(who:MapPerson)=>!spots?.some(s=>s.who.has(who.name))
    // Over the whole city only busy spots are named, and the crowd itself stays in sight.
    const texts=together(!busy?inside:part?inside.filter(p=>!spots?.some(s=>s.count>friends&&s.who.has(p.who.name))):[],64,24).map(group=>({
      x:group.reduce((sum,p)=>sum+p.x,0)/group.length,y:Math.min(...group.map(p=>p.y))-13,
      text:group.length>1?players(group.length):group[0].who.name,me:false
    }))
    const mine=self&&view.project(self)
    if(self&&mine){
      dot(mine[0],mine[1],self,true)
      // Below the mark: others who stand here are named above it.
      if(!busy||part)texts.push({x:mine[0],y:mine[1]+33,text:tr('Ви'),me:true})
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
    const groups=together(!spots?outside:part?outside.filter(p=>alone(p.who)):[],136,38).map(group=>{
      const [{x,y,angle,far,who}]=group
      return {x,y,angle,to:[who.x,who.z] as Point,count:0,top:false,name:group.length>1?players(group.length):who.name,far}
    })
    // The largest company first. A mark that would cover it stays away.
    const rims=[...far.map(s=>{
      const toward=view.toward(standing(s)),[x,y]=rim(toward,width/2,height/2,box)
      return {x,y,angle:Math.atan2(toward[0],-toward[1]),to:[s.x,s.z] as Point,count:s.count,top:s===spots![0],name:s.name,far:distance([s.x,s.z],here)}
    }),...groups].flatMap(mark=>{
      if(!far.length)return [mark]
      const half=Math.min(rimWidth,(mark.name.length+10)*7.4+(mark.count?74:42))/2,x=Math.min(width-half-(width-box[2]<100?8:62),Math.max(half+8,mark.x))
      for(const shift of mark.count?shifts:[0]){
        const y=mark.y+shift,at:Rect=[x-half,y-21,x+half,y+21]
        if(y<box[1]||y>box[3]||this.taken.some(other=>overlaps(at,other)))continue
        this.taken.push(at)
        return [{...mark,x,y}]
      }
      return []
    }).slice(0,rimMarks)
    rims.forEach(({x,y,angle,to,count,name:title,far,top},i)=>{
      const button=this.rims[i]??=this.rimButton(i)
      const parts=[String(count||''),title,' · '+metres(far)]
      const [arrow,...fields]=button.children as unknown as HTMLElement[]
      fields.forEach((el,n)=>{if(el.textContent!==parts[n])el.textContent=parts[n]})
      button.toggleAttribute('data-crowd',!!count)
      button.toggleAttribute('data-top',top)
      place(arrow,`rotate(${angle.toFixed(2)}rad)`)
      place(button,`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`)
      this.targets[i]=[...to,!!count]
      button.hidden=false
    })
    for(const button of this.rims.slice(rims.length)){
      if(button.hidden)continue
      if(button===document.activeElement)this.rest()?.focus()
      button.hidden=true
    }
  }

  // The more people, the wider the glow. The largest company is amber.
  private crowd(spots:readonly MapSpot[],view:MapView,top?:MapSpot){
    const {taken}=this,small=view.width<560
    spots.forEach((spot,i)=>{
      const {count,name}=spot,at=view.project(standing(spot))!,near=view.project(standing({...spot,x:spot.x+50}))
      // Over a part of the city the glow lies under everyone who stands there.
      const r=Math.max((small?24:40)+Math.min(count,40)*(small?1:1.7),near?Math.min(view.width*.24,190,distance(at,near)):0)
      const glow=this.glows[i]??=this.behind('u'),sign=this.signs[i]??=this.behind('em')
      glow.hidden=false
      for(const el of [glow,sign])el.toggleAttribute('data-top',spot===top)
      glow.style.width=glow.style.height=2*r+'px'
      place(glow,`translate(${(at[0]-r).toFixed(1)}px,${(at[1]-r).toFixed(1)}px)`)
      if(sign.dataset.text!==count+name){
        sign.dataset.text=count+name
        const b=document.createElement('b')
        b.textContent=String(count)
        sign.replaceChildren(b,name)
      }
      if(view.part&&count<=friends){sign.hidden=true;return}
      // Under the crowd, or over it where another name already stands.
      const half=Math.min(230,name.length*7.6+46)/2,drop=small?15:26
      const box=(y:number):Rect=>[at[0]-half,y,at[0]+half,y+28]
      const free=[at[1]+drop,at[1]-drop-28].map(box).find(a=>!taken.some(b=>overlaps(a,b)))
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
    button.title=tr('Показати на мапі')
    button.append(document.createElement('b'),document.createElement('small'),document.createElement('span'),document.createElement('em'))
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
