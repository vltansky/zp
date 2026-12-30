// Atomic rebase-and-push helper for fast-moving origin/main.
// Retries automatically on non-fast-forward rejection; re-verifies when
// upstream changes overlap our branch or touch shared code/data.
import {execFileSync,spawnSync} from 'node:child_process'

const args=process.argv.slice(2)
const dry=args.includes('--dry')
const noVerify=args.includes('--no-verify')
const fullVerify=args.includes('--full')
const retryIdx=args.indexOf('--max-retries')
const maxRetries=retryIdx>=0?Math.max(1,Number(args[retryIdx+1])||4):4

function git(...cmd){
  return execFileSync('git',cmd,{encoding:'utf8'}).trimEnd()
}

function gitRun(...cmd){
  return spawnSync('git',cmd,{encoding:'utf8'})
}

function lines(text){
  return text?text.split('\n').filter(Boolean):[]
}

function needsReverify(ours,theirs){
  if(!theirs.length)return false
  const ourSet=new Set(ours)
  if(theirs.some(f=>ourSet.has(f)))return true
  const touchesCode=f=>f.startsWith('src/')||f.startsWith('data/')||f==='package.json'||f==='vite.config.mjs'||f==='build.mjs'
  const oursTouchesCode=ours.some(f=>touchesCode(f)||f.startsWith('qa/'))
  return oursTouchesCode&&theirs.some(touchesCode)
}

function main(){
  const dirty=lines(git('status','--porcelain'))
  if(dirty.length){
    console.error('land: working tree is not clean. Commit or stash changes first:\n'+dirty.join('\n'))
    return 1
  }

  for(let attempt=1;attempt<=maxRetries;attempt++){
    const fetched=gitRun('fetch','origin','main')
    if(fetched.status!==0){
      process.stderr.write(fetched.stderr||fetched.stdout)
      return fetched.status??1
    }

    const ahead=Number(git('rev-list','--count','origin/main..HEAD'))
    const behind=Number(git('rev-list','--count','HEAD..origin/main'))
    if(ahead===0){
      console.log('land: already up to date with origin/main ('+git('rev-parse','--short','HEAD')+')')
      return 0
    }

    const ours=lines(git('diff','--name-only','origin/main...HEAD'))
    const theirs=behind>0?lines(git('diff','--name-only','HEAD...origin/main')):[]
    const verify=!noVerify&&needsReverify(ours,theirs)

    if(dry){
      console.log(`land --dry: ahead=${ahead} behind=${behind} verify=${verify?fullVerify?'check':'check --near':'skip'}`)
      if(theirs.length)console.log('upstream files: '+theirs.slice(0,12).join(', ')+(theirs.length>12?` (+${theirs.length-12})`:''))
      return 0
    }

    if(behind>0){
      console.log(`land: origin/main moved by ${behind} commit(s), rebasing ${ahead} commit(s)...`)
      const rebased=gitRun('rebase','origin/main')
      if(rebased.status!==0){
        const conflicts=lines(gitRun('diff','--name-only','--diff-filter=U').stdout)
        process.stderr.write(rebased.stderr||rebased.stdout)
        if(conflicts.length){
          console.error('land: rebase conflicts in:\n  '+conflicts.join('\n  '))
          console.error('land: resolve conflicts, then run `git rebase --continue && pnpm land` (or `git rebase --abort`).')
        }
        return rebased.status??1
      }
      if(verify){
        const checkArgs=fullVerify?['qa/schedule.mjs','cpu','qa/check.mjs']:['qa/schedule.mjs','cpu','qa/check.mjs','--near']
        console.log(`land: upstream touched code/data; running pnpm check${fullVerify?'':' --near'} on rebased SHA...`)
        const checked=spawnSync(process.execPath,checkArgs,{stdio:'inherit'})
        if(checked.status!==0)return checked.status??1
      }
    }

    const pushed=gitRun('push','origin','HEAD:main')
    if(pushed.status===0){
      process.stderr.write(pushed.stderr)
      console.log('land: pushed '+git('rev-parse','--short','HEAD')+' to origin/main')
      return 0
    }

    const err=pushed.stderr||pushed.stdout||''
    const race=/non-fast-forward|\[rejected\]|fetch first/i.test(err)
    if(race&&attempt<maxRetries){
      console.error(`land: origin/main moved during push, retrying (${attempt+1}/${maxRetries})...`)
      continue
    }
    process.stderr.write(err)
    return pushed.status??1
  }
  return 1
}

process.exitCode=main()
