import type {EduWorkstream} from './types.ts'

// Looking at the inner court from the north-east. Measure from the
// south-east end of the classroom bar, back towards the low gym wing.
export const stair69={edge:5,center:.89,width:6.6,landing:1.66,count:3,rise:.58}
export const finish69={wall:0xc7bca6,base:0x93503b,brick:true}
export const stair96={edge:19,center:.56,width:5.8,landing:2.25,count:6,rise:1.16}
export const finish96={wall:0xd3cbb6,base:0xccc9c2,brick:true}
export const finish100={wall:0xe2d2c1,base:0x988a82,brick:true}

// The outer way of school 96 is now part of relation 22206015.
// 69 and 100 share the same grounds but have distinct addresses.
export const borodynskyi:EduWorkstream={
  schoolNumbers:new Map([[91462310,69],[22206015,96],[87141213,100],[154159415,109]]),
  bespoke:[91462310,22206015,87141213,154159415],wings:[],
  finishes:new Map([[91462310,finish69],[22206015,finish96],[87141213,finish100]]),labels:new Map(),
  stairs:new Map([[91462310,stair69],[22206015,stair96]]),profiles:new Map(),facades:new Map(),excluded:[]
}
