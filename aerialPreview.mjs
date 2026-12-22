// Inline only what the opening camera sees. The renderer has no dependencies
// or network requests, and the street scene never has to wait for a tile.
import {readFileSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {transformSync} from 'esbuild'
import {ShapeUtils,Vector2} from 'three'
import {cityPayload} from './cityPayload.mjs'
import {openingCity} from './openingCity.mjs'
import {World,random} from './src/geography.ts'
import {Player} from './src/motion.ts'
import {avenueCanopy} from './src/poliakCanopy.ts'
import {avenueLayout} from './src/avenueLayout.ts'
import {sobornyiTrees} from './src/sobornyiTrees.ts'

export function previewData(payload){
  const bytes=Buffer.from(payload,'base64')
  const city=JSON.parse(gunzipSync(bytes))
  const world=new World(JSON.parse(gunzipSync(openingCity(bytes))))
  const player=new Player(world)
  player.place(world.city.places[0])
  if(!player.toggle('opening'))throw Error('No opening lane')
  const {x:cx,y:cy,z:cz,yaw}=player
  const distance=([x,z])=>Math.hypot(x-cx,z-cz)
  const near=p=>p.some(v=>distance(v)<200)
  const pack=p=>p.flatMap(([x,z])=>[Math.round(x*4)/4,Math.round(z*4)/4])
  const roads=[],buildings=[],areas=[],trees=[]
  for(const {p,w,lanes} of city.roads){
    const r=w>6?1950:w>3?1350:750
    if(p.some(v=>distance(v)<r))roads.push([w,lanes??Math.round(w/3.45),pack(p)])
  }
  for(const {p,type,holes=[]} of city.areas){
    if(type==='water'||(p.length>=3&&p.some(v=>distance(v)<(type==='wood'?3500:1200))))
      areas.push([type,pack(p),...holes.map(pack)])
  }
  for(const {p,levels,guess,height,id} of city.buildings){
    if(p.length<3||distance(p[0])>1900)continue
    const corners=p.map(([x,z])=>new Vector2(x,z))
    if(!near(p)&&Math.abs(ShapeUtils.area(corners))<125)continue
    const roof=ShapeUtils.triangulateShape(corners,[]).flat()
    const h=height??(levels??guess??3)*3.15
    buildings.push([Math.round(h*10)/10,Math.abs(id)%4,pack(p),roof])
  }
  for(const [i,j,code] of city.trees.pages){
    if(distance([i*128+64,j*128+64])<1130)trees.push([i,j,code])
  }
  const stems=[]
  const add=(x,z,h,d)=>stems.push([x,z,h,d].map(n=>Math.round(n*10)/10))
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
  const x0=-1900,z0=-2470,size=4000,n=80
  const hills=[],cover=[]
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const x=x0+i*size/n,z=z0+j*size/n
    hills.push(Math.round(t.h[(z-t.z)/t.step*t.nx+(x-t.x)/t.step]*2))
  }
  for(let j=0;j<n*2;j++)for(let i=0;i<n*2;i++){
    const x=Math.floor((x0+(i+.5)*25+4114)/10),z=Math.floor((z0+(j+.5)*25+3336)/10)
    const byte=green[z*572+(x>>1)]
    cover.push((z<0?0:x%2?byte&15:byte>>4)||7)
  }
  // Sentinel-2 composite from assets/satellite.jpg, pixels (291,158) to
  // (547,414). Registration matches aerial.ts. No fetch during the flight.
  const survey=readFileSync(new URL('./assets/arrival-survey.webp',import.meta.url),'base64')
  const foliage=readFileSync(new URL('./assets/open-oak_diffuse.webp',import.meta.url),'base64')
  const crossings=[]
  for(const item of world.city.items){
    if(item.type!=='crossing'||distance(item.p)>200)continue
    const {edge}=world.street(...item.p,false,true)
    if(edge)crossings.push([...item.p,Math.atan2(edge.b[1]-edge.a[1],edge.b[0]-edge.a[0]),edge.r.w])
  }
  return {survey,foliage,crossings,pose:[cx,cy,cz,yaw],x0,z0,size,n,hills,cover,roads,buildings,areas,trees,stems}
}

export function previewScript(payload=cityPayload()){
  const packed=gzipSync(JSON.stringify(previewData(payload)),{level:9}).toString('base64')
  const read=name=>readFileSync(new URL('./src/'+name+'.js',import.meta.url),'utf8')
  const source=read('previewFlight')+'\n'+read('previewClient')+'\nlaunch("'+packed+'")'
  return transformSync(source,{minify:true,format:'iife',target:'es2020'}).code
}
