import * as T from 'three'
import {crownSprays,columnSprays} from './crownGeometry.ts'
import {fineCrown,most,nearTrees,type FineTree} from './fineCrown.ts'
import {arrivingLeaves,unifiedLeaves,fineLeaves,fineRange,fineStrength,shootLeaves} from './foliage.ts'
import {limbBark} from './limbBark.ts'

// The wide fans mark every tree that hands over, with its size, place and tint.
export function fineTrees(group:T.Object3D){
  const trees:FineTree[]=[]
  group.traverse(o=>{
    if(!(o instanceof T.InstancedMesh)||o.geometry!==crownSprays&&o.geometry!==columnSprays)return
    for(let i=0;i<o.count;i++){
      const tree={matrix:new T.Matrix4(),color:new T.Color(1,1,1),column:o.geometry===columnSprays}
      o.getMatrixAt(i,tree.matrix)
      if(o.instanceColor)o.getColorAt(i,tree.color)
      trees.push(tree)
    }
  })
  return trees
}

const bark=new T.Color(0xd6c8b2)

export class FineCrowns{
  readonly group=new T.Group()
  private parts=[false,true].map(column=>{
    const {crown,twigs}=fineCrown(column)
    return [new T.InstancedMesh(crown,fineLeaves,most),new T.InstancedMesh(twigs,limbBark,most)]
  })
  private readonly all=this.parts.flat()
  private cleared=true
  private shown?:readonly FineTree[]
  private at=new T.Vector3(Infinity,0,0)
  constructor(){
    for(const mesh of this.all){
      mesh.receiveShadow=true
      mesh.frustumCulled=false
      // Empty but visible, so the opening warmup compiles its program.
      mesh.count=0
      mesh.setColorAt(0,bark)
      this.group.add(mesh)
    }
  }
  update(trees:readonly FineTree[],eye:T.Vector3,on:boolean,dt=1){
    // Adaptive quality can change even while parked. Both sides of the
    // dither must see the same weight, including on a stationary frame.
    const step=dt/.4
    fineStrength.value=T.MathUtils.clamp(fineStrength.value+(on?step:-step),0,1)
    if(!fineStrength.value){
      if(!this.cleared){
        fineRange.value=0
        for(let i=0;i<this.all.length;i++)this.all[i].count=0
        this.shown=undefined
        this.cleared=true
      }
      return
    }
    this.cleared=false
    if(trees===this.shown&&this.at.distanceToSquared(eye)<1)return
    this.shown=trees
    this.at.copy(eye)
    const near=nearTrees(trees,eye)
    fineRange.value=near.range
    for(let column=0;column<2;column++){
      const [leaves,twigs]=this.parts[column]
      let n=0
      for(let k=0;k<near.trees.length;k++){
        const tree=near.trees[k]
        if(+tree.column!==column)continue
        leaves.setMatrixAt(n,tree.matrix);leaves.setColorAt(n,tree.color)
        twigs.setMatrixAt(n,tree.matrix);twigs.setColorAt(n,bark)
        n++
      }
      leaves.count=twigs.count=n
      leaves.instanceMatrix.needsUpdate=twigs.instanceMatrix.needsUpdate=true
      leaves.instanceColor!.needsUpdate=twigs.instanceColor!.needsUpdate=true
    }
  }
}

// A page is promoted by its centre, but a corner tree can already be well
// inside the 120 m shoot fade. Keep its two unchanged cards visible and
// introduce the additional foliage over several frames after commit.
export class CrownArrivals{
  private active=new Map<T.Group,{advance:(dt:number)=>boolean;finish:()=>void}>()
  get pending(){return this.active.size>0}
  // New distant pages have no previous silhouette. Fade both crossed
  // cards together, never the existing cards during a detail upgrade.
  start(group:T.Group,distant=false){
    const source=distant?unifiedLeaves:shootLeaves
    const meshes:T.InstancedMesh[]=[]
    group.traverse(o=>{
      if(o instanceof T.InstancedMesh&&o.material===source&&
        (distant||o.geometry===crownSprays||o.geometry===columnSprays))meshes.push(o)
    })
    if(!meshes.length)return
    const arrival={value:0},material=arrivingLeaves(source,arrival)
    for(const mesh of meshes)mesh.material=material
    let elapsed=0
    this.active.set(group,{
      advance(dt){
        elapsed+=dt
        arrival.value=T.MathUtils.smoothstep(elapsed,0,.55)
        return elapsed>=.55
      },
      finish(){
        for(const mesh of meshes)mesh.material=source
        material.dispose()
      }
    })
  }
  update(dt:number){
    for(const [group,fade] of this.active){
      if(!group.parent||fade.advance(dt)){
        fade.finish()
        this.active.delete(group)
      }
    }
  }
}
