// Comments inside shader text are for the people who read src/. Minifiers leave
// template strings alone, so without this players would download them.
const whole=/(?<=\n)[ \t]*\/\/[^\n]*\n/g

export function dropShaderComments(code,parse){
  if(!code.includes('//')||!code.includes('`'))return null
  const cuts=[]
  const visit=node=>{
    if(Array.isArray(node)){node.forEach(visit);return}
    if(!node||typeof node.type!=='string')return
    if(node.type==='TemplateElement'){
      for(const {0:text,index} of code.slice(node.start,node.end).matchAll(whole))cuts.push([node.start+index,node.start+index+text.length])
      return
    }
    for(const child of Object.values(node))if(child&&typeof child==='object')visit(child)
  }
  visit(parse(code))
  if(!cuts.length)return null
  cuts.sort((a,b)=>a[0]-b[0])
  let out='',from=0
  for(const [start,end] of cuts){out+=code.slice(from,start);from=end}
  return out+code.slice(from)
}

export const shaderComments={
  name:'shader-comments',
  apply:'build',
  // Runs after esbuild has removed the types. Three.js is left as it is: our
  // patches look for its exact text.
  transform:{
    filter:{
      id:{include:/\/src\/[^?]+\.ts(\?|$)/,exclude:/node_modules/},
      code:{include:'`'}
    },
    handler(code,id){
      if(!/\/src\/[^?]+\.ts(\?|$)/.test(id)||id.includes('node_modules'))return
      const out=dropShaderComments(code,text=>this.parse(text))
      return out===null?undefined:{code:out,map:null}
    }
  }
}
