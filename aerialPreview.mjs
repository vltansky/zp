// Inline only what the opening camera sees. The renderer has no dependencies
// on external services, and the street scene never has to wait for a tile.
import {readFileSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {transformSync} from 'esbuild'
import {ShapeUtils,Vector2} from 'three'
import {cityPayload} from './cityPayload.mjs'
import {openingCity} from './openingCity.mjs'
import {World,random} from './src/geography.ts'
import {damFootprint} from './src/dniproHesFootprint.ts'
import {eastPowerhouseId,indexDamCrossings,spillwaySections,spillwayWay} from './src/dniproHesPlan.ts'
import {shoreline} from './src/shoreline.ts'
import {Player} from './src/motion.ts'
import {avenueCanopy} from './src/poliakCanopy.ts'
import {avenueLayout} from './src/avenueLayout.ts'
import {sobornyiTrees} from './src/sobornyiTrees.ts'
import {arrivalFraming} from './src/arrivalFraming.ts'
import {initialAtmosphere,previewLighting} from './src/lightingProfile.ts'

// Seconds, eye X/Z, height above the starter lane, bearing, tilt from vertical.
// The first bend follows the crest of DniproHES, then lines up with Sobornyi.
function flightPath(x,z,yaw){
  return [
    [0,-2760,-485,550,.40,.54],
    [3.25,-2250,-1890,525,.86,.44],
    [4.8,-1974,-2203,455,1.62,.38],
    [6.2,-1629,-2099,410,2.27,.40],
    [7.6,-1410,-1797,375,2.65,.42],
    [9.1,-1120,-1450,345,yaw,.53],
    [11,-692,-1100,283,yaw,.56],
    [12.9,-295,-774,235,yaw,.51],
    [15,x-175*Math.tan(.37)*Math.sin(yaw),z+175*Math.tan(.37)*Math.cos(yaw),175,yaw,.37],
  ]
}

// The west sheet follows the island and reservoir, the finer east sheet
// overlaps the locks and runs beyond the starting junction.
export const sheets=[
  ['arrival-river',-3840,-3090,2816,3584],
  ['arrival-avenue',-1720,-2220,2230,3584],
]

export function previewData(payload){
  const bytes=Buffer.from(payload,'base64')
  const city=JSON.parse(gunzipSync(bytes))
  const world=new World(JSON.parse(gunzipSync(openingCity(bytes))))
  const player=new Player(world)
  player.place(world.city.places[0])
  if(!player.toggle('opening'))throw Error('No opening lane')
  const {x:cx,y:cy,z:cz,yaw}=player
  const distance=([x,z])=>Math.hypot(x-cx,z-cz)
  const route=flightPath(cx,cz,yaw)
  // Include the view ahead of the eye on both banks, not just a radius
  // around the parked car. Overlapping discs also cover the curved turns.
  const corridor=route.map(([,x,z,h,a,t])=>[x+h*Math.tan(t)*Math.sin(a),z-h*Math.tan(t)*Math.cos(a),Math.max(510,h*1.85)])
  // The tilted April view includes distant blocks beyond the old flight corridor.
  corridor.push([cx,cz,2350])
  const visible=([x,z],margin=0)=>corridor.some(([u,v,r])=>(x-u)**2+(z-v)**2<(r+margin)**2)
  const pack=p=>p.flatMap(([x,z])=>[Math.round(x*4)/4,Math.round(z*4)/4])
  const roads=[],buildings=[],areas=[],trees=[]
  for(const {p,w,lanes,type} of city.roads){
    if(!p.some(v=>visible(v,80)))continue
    const kind=type==='rail'||type==='tram'?2:type==='track'||type==='path'?1:0
    roads.push([w,lanes??Math.round(w/3.45),pack(p),kind])
  }
  for(const {p,type,holes=[]} of city.areas){
    if(type==='water'||(p.length>=3&&p.some(v=>visible(v,250))))
      areas.push([type,pack(p),...holes.map(pack)])
  }
  // The crest follows the mapped spillway sections. Heights in the preview are approximate.
  const dam=indexDamCrossings(city.roads,()=>0).get(spillwayWay)
  areas.push(['concrete',pack(damFootprint)])
  const runway=[]
  for(const {s,toe} of spillwaySections(dam)){
    const [x,,z]=dam.pos(s,toe),[a,,b]=dam.pos(s,-dam.profile.half)
    const [u,,v]=dam.pos(s,dam.profile.half+3.4)
    runway.push([u,v].map(t=>Math.round(t*4)/4))
    areas.push(['pier',pack([[x,z],[a,b]])])
  }
  // Same west hall outline as the full DniproHES model.
  const west={id:113308943,p:damFootprint.slice(44,50),height:27.3,type:'industrial'}
  for(const {p,levels,guess,height,id,roof:shape,type} of [...city.buildings,west]){
    if(p.length<3||(!p.some(v=>visible(v,90))&&distance(p[0])>1900))continue
    const corners=p.map(([x,z])=>new Vector2(x,z))
    if(!visible(p[0],90)&&Math.abs(ShapeUtils.area(corners))<125)continue
    const roof=ShapeUtils.triangulateShape(corners,[]).flat()
    if(!roof.length)continue
    const h=id===eastPowerhouseId?22.7:height??(levels??guess??3)*3.15
    const pitch=shape?shape==='hipped'||shape==='gabled':h<19&&type!=='industrial'&&h>5
    buildings.push([Math.round(h*10)/10,(Math.abs(id)%256)+(pitch?256:0),pack(p),roof])
  }
  // Canopy detections include false positives below the dam and in the locks.
  const water=city.areas.filter(a=>a.type==='water').map(shoreline)
  const wet=(x,z)=>water.some(hit=>hit(x,z))
  for(const [i,j,code] of city.trees.pages){
    if(!visible([i*128+64,j*128+64],92))continue
    const bytes=Buffer.from(code,'base64')
    let count=0
    for(let k=0;k<bytes.length;k+=3){
      if(wet(i*128+bytes[k]*.5+.25,j*128+bytes[k+1]*.5+.25))continue
      bytes.copyWithin(count,k,k+3)
      count+=3
    }
    if(count)trees.push([i,j,bytes.toString('base64',0,count)])
  }
  const stems=[]
  const add=(x,z,h,d)=>{
    if(!wet(x,z))stems.push([x,z,h,d].map(n=>Math.round(n*10)/10))
  }
  for(const tree of avenueCanopy(world))add(...tree)
  for(const page of sobornyiTrees(world).values())for(const [x,z] of page){
    const vary=random(Math.round(x*917+z*311)),h=9.4+vary()*4.6
    add(x,z,h,h*(.55+vary()*.15))
  }
  for(const page of avenueLayout(world).values())for(const f of page)
    if(f.kind==='tree')add(...f.p,f.shape[0],f.shape[3])
  for(const item of world.city.items)if(item.type==='tree')add(...item.p,9,5)

  // Heights in half metres. Sample the 2016 vegetation survey at twice
  // the terrain resolution so the strip of gardens survives the first zoom.
  const {terrain:t}=city,green=Buffer.from(city.green2016,'base64')
  const x0=-3850,z0=-3320,size=6400,n=256
  const hills=[],cover=[]
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const x=x0+i*size/n,z=z0+j*size/n
    hills.push(Math.round(t.h[(z-t.z)/t.step*t.nx+(x-t.x)/t.step]*2))
  }
  for(let j=0;j<n*2;j++)for(let i=0;i<n*2;i++){
    const x=Math.floor((x0+(i+.5)*size/(2*n)+4114)/10),z=Math.floor((z0+(j+.5)*size/(2*n)+3336)/10)
    const byte=green[z*572+(x>>1)]
    cover.push((z<0?0:x%2?byte&15:byte>>4)||7)
  }
  // Sentinel-2 composite from assets/satellite.jpg, pixels (26,2) to
  // (474,450). Registration matches aerial.ts. No fetch during the flight.
  const survey=readFileSync(new URL('./assets/arrival-survey.webp',import.meta.url),'base64')
  const foliage=readFileSync(new URL('./assets/open-oak_diffuse.webp',import.meta.url),'base64')
  const crossings=[]
  for(const item of world.city.items){
    if(item.type!=='crossing'||distance(item.p)>200)continue
    const {edge}=world.street(...item.p,false,true)
    if(edge)crossings.push([...item.p,Math.atan2(edge.b[1]-edge.a[1],edge.b[0]-edge.a[0]),edge.r.w])
  }
  return {route,survey,foliage,crossings,pose:[cx,cy,cz,yaw],x0,z0,size,n,hills,cover,roads,buildings,areas,trees,stems,runway}
}

export function posterScript(payload=cityPayload()){
  const data=previewData(payload)
  // Keep the fallback vegetation grid at 50 m. The baked sheets sample
  // the original vegetation and elevation grids at full resolution.
  data.cover=data.cover.filter((_,i)=>!(i%4)&&!(Math.floor(i/(2*data.n))%4))
  const packed=gzipSync(JSON.stringify(data),{level:9}).toString('base64')
  const sources=sheets.map(([name,x,z,size])=>{
    const path='assets/'+name+'.webp'
    const bytes=()=>readFileSync(new URL('./'+path,import.meta.url))
    const url='data:image/webp;base64,'+bytes().toString('base64')
    return [url,x,z,size]
  })
  const read=name=>readFileSync(new URL('./src/'+name+'.js',import.meta.url),'utf8')
  const lighting=previewLighting(initialAtmosphere.hour,initialAtmosphere.weather)
  return read('previewFlight')+'\nwindow.bake=canvas=>bakeApril("'+packed+'",'+JSON.stringify(sources)+','+JSON.stringify(lighting)+',canvas,'+JSON.stringify(arrivalFraming)+')'
}

export function previewScript(){
  const source=readFileSync(new URL('./src/previewClient.js',import.meta.url),'utf8')
  const layouts=readFileSync(new URL('./assets/arrival-layout.json',import.meta.url),'utf8')
  return transformSync(source+'\nlaunch('+JSON.stringify(arrivalFraming)+','+layouts+')',{minify:true,format:'iife',target:'es2020'}).code
}
