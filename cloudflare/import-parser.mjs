// File parsing runs locally in the browser; no file is sent before confirmation.
const aliases=Object.freeze({source:'source','источник':'source','площадка':'source',url:'url','ссылка':'url',name:'name','имя':'name','автор':'name',rating:'rating','оценка':'rating',maxrating:'maxRating','максимум':'maxRating',createdat:'createdAt','дата':'createdAt',text:'text','отзыв':'text','текст':'text',id:'id',summary:'summary','пересказ':'summary',ratingonly:'ratingOnly','без текста':'ratingOnly'});
export function fromTable(table){
  if(!Array.isArray(table)||table.length<2)throw Error('Файл пуст');
  const keys=table[0].map(v=>Object.hasOwn(aliases,String(v??'').trim().toLowerCase())?aliases[String(v??'').trim().toLowerCase()]:null);
  if(keys.some(k=>!k)||new Set(keys).size!==keys.length||!['source','url','rating','maxRating','createdAt'].every(k=>keys.includes(k)))throw Error('Проверьте заголовки столбцов по шаблону');
  return table.slice(1).filter(row=>row.some(v=>String(v??'').trim())).map(row=>{
    if(row.length>keys.length&&row.slice(keys.length).some(v=>String(v??'').trim()))throw Error('Лишние столбцы');
    return Object.fromEntries(keys.map((k,i)=>[k,row[i]??'']));
  });
}
export function parseCSV(raw){
  const text=raw.replace(/^\uFEFF/,'');
  const first=text.split(/\r?\n/,1)[0];
  const delimiter=first.includes(';')?';':first.includes('\t')?'\t':',';
  let table=[],row=[],field='',quoted=false,closed=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){if(c==='"'&&text[i+1]==='"'){field+='"';i++;}else if(c==='"'){quoted=false;closed=true;}else field+=c;continue;}
    if(closed&&c!==delimiter&&c!=='\r'&&c!=='\n')throw Error('Неверные кавычки CSV');
    if(c==='"'){if(field.length)throw Error('Неверные кавычки CSV');quoted=true;}
    else if(c===delimiter){row.push(field);field='';closed=false;}
    else if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field);table.push(row);row=[];field='';closed=false;}
    else field+=c;
  }
  if(quoted)throw Error('Незакрытые кавычки CSV');
  if(field.length||row.length||closed){row.push(field);table.push(row);}
  return fromTable(table);
}
export function parseJSON(raw){
  const v=JSON.parse(raw.replace(/^\uFEFF/,''));
  if(!Array.isArray(v)&&!(v&&Array.isArray(v.reviews)))throw Error('Ожидается массив отзывов или объект reviews');
  return Array.isArray(v)?v:v.reviews;
}
const MAX_ENTRY=8*1024*1024;
async function unzipEntry(bytes,entries,name){
  const e=entries.get(name);if(!e)throw Error('Нет файла '+name);
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(e.offset+30>bytes.length||view.getUint32(e.offset,true)!==0x04034b50)throw Error('Повреждён XLSX');
  const start=e.offset+30+view.getUint16(e.offset+26,true)+view.getUint16(e.offset+28,true);
  if(start+e.size>bytes.length||e.raw>MAX_ENTRY)throw Error('Слишком большой XLSX');
  const compressed=bytes.subarray(start,start+e.size);
  if(e.method===0){if(e.raw!==e.size)throw Error('Повреждён XLSX');return new TextDecoder().decode(compressed);}
  if(e.method!==8)throw Error('Неподдерживаемое сжатие XLSX');
  const reader=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const chunks=[];let total=0;
  try{for(;;){const {value,done}=await reader.read();if(done)break;total+=value.length;if(total>MAX_ENTRY||total>e.raw){await reader.cancel();throw Error('Слишком большой XLSX');}chunks.push(value);}}finally{reader.releaseLock();}
  if(total!==e.raw)throw Error('Повреждён XLSX');
  return new TextDecoder().decode(await new Blob(chunks).arrayBuffer());
}
function directory(bytes){
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let end=-1;
  for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--)if(v.getUint32(p,true)===0x06054b50&&p+22+v.getUint16(p+20,true)===bytes.length){end=p;break;}
  if(end<0||v.getUint16(end+4,true)!==0||v.getUint16(end+6,true)!==0)throw Error('Некорректный XLSX');
  const count=v.getUint16(end+10,true);let pos=v.getUint32(end+16,true);
  if(count>2000||pos>end)throw Error('Слишком большой XLSX');
  const entries=new Map();
  for(let i=0;i<count;i++){
    if(pos+46>end||v.getUint32(pos,true)!==0x02014b50)throw Error('Повреждён XLSX');
    const n=v.getUint16(pos+28,true),extra=v.getUint16(pos+30,true),comment=v.getUint16(pos+32,true);
    if(pos+46+n+extra+comment>end||v.getUint16(pos+8,true)&1)throw Error('Зашифрованный или повреждённый XLSX');
    const name=new TextDecoder().decode(bytes.subarray(pos+46,pos+46+n));
    if(entries.has(name))throw Error('Повреждён XLSX');
    entries.set(name,{method:v.getUint16(pos+10,true),size:v.getUint32(pos+20,true),raw:v.getUint32(pos+24,true),offset:v.getUint32(pos+42,true)});
    pos+=46+n+extra+comment;
  }
  return entries;
}
function xml(text){if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('Небезопасный XML');const doc=new DOMParser().parseFromString(text,'application/xml');if(doc.getElementsByTagName('parsererror').length)throw Error('Некорректный XML');return doc;}
const elements=(node,name)=>Array.from(node.getElementsByTagNameNS('*',name));
export async function parseXLSX(buffer){
  const bytes=new Uint8Array(buffer);if(bytes.length>5*1024*1024)throw Error('Лимит файла 5 МБ');
  const entries=directory(bytes);
  const read=async n=>xml(await unzipEntry(bytes,entries,n));
  const wb=await read('xl/workbook.xml'),rels=await read('xl/_rels/workbook.xml.rels');
  const sheet=elements(wb,'sheet')[0];if(!sheet)throw Error('В книге нет листов');
  const relId=sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')||sheet.getAttribute('r:id');
  const target=elements(rels,'Relationship').find(r=>r.getAttribute('Id')===relId)?.getAttribute('Target');
  if(!target)throw Error('Лист не найден');
  const path=target.startsWith('/')?target.slice(1):'xl/'+target;
  if(!/^xl\/worksheets\/[A-Za-z0-9_.-]+\.xml$/.test(path))throw Error('Неподдерживаемый путь листа');
  const shared=entries.has('xl/sharedStrings.xml')?elements(await read('xl/sharedStrings.xml'),'si').map(si=>elements(si,'t').map(t=>t.textContent).join('')):[];
  const sheetDoc=await read(path),table=[];
  for(const row of elements(sheetDoc,'row')){
    const values=[];
    for(const c of elements(row,'c')){
      const ref=c.getAttribute('r')||'',m=ref.match(/^([A-Z]+)\d+$/);if(!m)throw Error('Некорректная ячейка');
      let col=0;for(const letter of m[1])col=col*26+letter.charCodeAt(0)-64;col--;
      if(col>=64){if(elements(c,'v').length||elements(c,'is').length)throw Error('Лишние столбцы');continue;}
      if(elements(c,'f').length)throw Error('Формулы не допускаются: сохраните значения');
      const type=c.getAttribute('t'),value=elements(c,'v')[0]?.textContent??'';
      if(type==='s'){if(!/^\d+$/.test(value)||shared[Number(value)]===undefined)throw Error('Некорректная строка XLSX');values[col]=shared[Number(value)];}
      else if(type==='inlineStr')values[col]=elements(c,'t').map(t=>t.textContent).join('');
      else if(type==='e')throw Error('Ошибка в ячейке XLSX');
      else values[col]=value;
    }
    const filled=Array.from(values,v=>v??'');
    if(filled.some(v=>String(v).trim()))table.push(filled);
    if(table.length>10001)throw Error('Лимит 10 000 строк');
  }
  // Excel serial dates are deliberately not inferred; use ISO text cells.
  return fromTable(table);
}
export async function parseFile(file){
  if(file.size>5*1024*1024)throw Error('Лимит файла 5 МБ');
  const name=file.name.toLowerCase();
  const rows=name.endsWith('.xlsx')?await parseXLSX(await file.arrayBuffer()):name.endsWith('.json')?parseJSON(await file.text()):name.endsWith('.csv')?parseCSV(await file.text()):null;
  if(!rows||!rows.length||rows.length>10000)throw Error('Поддерживаются XLSX, CSV и JSON, от 1 до 10 000 строк');
  return rows;
}
