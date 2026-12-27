import * as T from 'three'
import {detailFrame} from './detailPlay.ts'
import {kioskAtlas} from './kioskAtlas.ts'
import {boardRadius,shopBoards} from './shopBoardPlan.ts'
import {box,metal,type Batch,type Blocker} from './streetBatch.ts'
import type {Cell,World} from './geography.ts'

const lean=.2,axis=new T.Vector3(1,0,0),up=new T.Vector3(0,1,0)
export function drawShopBoards(batch:Batch,w:World,c:Cell,lod:number,blocks:Blocker[]){
  if(lod>1)return
  for(const {p,angle:wall,label,tone} of shopBoards(w,c)){
    // Both leaves face people walking along the wall.
    const angle=wall+Math.PI/2
    batch.beginProp?.('board',p[0],w.height(...p),p[1])
    blocks.push([...p,boardRadius])
    const {block,rod,shadow}=detailFrame(batch,p,angle,w.height),atlas=kioskAtlas()
    shadow(0,0,.8)
    for(const s of [-1,1]){
      for(const k of [-1,1])rod([k*.27,.02,s*.24],[k*.27,1.02,s*.03],.032,0x8d9295)
      const turn=new T.Quaternion().setFromAxisAngle(up,-angle+(s<0?Math.PI:0)).multiply(new T.Quaternion().setFromAxisAngle(axis,-lean))
      const out=s*.142,x=p[0]-Math.sin(angle)*out,z=p[1]+Math.cos(angle)*out,y=w.height(...p)
      batch.stamp(box,metal,x,y+.53,z,.52,.86,.014,turn,tone)
      const lift=s*.135
      batch.stamp(atlas.label.get(label)!,atlas.material,p[0]-Math.sin(angle)*lift,y+.62,p[1]+Math.cos(angle)*lift,.48,.3,1,turn,0xffffff)
    }
    block([0,1.02,0],.56,.03,.08,0x8d9295)
    batch.endProp?.(blocks,blocks.length-1)
  }
}
