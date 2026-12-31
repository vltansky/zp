import type {EduWorkstream} from './types.ts'

// The numbers of schools 106 and 108 belong to their campuses, not to the
// street addresses on their classroom blocks. See docs/places/baburka.md.
export const baburka:EduWorkstream={
  schoolNumbers:new Map([[99145195,91],[99256205,92],[51014156,106],[50884890,108],[200241943,45]]),
  bespoke:[99250334,99256205],wings:[],finishes:new Map(),labels:new Map([[99250334,'ПК Хортицький']]),
  stairs:new Map([[99256205,{edge:5,center:.5,width:12.4,landing:2.15,count:6,rise:.8}]]),profiles:new Map([[99250334,[2,7.57,0xe1ded2]]]),facades:new Map(),excluded:[]
}
