#!/usr/bin/env node
// Copies every note from the old Wix collection to the zp-player-notes Worker, with its id, date, status and media.
// Wix is only read. A note that is already in the Worker stays as it is there, so running this again is safe.
// The workflow does it with `gh workflow run change-requests.yml -f import=true`, or by hand:
//   WIX_API_KEY=... ZP_NOTES_TOKEN=... node skills/zp-change-requests/import.mjs
import {call,jobToken,notesApi,wixSite} from './fetch.mjs'

const {WIX_API_KEY:wix,ZP_NOTES_TOKEN:token=jobToken}=process.env,size=20
let offset=0,added=0,total
do{
  const page=await call(fetch,wix,'POST','/items/query',{dataCollectionId:wixSite.collection,returnTotalCount:true,
    query:{sort:[{fieldName:'_createdDate',order:'ASC'}],paging:{limit:size,offset}}},wixSite.api)
  const items=(page.dataItems??[]).map(({id,data})=>{
    const {_id,_createdDate,_updatedDate:_,_owner:__,...rest}=data
    return {id:id??_id,created:_createdDate?.$date??_createdDate,data:rest}
  })
  total??=page.pagingMetadata?.total
  if(!items.length)break
  added+=(await call(fetch,token,'POST','/items/import',{items},notesApi)).added
  offset+=items.length
  console.log(`${offset} read of ${total??'?'}, ${added} new in the Worker`)
}while(true)
const {total:there}=await call(fetch,token,'POST','/items/query',{query:{paging:{limit:1}}},notesApi)
console.log(`Wix: ${offset}. Worker: ${there}.`)
if(there<offset)process.exitCode=1
