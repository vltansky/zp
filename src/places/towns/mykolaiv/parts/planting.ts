import * as T from 'three'
import {encodeSpecies,unifiedCanopyCard,unifiedLeaves} from '../../../../foliage.ts'
import {bloom} from '../../../../flowerbeds.ts'
import {Species} from '../../../../treeSurvey.ts'
import type {Site} from '../../../../landmarks.ts'

const stem=new T.CylinderGeometry(.27,.5,1,9)
const clump=new T.SphereGeometry(.5,7,5),petals=new T.PlaneGeometry()

/** A plane tree: pale blotched bark and a broad crown high above the walk. */
export function plane(s:Site,x:number,y:number,z:number,h:number,turn:number){
  const clear=h*.27,crown=h-clear,width=h*.72
  s.at(0,0,0)
  s.put(x,y+h*.19,z,h*.04,h*.4,h*.04,0x9b9480,stem)
  for(const k of [0,1,2])s.put(x,y+clear+crown*.48*(k?.93:1),z,width*(k?.94:1),crown*(k?.9:1),encodeSpecies(Species.maple),
    k%2?0xeef0dc:0xe2e8d0,unifiedCanopyCard,unifiedLeaves,turn+k*Math.PI/3)
}

/** A Lombardy poplar: a dark column with leaves almost to the ground. */
export function poplar(s:Site,x:number,y:number,z:number,h:number,turn:number){
  const clear=h*.07,crown=h-clear,width=h*.22
  s.at(0,0,0)
  s.put(x,y+h*.12,z,h*.03,h*.25,h*.03,0x6e6353,stem)
  // The poplar fills 16% of its leaf card, so the card is that much wider.
  for(const k of [0,1,2])s.put(x,y+clear+crown*.48,z,width/.16,crown,encodeSpecies(Species.poplar),
    0xb9c8a8,unifiedCanopyCard,unifiedLeaves,turn+k*Math.PI/3)
}

/** A flower strip along local z, from -length/2 to length/2. */
export function flowers(s:Site,length:number,width:number,y:(z:number)=>number,tints:readonly number[]){
  const n=Math.round(length/.62)
  for(let k=0;k<n;k++){
    const z=(k+.5)*length/n-length/2,g=y(z)
    s.put(0,g+.1,z,width,.42,.8,k%2?0x5d7a34:0x4f6a30,clump)
    for(const u of [-.25,.25])s.put(u*width,g+.3,z+u*.4,.8,.42,1,tints[(k+(u>0?1:0))%tints.length],petals,bloom,k*1.3+u)
  }
}
