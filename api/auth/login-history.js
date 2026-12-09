import { adminAuth, adminDb, FieldValue, checkRateLimit } from '../_lib/firebase-admin.js';
const send=(res,s,b)=>res.status(s).json(b);
export default async function handler(req,res){
 if(req.method!=='POST')return send(res,405,{error:'METHOD_NOT_ALLOWED'});
 try{
  const header=req.headers.authorization||'';const token=header.startsWith('Bearer ')?header.slice(7):'';if(!token)return send(res,401,{error:'UNAUTHENTICATED'});
  const decoded=await adminAuth.verifyIdToken(token,true);if(!checkRateLimit(`login_${decoded.uid}`,10,60000))return send(res,429,{error:'RATE_LIMITED'});
  const ref=await adminDb.collection('login_history').add({uid:decoded.uid,email:decoded.email||'',provider:(decoded.firebase?.sign_in_provider)||'unknown',userAgent:String(req.headers['user-agent']||'').slice(0,500),createdAt:FieldValue.serverTimestamp()});
  return send(res,201,{ok:true,id:ref.id});
 }catch(e){return send(res,401,{error:'INVALID_TOKEN'});}
}
