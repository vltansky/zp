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
  const pages=new Map()
  for(const [style,gate,...q] of rows){
    const [x,z,a,c]=q.map(v=>v/10),r=lotReach
    for(let i=Math.floor((Math.min(x,a)-r)/size);i<=Math.floor((Math.max(x,a)+r)/size);i++){
      for(let j=Math.floor((Math.min(z,c)-r)/size);j<=Math.floor((Math.max(z,c)+r)/size);j++){
        const key=i+','+j,bytes=Buffer.alloc(9)
        q.forEach((v,k)=>bytes.writeInt16LE(v-(k%2?j:i)*size*10,k*2))
        bytes[8]=style+16*gate
        if(!pages.has(key))pages.set(key,[i,j,[]])
        pages.get(key)[2].push(bytes)
      }
    }
  }
  return Array.from(pages.values(),([i,j,spans])=>[i,j,Buffer.concat(spans).toString('base64')])
}
