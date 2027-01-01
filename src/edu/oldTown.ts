import type {Road} from '../types.ts'
import type {EduWorkstream} from './types.ts'

// Poshtova 4, #766. The cut corner faces both streets. The threshold
// sits below mean grade on the lower side of the sloping campus.
export const gymnasium11=127568418
export const gymnasium11Stair={edge:13,center:.5,width:10.2,landing:1.46,count:5,rise:-1.32}
export const gymnasium11Walk:Road={id:-gymnasium11,type:'footway',surface:'paving_stones',w:4.2,
  p:[[5778.7,4678.9],[5763.2,4685],[5745,4690.9]]}

// WS5. Old Олександрівськ: Шкільна, Фортечна, Поштова (radio and trade colleges, №1, №2, №3, №44, №76, №11).
// Only this workstream edits this file; src/edu/index.ts merges it.
export const oldTown:EduWorkstream={
  bespoke:[],
  schoolNumbers:new Map(),
  wings:[],
  finishes:new Map(),
  labels:new Map(),
  stairs:new Map([[gymnasium11,gymnasium11Stair]]),
  profiles:new Map([[gymnasium11,[4,3.79,0xc79e80]]]),
  facades:new Map(),
  excluded:[]
}
