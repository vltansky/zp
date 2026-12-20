// Ground truth and the current fallback for the same building with both
// measured fields hidden. Keep registry-derived estimates in a separate cohort.
import city from './city.json' with {type:'json'}
import {importSource} from '../qa/mount.mjs'

const {buildingStyle,estimatedFloors,readings}=await importSource(`
  export {buildingStyle} from './src/buildingStyle.ts'
  export {estimatedFloors} from './src/residential.ts'
  export {readings} from './src/housingReadings.ts'
`)
const controls=city.buildings.map(b=>{
  const registry=readings.has(b.id)&&estimatedFloors(b)
  if(b.levels==null&&!registry)return null
  return {actual:b.levels??registry,source:b.levels==null?'registry':'levels'}
})
// This map belongs to the isolated bundle in the audit process.
readings.clear()
city.buildings.forEach((b,i)=>{
  if(controls[i])controls[i].baseline=buildingStyle({...b,levels:undefined,height:undefined}).levels
})
process.stdout.write(JSON.stringify(controls))
