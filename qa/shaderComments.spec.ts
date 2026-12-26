import test from 'node:test'
import assert from 'node:assert/strict'
import {globSync,readFileSync} from 'node:fs'
import {parseAst} from 'vite'
import {dropShaderComments} from '../shaderComments.mjs'

test('the build drops whole comment lines of shader text and nothing else',()=>{
  const code='// kept\nconst a=`\n  // gone\n  float x=1.; // stays\n#ifdef A\n// gone\n#endif\n  // open ${b}\n  y`;const u="https://x"\n'
  assert.equal(dropShaderComments(code,parseAst),
    '// kept\nconst a=`\n  float x=1.; // stays\n#ifdef A\n#endif\n  // open ${b}\n  y`;const u="https://x"\n')
  assert.equal(dropShaderComments('const a=1 // no templates',parseAst),null)
})

test('no patch looks for shader text by its comment, which the build removes',()=>{
  const bad:string[]=[]
  for(const file of globSync('src/**/*.ts')){
    for(const m of readFileSync(file,'utf8').matchAll(/(?:replace|replaceAll|indexOf|split|includes)\(\s*`([^`]*)`/g))if(/^\s*\/\//m.test(m[1]))bad.push(file)
  }
  assert.deepEqual(bad,[])
})
