import {EmailMessage} from 'cloudflare:email'
import {report} from './security.js'

async function send(env,text){
  const {REPORT_FROM:from,REPORT_TO:to}=env
  // User input stays entirely in the plain text MIME body.
  const body=btoa(String.fromCharCode(...new TextEncoder().encode(text)))
  const raw=[
    'From: Misto UA <'+from+'>','To: '+to,'Subject: Misto UA security report',
    'MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64','',...body.match(/.{1,76}/g),''
  ].join('\r\n')
  await env.MAIL.send(new EmailMessage(from,to,raw))
}
export default {fetch:(request,env)=>report(request,env,send)}
