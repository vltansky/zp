import type {Staircase} from './entrances.ts'

export const sobornyi169=176074424
export const sobornyi173=91461846
export type Quarter16Entry=Staircase&{form:'stone'|'blue'|'arched'|'exit';cheek?:number}

// The 1998 plans fix the bays. The 2013 heritage photographs and 2016
// panorama resolve their forms; the stair sizes are fitted to local grade.
export const quarter16Entries=new Map<number,Quarter16Entry[]>([
  [52501585,[
    {edge:3,center:.53,width:1.7,landing:.79,count:6,rise:0,flare:0,form:'arched',cheek:.36},
    {edge:3,center:.81,width:1.83,landing:.86,count:8,rise:0,flare:0,form:'stone',cheek:.48},
    {edge:5,center:.80,width:2.81,landing:.56,count:1,rise:0,flare:0,form:'exit'},
  ]],
  [sobornyi169,[
    {edge:3,center:.277,width:1.57,landing:.48,count:2,rise:0,flare:0,form:'stone'},
    {edge:3,center:.728,width:1.58,landing:.55,count:1,rise:0,flare:0,form:'stone'},
  ]],
  [sobornyi173,[
    {edge:3,center:.36,width:1.86,landing:.71,count:1,rise:0,flare:0,form:'stone'},
    {edge:5,center:.32,width:1.73,landing:.68,count:1,rise:0,flare:0,form:'blue'},
  ]],
])
