import ipaddr from 'ipaddr.js'

// Only the VPN feeds, never the broader datacenter list. Fetch the same
// public files for every player, without transmitting a player's address.
const base='https://raw.githubusercontent.com/X4BNet/lists_vpn/main/output/vpn/'
async function download(version){
  const reply=await fetch(base+version+'.txt',{redirect:'manual',signal:AbortSignal.timeout(6000)})
  if(!reply.ok)throw Error('VPN list unavailable')
  const text=await reply.text()
  if(text.length>1500000||text.trim().split('\n').length<100)throw Error('Invalid VPN list')
  return text
}

export function vpnRanges(text){
  const groups=new Map()
  for(const line of text.trim().split(/\s+/)){
    const range=ipaddr.parseCIDR(line)
    const [address,bits]=range
    if(bits<(address.kind()==='ipv4'?12:20))throw Error('Range too broad')
    const prefix=address.toByteArray()[0]
    if(!groups.has(prefix))groups.set(prefix,[])
    groups.get(prefix).push(range)
  }
  return ip=>{
    if(!ipaddr.isValid(ip))return false
    const address=ipaddr.process(ip)
    return groups.get(address.toByteArray()[0])?.some(([net,bits])=>
      net.kind()===address.kind()&&address.match(net,bits))??false
  }
}

// One shared object refreshes both feeds off the join path. Don't label
// anyone on a cold start or after 48h without a successful refresh.
export function networkCheck(state,env){
  let lookup,renew=0,expires=0
  return ip=>{
    const now=Date.now()
    if(now>=renew){
      renew=now+300000
      state.waitUntil(Promise.all([download('ipv4'),download('ipv6')]).then(files=>{
        lookup=vpnRanges(files.join('\n'))
        renew=Date.now()+86400000
        expires=Date.now()+172800000
        env.ZP_EVENTS?.writeDataPoint({indexes:['zp_shield'],blobs:['feed','ready']})
      }).catch(()=>{
        env.ZP_EVENTS?.writeDataPoint({indexes:['zp_shield'],blobs:['feed','error']})
      }))
    }
    return now<expires?lookup(ip):null
  }
}
