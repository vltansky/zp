import {hashStandalone} from '../../qa/harness.mjs'

// Executed inside qa:live. Never start a second browser or use a stale page.
export default async function run(session,json){
  if(!session.build||await session.stale()||(await hashStandalone(session.build.path)).sha256!==session.build.sha256)
    throw Error('Reload the standalone with pnpm qa:live reload first')
  const {record}=await import('./capture.mjs?t='+Date.now())
  return record(session,JSON.parse(json))
}
