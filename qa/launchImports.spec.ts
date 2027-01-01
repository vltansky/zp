import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {dirname,join} from 'node:path'

test('the start screen does not wait for the 3D engine',()=>{
  const from=new Map<string,string>([['src/launch.ts','']]),queue=['src/launch.ts'],heavy:string[]=[]
  for(const file of queue){
    for(const m of readFileSync(file,'utf8').matchAll(/^(?:import|export)\s+(?!type\b)(?:[^'"]*?from\s*)?'([^']+)'/gm)){
      const next=m[1].startsWith('.')?join(dirname(file),m[1]):m[1]
      if(/^three(?:\/|$)/.test(next)){
        const path=[next]
        for(let at=file;at;at=from.get(at)!)path.unshift(at)
        heavy.push(path.join(' > '))
      }else if(next.endsWith('.ts')&&!from.has(next)){from.set(next,file);queue.push(next)}
    }
  }
  assert.ok(from.has('src/lobby.ts'),'the walk still reaches the lobby')
  assert.deepEqual(heavy,[],'Import these on demand, or move the small part they need to its own file')
})
