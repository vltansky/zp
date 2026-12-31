import test from 'node:test'
import assert from 'node:assert/strict'
import {importSource} from './mount.mjs'
import {packedWorld} from './packedWorld.ts'
import {clockwise} from '../src/storefronts.ts'

test('Afina glazing, lettering and the entrance frame face the avenue at every distance',async()=>{
  const mall=packedWorld.world.city.buildings.find(b=>b.id===312042813)!
  const ring=clockwise(mall.p),a=mall.p[9],b=ring[(ring.indexOf(a)+1)%ring.length]
  assert.deepEqual(b,mall.p[8])
  const {sample}=await importSource(`
    import {doorways} from './src/doorways.ts'
    import {Face,batches} from './src/masonry.ts'
    import {metalurhivBays} from './src/metalurhivBays.ts'
    export function sample(a,b,lod){
      const buf=batches(),f=new Face(a,b,buf),labels=[]
      const doors=[]
      doorways.set(buf,doors)
      const text=f.text.bind(f)
      f.text=(s,...args)=>{labels.push(s);text(s,...args)}
      const drawn=metalurhivBays(f,312042813,9,0,4.75,14.25,lod,[])
      return {drawn,doors,labels,glass:buf.glass.positions,signs:buf.sign.positions}
    }`)
  const [x,z]=a,w=Math.hypot(b[0]-x,b[1]-z)
  for(const lod of [0,1,2]){
    const {drawn,doors,labels,glass,signs}=sample(a,b,lod)
    assert.ok(drawn)
    assert.equal(doors.length,lod?0:1)
    for(const door of doors){
      assert.ok(door.nx>.75&&door.nz>.58)
      for(let d=.4;d<=3;d+=.2)
        assert.ok(!packedWorld.world.wall(door.x+door.nx*d,door.z+door.nz*d,.32))
    }
    assert.deepEqual([...new Set(labels)],['ТОРГОВИЙ ЦЕНТР','АФІНА'])
    assert.equal(glass.length,(3+3+6+19)*12)
    assert.ok(signs.length>0)
    for(const arr of [signs,glass])for(let i=0;i<arr.length;i+=3){
      const depth=-((arr[i]-x)*(b[1]-z)-(arr[i+2]-z)*(b[0]-x))/w
      assert.ok(Number.isFinite(arr[i+1])&&depth>.09&&depth<1.5,String(depth))
    }
  }
})
