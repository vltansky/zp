import type {Building,Point} from '../../types.ts'

// Street geometry is fixed. Recess the doors behind the mapped portico,
// leaving the two stage wings and the party wall of No. 43 in place.
export function maharFrontage(b:Building):Building{
  const p=b.p
  if(b.id===127596501&&p.length===12&&p[5][0]===5300.07&&p[6][1]===4127.37){
    const q=p.slice()
    for(const i of [4,5,6,7]){
      const d=i===5||i===6?6.55:2.3
      q[i]=[p[i][0]-.781*d,p[i][1]+.624*d]
    }
    return {...b,p:q}
  }
  if(b.id===235264257&&p.length===6&&p[1][0]===5221.69&&p[2][1]===4057.31){
    const q=p.slice()
    const inset=(i:number,d:number):Point=>[p[i][0]-.763*d,p[i][1]+.646*d]
    q[1]=inset(1,4.25)
    q[2]=inset(2,5.08)
    // The shallower shell no longer qualifies for estimated stair doors.
    // Preserve its two existing door positions on the unchanged yard wall.
    const entrances=b.entrances??[1/6,.5].map((t):Point=>[
      p[5][0]+t*(p[4][0]-p[5][0]),p[5][1]+t*(p[4][1]-p[5][1])])
    return {...b,p:q,entrances}
  }
  return b
}
