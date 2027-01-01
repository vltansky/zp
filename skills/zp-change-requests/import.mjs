#!/usr/bin/env node
// Copies every note from the old Wix collection to the zp-player-notes Worker, with its id, date, status and media.
// Wix is only read. A note that is already in the Worker stays as it is there, so running this again is safe.
// change-requests.yml runs it until nothing is missing. By hand:
//   WIX_API_KEY=... ZP_NOTES_TOKEN=... node skills/zp-change-requests/import.mjs
import {call,jobToken,notesApi,wixSite} from './fetch.mjs'

const {WIX_API_KEY:wix,ZP_NOTES_TOKEN:token=jobToken}=process.env,size=20
const page=(paging,order)=>call(fetch,wix,'POST','/items/query',{dataCollectionId:wixSite.collection,returnTotalCount:true,query:{sort:[{fieldName:'_createdDate',order}],paging}},wixSite.api)
const here=async()=>(await call(fetch,token,'POST','/items/query',{query:{paging:{limit:1}}},notesApi)).total
let offset=0,added=0,total
if(process.argv.includes('--if-missing')){
  total=(await page({limit:1},'ASC')).pagingMetadata?.total
  const there=await here()
  if(total!==undefined&&there>=total){console.log(`Nothing to copy: Wix ${total}, Worker ${there}.`);process.exit()}
}
do{
  const found=await page({limit:size,offset},'ASC')
  const items=(found.dataItems??[]).map(({id,data})=>{
    const {_id,_createdDate,_updatedDate:_,_owner:__,...rest}=data
    return {id:id??_id,created:_createdDate?.$date??_createdDate,data:rest}
  })
  total??=found.pagingMetadata?.total
  if(!items.length)break
  added+=(await call(fetch,token,'POST','/items/import',{items},notesApi)).added
  offset+=items.length
  console.log(`${offset} read of ${total??'?'}, ${added} new in the Worker`)
}while(true)
const there=await here()
console.log(`Wix: ${offset}. Worker: ${there}.`)
if(there<offset)process.exitCode=1
