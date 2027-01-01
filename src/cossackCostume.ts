import * as T from 'three'
import {PaintedKit} from './paintedKit.ts'
import {costumePiece} from './playerScan.ts'
import {isCossack} from './cossackRite.ts'

// What the player puts on after «Посвята в козаки». Pieces are modelled in the
// bind pose of the character and hang on its bones, like shoes on the feet.
export function cossackCostume(body:T.Group,look:typeof import('./khortytsia/cossackLook.ts')){
  const {cloth,crimson,indigo,linen,moustache,papakha}=look
  let rig!:T.SkinnedMesh
  body.traverse(o=>{if(o instanceof T.SkinnedMesh)rig=o})
  const hang=(name:string,build:(k:PaintedKit)=>void)=>{
    // The skeleton remembers its bind pose, so the body may already be walking.
    const slot=rig.skeleton.bones.findIndex(b=>b.name===name),bone=rig.skeleton.bones[slot],k=new PaintedKit()
    build(k)
    const m=new T.Mesh(k.finish(),cloth)
    m.name=costumePiece
    m.matrixAutoUpdate=false
    m.matrix.multiplyMatrices(rig.skeleton.boneInverses[slot],rig.bindMatrix)
    m.castShadow=m.receiveShadow=true;m.visible=false
    bone.add(m)
    return m
  }
  const pieces=[
    hang('head',k=>{papakha(k,1.7,.036,1.06);moustache(k,1.603,.148,.9)}),
    hang('pelvis',k=>{
      k.turn([[.186,.925],[.2,1],[.186,1.08]],0,.008,indigo,.9)
      k.cord([[.12,1,.14],[.15,.86,.17],[.145,.7,.155]],.026,indigo,8)
    })]
  const dyed:[T.Color,number,number][]=[]
  body.traverse(o=>{
    if(!(o instanceof T.SkinnedMesh))return
    const m=o.material as T.MeshStandardMaterial
    const tint=m.name.endsWith('top')?linen:m.name.endsWith('bottom')?crimson:0
    if(tint)dyed.push([m.color,m.color.getHex(),tint])
  })
  let worn=false
  return ()=>{
    if(worn===isCossack())return
    worn=!worn
    for(const m of pieces)m.visible=worn
    for(const [c,own,tint] of dyed)c.setHex(worn?tint:own)
  }
}
