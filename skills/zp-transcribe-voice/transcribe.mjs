#!/usr/bin/env node
// Transcribe player voice notes on GitHub issues (label player-request) with
// whisper.cpp, then swap the public audio link for the transcript.
// Needs gh, ffmpeg and whisper-cli on PATH. No Wix key.
import {execFile} from 'node:child_process'
import {mkdir,writeFile,access} from 'node:fs/promises'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {promisify} from 'node:util'

const run=promisify(execFile)
const repoDefault='vltansky/zp'
const modelDefault=join(homedir(),'.cache/whisper/ggml-large-v3-turbo-q5_0.bin')
const modelUrl='https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo-q5_0.bin'

// The line sync.mjs writes: [Voice note, 12 s](https://...) `uk-UA`
const voiceLine=/^\[Voice note(?:, (\d+) s)?\]\((https:\/\/[^)\s]+)\)(?: `([^`]*)`)?[^\n]*$/m
const noTextOld='_No text: listen to the voice note._'
const noTextNew='_No text: see the voice note transcript._'
// Whisper fills silence with stock subtitle credits; never publish these as speech.
const filler=/^\W*(?:(?:thank you|thanks for watching|продолжение следует|дякую за перегляд|спасибо за просмотр|you)\W*$|(?:субтитры|редактор субтитров|корректор)\s)/i

export function voiceNote(body=''){
  const m=body.match(voiceLine)
  return m?{seconds:m[1]?Number(m[1]):undefined,url:m[2],lang:m[3]||undefined}:undefined
}

export const isFiller=text=>!text.trim()||text.split(/\n+/).every(l=>filler.test(l.trim()))

// Backticks could close the fence; @ and # in the gloss would ping users or link issues.
const clean=s=>s.replace(/`/g,"'").trim()
const gloss=s=>clean(s).replace(/(^|\s)[@#]+/g,'$1')

export function withTranscript(body,{transcript,gloss:g}){
  const note=voiceNote(body)
  if(!note)throw new Error('no voice note link in this issue body (already transcribed?)')
  const head=`**Voice note${note.seconds!==undefined?` (${note.seconds} s)`:''}, transcript:**`
  const block=[head,'````text',clean(transcript)||'(silence)','````',...(g?.trim()?[`_${gloss(g)}_`]:[])].join('\n')
  const out=body.replace(voiceLine,()=>block).replace(noTextOld,noTextNew)
  if(voiceNote(out))throw new Error('voice note link still present after the edit')
  return out
}

export function parseArgs(argv){
  const o={repo:repoDefault,out:'/tmp/zp-voice',model:process.env.WHISPER_MODEL||modelDefault,langs:['ru','uk'],state:'open',dryRun:false}
  for(let i=0;i<argv.length;i++){
    const a=argv[i],v=()=>{const x=argv[++i];if(x===undefined)throw new Error(a+' needs a value');return x}
    if(a==='--repo')o.repo=v()
    else if(a==='--out')o.out=v()
    else if(a==='--model')o.model=v()
    else if(a==='--langs')o.langs=v().split(',')
    else if(a==='--all')o.state='all'
    else if(a==='--issue')o.issue=Number(v())
    else if(a==='--file')o.file=v()
    else if(a==='--apply')o.apply=Number(v())
    else if(a==='--transcript')o.transcript=v()
    else if(a==='--gloss')o.gloss=v()
    else if(a==='--title')o.title=v()
    else if(a==='--dry-run')o.dryRun=true
    else throw new Error('unknown option '+a)
  }
  if(o.apply&&o.transcript===undefined)throw new Error('--apply needs --transcript (use "(silence)" for an empty note)')
  return o
}

async function gh(args,input){
  const p=run('gh',args,{maxBuffer:64<<20})
  if(input!==undefined){p.child.stdin.end(input)}
  return (await p).stdout
}

async function issues(o){
  if(o.issue)return [JSON.parse(await gh(['issue','view',String(o.issue),'-R',o.repo,'--json','number,title,url,body']))]
  return JSON.parse(await gh(['issue','list','-R',o.repo,'-l','player-request','-s',o.state,'-L','200','--json','number,title,url,body']))
}

async function maxVolume(wav){
  const {stderr}=await run('ffmpeg',['-hide_banner','-i',wav,'-af','volumedetect','-f','null','-'])
  const m=stderr.match(/max_volume: (-?[\d.]+) dB/)
  return m?Number(m[1]):undefined
}

export async function transcribeOne(i,o){
  const note=voiceNote(i.body),base=join(o.out,String(i.number)),wav=base+'.wav'
  const res=await fetch(note.url)
  if(!res.ok)return {number:i.number,url:i.url,error:`download ${res.status}`}
  await writeFile(base+'.audio',Buffer.from(await res.arrayBuffer()))
  return {number:i.number,title:i.title,url:i.url,seconds:note.seconds,lang:note.lang,...await transcribeFile(base+'.audio',wav,o)}
}

async function transcribeFile(audio,wav,o){
  await run('ffmpeg',['-y','-loglevel','error','-i',audio,'-ar','16000','-ac','1',wav])
  const transcripts={}
  for(const l of o.langs){
    const {stdout}=await run('whisper-cli',['-m',o.model,'-l',l,'-nt','-np','-f',wav],{maxBuffer:16<<20})
    transcripts[l]=stdout.trim()
  }
  return {audio,maxVolumeDb:await maxVolume(wav),transcripts,silent:Object.values(transcripts).every(isFiller)}
}

async function transcribe(o){
  try{await access(o.model)}catch{
    throw new Error(`whisper model missing at ${o.model}. Fetch it: mkdir -p ${join(homedir(),'.cache/whisper')} && curl -L -o ${modelDefault} ${modelUrl} (or pass --model / WHISPER_MODEL)`)
  }
  await mkdir(o.out,{recursive:true})
  if(o.file)return [await transcribeFile(o.file,join(o.out,'file.wav'),o)]
  const pending=(await issues(o)).filter(i=>voiceNote(i.body))
  const results=[]
  for(const i of pending)results.push(await transcribeOne(i,o))
  return results
}

async function apply(o){
  const {body,title}=JSON.parse(await gh(['issue','view',String(o.apply),'-R',o.repo,'--json','body,title']))
  const next=withTranscript(body,{transcript:o.transcript,gloss:o.gloss})
  if(o.dryRun)return {number:o.apply,dryRun:true,title:o.title??title,body:next}
  const args=['issue','edit',String(o.apply),'-R',o.repo,'--body-file','-']
  if(o.title)args.push('--title',o.title)
  await gh(args,next)
  const check=JSON.parse(await gh(['issue','view',String(o.apply),'-R',o.repo,'--json','body']))
  if(voiceNote(check.body))throw new Error(`#${o.apply} still has the voice note link after edit`)
  return {number:o.apply,updated:true,title:o.title??title}
}

async function main(){
  const o=parseArgs(process.argv.slice(2))
  const out=o.apply?await apply(o):await transcribe(o)
  console.log(JSON.stringify(out,null,2))
  if(!o.apply&&!o.file)console.error(out.length?`${out.length} voice note(s) to review. Pick the best transcript per issue, then run --apply <n> --transcript ... --gloss ...`:'No issue has a voice note link left.')
}

if(import.meta.url===`file://${process.argv[1]}`)main().catch(e=>{console.error(e.message);process.exit(1)})
