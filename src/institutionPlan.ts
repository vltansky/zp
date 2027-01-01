import {apron71,campus71,court71,gate71,gateOpening71,gatePosts71,yard71} from './edu/threeSchoolPlans.ts'
import {piskyEntry} from './places/scenery/piskyCampuses.ts'
import {nurseryEntrance} from './places/scenery/krakivskaNursery.ts'
import {universityGate} from './places/scenery/polytechnicGate.ts'
import {academy226,academyAccess,academyCampus} from './academy226Plan.ts'
import {fanatskaLibrary} from './damYards09LibraryPlan.ts'
import {lyceum79,lyceum79Campus,lyceum79Gate,lyceum79Court,lyceum79RearPad,lyceum79FrontWalk,lyceum79YardWalk} from './quarter20.ts'
import {titanCampus,titanGate} from './places/scenery/titan.ts'
import {osnovaCampus,osnovaGate} from './edu/osnovaPlan.ts'
import {sonechkoBuilding,sonechkoCampus,sonechkoCourt,sonechkoTurn,sonechkoWalk} from './sonechkoPlan.ts'
import {gorobchikBuilding,gorobchikCampus,gorobchikCourt,gorobchikShelterApron,gorobchikWalk} from './gorobchikPlan.ts'
import {medvedevaPorchId} from './metalYardsMedvedeva.ts'
import {eduBespoke} from './edu/index.ts'
import {gymnasiumId} from './gymnasiumPlan.ts'
import type {MapDetail} from './mapDetail.ts'
import {decodeCrowns} from './treeSurvey.ts'
import {vergeCrowns} from './vergeCrowns.ts'
import type {Building,Campus,City,Point,Road} from './types.ts'

// Public buildings of 1930–1980s typical projects: schools, kindergartens,
// hospitals, polyclinics, institutes, palaces of culture and libraries. The
// purpose comes from the building's own amenity or type (OSM), or from the
// campus polygon around it. Bespoke landmarks (Gymnasium №50 and others)
// keep their own renderer and never receive this archetype.
export type Kind='school'|'kindergarten'|'hospital'|'clinic'|'university'|'college'|'culture'|'library'|'civic'
export interface Front {a:Point;b:Point;at:number;width:number;out:number;door:Point;normal:Point}
export interface Institution {kind:Kind;main:boolean;name?:string;number?:number;campus?:Campus;front?:Front}
export interface Walk {a:Point;b:Point;width:number}
export interface CampusPlan {fences:MapDetail[];walks:Walk[];courts:Point[][]}

const byAmenity:Record<string,Kind>={school:'school',kindergarten:'kindergarten',hospital:'hospital',clinic:'clinic',
  university:'university',college:'college',library:'library',theatre:'culture',cinema:'culture',community_centre:'culture',
  arts_centre:'culture',townhall:'civic',courthouse:'civic',public_building:'civic'}
const byType:Record<string,Kind>={school:'school',kindergarten:'kindergarten',hospital:'hospital',university:'university',college:'college',civic:'civic',public:'civic'}
// Campus grounds lend their purpose only to plain or matching volumes, never to housing or sheds.
const plain=new Set(['yes','school','kindergarten','hospital','university','college','civic','public'])
// Grounds that get a perimeter fence. Markets and stations stay open.
const fenced=new Set(['school','kindergarten','hospital','clinic','university','college','stadium'])

// Storeys and floor height of the typical project for each kind, applied only
// when OSM, a survey and the housing register give no storey count.
export const typology:Record<Kind,[levels:number,rise:number]>={school:[3,3.6],kindergarten:[2,3.4],hospital:[4,3.5],
  clinic:[3,3.4],university:[4,3.8],college:[3,3.6],culture:[2,5],library:[2,4],civic:[3,3.5]}
// Entrance risalit width along the facade, metres.
const porch:Record<Kind,number>={school:9,kindergarten:5.6,hospital:8,clinic:7,university:12,college:9,culture:14,library:8,civic:10}

// Civic footprints with their own renderer, profile or facade survey (the
// gymnasium, palaces, the electrotechnical college and others). qa/campus
// tests fail if a building claimed here is named anywhere else in src.
export const bespoke=new Set([300805624,300805625,103801287,163553702,273097791,901653413,47497166,52501583,52501586,60905932,112599984,113560155,115537719,118587605,
  162775557,162775560,162775568,162825890,164367166,2852676,5390583,5674898,5674899,475839945,3999289,medvedevaPorchId,fanatskaLibrary,...eduBespoke])

// Filled by planCampuses; buildingStyle, the facade and the audit read it.
export const institutions=new WeakMap<Building,Institution>()

const area=(p:Point[])=>p.reduce((s,[x,z],i)=>{const [u,v]=p[(i+1)%p.length];return s+x*v-z*u},0)/2
const centre=(p:Point[]):Point=>[p.reduce((s,q)=>s+q[0],0)/p.length,p.reduce((s,q)=>s+q[1],0)/p.length]
function inside(x:number,z:number,p:Point[]){
  let yes=false
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const [a,b]=p[i],[u,v]=p[j]
    if((b>z)!==(v>z)&&x<a+(u-a)*(z-b)/(v-b))yes=!yes
  }
  return yes
}
function nearest(x:number,z:number,a:Point,b:Point):Point{
  const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)))
  return [a[0]+dx*t,a[1]+dz*t]
}
const dist=(p:Point,q:Point)=>Math.hypot(p[0]-q[0],p[1]-q[1])
// dist([x,z],nearest(x,z,a,b))<limit, without the root in the clear cases.
function within(x:number,z:number,a:Point,b:Point,limit:number){
  const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)))
  const ox=x-(a[0]+dx*t),oz=z-(a[1]+dz*t),d=ox*ox+oz*oz,l=limit*limit
  return d<l*.999999||d<l*1.000001&&Math.hypot(ox,oz)<limit
}
function cross(a:Point,b:Point,c:Point,d:Point):Point|undefined{
  const r=[b[0]-a[0],b[1]-a[1]],s=[d[0]-c[0],d[1]-c[1]],den=r[0]*s[1]-r[1]*s[0]
  if(Math.abs(den)<1e-9)return
  const t=((c[0]-a[0])*s[1]-(c[1]-a[1])*s[0])/den,u=((c[0]-a[0])*r[1]-(c[1]-a[1])*r[0])/den
  if(t>=0&&t<=1&&u>=0&&u<=1)return [a[0]+r[0]*t,a[1]+r[1]*t]
}

// Segments in 32 m buckets so each probe only reads its neighbourhood.
class Segments<T>{
  cells=new Map<number,[Point,Point,T][]>()
  add(a:Point,b:Point,v:T){
    const item:[Point,Point,T]=[a,b,v]
    for(let i=Math.floor(Math.min(a[0],b[0])/32);i<=Math.floor(Math.max(a[0],b[0])/32);i++)
      for(let j=Math.floor(Math.min(a[1],b[1])/32);j<=Math.floor(Math.max(a[1],b[1])/32);j++){
        const k=i*65536+j,list=this.cells.get(k)
        if(list)list.push(item);else this.cells.set(k,[item])
      }
  }
  near(x:number,z:number,r:number){
    const out=new Set<[Point,Point,T]>()
    for(let i=Math.floor((x-r)/32);i<=Math.floor((x+r)/32);i++)for(let j=Math.floor((z-r)/32);j<=Math.floor((z+r)/32);j++)
      for(const s of this.cells.get(i*65536+j)??[])out.add(s)
    return out
  }
}
const paths=new Set(['footway','pedestrian','path','cycleway','steps','track','bridleway'])
const drive=(r:Road)=>r.type!=='tram'&&r.type!=='rail'&&!paths.has(r.type)

// OSM often gives a public building only a name: building=yes, «ДК Енергетиків».
// Names of the building itself, so a sports palace or a hostel stays out.
const byName:[RegExp,Kind][]=[
  [/^(ДК|БК)(?!\p{L})|^Б\. ?К\.|^(будинок|дім|палац) культури|^(дом|дворец) культуры/iu,'culture'],
  [/^(дитячий садок|дит\. садок|дитсадок)/iu,'kindergarten'],
  [/^(\p{L}+ )?(районна рада|районна адміністрація)|^райадміністрація/iu,'civic'],
  [/^(\p{L}+ )?(\p{L}+ )?(\p{L}+ )?(школа|гімназія|ліцей)( |$)/iu,'school']]
const named=(b:Building)=>b.type==='yes'&&b.name&&!b.shop?byName.find(([r])=>r.test(b.name!))?.[1]:undefined

export function institutionKind(b:Building,campus?:Campus):Kind|undefined{
  return byAmenity[b.amenity??'']??byType[b.type]??named(b)??(campus&&plain.has(b.type)?byAmenity[campus.type]:undefined)
}

// Plaque wording as on 2015–2016 boards. Post-2017 reform names in today's
// OSM (ЗДО, ліцей, КНП) are rolled back to the terms then in use.
// Safari before 16.4 rejects lookbehind, so the abbreviations keep the
// preceding non-letter in the match and put it back.
const period:[RegExp,string][]=[
  [/заклад дошкільної освіти/gi,'дошкільний навчальний заклад'],[/(^|\P{L})ЗДО(?!\p{L})/gu,'$1ДНЗ'],
  [/заклад загальної середньої освіти/gi,'загальноосвітній навчальний заклад'],[/(^|\P{L})КНП(?!\p{L})/gu,'$1КУ'],
  [/комунальне некомерційне підприємство/gi,'комунальна установа']]
const fallback:Record<Kind,string>={school:'Загальноосвітня школа',kindergarten:'Дошкільний навчальний заклад',hospital:'Міська лікарня',
  clinic:'Поліклініка',university:'Університет',college:'Коледж',culture:'Будинок культури',library:'Бібліотека',civic:'Адміністрація'}
const short:Record<Kind,string>={school:'Школа',kindergarten:'Дитячий садок',hospital:'Лікарня',clinic:'Поліклініка',
  university:'Університет',college:'Коледж',culture:'Будинок культури',library:'Бібліотека',civic:'Адміністрація'}
// The word on the fascia follows the real name when it has one.
const words=['вечірня школа','школа','гімназія','ліцей','колегіум','дитячий садок','ясла-сад','пологовий будинок','лікарня','поліклініка',
  'диспансер','амбулаторія','клініка','університет','академія','інститут','коледж','училище','театр','будинок культури','палац культури',
  'бібліотека','суд','поліція','адміністрація','райвиконком']
export function periodName(name:string){
  return period.reduce((s,[re,to])=>s.replace(re,to),name).replace(/№\s+/g,'№').replace(/\s+/g,' ').trim()
}
const numberIn=(s?:string)=>{const m=/№\s*(\d+)/.exec(s??'');return m?Number(m[1]):undefined}
function wrap(text:string,width:number){
  const lines:string[]=[]
  for(const word of text.split(' ')){
    const last=lines.at(-1)
    // A number never starts a line: «№94» stays with «школа».
    if(last!==undefined&&((last+' '+word).length<=width||word.startsWith('№')))lines[lines.length-1]=last+' '+word
    else lines.push(word)
  }
  return lines
}
// Matviivka school records before 2021 and the district teachers'
// announcements in February and November 2016 (docs/porches.md).
const campusBoards=new Map([
  ['w1568762909',{title:'ЗНВК «ВСЕСВІТ»',lines:['ВІЛЬНЯНСЬКА РАЙОННА РАДА','МАТВІЇВСЬКИЙ ЗНВК','«ВСЕСВІТ»','С. МАТВІЇВКА']}]
])
const schoolBoard=(i:Institution)=>i.kind==='school'&&i.main&&i.campus&&campusBoards.get(i.campus.id)

// Board lines: owner, name wrapped to 24 characters (at most three), city.
export function plaque(i:Institution):string[]{
  const board=schoolBoard(i)
  if(board)return [...board.lines]
  const name=periodName(i.name??fallback[i.kind]+(i.number?' №'+i.number:''))
  // Private clinics and institutes carry no council line.
  const owner=/приватн/i.test(name)||!/[а-яіїєґ]/i.test(name)?undefined:/обласн/i.test(name)?'Запорізька обласна рада':
    i.kind==='university'||i.kind==='college'?'Міністерство освіти і науки України':'Запорізька міська рада'
  return [...owner?[owner]:[],...wrap(name,24).slice(0,3),'м. Запоріжжя'].map(s=>s.toUpperCase())
}
// Large fascia letters over the porch: the kind and number, readable from the street.
export function fascia(i:Institution){
  const board=schoolBoard(i)
  if(board)return board.title
  const name=i.name&&periodName(i.name),n=i.number??numberIn(i.name)
  if(name&&name.length<=20)return name.toUpperCase()
  const word=words.find(w=>name?.toLowerCase().includes(w))
  return ((word??short[i.kind])+(n?' №'+n:'')).toUpperCase()
}

function orient(b:Building,i:Institution,roads:Segments<Road>){
  // buildings.ts draws each wall on a clockwise ring; +d on a Face points outwards.
  const ring=area(b.p)<0?b.p:b.p.slice().reverse()
  const lengths=ring.map((a,k)=>dist(a,ring[(k+1)%ring.length])),longest=Math.max(...lengths)
  const roadAt=(x:number,z:number)=>{
    let d=60
    for(const [a,c,r] of roads.near(x,z,60))if(drive(r))d=Math.min(d,dist([x,z],nearest(x,z,a,c))-r.w/2)
    return d
  }
  let best:Front|undefined,score=Infinity
  for(const [k,a] of ring.entries()){
    const c=ring[(k+1)%ring.length],w=lengths[k]
    if(w<Math.max(6,longest*.45))continue
    const u=[(c[0]-a[0])/w,(c[1]-a[1])/w],normal:Point=[-u[1],u[0]]
    // A mapped entrance node on this wall fixes the door; otherwise the middle.
    const mapped=b.entrances?.map(e=>(e[0]-a[0])*u[0]+(e[1]-a[1])*u[1]).find((t,n)=>{
      const e=b.entrances![n];return Math.abs((e[0]-a[0])*normal[0]+(e[1]-a[1])*normal[1])<.5&&t>0&&t<w
    })
    const width=Math.max(4,Math.min(porch[i.kind],w*.45))
    const at=Math.max(width/2+.5,Math.min(w-width/2-.5,mapped??w/2))
    const door:Point=[a[0]+u[0]*at,a[1]+u[1]*at]
    const s=roadAt(door[0]+normal[0]*15,door[1]+normal[1]*15)-.08*w-(mapped!==undefined?6:0)
    if(s<score){score=s;best={a,b:c,at,width,out:i.kind==='culture'?1.6:1.2,door,normal}}
  }
  return best
}

// Fence runs along the campus edge, with gaps for the gate, every road or
// path that crosses the line, building walls on the line and fences
// already mapped in OSM. Sampled every half metre, kept runs ≥ 1.5 m.
function fence(c:Campus,gates:Point[],roads:Segments<Road>,walls:Segments<Building>,mapped:Segments<MapDetail>,trunks:Segments<null>,entrances?:(x:number,z:number)=>boolean){
  const out:MapDetail[]=[],step=.5,gap=c.id===campus71?gateOpening71:2.3
  let run=0
  for(const [k,a] of c.p.entries()){
    const b=c.p[(k+1)%c.p.length],len=dist(a,b),n=Math.max(1,Math.round(len/step))
    // Candidates per 16 m of edge; each sample then tests a short list.
    const chunks=new Map<number,(x:number,z:number)=>boolean>()
    const test=(t:number)=>{
      const key=Math.floor(t*len/16)
      let hit=chunks.get(key)
      if(hit)return hit
      const lo=key*16/len,hi=Math.min(1,(key+1)*16/len)
      const m:Point=[a[0]+(b[0]-a[0])*(lo+hi)/2,a[1]+(b[1]-a[1])*(lo+hi)/2],reach=(hi-lo)*len/2+2
      const near=[...roads.near(m[0],m[1],reach+22)].filter(([p,q,r])=>within(m[0],m[1],p,q,reach+r.w/2+2))
      const lanes=near.filter(([,,r])=>drive(r)),ways=near.filter(([p,q,r])=>!drive(r)&&cross(a,b,p,q))
      const edges=[...walls.near(m[0],m[1],reach)],blocks=[...new Set(edges.map(e=>e[2]))]
      const lines=[...mapped.near(m[0],m[1],reach)],doors=gates.filter(g=>dist(g,m)<reach+gap),stems=[...trunks.near(m[0],m[1],reach)]
      hit=(x:number,z:number)=>!!entrances?.(x,z)||doors.some(g=>dist([x,z],g)<gap)||
        lanes.some(([p,q,r])=>within(x,z,p,q,r.w/2+1.2))||
        ways.some(([p,q])=>within(x,z,p,q,1.4))||
        edges.some(([p,q])=>within(x,z,p,q,.8))||blocks.some(w=>inside(x,z,w.p))||
        lines.some(([p,q])=>within(x,z,p,q,1.6))||stems.some(([p])=>dist([x,z],p)<1.4)
      chunks.set(key,hit)
      return hit
    }
    const blocked=(x:number,z:number)=>{
      const t=Math.max(0,Math.min(.999999,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/(len*len)))
      return test(t)(x,z)
    }
    let start=-1
    const flush=(end:number)=>{
      // The 2016 Honcharenka panorama shows the lower green mesh at
      // the east edge. It closes the campus without adding another gate.
      const lyceumSide=c.id===lyceum79Campus&&k===2
      const historicFront=c.id===lyceum79Campus&&k===3
      const historicMesh=historicFront||lyceumSide
      if(start>=0&&(end-start)*len/n>=1.5)out.push({id:`campus/${c.id}/${run++}`,kind:'fence',
        fenceType:historicMesh?'wire_mesh':'metal_bars',material:historicMesh?'green':undefined,height:lyceumSide?1.05:historicFront?1.46:1.6,
        p:[[a[0]+(b[0]-a[0])*start/n,a[1]+(b[1]-a[1])*start/n],[a[0]+(b[0]-a[0])*end/n,a[1]+(b[1]-a[1])*end/n]]})
      start=-1
    }
    for(let s=0;s<=n;s++){
      if(blocked(a[0]+(b[0]-a[0])*s/n,a[1]+(b[1]-a[1])*s/n))flush(s-1)
      else if(start<0)start=s
    }
    flush(n)
    // Two brick piers frame each street gate on this edge.
    const u=[(b[0]-a[0])/len,(b[1]-a[1])/len]
    for(const g of gates){
      if(dist(g,nearest(g[0],g[1],a,b))>.01)continue
      if(c.id===campus71&&g===gate71){
        // The grille is closed to traffic. Leave the two narrow side
        // openings clear in the same barrier data that drives collision.
        const prefix='campus/'+c.id
        for(const offset of gatePosts71)out.push({id:prefix+'/mint'+offset,kind:'wall',height:1.98,
          p:[yard71(offset-.22,0),yard71(offset+.22,0)]})
        out.push({id:prefix+'/grille',kind:'fence',fenceType:'metal_bars',height:1.74,
          p:[yard71(-1.45,0),yard71(1.45,0)]})
        continue
      }
      for(const side of [-1,1]){
        const x=g[0]+u[0]*side*(gap+.15),z=g[1]+u[1]*side*(gap+.15),t=(x-a[0])*u[0]+(z-a[1])*u[1]
        if(t>.3&&t<len-.3&&!blocked(x,z)){
          const p:Point[]=[[x-u[0]*.24,z-u[1]*.24],[x+u[0]*.24,z+u[1]*.24]]
          const id=`campus/${c.id}/pier${k}${side}`
          if(c.id===osnovaCampus)out.push({id,p,kind:'fence',fenceType:'garden',material:'green',height:1.87})
          else out.push({id,p,kind:'wall',material:'brick',height:c.id===lyceum79Campus?1.56:2.05})
        }
      }
    }
  }
  return out
}

// Asphalt walks and forecourts as polygons with bounds, for ground paint and
// for keeping grass tufts and shrubs off the paving.
type Paving=[x0:number,z0:number,x1:number,z1:number,p:Point[]]
let pavingGrid=new Map<number,Paving[]>()
export function walkRing({a,b,width}:Walk):Point[]{
  const l=dist(a,b)||1,nx=-(b[1]-a[1])/l*width/2,nz=(b[0]-a[0])/l*width/2
  return [[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],[b[0]-nx,b[1]-nz],[a[0]-nx,a[1]-nz]]
}
export function campusPaving(plan:CampusPlan,x0=-Infinity,z0=-Infinity,x1=Infinity,z1=Infinity){
  return [...plan.walks.map(walkRing),...plan.courts].filter(p=>p.some(([x,z])=>x>=x0-4&&x<=x1+4&&z>=z0-4&&z<=z1+4))
}
export function onCampusPaving(x:number,z:number){
  const list=pavingGrid.get(Math.floor(x/128)*65536+Math.floor(z/128))
  if(!list)return false
  for(let i=0;i<list.length;i++){
    const entry=list[i]
    if(x>=entry[0]&&x<=entry[2]&&z>=entry[1]&&z<=entry[3]&&inside(x,z,entry[4]))return true
  }
  return false
}

export function* planCampuses(city:City,bespoke:(id:number)=>boolean,surveyOnly=false){
  const plan:CampusPlan={fences:[],walks:[],courts:[]}
  const roads=new Segments<Road>(),walls=new Segments<Building>(),mapped=new Segments<MapDetail>()
  const campuses=city.campuses??[]
  const boxes=campuses.map(c=>[Math.min(...c.p.map(p=>p[0])),Math.min(...c.p.map(p=>p[1])),Math.max(...c.p.map(p=>p[0])),Math.max(...c.p.map(p=>p[1]))])
  const members=new Map<Campus,{b:Building,size:number}[]>(campuses.map(c=>[c,[]]))
  const gates:Point[]=[],open:Campus[]=[],ways=new Set(city.places.map(p=>p.way))
  // Surveyed trunks on the boundary: the fence stops short instead of running through a stem.
  const trunks=new Segments<null>()
  // Preserve input order for overlapping campuses. Most cells contain
  // none, so a distant building never scans every polygon in the city.
  const cells=new Map<number,number[]>()
  for(const [n,[l,t,r,d]] of boxes.entries()){
    for(let i=Math.floor(l/128);i<=Math.floor(r/128);i++)for(let j=Math.floor(t/128);j<=Math.floor(d/128);j++){
      const key=i*65536+j,list=cells.get(key)
      if(list)list.push(n);else cells.set(key,[n])
    }
  }
  const intersects=(l:number,t:number,r:number,d:number,m:number)=>{
    for(let i=Math.floor((l-m)/128);i<=Math.floor((r+m)/128);i++)for(let j=Math.floor((t-m)/128);j<=Math.floor((d+m)/128);j++){
      const list=cells.get(i*65536+j)
      if(!list)continue
      for(const n of list){
        const [a,c,e,f]=boxes[n]
        if(l<=e+m&&r>=a-m&&t<=f+m&&d>=c-m)return true
      }
    }
    return false
  }
  // The storefront audit consumes the same institution kinds and main
  // buildings but never needs to draw gates, entrances or fence segments.
  if(!surveyOnly){
    const near=(x:number,z:number,m:number)=>intersects(x,z,x,z,m)
    for(const r of city.roads)for(let k=1;k<r.p.length;k++)roads.add(r.p[k-1],r.p[k],r)
    for(const d of city.details??[])if(d.kind==='fence'||d.kind==='wall')for(let k=1;k<d.p.length;k++)mapped.add(d.p[k-1],d.p[k],d)
    for(const rows of vergeCrowns.values())for(const [x,z] of rows)if(near(x,z,2))trunks.add([x,z],[x,z],null)
    for(const [i,j,code] of city.trees?.pages??[])if(near(i*128+64,j*128+64,92))
      for(const [x,z] of decodeCrowns(i,j,code))if(near(x,z,2))trunks.add([x,z],[x,z],null)
  }
  const own=(campus:Campus)=>city.places.some(p=>inside(p.p[0],p.p[1],campus.p))
  for(const b of city.buildings){
    yield
    // Only walls near some campus can cut a fence run.
    if(!surveyOnly){
      let l=Infinity,t=Infinity,r=-Infinity,d=-Infinity
      for(const [x,z] of b.p){l=Math.min(l,x);t=Math.min(t,z);r=Math.max(r,x);d=Math.max(d,z)}
      if(intersects(l,t,r,d,3))for(const [k,a] of b.p.entries())walls.add(a,b.p[(k+1)%b.p.length],b)
    }
    const [x,z]=centre(b.p),size=Math.abs(area(b.p))
    const list=cells.get(Math.floor(x/128)*65536+Math.floor(z/128))
    const k=list?.find(n=>x>=boxes[n][0]&&x<=boxes[n][2]&&z>=boxes[n][1]&&z<=boxes[n][3]&&inside(x,z,campuses[n].p))
    const campus=k===undefined?undefined:campuses[k]
    if(campus)members.get(campus)!.push({b,size})
    const kind=size>=120?institutionKind(b,campus):undefined
    if(!kind||bespoke(b.id))continue
    institutions.set(b,{kind,main:!campus,campus,name:b.name??campus?.name,number:numberIn(b.name??campus?.name)})
  }
  for(const c of campuses){
    yield
    const list=members.get(c)!.sort((p,q)=>q.size-p.size)
    // Prefer a surveyed street entrance to the largest claimed block.
    const entry=piskyEntry(c,list)
    const main=(entry&&institutions.get(entry.building))??list.map(m=>institutions.get(m.b)).find(Boolean)
    if(main)main.main=true
    if(surveyOnly)continue
    // Gymnasium №50 and landmark places (the institute, the college, the station) have hand-built grounds.
    if(list.some(m=>m.b.id===gymnasiumId||ways.has(m.b.id))||own(c))continue
    const host=list.find(m=>institutions.get(m.b)===main)?.b
    if(c.id===campus71){
      // The main hall has its own facade. The largest remaining footprint
      // is an outbuilding and must not acquire the school's main entrance.
      gates.push(gate71)
      plan.courts.push(apron71,court71)
      plan.walks.push({a:[1087,775],b:[1104,795],width:3.2})
    }else if(c.id===lyceum79Campus&&host?.id===lyceum79){
      gates.push(lyceum79Gate)
      plan.courts.push(lyceum79Court,lyceum79RearPad)
      for(const [points,width] of [[lyceum79FrontWalk,3.0],[lyceum79YardWalk,2.45]] as const)
        for(let j=1;j<points.length;j++)plan.walks.push({a:points[j-1],b:points[j],width})
    }else if(main&&host){
      main.front=entry?.front??orient(host,main,roads)
      const f=main.front
      if(f){
        const step:Point=[f.door[0]+f.normal[0]*(f.out+2.6),f.door[1]+f.normal[1]*(f.out+2.6)]
        let g:Point|undefined,best=Infinity
        for(const [k,a] of c.p.entries()){const q=nearest(...step,a,c.p[(k+1)%c.p.length]);if(dist(q,step)<best){best=dist(q,step);g=q}}
        // Walk from the gate only if no other block stands in the way.
        const clear=g&&![...walls.near((g[0]+step[0])/2,(g[1]+step[1])/2,dist(g,step)/2+2)].some(([p,q,w])=>w!==host&&cross(step,g!,p,q))
        if(g&&clear&&best<80){gates.push(g);plan.walks.push({a:step,b:g,width:3})}
        const u=[f.b[0]-f.a[0],f.b[1]-f.a[1]],l=Math.hypot(u[0],u[1]),half=f.width/2+2
        const at=(s:number,o:number):Point=>[f.door[0]+u[0]/l*s+f.normal[0]*o,f.door[1]+u[1]/l*s+f.normal[1]*o]
        plan.courts.push([at(-half,0),at(half,0),at(half,f.out+5.5),at(-half,f.out+5.5)])
        if(host.id===gorobchikBuilding&&c.id===gorobchikCampus){
          plan.courts.push(gorobchikCourt,gorobchikShelterApron)
          for(let j=1;j<gorobchikWalk.length;j++)
            plan.walks.push({a:gorobchikWalk[j-1],b:gorobchikWalk[j],width:1.85})
        }
        if(host.id===sonechkoBuilding&&c.id===sonechkoCampus){
          plan.courts.push(sonechkoCourt,sonechkoTurn)
          for(let j=1;j<sonechkoWalk.length;j++)
            plan.walks.push({a:sonechkoWalk[j-1],b:sonechkoWalk[j],width:2.15})
        }
      }
    }
    if(c.id===titanCampus)gates.push(titanGate)
    if(c.id===osnovaCampus){
      gates.push(osnovaGate)
      plan.walks.push({a:[1748.8,1068.1],b:osnovaGate,width:3.15})
    }
    if(fenced.has(c.type))open.push(c)
  }
  if(surveyOnly)return plan
  // Neighbouring grounds share edges: fence each line once, gates of either side stay open.
  for(const c of open){
    yield
    const academy=c.id===academyCampus?members.get(c)?.find(({b})=>b.id===academy226)?.b:undefined
    const gate=universityGate(c.id,plan)
    const runs=fence(c,gates,roads,walls,mapped,trunks,academy?academyAccess(academy):gate)
    for(const r of runs)mapped.add(r.p[0],r.p[1],r)
    plan.fences.push(...runs)
  }
  // Stand-alone civic buildings face the street from their own outline.
  for(let bi=0;bi<city.buildings.length;bi++){
    if((bi&127)===127)yield
    const b=city.buildings[bi]
    const i=institutions.get(b)
    if(i&&!i.campus&&!i.front)i.front=nurseryEntrance(b,plan)??orient(b,i,roads)
  }
  return publishCampus(plan)
}

export function publishCampus(plan:CampusPlan){
  const grid=new Map<number,Paving[]>()
  for(const p of campusPaving(plan)){
    let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
    for(let i=0;i<p.length;i++){
      const x=p[i][0],z=p[i][1]
      if(x<x0)x0=x;if(z<z0)z0=z;if(x>x1)x1=x;if(z>z1)z1=z
    }
    const entry:Paving=[x0,z0,x1,z1,p]
    for(let i=Math.floor(x0/128);i<=Math.floor(x1/128);i++)
      for(let j=Math.floor(z0/128);j<=Math.floor(z1/128);j++){
        const k=i*65536+j,list=grid.get(k)
        if(list)list.push(entry);else grid.set(k,[entry])
      }
  }
  pavingGrid=grid
  return plan
}
