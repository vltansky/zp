import assert from 'node:assert/strict'
import {existsSync,readdirSync,readFileSync,statSync} from 'node:fs'
import test from 'node:test'

// The stores refuse a listing that is a letter too long or a picture a pixel off, and only after the upload.
const root=new URL('../store/fastlane/',import.meta.url)
const text=(path:string)=>readFileSync(new URL(path,root),'utf8').trim()
// PNG keeps its size at a fixed place. In a JPEG it stands in the frame header, after blocks of any length.
const size=(path:string)=>{
  const b=readFileSync(new URL(path,root))
  if(path.endsWith('.png'))return [b.readUInt32BE(16),b.readUInt32BE(20)]
  let at=2
  while(![0xc0,0xc2].includes(b[at+1]))at+=2+b.readUInt16BE(at+2)
  return [b.readUInt16BE(at+7),b.readUInt16BE(at+5)]
}
const pictures=(path:string)=>readdirSync(new URL(path,root)).filter(f=>f.endsWith('.jpg'))

test('store texts fit the limits in both languages',()=>{
  const limits={
    'metadata/android':{title:30,short_description:80,full_description:4000},
    'metadata/ios':{name:30,subtitle:30,keywords:100,promotional_text:170,description:4000},
  }
  for(const [folder,fields] of Object.entries(limits))for(const lang of ['uk','en-US'])for(const [field,max] of Object.entries(fields)){
    const length=[...text(`${folder}/${lang}/${field}.txt`)].length
    assert.ok(length>0&&length<=max,`${folder}/${lang}/${field}: ${length} of ${max}`)
  }
  assert.ok(text('metadata/ios/review_information/notes.txt').length<=4000)
})

test('store pictures have the sizes the stores accept',()=>{
  const expect=(path:string,want:number[],least:number,most:number)=>{
    const files=pictures(path)
    assert.ok(files.length>=least&&files.length<=most,`${path}: ${files.length} pictures`)
    for(const file of files){
      assert.deepEqual(size(path+file),want,path+file)
      assert.ok(statSync(new URL(path+file,root)).size<8e6,path+file)
    }
  }
  for(const lang of ['uk','en-US']){
    const images=`metadata/android/${lang}/images/`
    assert.deepEqual(size(images+'icon.png'),[512,512])
    assert.deepEqual(size(images+'featureGraphic.png'),[1024,500])
    expect(images+'phoneScreenshots/',[1920,1080],4,8)
    expect(images+'sevenInchScreenshots/',[2560,1440],4,8)
    expect(images+'tenInchScreenshots/',[2560,1440],4,8)
    const shots=readdirSync(new URL(`screenshots/${lang}/`,root))
    for(const [name,want] of [['iphone',[2868,1320]],['ipad',[2752,2064]]] as const){
      const files=shots.filter(f=>f.startsWith(name))
      assert.ok(files.length>=3&&files.length<=10,`${lang} ${name}: ${files.length}`)
      for(const file of files)assert.deepEqual(size(`screenshots/${lang}/${file}`),want,file)
    }
  }
  assert.ok(existsSync(new URL('metadata/ios/copyright.txt',root)))
})
