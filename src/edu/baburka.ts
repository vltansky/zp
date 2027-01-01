import {school49,gym49,entry49} from '../places/scenery/school49.ts'
import {lyceum99,school32} from '../places/scenery/baburkaSchoolCourts.ts'
import type {EduWorkstream} from './types.ts'

// The numbers of schools 106 and 108 belong to their campuses, not to the
// street addresses on their classroom blocks. See docs/places/baburka.md.
export const baburka:EduWorkstream={
  schoolNumbers:new Map([[99145195,91],[99256205,92],[51014156,106],[50884890,108],[200241943,45]]),
  // Former №102 was already НВК «Молодь» in 2016. Keep its name on the map.
  // The secondary roofs share their respective school entrances and signs.
  bespoke:[school49,gym49,entry49,-lyceum99,-school32,99250334,99256205,98942006],wings:[200241859],finishes:new Map(),labels:new Map([[200241859,'НВК «Молодь»'],[99250334,'ПК Хортицький'],[98942006,'Дитяча бібліотека']]),
  stairs:new Map([
    [98942006,{edge:2,center:.5,width:4.5,landing:1.6,count:3,rise:-.01}],
    [99256205,{edge:5,center:.5,width:12.4,landing:2.15,count:6,rise:.8}]
  ]),
  profiles:new Map([[98942006,[1,3.54,0xd7d3c5]],[99250334,[2,7.57,0xe1ded2]]]),facades:new Map(),excluded:[]
}
