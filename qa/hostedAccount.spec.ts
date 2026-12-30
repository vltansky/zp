import {deepEqual,equal} from 'node:assert/strict'
import {test} from 'node:test'
import {createHostedAccount} from '../account/hostedAccount.mjs'

test('hosted account routes trust the Wix member, preserve guest access, and only deliver private media to its owner',async()=>{
  const alice='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
  const bob='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
  let owner:string|null=null, uploads=0
  const data=new Map()
  const origin='https://example.com'
  const handler=createHostedAccount({
    publicOrigin:()=>origin,
    currentMember:async()=>owner,
    store:{
      get:async(id:string)=>data.get(id),
      insertIfAbsent:async(id:string,record:object)=>{
        if(data.has(id))return false
        data.set(id,record)
        return true
      },
      save:async(id:string,record:object)=>{data.set(id,record)},
      remove:async(id:string)=>{data.delete(id)},
      photos:async(memberId:string)=>[...data.values()].filter(row=>row.memberId===memberId&&row.kind==='photo'),
    },
    media:{
      descriptor:async()=>undefined,
      uploadPrivate:async()=>({id:'private-'+ ++uploads,private:true,operationStatus:'READY'}),
      downloadPrivate:async(id:string)=>'https://example.com/temporary/'+id,
    },
  })
  const hit=(path:string,method='GET',body?:BodyInit,visible=owner??'',source=origin)=>{
    return handler(new Request('https://internal.example/api/zp/account'+path,{
      method,body,headers:{origin:source,'x-zp-member':visible,'content-type':method==='PUT'?'image/png':'application/json'},
    }))
  }
  deepEqual(await hit('/session').then(res=>res.json()),{member:null})
  equal((await hit('/photos','GET',undefined,alice)).status,401)
  const {url}=await hit('/login','POST','{}').then(res=>res.json())
  equal(new URL(url,origin).pathname,'/api/auth/login')
  owner=alice
  equal((await hit('/initialize','POST','{"nickname":"Козак","car":"Таврія"}',alice,'https://other.example')).status,403)
  equal((await hit('/initialize','POST','{"nickname":"Козак","car":"Таврія"}')).status,200)
  equal((await hit('/initialize','POST','{"nickname":"Replacement"}')).status,200)
  deepEqual(await hit('/session').then(res=>res.json()),{member:alice,profile:{nickname:'Козак',car:'Таврія'}})
  const png=new Uint8Array([137,80,78,71,13,10,26,10,1])
  const path='/photos/local-shot?date=1000'
  const requests=await Promise.all([hit(path,'PUT',png),hit(path,'PUT',png)])
  equal(requests.some(res=>res.status===200),true)
  equal(uploads,1)
  equal((await hit(path,'PUT',png)).status,200)
  deepEqual(await hit('/photos').then(res=>res.json()),{photos:[{id:'local-shot',date:1000}]})
  equal((await hit('/photos/local-shot')).status,200)
  owner=bob
  equal((await hit('/photos/local-shot','GET',undefined,alice)).status,409)
  equal((await hit('/photos/local-shot')).status,404)
  deepEqual(await hit('/photos').then(res=>res.json()),{photos:[]})
})
