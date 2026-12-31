import assert from 'node:assert/strict'
import {test} from 'node:test'
import {blockedChat,sharesContact} from '../src/chatFilter.ts'
import {matching,pieces,typedTag,type Person} from '../src/chatTags.ts'

const people:Person[]=[
  {name:'Гість 1',label:'Гість 1'},{name:'Гість 12',label:'Гість 12'},
  {name:'Гість 2',label:'Оля'},{name:'Гість 3',label:'Оля К'},
  {name:'Гість 4',label:'Макс · Гість 4'},{name:'Гість 5',label:'Макс · Гість 5',me:true}
]
const tagged=(text:string)=>pieces(text,people).filter(p=>p.who).map(p=>p.who!.name)

test('a tag names the right player',()=>{
  assert.deepEqual(tagged('@Оля, їдь сюди'),['Гість 2'])
  assert.deepEqual(tagged('привіт @оля к!'),['Гість 3'])
  assert.deepEqual(tagged('@Гість 12 і @Гість 1'),['Гість 12','Гість 1'])
  assert.deepEqual(tagged('@Guest 12'),['Гість 12'])
  assert.deepEqual(tagged('@Макс · Гість 4 привіт'),['Гість 4'])
  assert.deepEqual(tagged('@Макс · Guest 5'),['Гість 5'])
  // Two players share the name: the bare form calls this one too.
  assert.deepEqual(tagged('@Макс'),['Гість 5'])
})

test('other text is left alone and nothing is lost',()=>{
  for(const text of ['mail@Оля','@Оляна','@','@ Оля','Оля','@@','@Гість 13'])assert.deepEqual(tagged(text),[],text)
  const text='гей @Оля та @Оля К @хтось'
  assert.equal(pieces(text,people).map(p=>p.text).join(''),text)
})

test('the list follows what is typed behind @',()=>{
  assert.deepEqual(typedTag('йо @Ол',6),{at:3,query:'Ол'})
  assert.equal(typedTag('йо @ Ол',7),undefined)
  assert.equal(typedTag('a@b',3),undefined)
  assert.equal(typedTag('@Оля',0),undefined)
  assert.deepEqual(matching('',people).map(p=>p.label),['Гість 1','Гість 12','Макс · Гість 4','Оля','Оля К'])
  assert.deepEqual(matching('к',people).map(p=>p.label),['Оля К'])
  assert.deepEqual(matching('Оля К ',people),[])
})

test('a tag passes the chat filter',()=>{
  for(const {label} of people)assert.equal(blockedChat('@'+label+' привіт')||sharesContact('@'+label+' привіт'),false,label)
})
