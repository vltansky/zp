import {tr} from './i18n.ts'
import {buildingStyle} from './buildingStyle.ts'
import {AddressIndex,parseQuery,type AddressData} from './addressSearch.ts'
import type {Building,Place,Point} from './types.ts'

export interface SurveyAddress extends Place {source:string;street:string;number:string}

// An address pin is an index entry, not a confirmed building or spawn point.
// A node inside a footprint does not establish which walls belong to it.
export function surveyAddresses(data:AddressData){
  const byId=new Map<string,SurveyAddress>()
  for(const [street,no,x,z,ref,guess] of data.addresses){
    const streetName=data.streets[street][0],name=streetName+', '+no
    const p:Point=[x,z],id='a'+ref
    const kind=ref[0]==='w'?'way':ref[0]==='r'?'relation':'node'
    const address:SurveyAddress={id,name,p,target:p,current:'',street:streetName,number:no,
      source:kind+'/'+ref.slice(1),note:guess?tr('Вулицю визначено за сусідніми будинками.'):''}
    byId.set(id,address)
  }
  let index:AddressIndex|undefined
  function search(text:string){
    if(!parseQuery(text).number)return []
    index??=new AddressIndex({...data,landmarks:[],crossings:[]})
    return index.addressRecords(text).slice(0,5).map(({ref,nearby})=>({place:byId.get('a'+ref)!,nearby}))
  }
  return {byId,search}
}

export type SurveyAddresses=ReturnType<typeof surveyAddresses>

export function addressOutlines(address:SurveyAddress,buildings:Building[]){
  if(address.id.startsWith('an'))return []
  const id=Number(address.id.slice(2))
  return buildings.filter(b=>b.id===id&&b.number===address.number)
}

// Compare the game's imported fields with its base volume. An explicit
// count can itself be an archive correction, not a current OSM reading.
export function addressStoreys(outlines:Building[]){
  const readings=outlines.map(b=>({input:b.levels,style:buildingStyle(b)}))
  const unique=(values:(number|undefined)[])=>[...new Set(values)].map(n=>n??tr('не вказано')).join(' / ')
  return {
    input:unique(readings.map(r=>r.input)),
    model:unique(readings.map(r=>r.style.levels)),
    differs:readings.some(r=>r.input!=null&&r.input!==r.style.levels),
    estimated:readings.some(r=>r.style.mass&&r.style.mass.levels!==r.input)
  }
}
