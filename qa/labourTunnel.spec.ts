import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Mesh,Raycaster,Vector3} from 'three'
import type {Site} from '../src/landmarks.ts'
import {tunnel} from '../src/labourTunnel.ts'

test('the seven concrete rings have a clear bore, transverse window and upper opening',()=>{
  const parts:Mesh[]=[]
  const site={put(x,y,z,w,h,d,_color,geo,material){
    const mesh=new Mesh(geo,material)
    mesh.position.set(x,y,z)
    mesh.scale.set(w,h,d)
    mesh.updateMatrixWorld()
    parts.push(mesh)
  }} as Site
  tunnel(site)
  const hit=(x:number,y:number,z:number,dx:number,dy:number,dz:number,far=5)=>
    new Raycaster(new Vector3(x,y,z),new Vector3(dx,dy,dz).normalize(),0,far).intersectObjects(parts).length>0
  assert.ok(!hit(-5,.5,0,1,0,0,10))
  for(let i=-3;i<=3;i++)assert.ok(hit(i*1.25+.42,.5,1,0,0,-1))
  for(const side of [-1,1]){
    for(const x of [-2.65,-2.5,-2.35])assert.ok(!hit(x,.5,side,0,0,-side))
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16
      const through=(r:number)=>hit(-2.5+r*Math.cos(a),.5+r*Math.sin(a),side,0,0,-side)
      assert.ok(!through(.236)&&through(.263),String(a))
    }
  }
  assert.ok(!hit(1.25,1.5,1,0,-1,-1,1.3))
  assert.ok(hit(1.65,1.5,1,0,-1,-1,1.3))
})
