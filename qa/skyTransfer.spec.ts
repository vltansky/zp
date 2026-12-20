import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {BufferAttribute,BufferGeometry,Group,Mesh,MeshStandardMaterial} from 'three'
import {World} from '../src/geography.ts'
import {bakeSky,pageSky,type Roof} from '../src/skyTransfer.ts'
import {key,size} from '../src/grid.ts'
import {terrainStep} from '../src/lawnField.ts'

const row=size/terrainStep+1
const wall:Roof={p:[[72,0],[84,0],[84,128],[72,128]],height:18,tint:0xff0000}
const center=4*((row*row-1)/2)
test('open sky, height and reflected wall colour affect indirect light independently',()=>{
  assert.ok(bakeSky(0,0,[]).every(v=>v===0))
  const tall=bakeSky(0,0,[wall]),low=bakeSky(0,0,[{...wall,height:4}])
  assert.ok(tall[center]>low[center]&&low[center]>0)
  assert.ok(tall[center]<tall[center+1])
  assert.equal(tall[center+1],tall[center+2])
  assert.equal(tall[center+3],18)
  assert.deepEqual(bakeSky(0,0,[wall,wall]),tall)
})

test('nearby wings shade both sides of a streaming seam identically',()=>{
  const roofs=[{...wall,p:wall.p.map(([x,z]):[number,number]=>[x+64,z])}]
  const a=bakeSky(0,0,roofs),b=bakeSky(size,0,roofs)
  for(let j=0;j<row;j++){
    const k=j*row*4
    assert.deepEqual(a.slice(k+(row-1)*4,k+row*4),b.slice(k,k+4))
  }
})

test('real city pages share lighting at edges and upper walls regain open sky',()=>{
  const world=new World(JSON.parse(readFileSync('data/city.json','utf8')))
  const sample=(i:number)=>{
    const ground=new BufferGeometry()
    ground.setAttribute('position',new BufferAttribute(new Float32Array(row*row*3),3))
    const apply=pageSky(world,i,-2,ground)
    const sky=ground.attributes.skyLoss
    const at=sky.array.indexOf(Math.max(...sky.array))
    assert.ok(sky.array[at]>0)
    const n=Math.floor(at/3),x=size*i+n%row*terrainStep,z=-2*size+Math.floor(n/row)*terrainStep
    const g=new BufferGeometry(),mat=new MeshStandardMaterial()
    mat.userData.wallShade=true
    g.setAttribute('position',new BufferAttribute(new Float32Array([x,0,z,x,500,z]),3))
    g.setAttribute('normal',new BufferAttribute(new Float32Array([0,1,0,0,1,0]),3))
    apply(new Group().add(new Mesh(g,mat)))
    assert.ok(g.attributes.skyLoss.array[at%3]>0)
    assert.ok(g.attributes.skyLoss.array.slice(3).every(v=>v===0))
    return sky.array
  }
  const left=sample(-1),right=sample(0)
  for(let j=0;j<row;j++)for(let c=0;c<3;c++)
    assert.equal(left[(j*row+row-1)*3+c],right[j*row*3+c])
})

test('every populated page shares its sky transfer with adjacent populated pages',t=>{
  const world=new World(JSON.parse(readFileSync('data/city.json','utf8')))
  const ground=new BufferGeometry()
  ground.setAttribute('position',new BufferAttribute(new Float32Array(row*row*3),3))
  const pages=new Map<number,ArrayLike<number>>()
  for(const [id,cell] of world.cells){
    if(!cell.walls.length)continue
    pageSky(world,cell.i,cell.j,ground)
    pages.set(id,ground.attributes.skyLoss.array)
  }
  let edges=0
  for(const [id,a] of pages){
    const {i,j}=world.cells.get(id)!
    for(const dx of [0,1]){
      const b=pages.get(key(i+dx,j+1-dx))
      if(!b)continue
      edges++
      const stride=dx?row:1,start=dx?row-1:row*(row-1)
      for(let n=0;n<row;n++)for(let c=0;c<3;c++)
        assert.equal(a[(start+n*stride)*3+c],b[n*stride*3+c],`page ${i},${j} edge ${dx} sample ${n}`)
    }
  }
  assert.ok(edges>0)
  t.diagnostic(`${pages.size} pages, ${edges} shared edges`)
})
