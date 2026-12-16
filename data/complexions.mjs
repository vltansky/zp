// Package only the face island from each hm08 diffuse texture.
// The original GLB supplies necks, hands and the fallback during decoding.
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

const archive=process.argv[2]
const expected='b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107'
if(createHash('sha256').update(readFileSync(archive)).digest('hex')!==expected)throw Error('Unexpected MakeHuman pack')
const magick=(args,input)=>execFileSync('magick',args,{input,maxBuffer:16<<20})
// Keep rows and age bands in lockstep with features() and the shader.
// UV(1784,1058) is the nose tip on Sam's 2048 square glTF skin.
const rows=['female','male'].map(kind=>{
  const cells=['young','young2','middleage','old'].map(age=>{
    const path='skins/'+age.replace('2','')+'_caucasian_'+kind+(age.endsWith('2')?'2':'')+'/*.png'
    const src=execFileSync('unzip',['-p',archive,path],{maxBuffer:16<<20})
    return magick(['png:-','-crop','512x512+1536+802','+repage','-alpha','off','-strip','miff:-'],src)
  })
  return magick(['miff:-','+append','miff:-'],Buffer.concat(cells))
})
const atlas=magick(['miff:-','-append','-strip','-quality','91','webp:-'],Buffer.concat(rows))
writeFileSync('assets/complexions.webp',atlas)
console.log('Face tiles',atlas.length,'bytes')
