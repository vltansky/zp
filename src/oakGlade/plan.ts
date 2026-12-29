import type {MapDetail} from '../mapDetail.ts'
import type {Building,City,Item,Place,Point,Road} from '../types.ts'

// The seven-hundred-year oak stands in Верхня Хортиця, now inside the map.
// Streets, house outlines, the ring path and the brook come from OpenStreetMap,
// in metres east and south of the trunk (node 2096126928).
export const oak:Point=[-8284.92,-2357.16]
const at=([x,z]:Point):Point=>[Math.round((oak[0]+x)*100)/100,Math.round((oak[1]+z)*100)/100]
/** Walkable ground around the trunk: the park, its streets and the nearest houses. */
const glade={x:oak[0]+14,z:oak[1]-4,r:92}
export const inGlade=(x:number,z:number,margin=0)=>Math.hypot(x-glade.x,z-glade.z)<glade.r-margin
/** The ring path has its own seats and no lamps. */
export const oakClear=(x:number,z:number)=>Math.hypot(x-oak[0],z-oak[1])<24

const ways:Road[]=[
  {id:110246448,type:'service',w:4.8,name:'вулиця Тараса Бульби',p:[[129,78.9],[78.7,49],[69.3,44.6],[60.8,40.8],[31.7,29.8],[12.7,21.8],[-0.1,16.1],[-11.3,11.2],[-18.2,6.5],[-27.5,-1.5],[-45.6,-17.5],[-66.3,-47.9],[-96.7,-84.7],[-116.6,-106.6],[-129,-119.3],[-130.2,-120.6]]},
  {id:186902330,type:'service',w:4.4,name:'вулиця Нечипора Дейкуна',p:[[-27.5,-1.5],[34.3,-100.4],[38.2,-106.9],[39.7,-110.8],[40.1,-113.3],[34.6,-132.2],[32.9,-139.1],[30.5,-143.9],[25.6,-155.1],[22.7,-161.4],[16.1,-182]]},
  {id:110246408,type:'service',w:4.8,name:'вулиця Яворницького',p:[[168.5,25.3],[147.3,51.6],[129,78.9],[98.4,120.2],[80.9,142.5],[76.5,147],[72.1,150],[65.6,151],[60.9,151.4],[56.7,150.3],[44.8,144.5],[35.3,139.1],[23.7,134.4],[11,130.7],[-6.9,121.9],[-40.6,99.1],[-151.5,31.5],[-177.8,16.1]]},
  {id:56234356,type:'footway',w:2.6,surface:'paving_stones',p:[[12.1,-11.3],[69.2,-35.7],[85.9,-47.8],[117.6,-68],[136.9,-79]]},
  {id:1468291730,type:'footway',w:2.4,surface:'sett',p:[[10.9,-12.6],[7.9,-14.5],[4.5,-15.6],[0.9,-15.8],[-2.6,-15.2],[-5.6,-14],[-8.2,-12.2],[-10.5,-9.8],[-12.1,-7],[-13.4,-2.4],[-13.2,2.4],[-11.4,6.8],[-8.4,10.5],[-4.3,13.1],[0.4,14.2],[5.2,13.9],[9.6,12],[13.2,8.8],[15.7,4.7],[16.7,0],[16.2,-4.7],[14.2,-9.1],[12.1,-11.3],[10.9,-12.6]]},
  {id:1468291729,type:'footway',w:2.4,surface:'sett',p:[[-0.1,16.1],[0.4,14.2]]},
]
const homes:[id:number,p:Point[]][]=[
  [378381968,[[-31.6,-38.7],[-25.1,-46.6],[-18.2,-41],[-24.7,-33.1]]],
  [378381881,[[18.1,-38.6],[30.9,-52.7],[37.7,-46.6],[24.9,-32.5]]],
  [378554223,[[69.8,32.6],[61,27],[66.5,18.6],[75.2,24.3]]],
  [378554113,[[-21.5,77.1],[-13.7,64.8],[-3.2,71.5],[-11,83.8]]],
  [1304526791,[[2,70.9],[17.3,78.9],[10.9,91.2],[-4.4,83.2]]],
  [378554211,[[84.2,33.3],[78.1,28.3],[83.7,21.5],[89.8,26.5]]],
  [378554069,[[63.1,60.5],[67.3,54.2],[78,61.4],[73.8,67.6]]],
  [378554052,[[-95.7,39.1],[-89.5,30.2],[-80,36.8],[-86.2,45.7]]],
  [378554045,[[92.6,44.1],[86.3,38.3],[95.9,28],[102.2,33.9]]],
  [378554248,[[33.1,92.9],[38.5,83.9],[45,87.7],[42.6,91.7],[51.3,97],[48.3,102]]],
  [378381767,[[-79.8,-72.3],[-74.4,-77.2],[-67.6,-69.7],[-73,-64.8]]],
  [378381940,[[-104.7,-45.2],[-99.2,-50.7],[-90.4,-42],[-95.9,-36.5]]],
  [378381952,[[-85.4,-85.8],[-76,-94.3],[-69.3,-87],[-78.7,-78.5]]],
  [378554157,[[-125.6,10.6],[-121.6,3.6],[-114.2,7.9],[-118.2,14.8]]],
  [378554150,[[111.5,57.7],[102.8,51.1],[112.4,38.5],[121.1,45]]],
  [378554085,[[-58,101.6],[-48.7,107.2],[-53.9,115.8],[-63.2,110.2]]],
  [378554084,[[-44.8,110.5],[-35.1,116.3],[-41.8,127.4],[-51.5,121.6]]],
  [378554002,[[94.7,78.8],[99.1,72.2],[106.9,77.4],[102.5,84]]],
  [378554001,[[-25.5,121.4],[-19.8,125.2],[-25.6,133.6],[-31.2,129.8]]],
  [378554172,[[-106.5,70.7],[-98.7,75.3],[-104.4,84.8],[-112.2,80.1]]],
  [378554020,[[-132.5,67],[-127.8,58.9],[-119.9,63.5],[-124.6,71.5]]],
  [378554215,[[-152.5,6.3],[-147.4,-2.3],[-138,3.2],[-143.1,11.8]]],
  [378381769,[[18.2,-157.1],[22.3,-145.4],[12.3,-141.9],[8.1,-153.5]]],
  [378554151,[[-38,149.8],[-31.4,138.6],[-18.7,145.9],[-25.2,157.2]]],
  [378381875,[[-118.7,-115.4],[-112.3,-120.9],[-100.4,-107],[-106.9,-101.5]]],
  [378381794,[[-144.6,-85.6],[-135.5,-93.2],[-125.2,-80.9],[-134.3,-73.3]]],
  [378554103,[[-156.3,54.5],[-150.3,45.6],[-144.7,49.4],[-150.7,58.3]]],
  [378554077,[[137.7,80],[143.7,74.3],[149.1,79.9],[143.2,85.6]]],
  [378381774,[[122.1,-112.9],[129.9,-116.5],[132.8,-110.2],[125,-106.6]]],
  [378381787,[[119.7,-120.3],[116.9,-126.8],[125.3,-130.4],[128.1,-123.9]]],
  [378554209,[[-171.6,34.7],[-163.2,39.7],[-169.2,49.7],[-177.6,44.7]]],
  [378381770,[[116.7,-132.9],[114,-139.2],[121.1,-142.2],[123.8,-135.9]]],
  [378381987,[[5,-188.9],[8.2,-179.2],[3.9,-177.9],[2.8,-181.2],[-0.8,-180],[-2.9,-186.3]]],
  [378554105,[[165.1,62],[171.8,56],[178.4,63.1],[171.7,69.2]]],
]
export const brook:Point[][]=[
  [[42.7,-124.2],[55,-119.6],[63.4,-114.8],[67.4,-108.8],[73.4,-95.6],[80.3,-72.7],[76.3,-65.5],[69.8,-59.9],[65.8,-51.9]],
  [[72.3,-35.1],[77,-30.8],[84.3,-27.9],[94.3,-26.3],[105.5,-30.4],[115.2,-32.4],[125.2,-28.8],[138,-20.4],[148.9,-17.2]]
]
// Pedunculate oaks along the alley and round the lawn. The photographs show
// them close behind the fence; the exact spots are estimated.
const alley=[16,25,34,43,52,61,70,79].flatMap((d,i):[number,number,number][]=>{
  const u=.92,v=-.393,n=i%2?.4:-.3
  return [[12+u*d+v*4.9,-11+v*d-u*4.9+n,15+i%3],[12+u*d-v*4.9,-11+v*d+u*4.9+n,14+(i*2)%3]]
}).filter(([x,z])=>Math.hypot(x-61,z+44)>9&&Math.hypot(x-70,z+44)>7)
const oaks:[x:number,z:number,h:number][]=[...alley,[-6.5,-21,12],[4,-24.5,14],[14.5,-22,13],[-1.5,-32,12],[23,-3,14],[27,8,13],[36,-9,12],[21.5,14.5,12],
  [38,17,13],[48,7,14],[-19,-10,11],[47,26,12],[58,-2,13],[30,-20.5,12]]
// Village gardens hide the end of the drawn streets.
const garden=()=>homes.flatMap(([id,p],i):[number,number,number][]=>{
  const x=p.reduce((s,q)=>s+q[0],0)/p.length,z=p.reduce((s,q)=>s+q[1],0)/p.length,out=Math.hypot(x,z)
  return Array.from({length:4},(_,k):[number,number,number]=>{
    const a=(id%97)*.7+k*1.7,r=10+(id+k*7)%5
    return [x+Math.sin(a)*r,z-Math.cos(a)*r,5+(i+k*3)%6+(out>90?2:0)]
  })
})
const segment=(x:number,z:number,[a,b]:Point,[c,d]:Point)=>{
  const t=Math.max(0,Math.min(1,((x-a)*(c-a)+(z-b)*(d-b))/((c-a)**2+(d-b)**2||1)))
  return Math.hypot(x-a-t*(c-a),z-b-t*(d-b))
}
// Each yard gets a front fence along its street, with a gap for the gate.
const fronts=()=>homes.flatMap(([id,p],i):MapDetail[]=>{
  const x=p.reduce((s,q)=>s+q[0],0)/p.length,z=p.reduce((s,q)=>s+q[1],0)/p.length
  let best=Infinity,line:[Point,Point]|undefined
  for(const r of ways)if(r.type==='service')r.p.forEach((q,k)=>{
    if(!k)return
    const d=segment(x,z,r.p[k-1],q)
    if(d<best&&Math.hypot(q[0]-r.p[k-1][0],q[1]-r.p[k-1][1])>7){best=d;line=[r.p[k-1],q]}
  })
  if(!line||best>34||id===378381881)return []
  const [[a,b],[c,d]]=line,l=Math.hypot(c-a,d-b),u=(c-a)/l,v=(d-b)/l,t=Math.max(3,Math.min(l-3,(x-a)*u+(z-b)*v)),side=Math.sign((x-a)*-v+(z-b)*u)||1
  const spot=(s:number,out=4.1):Point=>[a+u*(t+s)-v*side*out,b+v*(t+s)+u*side*out]
  const style=([{fenceType:'wood',material:'wood',height:1.6},{fenceType:'corrugated',material:'green',height:1.8},{fenceType:'hedge',height:1.3},{fenceType:'metal_bars',height:1.5}] as const)[id%4]
  return [[-11,-2],[1.2,11]].flatMap(([f,g],k):MapDetail[]=>{
    const run=[spot(f),spot(g)]
    return run.every(([m,n])=>open(m,n,1.3)&&Math.hypot(m,n)>24)?[{id:`oak/front${i}-${k}`,kind:'fence',estimated:true,...style,p:run.map(at)}]:[]
  })
})
const open=(x:number,z:number,room:number)=>ways.every(r=>r.p.every((q,i)=>!i||segment(x,z,r.p[i-1],q)>r.w/2+room))&&
  homes.every(([,p])=>p.every((q,i)=>segment(x,z,p.at(i-1)!,q)>room+1.2))
// Orchards, self-sown acacias and the willows of the brook between the plots.
const wild=():[number,number,number][]=>{
  const out:[number,number,number][]=[]
  for(let i=-13;i<=13;i++)for(let j=-13;j<=13;j++){
    const n=Math.imul(i*73+j*179+911,0x2c1b3c6d)>>>0,x=i*13.5+(n%97)/97*9-4.5,z=j*13.5+(n%89)/89*9-4.5,far=Math.hypot(x,z)
    if(far>182||n%7>(far>110?4:2)||Math.hypot(x-20,z+10)<48&&z<34)continue
    out.push([x,z,5+n%6+(far>110?3:0)])
  }
  return out
}
const trees=[...oaks.map(t=>[...t,'Quercus'] as const),...[...garden(),...wild()].filter(([x,z])=>open(x,z,1.2)&&Math.hypot(x,z)>30).map(t=>[...t,'unknown'] as const)]

const ring=(r:number,a:number):Point=>[r*Math.sin(a),-r*Math.cos(a)]
export const rail={r:12.4,gate:.02,gap:.09,height:.78}
/** Rail fence round the trunk, with a small picket gate to the north. */
export const railPosts=Array.from({length:29},(_,i)=>ring(rail.r+.22*Math.sin(i*2.3),rail.gate+rail.gap+i/28*(Math.PI*2-2*rail.gap)))
export const masts=[{foot:[-3.7,1.9],top:[-2.6,.7],h:14.6},{foot:[.9,-3.9],top:[.5,-1.6],h:15.4},{foot:[5.1,1.5],top:[3,.4],h:14.2}] as const
export const horse={x:8.6,z:-18.4,yaw:-1.9},bandura={x:-4.4,z:-19.2,yaw:.35},church={x:59.5,z:-45.2,yaw:.41,length:9.4,width:6}
export const stones=[{x:19.8,z:-7.6,r:.55,h:1.5},{x:-12.4,z:18.8,r:.5,h:1.35},{x:19.4,z:8.6,r:.42,h:1.7}] as const
export const figures=[{x:27,z:-24.6,h:1.7},{x:29.6,z:-23.4,h:1.25},{x:42.4,z:-16.5,h:1.5}] as const
export const board={x:3.4,z:22.6,yaw:Math.PI-.42},table={x:33,z:-1.6}
export const gateway={x:14.2,z:16.8,yaw:.56}

export const oakPlace:Place={id:'oak',name:'Запорізький дуб',current:'вул. Тараса Бульби, 14, Верхня Хортиця',p:at([2.2,15.9]),target:at([0,0]),
  note:'До сімсотлітнього дуба веде вулиця Тараса Бульби. Вулиці й контури будинків узято з мапи, дерево та огорожу відтворено за фотографіями.'}

export function withOakGlade(city:City):City{
  // Test cities and the opening district are cut-outs without the west bank.
  if(city.buildings.length<1000||city.bounds[0]>oak[0]||city.places.some(p=>p.id===oakPlace.id))return city
  const buildings=homes.map(([id,p],i):Building=>({id,type:'house',levels:id===378381881?2:1,guess:1,...i%3===1?{roof:'pyramidal'}:{},p:p.map(at)}))
  // The full western survey now supplies the streets and most houses.
  // Retain the handcrafted gardens and fill only genuinely absent outlines.
  const mapped=new Set(city.buildings.map(b=>b.id))
  const paths=new Set(city.roads.map(r=>r.id))
  const items=trees.map(([x,z]):Item=>({type:'tree',p:at([x,z])}))
  const hedge=(id:string,p:Point[],height:number):MapDetail=>({id:'oak/'+id,kind:'fence',fenceType:'hedge',estimated:true,height,p:p.map(at)})
  const wood=(id:string,p:Point[]):MapDetail=>({id:'oak/'+id,kind:'fence',fenceType:'wood',material:'wood',estimated:true,height:1.5,p:p.map(at)})
  return {...city,places:[...city.places,oakPlace],buildings:[...city.buildings,...buildings.filter(b=>!mapped.has(b.id))],
    roads:[...city.roads,...ways.filter(r=>!paths.has(r.id)).map(r=>({...r,p:r.p.map(at)}))],
    items:[...city.items.filter(i=>i.type!=='tree'||i.p[0]!==oak[0]||i.p[1]!==oak[1]),...items],
    areas:[...city.areas,{type:'grass',p:([[-14,-26],[17,-76],[45,-80],[84,-52],[60,-30],[72,18],[58,36],[30,25],[2,12],[-24,-1.6]] as Point[]).map(at)}],
    details:[...city.details??[],hedge('west',[[-15.6,-15.5],[-5.4,-31.6],[3.4,-46]],1.25),hedge('south',[[24,22.8],[44,30.2],[56,35]],1.1),
      wood('yard-west',[[-20.2,-32.4],[-32.6,-32.5],[-39,-41]]),wood('yard-east',[[56.8,29.4],[66.4,14.6],[90,24]]),...fronts()],
    ...city.trees?{trees:{...city.trees,nodes:[...city.trees.nodes.filter(n=>n[3]!==2096126928),...trees.map(([x,z,h,genus],i):[number,number,string,number,number]=>[...at([x,z]),genus,i*37,h])]}}:{}}
}

export const oakRegions=[
  {id:'zaporizhzhia-oak',points:[at([-9,0]),at([9,0])],margin:6},
  {id:'zaporizhzhia-oak-stays',points:[at([-5,0]),at([5,0])],margin:4},
  {id:'zaporizhzhia-oak-yard',points:[at([-13,-20]),at([33,20])],margin:3},
  {id:'zaporizhzhia-oak-church',points:[at([church.x,church.z])],margin:9},
  {id:'zaporizhzhia-oak-brook',points:brook.flat().map(at),margin:3}] as const satisfies readonly {id:string;points:readonly Point[];margin:number}[]

type Line=(a:Point,b:Point,radius:number)=>void
export function oakBarriers(city:City,line:Line){
  if(!city.places?.some(p=>p.id===oakPlace.id))return
  const bar=(a:Point,b:Point,r:number)=>line(at(a),at(b),r)
  bar([0,0],[0,0],1.5)
  railPosts.forEach((p,i)=>bar(railPosts.at(i-1)!,p,.09))
  for(const m of masts)bar([...m.foot],[...m.foot],.18)
  const {x,z,yaw}=horse,[u,v]=[Math.sin(yaw)*.75,Math.cos(yaw)*.75]
  bar([x-u,z-v],[x+u,z+v],.36)
  bar([bandura.x-.6,bandura.z],[bandura.x+.6,bandura.z],.62)
  for(const s of stones)bar([s.x,s.z],[s.x,s.z],s.r)
  for(const f of figures)bar([f.x,f.z],[f.x,f.z],.3)
  bar([table.x,table.z],[table.x,table.z],.75)
  const c=Math.cos(board.yaw)*.85,s=Math.sin(board.yaw)*.85
  bar([board.x-c,board.z+s],[board.x+c,board.z-s],.08)
  for(const k of [-1.35,1.35])bar([gateway.x+Math.cos(gateway.yaw)*k,gateway.z-Math.sin(gateway.yaw)*k],[gateway.x+Math.cos(gateway.yaw)*k,gateway.z-Math.sin(gateway.yaw)*k],.16)
  const half=(church.length-church.width)/2,cc=Math.cos(church.yaw)*half,cs=Math.sin(church.yaw)*half
  bar([church.x-cc,church.z+cs],[church.x+cc,church.z-cs],church.width/2)
}
