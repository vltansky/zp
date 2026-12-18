import {appendFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'

const runtime = /^(?:src\/|assets\/|data\/|relay\/|index\.html$|build\.mjs$|cityPayload\.mjs$|vite\.config\.mjs$)/
export function gameplay(path) {
  return runtime.test(path) && !/\.(?:md|txt)$/.test(path)
}

export function missingEntries(base, head, cwd = process.cwd()) {
  const git = (...args) => execFileSync('git',args,{cwd,encoding:'utf8'})
  const paths = (...args) => git(...args).split('\0').filter(Boolean)
  const start = git('merge-base',base,head).trim()
  // Only newly added fragments still present at the final revision can cover a change.
  const fresh = new Set(paths('diff','--name-only','--diff-filter=A','-z',start,head,'--','changes/*.md'))
  const missing = []
  for (const sha of git('rev-list',start+'..'+head).trim().split('\n').filter(Boolean)) {
    // Combined diffs skip changes inherited from either parent. Their original commits are checked separately.
    const files = paths('diff-tree','-r','-c','--no-commit-id','--name-status','--no-renames','-z',sha)
    let game = false
    let entry = false
    for (let i=0; i<files.length; i+=2) {
      const path = files[i+1]
      if (gameplay(path)) game = true
      if (/^A+$/.test(files[i]) && fresh.delete(path)) entry = true
    }
    if (!game || entry) continue
    const reason = git('show','-s','--format=%(trailers:key=Changelog-exempt,valueonly)',sha).trim()
    if (reason) console.log(sha.slice(0,7) + ' exempt: ' + reason.replaceAll('\n',' '))
    else missing.push(sha)
  }
  return missing.reverse()
}

export function checkRange(base, head, cwd) {
  const missing = missingEntries(base,head,cwd).map(sha => sha.slice(0,7))
  if (missing.length) throw new Error('Missing changelog for '+missing.join(', ')+
    '. Include a new file from pnpm change "…" in each gameplay commit. For internal work add a Changelog-exempt: <reason> trailer.')
}

if (import.meta.main) {
  const [, ,base,head = 'HEAD',mode] = process.argv
  if (mode === '--collect') {
    const missing = missingEntries(base,head)
    if (missing.length) appendFileSync(process.env.GITHUB_OUTPUT,'missing='+missing.join(',')+'\n')
  } else checkRange(base,head)
}
