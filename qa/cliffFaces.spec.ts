import {chornaFaces} from '../src/khortytsia/chornaFaces.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cliffFaces,quarryFaces} from '../src/cliffFaces.ts'

test('each cliff profile has a recessed dark joint between two exposed faces',()=>{
  for(const g of [...cliffFaces,...quarryFaces]){
    const p=g.getAttribute('position'),color=g.getAttribute('color')
    assert.ok(p.count<=320*3)
    assert.ok(p.array.every(Number.isFinite))
    const levels=new Set<number>()
    let seam=0,lip=0
    for(let i=0;i<p.count;i++){
      if(p.getZ(i)>-.3)continue
      if(color.getX(i)<.45){
        levels.add(Math.sign(p.getX(i)))
        seam=Math.max(seam,-p.getZ(i))
      }else lip=Math.max(lip,-p.getZ(i))
    }
    assert.ok(levels.has(-1)&&levels.has(1))
    assert.ok(lip>seam+.08)
  }
})

test('cliff meshes stay closed within the triangle budget per formation',()=>{
  for(const g of [...cliffFaces,...quarryFaces,...chornaFaces]){
    const p=g.getAttribute('position')
    // A Chorna buttress uses one mesh. Each older assembly uses four.
    const triangles=p.count/3
    if(chornaFaces.includes(g))assert.ok(triangles<=320)
    else assert.ok(4*triangles<=3*320)
    const edges=new Map<string,number>()
    const key=(i:number)=>[p.getX(i),p.getY(i),p.getZ(i)].join(',')
    for(let i=0;i<p.count;i+=3){
      for(let j=0;j<3;j++){
        const a=key(i+j),b=key(i+(j+1)%3)
        assert.notEqual(a,b)
        const forward=a+'|'+b
        edges.set(forward,(edges.get(forward)??0)+1)
      }
    }
    for(const [edge,count] of edges){
      assert.equal(count,1)
      assert.equal(edges.get(edge.split('|').reverse().join('|')),1)
    }
  }
})
