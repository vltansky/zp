import type {EduWorkstream} from './types.ts'

// Number the classroom blocks, not the OSM school grounds. The first
// block is the building relation, distinct from the campus way 113220534.
export const pisky:EduWorkstream={
  schoolNumbers:new Map([[1586481,97],[112579543,103],[112678890,107],[112565559,110]]),
  finishes:new Map([
    [112678890,{wall:0xd0c8bb,base:0x365847,brick:true}],
    [112579543,{wall:0xd9d4c9,base:0x813832,brick:true}],
    [1586481,{wall:0xcac6ba,base:0x7a5346,brick:true}]
  ]),
  bespoke:[],wings:[],labels:new Map(),stairs:new Map(),profiles:new Map(),facades:new Map(),excluded:[]
}
