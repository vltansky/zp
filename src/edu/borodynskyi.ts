import type {EduWorkstream} from './types.ts'

// Looking at the inner court from the north-east. Measure from the
// south-east end of the classroom bar, back towards the low gym wing.
export const stair69={edge:5,center:.89,width:6.6,landing:1.66,count:3,rise:.58}
export const finish69={wall:0xc7bca6,base:0x93503b,brick:true}

// The outer way of school 96 is now part of relation 22206015.
// 69 and 100 share the same grounds but have distinct addresses.
export const borodynskyi:EduWorkstream={
  schoolNumbers:new Map([[91462310,69],[22206015,96],[87141213,100],[154159415,109]]),
  bespoke:[91462310],wings:[],finishes:new Map([[91462310,finish69]]),labels:new Map(),
  stairs:new Map([[91462310,stair69]]),profiles:new Map(),facades:new Map(),excluded:[]
}
