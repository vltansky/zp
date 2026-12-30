// Expand data/homeSurvey.json, the roof outlines that OSM lacks, and pack the
// estimated street fences of the same districts by page. Height, finish and
// age are unknown. See docs/places/home-survey.md.
import {surveyBase} from './src/surveyedHome.ts'
import {lotReach} from './src/lotFence.ts'
import {size} from './src/grid.ts'

const uses=['shed','house','industrial']

// Only id, type and p: the district split keeps a bare envelope for the rest
// of the city and loads the rings nearby (districtBuildings.mjs).
export function surveyedHomes(rows){
  return rows.map(([n,use,...flat])=>{
    const p=[]
    for(let i=0;i<flat.length;i+=2)p.push([flat[i]/10,flat[i+1]/10])
    return {id:surveyBase+n,type:uses[use],p}
  })
}

// Four signed 16-bit decimetre offsets and one style byte per span. A span
// near a seam goes to both pages for collision; lotFence.ts draws it once.
export function lotPages(rows){
  const pages=new Map(),r=lotReach,step=size*10
  for(const row of rows){
    const style=row[0],gate=row[1],q0=row[2],q1=row[3],q2=row[4],q3=row[5]
    const x=q0/10,z=q1/10,a=q2/10,c=q3/10,tag=style+16*gate
    const i0=Math.floor(((x<a?x:a)-r)/size),i1=Math.floor(((x>a?x:a)+r)/size)
    const j0=Math.floor(((z<c?z:c)-r)/size),j1=Math.floor(((z>c?z:c)+r)/size)
    for(let i=i0;i<=i1;i++){
      const ox=i*step
      for(let j=j0;j<=j1;j++){
        const oz=j*step,key=i*65536+j
        let entry=pages.get(key)
        if(!entry)pages.set(key,entry=[i,j,[]])
        entry[2].push(q0-ox,q1-oz,q2-ox,q3-oz,tag)
      }
    }
  }
  return Array.from(pages.values(),([i,j,flat])=>{
    const out=Buffer.allocUnsafe((flat.length/5)*9)
    for(let s=0,o=0;s<flat.length;s+=5,o+=9){
      out.writeInt16LE(flat[s],o)
      out.writeInt16LE(flat[s+1],o+2)
      out.writeInt16LE(flat[s+2],o+4)
      out.writeInt16LE(flat[s+3],o+6)
      out[o+8]=flat[s+4]
    }
    return [i,j,out.toString('base64')]
  })
}
