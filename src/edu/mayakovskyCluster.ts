import type {EduWorkstream} from './types.ts'

export const medicalBlock=354865190

// WS2. Маяковського, Зайцева and бульв. Центральний (ЗДМУ, music college, gymnasia 28, 71, 72).
// Only this workstream edits this file; src/edu/index.ts merges it.
export const mayakovskyCluster:EduWorkstream={
  bespoke:[],
  schoolNumbers:new Map(),
  wings:[],
  // Estimated daylight finishes. Surveyed material takes priority.
  finishes:new Map([
    [60908526,{wall:0xd9c5a7,base:0x73655c,brick:true}],
    [164367176,{wall:0xe5d7bc,base:0x935f4b,brick:false}],
    [103801283,{wall:0xd1ccc1,base:0x797970,brick:true}]
  ]),
  labels:new Map([[medicalBlock,'ЗДМУ'],[164367176,'Музична школа'],[194727930,'Ейдос']]),
  stairs:new Map(),
  profiles:new Map(),
  facades:new Map(),
  excluded:[]
}
