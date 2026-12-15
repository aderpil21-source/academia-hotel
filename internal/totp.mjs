const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
export function secret32(bytes=crypto.getRandomValues(new Uint8Array(20))){
 const bits=Array.from(bytes,b=>b.toString(2).padStart(8,'0')).join('')
 return bits.match(/.{5}/g).map(x=>alphabet[parseInt(x,2)]).join('')
}
export async function codeAt(secret,step){
 if(!/^[A-Z2-7]{32}$/.test(secret))throw Error('Invalid key')
 const bits=Array.from(secret,c=>alphabet.indexOf(c).toString(2).padStart(5,'0')).join('')
 const key=await crypto.subtle.importKey('raw',Uint8Array.from(bits.match(/.{8}/g),x=>parseInt(x,2)),{name:'HMAC',hash:'SHA-1'},false,['sign'])
 const counter=new DataView(new ArrayBuffer(8))
 counter.setBigUint64(0,BigInt(step))
 const mac=new DataView(await crypto.subtle.sign('HMAC',key,counter.buffer))
 return String((mac.getUint32(mac.getUint8(19)&15)&0x7fffffff)%1000000).padStart(6,'0')
}
export async function accept(user,code,now){
 if(!user.factor)return true
 if(user.retryAt>now)return false
 if(/^\d{6}$/.test(code)){
  const step=Math.floor(now/30000)
  for(const n of [step,step-1,step+1]){
   if(n<=(user.lastStep??-1))continue
   const expected=await codeAt(user.factor,n)
   let diff=0
   for(let i=0;i<6;i++)diff|=code.charCodeAt(i)^expected.charCodeAt(i)
   if(!diff){user.lastStep=n;user.fails=0;user.retryAt=0;return true}
  }
 }
 user.fails=(user.fails||0)+1
 if(user.fails>=5){user.retryAt=now+60000;user.fails=0}
 return false
}
