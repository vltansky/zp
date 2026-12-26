import * as T from 'three'
import {crownSprays,columnSprays} from './crownGeometry.ts'
import {fineCrown,most,nearTrees,type FineTree} from './fineCrown.ts'
import {fineLeaves,fineRange} from './foliage.ts'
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

const bark=new T.Color(0xbca892)

export class FineCrowns{
  readonly group=new T.Group()
  private parts=[false,true].map(column=>{
    const {crown,twigs}=fineCrown(column)
    return [new T.InstancedMesh(crown,fineLeaves,most),new T.InstancedMesh(twigs,limbBark,most)]
  })
  private shown?:readonly FineTree[]
  private at=new T.Vector3(Infinity,0,0)
  constructor(){
    for(const mesh of this.parts.flat()){
      mesh.receiveShadow=true
      mesh.frustumCulled=false
      // Empty but visible, so the opening warmup compiles its program.
      mesh.count=0
      mesh.setColorAt(0,bark)
      this.group.add(mesh)
    }
  }
  update(trees:readonly FineTree[],eye:T.Vector3,on:boolean){
    if(!on){
      fineRange.value=0
      for(const mesh of this.parts.flat())mesh.count=0
      this.shown=undefined
      return
    }
    if(trees===this.shown&&this.at.distanceToSquared(eye)<1)return
    this.shown=trees
    this.at.copy(eye)
    const near=nearTrees(trees,eye)
    fineRange.value=near.range
    for(const [column,[leaves,twigs]] of this.parts.entries()){
      const mine=near.trees.filter(tree=>+tree.column===column)
      for(const [i,tree] of mine.entries()){
        leaves.setMatrixAt(i,tree.matrix);leaves.setColorAt(i,tree.color)
        twigs.setMatrixAt(i,tree.matrix);twigs.setColorAt(i,bark)
      }
      for(const mesh of [leaves,twigs]){
        mesh.count=mine.length
        mesh.instanceMatrix.needsUpdate=true
        mesh.instanceColor!.needsUpdate=true
      }
    }
  }
}
