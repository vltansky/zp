self.onmessage=({data}:MessageEvent<[id:number,ms:number]>)=>{setTimeout(()=>self.postMessage(data[0]),data[1])}

export {}
