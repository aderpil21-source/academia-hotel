import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,symlink,cp,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {isPublicPage,publicAssetFilter} from '../scripts/public-files.mjs';
test('only named public hotel pages and search verification pages are publishable',()=>{
 for(const name of ['index.html','booking.html','feedback-qr.html','privacy.html','googlee14012e58669d4fb.html','yandex_13572a92e931926f.html'])assert(isPublicPage(name),name);
 for(const name of ['admin.html','editor.html','studio.html','draft.html','internal.html','googlefake.html','foo.html','.secret.html'])assert(!isPublicPage(name),name);
});
test('publishing copies normal assets but never maps, private config, backups or symlinks',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'hotel-public-assets-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const source=join(dir,'assets'),out=join(dir,'out');await mkdir(source);await mkdir(join(source,'gallery'));
 for(const name of ['site.js','site.css','photo.webp','site.js.map','.env','credentials.json','test.pem','file.bak','file~'])await writeFile(join(source,name),'fixture');
 await writeFile(join(source,'gallery','01.webp'),'fixture');await symlink(join(dir,'not-public'),join(source,'leak'));
 await cp(source,out,{recursive:true,filter:publicAssetFilter});
 assert.deepEqual((await readdir(out)).sort(),['gallery','photo.webp','site.css','site.js']);
 assert.deepEqual(await readdir(join(out,'gallery')),['01.webp']);
});
