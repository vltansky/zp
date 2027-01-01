import type {EduWorkstream} from './types.ts'

// WS1. University quarter: Жуковського, Гоголя, Фортечна (ЗНУ, ЗНТУ, КПУ, technical lyceum, №15).
// Only this workstream edits this file; src/edu/index.ts merges it.
// Names and signs are those of 2015–2016: ЗНТУ became «Запорізька
// політехніка» only in 2019, so neither its signs nor plaques use that name.

// Post-war ЗНТУ teaching blocks drawn by campusHall (src/polytechnic.ts).
export interface Hall{
  // Survey edge (p[i] to p[i+1]) carrying the entrance canopy and the sign.
  front:number
  // Lettering over the canopy, as used in 2015.
  sign?:string
}

// OSM names these blocks «3/4 корпус НУЗП» and their campus «Запорізька
// політехніка». As archetype blocks the largest one carried that name on
// its plaque and fascia; a profile takes a block out of the archetype
// (geography.ts), so all four blocks of the campus are drawn here. Storeys:
// OSM for №3, the typical four for the rest. Plaster tints are estimates.
type Row=[id:number,levels:number,rise:number,tint:number,hall:Hall]
export const halls:readonly Row[]=[
  [60905921,5,3.5,0xe2d8c2,{front:1,sign:'ЗНТУ корпус №3'}],
  [60905859,4,3.6,0xdfd4bd,{front:4,sign:'ЗНТУ корпус №4'}],
  [968774570,4,3.6,0xd9d3c6,{front:3,sign:'ЗНТУ'}],
  [60905871,2,3.6,0xd8cdb8,{front:7}]
]

export const universityQuarter:EduWorkstream={
  bespoke:[],
  schoolNumbers:new Map(),
  wings:[],
  // Estimated finishes (no dated 2015 photo): silicate brick lyceum and its
  // annex, rendered №15 on a grey plinth. Both keep the school archetype.
  finishes:new Map([
    [300805624,{wall:0xd9d4c8,base:0x7d776d,brick:true}],
    [300805625,{wall:0xd9d4c8,base:0x7d776d,brick:true}],
    [353802200,{wall:0xe2cfa9,base:0x8b8174,brick:false}]
  ]),
  // Map names in 2015 use: ЗНУ, ЗНТУ (not НУЗП), КПУ, the lyceum and the ДК.
  labels:new Map([
    [60905881,'ЗНУ'],[242350182,'ЗНТУ'],[353802201,'КПУ'],
    [300805624,'Технічний ліцей'],[165373102,'ДК ім. Дробязка']
  ]),
  stairs:new Map(),
  profiles:new Map<number,[number,number,number]>([
    ...halls.map(([id,levels,rise,tint]):[number,[number,number,number]]=>[id,[levels,rise,tint]]),
    [60905881,[3,4.8,0xc9ae89]]
  ]),
  facades:new Map(),
  excluded:[]
}
