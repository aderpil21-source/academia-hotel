import {test} from 'node:test'
import assert from 'node:assert/strict'
import {desk} from '../internal/desk.mjs'
test('Owner changes are versioned, protected against stale writes and excluded from staff controls',async()=>{
 const map=new Map(),db={get:k=>map.get(k),put:o=>Object.entries(o).forEach(([k,v])=>map.set(k,v)),delete:k=>map.delete(k)}
 const call=(path,body,editor='')=>desk(db,new Request('https://studio.test/'+path,{method:body?'PUT':'GET',headers:{'X-Editor':editor},body:body&&JSON.stringify(body)}))
 const save=(sha,n,editor)=>call('control/studio',{sha,content:btoa(JSON.stringify({theme:{},pages:{index:{title:String(n)}}}))},editor)
 let sha=(await (await call('control/studio')).json()).sha
 assert.equal((await save(sha,1,'staff')).status,403)
 for(let i=1;i<=12;i++)sha=(await (await save(sha,i)).json()).sha
 assert.equal((await save('initial',1)).status,409)
 const versions=await (await call('control/versions')).json()
 assert.equal(versions.length,10)
 assert.equal(versions[0].data.pages.index.title,'11')
 assert.equal((await (await call('published-design')).json()).pages.index.title,'12')
 assert.equal((await call('control/versions',null,'staff')).status,403)
})