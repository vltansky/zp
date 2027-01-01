import type {Building} from '../../types.ts'

// Two rows of independent plots at Molochna 65–82. See docs/places/molochna.md.
// Retain the corner shop, small secondary roofs and future mapped uses.
const homes=new Set([
  379668146,379668150,379666341,379666333,
  379663785,379663753,379706422,379706296,379706416,379706292,379706491,379706216,
  379663812,379663749,379663777,379706235,379706464,379706408,
])

export function molochnaHome(b:Building):Building{
  if(!homes.has(b.id)||b.type!=='yes'||b.name||b.shop)return b
  // The 158 m² plan is just over compactDwelling's limit. Follow the
  // neighbouring roofs only where no survey or prior estimate exists.
  const estimate=b.id===379706408&&b.levels==null&&b.height==null&&b.guess==null
  return {...b,type:'house',...estimate?{guess:1}:{}}
}
