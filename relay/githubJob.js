// GitHub signs a short token for every workflow run that asks. It proves which workflow is calling, so no secret
// has to be stored on either side.
const issuer='https://token.actions.githubusercontent.com'
const decode=part=>Uint8Array.from(atob(part.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
let keys,keysUntil=0
async function signingKey(kid){
  if(!keys||keysUntil<Date.now()){
    const answer=await fetch(issuer+'/.well-known/jwks',{signal:AbortSignal.timeout(5000)})
    if(!answer.ok)throw new Error('GitHub keys '+answer.status)
    keys=(await answer.json()).keys;keysUntil=Date.now()+3600000
  }
  return keys.find(k=>k.kid===kid)
}
/** True only for the workflow named in WORKFLOW, as it stands on main of this repository. */
export async function fromJob(header,env,now=Date.now()){
  const parts=/^Bearer (.+)$/.exec(header??'')?.[1].split('.')
  if(parts?.length!==3)return false
  try{
    const json=part=>JSON.parse(new TextDecoder().decode(decode(part)))
    const head=json(parts[0]),claims=json(parts[1])
    if(head.alg!=='RS256'||claims.iss!==issuer||claims.aud!==env.AUDIENCE||claims.repository_id!==env.REPOSITORY_ID||claims.ref!=='refs/heads/main'||
      claims.workflow_ref!==env.WORKFLOW||!(claims.exp*1000>now)||claims.nbf*1000>now+60000)return false
    const jwk=await signingKey(head.kid)
    if(!jwk)return false
    const rsa={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'}
    const key=await crypto.subtle.importKey('jwk',jwk,rsa,false,['verify'])
    return await crypto.subtle.verify(rsa,key,decode(parts[2]),new TextEncoder().encode(parts[0]+'.'+parts[1]))
  }catch(error){
    console.error('Job token:',error?.message)
    return false
  }
}
