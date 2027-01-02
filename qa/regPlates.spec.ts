import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'
import {drawPlate,fleetPlates,flagBlue,flagYellow,isZaporizhzhiaPlate,plateFields,plateLetters,type PlateKind} from '../src/regPlates.ts'

const baked=JSON.parse(readFileSync('data/bakedPlates.json','utf8'))
const lock=JSON.parse(readFileSync('data/bakedPlates.lock.json','utf8'))
const sources=readdirSync('src').filter(f=>f.endsWith('.ts')).map(f=>[f,readFileSync('src/'+f,'utf8')] as const)

test('every vehicle registration is a Zaporizhzhia AP plate with the issued alphabet',()=>{
  assert.equal([...plateLetters].sort().join(''),'ABCEHIKMOPTX')
  for(const [model,number] of Object.entries(fleetPlates))assert.ok(isZaporizhzhiaPlate(number),model+' '+number)
  assert.equal(new Set(Object.values(fleetPlates)).size,Object.keys(fleetPlates).length)
  for(const bad of ['К 611 ХХ 97','A 835 PY 152','А835РУ152RUS','AA 0047 AO','PA 55678','AP 1968 ZA',
    'АР 1234 АК','AP 123 AK','AP 12345 AK','AP 1234 AKX','ap 1234 ak','AP 1234 AD'])
    assert.ok(!isZaporizhzhiaPlate(bad),bad)
})

type Op={op:string,style:string,x:number,y:number,w?:number,h?:number,text?:string}
function record(kind:PlateKind,number:string){
  const ops:Op[]=[]
  const pen={fillStyle:'',font:'',
    fillRect(x:number,y:number,w:number,h:number){ops.push({op:'rect',style:String(this.fillStyle),x,y,w,h})},
    fillText(text:string,x:number,y:number){ops.push({op:'text',style:String(this.fillStyle),x,y,text})}}
  drawPlate(pen as unknown as CanvasRenderingContext2D,number,kind,512,112)
  return ops
}

test('plates carry the blue-over-yellow flag and UA on the left, never a tricolour or region box',()=>{
  for(const kind of Object.keys(plateFields) as PlateKind[])for(const number of Object.values(fleetPlates)){
    const ops=record(kind,number)
    const blue=ops.find(o=>o.style===flagBlue)!,yellow=ops.find(o=>o.style===flagYellow)!
    const ua=ops.find(o=>o.text==='UA')!,main=ops.find(o=>o.op==='text'&&o.text!=='UA')!
    assert.ok(blue&&yellow&&ua&&main)
    assert.equal(ops[2].style,flagBlue,'flag is the first mark on the field')
    assert.ok(blue.y<yellow.y&&blue.x===yellow.x,'blue stripe above yellow')
    assert.ok(blue.x+blue.w!<main.x&&ua.x<main.x&&main.x<112,'flag strip on the left of the number')
    assert.ok(ua.y>yellow.y+yellow.h!,'UA below the flag')
    assert.equal(main.text!.replace(/ +/g,' '),number)
    assert.equal(ops.filter(o=>o.op==='rect').length,4,'border, field and two flag stripes only')
    assert.equal(ops[1].style,plateFields[kind])
    for(const o of ops){
      assert.ok(!/RUS/i.test(o.text??''))
      assert.ok(!['#d52b1e','#ff0000','#0039a6','#e4181c'].includes(o.style.toLowerCase()),'no Russian tricolour')
    }
  }
  assert.equal(plateFields.private,'#dddcd1')
  assert.equal(plateFields.transit,'#f5c400')
  assert.throws(()=>record('private','К 611 ХХ 97'))
})

test('game code takes every registration from the fleet table',()=>{
  const russian=/\bRUS\b|[АВЕКМНОРСТУХ] ?\d{3} ?[АВЕКМНОРСТУХ]{2} ?\d{2,3}\b/
  for(const [file,text] of sources){
    assert.ok(!/\bplate\(\s*['"`]/.test(text),file+' passes a literal plate number')
    assert.ok(!russian.test(text),file+' contains a Russian registration')
    if(file!=='regPlates.ts')assert.ok(!/['"]AP +\d{4} +[A-Z]{2}['"]/.test(text),file+' hard-codes a registration')
  }
  const coachwork=sources.find(([f])=>f==='coachwork.ts')![1]
  for(const [,name] of coachwork.matchAll(/case '([^']+)'/g))assert.ok(name in fleetPlates,name)
  const buses=sources.find(([f])=>f==='busBody.ts')![1]
  assert.match(buses,/plate\(fleetPlates\[name\],'transit'\)/)
})

function images(asset:string){
  const b=readFileSync(asset),n=b.readUInt32LE(12),json=JSON.parse(b.toString('utf8',20,20+n)),bin=b.subarray(28+n)
  return (json.images??[]).map((image:{bufferView:number})=>{
    const v=json.bufferViews[image.bufferView]
    return createHash('sha256').update(bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength)).digest('hex')
  }) as string[]
}

test('baked plates in third-party car textures are the repainted Zaporizhzhia ones',()=>{
  for(const p of baked.plates){
    assert.ok(p.model in fleetPlates,p.model)
    const [x0,y0,x1,y1]=p.rect
    assert.ok(x1>x0&&y1>y0)
    assert.equal(Math.abs(p.right[0])+Math.abs(p.right[1]),1)
    assert.ok(p.right[0]*p.down[0]+p.right[1]*p.down[1]===0)
    assert.equal(images(p.asset)[p.image],lock[p.asset+'#'+p.image],p.asset+' image '+p.image+' needs node data/repaintPlates.mjs')
  }
  // Every car or bus model the game imports must be repainted or reviewed.
  const imported=new Set(sources.flatMap(([,t])=>[...t.matchAll(/from '\.\.\/(assets\/[\w-]+\.glb)'/g)].map(m=>m[1])))
  imported.delete('assets/sam-pedestrian.glb')
  imported.delete('assets/people.glb')
  imported.delete('assets/footballer.glb')
  imported.delete('assets/people-winter.glb')
  imported.delete('assets/fair-goods.glb')
  assert.ok(imported.size>=8)
  for(const asset of imported){
    const listed=baked.plates.some((p:{asset:string})=>p.asset===asset)
    assert.ok(listed||asset in baked.clean,asset+' has not been checked for baked plates')
    if(!listed&&!/atlases reviewed/.test(baked.clean[asset]))assert.equal(images(asset).length,0,asset)
  }
})

test('Octavia plates sit in the two imported holders, facing out with the slope of each rim',async()=>{
  const restore=Object.getOwnPropertyDescriptor(globalThis,'document')
  const pen={fillRect(){},fillText(){}}
  Object.assign(globalThis,{document:{createElement:()=>({getContext:()=>pen})}})
  try{
    const {coachwork}=await import('../src/coachwork.ts')
    const {Group,Vector3}=await import('three')
    const car=new Group()
    car.name='Skoda Octavia'
    coachwork(car)
    const plates=car.children.filter(o=>o.name==='Plate')
    assert.equal(plates.length,2)
    // Outer corners of the black GLB rims in metres after streetFleet normalisation.
    for(const [side,bottom,top,lowZ,highZ] of [[-1,.3957,.5127,-2.245,-2.242],[1,.7355,.8527,2.1532,2.1457]]){
      const plate=plates.find(o=>Math.sign(o.position.z)===side)!
      assert.ok(plate.getWorldDirection(new Vector3()).z*side>.99)
      for(const x of [-.24,.24])for(const y of [-.052,.052]){
        const point=plate.localToWorld(new Vector3(x,y,-.006))
        assert.ok(point.x>-.242&&point.x<.248)
        assert.ok(point.y>bottom&&point.y<top)
        const rim=lowZ+(highZ-lowZ)*(point.y-bottom)/(top-bottom)
        assert.ok(Math.abs(point.z-rim)<.002,JSON.stringify(point))
      }
    }
  }finally{
    if(restore)Object.defineProperty(globalThis,'document',restore)
    else Reflect.deleteProperty(globalThis,'document')
  }
})
