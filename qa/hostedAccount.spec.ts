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
      downloadPrivate:async(id:string)=>id==='private-1'?'data:image/png;base64,iVBORw0KGgoB':'',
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
  const home={p:[41,52],target:[42,51]}
  const saveSpawn=(spawn:unknown)=>hit('/save','POST',JSON.stringify({profile:{spawn}}))
  const point={kind:'point',p:[55,56]}
  for(const spawn of [{kind:'default'},{kind:'random'},{kind:'place',id:'island'},point]){
    equal((await saveSpawn({...spawn,label:'private'})).status,200)
    deepEqual((await (await hit('/session')).json()).profile.spawn,spawn)
  }
  equal((await saveSpawn({kind:'place',id:'bad id'})).status,400)
  equal((await saveSpawn({kind:'point',p:[1,null]})).status,400)
  const saveHome=(home:unknown,member=alice)=>hit('/save','POST',JSON.stringify({profile:{home}}),member)
  equal((await saveHome({...home,label:'private',p:[41,52]})).status,200)
  deepEqual((await (await hit('/session')).json()).profile.home,home)
  equal((await saveHome({p:[3,null],target:[0,0]})).status,400)
  equal((await saveHome(null,bob)).status,409)
  const last={p:[7,8],yaw:1,foot:false,season:'winter',weather:'Rain',hour:15.75,car:'Daewoo Lanos',recent:['stork']}
  const saveLast=(last:unknown)=>hit('/save','POST',JSON.stringify({profile:{last}}))
  equal((await saveLast({...last,label:'private'})).status,200)
  deepEqual((await (await hit('/session')).json()).profile.last,last)
  const change={r:'a'.repeat(64),t:'Лавка',at:5,p:[1,2],seen:true}
  await hit('/save','POST',JSON.stringify({profile:{changes:[{...change,label:'private'},{r:'x'}]}}))
  deepEqual((await (await hit('/session')).json()).profile.changes,[change])
  deepEqual((await (await hit('/session')).json()).profile.last,last)
  const progress={'zp-finds':'{"dam":{"at":1}}','zp-stats':'[["phone",30,110,[],1]]'}
  await hit('/save','POST',JSON.stringify({profile:{title:'scout'},progress}))
  await hit('/save','POST',JSON.stringify({progress}))
  const restored=await (await hit('/session')).json()
  equal(restored.profile.title,'scout')
  deepEqual(restored.profile.home,home)
  deepEqual(restored.profile.spawn,point)
  equal((await saveSpawn(null)).status,200)
  equal((await (await hit('/session')).json()).profile.spawn,undefined)
  owner=bob
  equal((await (await hit('/session')).json()).profile,undefined)
  owner=alice
  equal((await saveHome(null)).status,200)
  equal((await (await hit('/session')).json()).profile.home,undefined)
  deepEqual(restored.progress,progress)
  const update=(avatar:string)=>hit('/save','POST',JSON.stringify({profile:{avatar}}))
  await update('stork')
  equal((await (await hit('/session')).json()).profile.avatar,'stork')
  await update('https://example.com/tracker')
  equal((await (await hit('/session')).json()).profile.avatar,undefined)
  const png=new Uint8Array([137,80,78,71,13,10,26,10,1])
  const path='/photos/local-shot?date=1000'
  const requests=await Promise.all([hit(path,'PUT',png),hit(path,'PUT',png)])
  equal(requests.some(res=>res.status===200),true)
  equal(uploads,1)
  equal((await hit(path,'PUT',png)).status,200)
  deepEqual(await hit('/photos').then(res=>res.json()),{photos:[{id:'local-shot',date:1000}]})
  equal((await hit('/photos/local-shot')).status,200)
  const publish='/publish/local-shot'
  const view='?season=winter#photo/Mist/1/2/3/0/0/0/62/10/0/0/0/0'
  const post=()=>hit(publish,'POST',JSON.stringify({view})).then(r=>r.json())
  equal((await hit(publish,'GET').then(r=>r.json())).path,null)
  equal((await hit(publish,'POST',JSON.stringify({view:'https://other.example'}))).status,400)
  const shared=(await post()).path
  equal((await post()).path,shared)
  const route=shared.slice('/api/zp/account'.length)
  owner=null
  const html=await hit(route).then(r=>r.text())
  equal(html.includes('property="og:image" content="'+origin+shared+'/image.png"'),true)
  equal(html.includes('location.replace("/zp/'+view.replace('#','&via=published#')+'")'),true)
  const transfer=await hit(route+'?via=transfer').then(r=>r.text())
  equal(transfer.includes('location.replace("/zp/'+view.replace('#','&via=transfer#')+'")'),true)
  equal(transfer.includes('via=published'),false)
  equal(html.includes(alice),false)
  const image=await hit(route+'/image.png')
  equal(image.headers.get('content-type'),'image/png')
  deepEqual(new Uint8Array(await image.arrayBuffer()),png)
  equal((await hit(publish,'DELETE')).status,401)
  owner=bob
  equal((await hit(publish,'POST',JSON.stringify({view}))).status,404)
  await hit(publish,'DELETE')
  equal((await hit(route)).status,200)
  owner=alice
  equal((await hit(publish,'DELETE')).status,200)
  equal((await hit(route)).status,404)
  equal((await hit(route+'/image.png')).status,404)
  equal((await post()).path===shared,false)
  equal((await hit(route)).status,404)
  owner=bob
  equal((await hit('/photos/local-shot','GET',undefined,alice)).status,409)
  equal((await hit('/photos/local-shot')).status,404)
  deepEqual(await hit('/photos').then(res=>res.json()),{photos:[]})
})

test('Google return exposes only missing display fields for the authenticated member',async()=>{
  const member='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
  const profile={nickname:'',avatar:''}
  const photo='https://lh3.googleusercontent.com/a/test'
  const handler=createHostedAccount({
    currentMember:async(google:boolean)=>google?{_id:member,loginEmail:'private@example.com',
      contact:{firstName:'Лада'},profile:{nickname:'private@example.com',photo:{url:photo}}}:member,
    store:{get:async()=>({profile})},
  })
  const session=async(google=true)=>(await handler(new Request('https://example.com/api/zp/account/session',
    google?{headers:{'X-ZP-Google':'1'}}:{}))).json()
  deepEqual(await session(false),{member,profile})
  deepEqual(await session(),{member,profile,defaults:{nickname:'Лада',photo}})
  profile.nickname='Січ'
  deepEqual(await session(),{member,profile,defaults:{photo}})
  profile.avatar='star'
  deepEqual(await session(),{member,profile})
})

test('Wix identity remains available without profile storage and never trusts a tab header',async()=>{
  const member='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
  let signedIn=true,reads=0
  const handler=createHostedAccount({currentMember:async()=>signedIn?member:null,
    store:{get:async()=>{reads++;throw new Error('unavailable')}}})
  const check=()=>handler(new Request('https://example.com/api/zp/account/identity',{headers:{'X-ZP-Member':member}}))
  deepEqual(await (await check()).json(),{member})
  signedIn=false
  deepEqual(await (await check()).json(),{member:null})
  equal(reads,0)
})
