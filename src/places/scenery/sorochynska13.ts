import type {Building} from '../../types.ts'

// The 2019 five-storey tag conflicts with the two August 2016 views
// and the corrected address record. Retire the override on a new count.
export function sorochynska13(b:Building):Building{
  return b.id===200241867&&b.type==='apartments'&&b.number==='13'&&b.levels===5&&!b.height
    ?{...b,levels:9,roof:'flat'}:b
}
