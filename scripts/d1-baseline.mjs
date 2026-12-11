import {DatabaseSync} from 'node:sqlite';
export function normalizeDDL(sql){
 return String(sql??'').toLowerCase().replace(/\bif\s+not\s+exists\b/g,'').replace(/["\x60]/g,'').replace(/\s+/g,'').replace(/;$/,'');
}
export function checkBaseline(objects,applied,baselineSQL){
 if(applied.includes('0001_reviews.sql'))return 'already_migrated';
 const actual=objects.find(r=>r.type==='table'&&r.name==='reviews');
 if(!actual)return 'new_database';
 const db=new DatabaseSync(':memory:');
 try{
  db.exec(baselineSQL);
  const expected=db.prepare("SELECT type,name,sql FROM sqlite_master WHERE name IN ('reviews','reviews_public_order')").all();
  for(const entry of expected){
   const existing=objects.find(r=>r.name===entry.name);
   if(!existing&&entry.type==='index')continue;
   if(!existing||existing.type!==entry.type||normalizeDDL(existing.sql)!==normalizeDDL(entry.sql)){
    throw Error('Existing '+entry.name+' schema differs from baseline; stop without altering data. Existing DDL: '+String(existing?.sql??'missing'));
   }
  }
  return 'compatible_existing_table';
 }finally{db.close();}
}
