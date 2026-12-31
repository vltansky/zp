// On macOS the default fake input can stall while Chrome resolves the
// system default. Ask Chrome for a specific synthetic device instead.
// Keep the panel's constraints and native capture, encoding and playback.
export function useTestMicrophone(){
  const media=navigator.mediaDevices
  const capture=media.getUserMedia.bind(media)
  media.getUserMedia=async constraints=>{
    if(!constraints?.audio)throw Error('Expected the panel to request audio')
    window.micRequests=(window.micRequests??0)+1
    const devices=await media.enumerateDevices()
    const input=devices.find(d=>d.kind==='audioinput'&&d.deviceId&&d.deviceId!=='default'&&/fake/i.test(d.label))
    if(!input)throw Error('Chrome did not expose a non-default fake microphone')
    return capture({...constraints,audio:{...constraints.audio,deviceId:{exact:input.deviceId}}})
  }
}
