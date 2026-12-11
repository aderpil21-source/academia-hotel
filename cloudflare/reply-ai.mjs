import {normalizeBrief,topics,draftReply} from './reply-core.mjs';
export const AI_MODEL='@cf/meta/llama-3.1-8b-instruct-fp8';
export async function generateReply(env,input){
  const brief=normalizeBrief(input);
  const fallback=draftReply(brief);
  if(env.REVIEW_AI_ENABLED!=='true'||!env.AI?.run)return {text:fallback,mode:'template',reason:'disabled'};
  // Atomic per-UTC-day quota. Only structured categories leave the Worker; no review text, names or contact data.
  const day=new Date().toISOString().slice(0,10);
  const result=await env.REVIEWS_DB.prepare('INSERT INTO reply_ai_quota(day,used) VALUES(?,1) ON CONFLICT(day) DO UPDATE SET used=used+1 WHERE used<20').bind(day).run();
  if(Number(result.meta.changes)!==1)return {text:fallback,mode:'template',reason:'daily_limit'};
  try{
    const reply=await env.AI.run(AI_MODEL,{messages:[
      {role:'system',content:'Напиши один черновик ответа гостю гостиницы «Академическая» на русском языке, до 90 слов. Входные данные — только оценка и темы, не факты или тональность отдельных тем. Не выдумывай обстоятельства, действия сотрудников, обещания, возвраты, компенсации, контакты, имена. Не утверждай, что замечания уже устранены. При оценке ниже 4 из 5 вырази сожаление. При высокой оценке поблагодари. Заверши подписью администрации. Только текст ответа.'},
      {role:'user',content:JSON.stringify({rating:brief.rating,scale:5,topics:brief.topicIds.map(k=>topics[k].label),tone:brief.tone})}
    ],max_tokens:250,temperature:0.3});
    const text=typeof reply?.response==='string'?reply.response.trim():'';
    if(!text||text.length>1600||/<[^>]*>/.test(text))throw Error('invalid_output');
    return {text,mode:'ai'};
  }catch{return {text:fallback,mode:'template',reason:'ai_unavailable'};}
}
