import {lstat} from 'node:fs/promises';
import {basename} from 'node:path';

// Deliberate list of public root pages: any new page must be reviewed before publishing.
const pages=new Set(['index.html','about.html','booking.html','comfort-room.html','contacts.html','double-room.html','feedback-qr.html','feedback.html','gallery.html','guests.html','news.html','offers.html','privacy.html','rooms.html','services.html','single-room.html']);
const verification=/^(?:google[a-f0-9]+|yandex_[a-f0-9]+)\.html$/i;
export const isPublicPage=name=>pages.has(name)||verification.test(name);

// Do not ship source maps, editor backups, hidden/config secrets or links out of the public tree.
export async function publicAssetFilter(path){
 const name=basename(path);
 if(name.startsWith('.')||/\.(?:map|pem|key|p12|pfx|bak|swp|tmp|orig|rej)$/i.test(name)||name.endsWith('~')||/^(?:credentials|secrets)\.(?:json|ya?ml|toml|txt)$/i.test(name))return false;
 const info=await lstat(path);
 return !info.isSymbolicLink()&&(info.isFile()||info.isDirectory());
}
