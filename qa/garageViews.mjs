// Matching isolated facade views, using the production city and collision index.
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {cityPayload} from '../cityPayload.mjs'
import {importSource,mount} from './mount.mjs'
import {withBrowser,shot} from './harness.mjs'

const {World,buildBuildings}=await importSource(`
 export {World} from './src/geography.ts'
 export {buildBuildings} from './src/buildings.ts'`)
const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64'))))
const poses=[
 ['krut',14,-298,5,-278],['krut-side',-12,-268,5,-278],
 ['almazna',3237,-5375,3250,-5376],['almazna-side',3245,-5358,3250,-5376],
 ['charivna',6905,1306,6921,1311],['steel',6029,5246,6040,5253],
 ['stalevariv',913,474,928,481],['prymachenko',1160,674,1170,666],['balcony',1168,681,1170,666]
]
await withBrowser(async browser=>{
 const {page,errors}=await mount(browser,`
 import * as T from 'three'
 const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true,preserveDrawingBuffer:true})
 renderer.setSize(900,520)
 document.body.style.margin='0'
 window.view=({parts,x,z,X,Z,y})=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,900/520,.05,240)
  scene.background=new T.Color(0xbad0df)
  scene.add(new T.HemisphereLight(0xfff9eb,0xc7bcae,1.72))
  const sun=new T.DirectionalLight(0xffefcc,2.1)
  sun.position.set(-4,7,-3);scene.add(sun)
  const ground=new T.Mesh(new T.PlaneGeometry(210,210),new T.MeshLambertMaterial({color:0x89877b}))
  ground.rotation.x=-Math.PI/2;ground.position.set(X,y-.04,Z);scene.add(ground)
  const unpack=s=>Uint8Array.from(atob(s),v=>v.charCodeAt(0)).buffer
  for(const [p,c,i] of parts){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.BufferAttribute(new Float32Array(unpack(p)),3))
   if(c)g.setAttribute('color',new T.BufferAttribute(new Float32Array(unpack(c)),3))
   if(i)g.setIndex(new T.BufferAttribute(new Uint32Array(unpack(i)),1))
   g.computeVertexNormals()
   scene.add(new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:!!c,side:T.DoubleSide})))
  }
  camera.position.set(x,y+2.2,z);camera.lookAt(X,y+1.55,Z);renderer.render(scene,camera)
  scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
 }`,{css:false,viewport:{width:900,height:520}})
 for(const [name,x,z,X,Z] of poses){
  const rows=world.city.buildings.filter(b=>b.p.some(([u,v])=>Math.hypot(u-X,v-Z)<40))
  const parts=[]
  const group=buildBuildings(rows,world.height,0,world.doors,[],(x,z,r)=>world.wall(x,z,r))
  const pack=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64')
  group.traverse(({geometry:g})=>{
   if(g)parts.push([pack(g.attributes.position.array),g.attributes.color&&pack(g.attributes.color.array),g.index&&pack(Uint32Array.from(g.index.array))])
  })
  await page.evaluate(p=>window.view(p),{parts,x,z,X,Z,y:world.height(X,Z)})
  await shot(page,process.argv[2],name)
 }
 assert.deepEqual(errors,[])
},process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{})
