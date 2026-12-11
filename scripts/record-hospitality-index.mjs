import {readFile,writeFile,rename} from 'node:fs/promises';
import {recordIndex} from '../assets/hospitality-history.mjs';
const file=new URL('../assets/hospitality-history.json',import.meta.url);
const history=JSON.parse(await readFile(file,'utf8'));
const snapshot=JSON.parse(await readFile(new URL('../assets/review-snapshot.json',import.meta.url),'utf8'));
const next=recordIndex(history,snapshot,new Date().toISOString());
if(next!==history){const tmp=new URL(file.href+'.tmp');await writeFile(tmp,JSON.stringify(next,null,2)+'\n');await rename(tmp,file);}
