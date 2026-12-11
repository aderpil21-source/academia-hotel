import {describeIndex,comparableChange} from '../assets/hospitality-history.mjs';
export async function loadHospitality(fetcher=fetch){
 const base='https://aderpil21-source.github.io/academia-hotel/assets/';
 async function get(name){const res=await fetcher(base+name,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});if(!res.ok)throw Error('archive_unavailable');return res.json();}
 const [snapshot,archive]=await Promise.allSettled([get('review-snapshot.json'),get('hospitality-history.json')]);
 const history=archive.status==='fulfilled'&&archive.value?.version===1&&Array.isArray(archive.value.points)&&archive.value.points.length<=366?archive.value:null;
 return {current:snapshot.status==='fulfilled'?describeIndex(snapshot.value):null,points:history?.points??[],historyUnavailable:!history,snapshotUnavailable:snapshot.status!=='fulfilled',change:comparableChange(history)};
}
