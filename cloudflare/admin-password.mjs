// Optional short password. The high-entropy moderator token stays available for emergency access.
export const validShortPassword=s=>typeof s==='string'&&/^[\x21-\x7e]{8,12}$/.test(s)&&/[A-Za-z]/.test(s)&&/\d/.test(s)&&!/^(?:password|qwerty|admin|letmein|123456|abcdef|academia|hotel)[0-9!@#$%^&*._-]*$/i.test(s);
export async function shortPasswordRole(request,env,token,now=Date.now()){
 if(!validShortPassword(env.ADMIN_MODERATOR_PASSWORD)||!validShortPassword(token))return null;
 const address=request.headers.get('CF-Connecting-IP');
 if(!address||!env.REVIEW_RATE||!env.REVIEWS_DB)return null;
 // Independent IP limiter plus an atomic account-wide failure budget in D1.
 const window=Math.floor(now/900000);
 const db=env.REVIEWS_DB;
 const reservation=await db.prepare("INSERT INTO admin_password_budget(id,window_id,attempts) VALUES(1,?,1) ON CONFLICT(id) DO UPDATE SET window_id=excluded.window_id,attempts=CASE WHEN window_id=excluded.window_id THEN attempts+1 ELSE 1 END WHERE window_id<>excluded.window_id OR attempts<10").bind(window).run();
 if(Number(reservation.meta.changes)!==1)return 'limited';
 const enc=new TextEncoder();
 const [a,b]=await Promise.all([token,env.ADMIN_MODERATOR_PASSWORD].map(s=>crypto.subtle.digest('SHA-256',enc.encode(s))));
 let diff=0;const x=new Uint8Array(a),y=new Uint8Array(b);
 for(let i=0;i<x.length;i++)diff|=x[i]^y[i];
 if(diff!==0){await env.REVIEW_RATE.limit({key:'short-admin:'+address});return 'invalid';}
 await db.prepare("UPDATE admin_password_budget SET attempts=MAX(0,attempts-1) WHERE id=1 AND window_id=?").bind(window).run();
 return 'moderator';
}
