import { adminDb, FieldValue, requireStaff } from '../_lib/firebase-admin.js';

const ROLES = ['super_admin', 'admin', 'moderator', 'finance_manager', 'support_staff'];
const COLLECTIONS = new Set(['homepage_banners','homepage_sections','faqs','islamic_guidance','notifications','profile_appeals','login_history','staff_permissions']);
const DELETABLE = new Set(['homepage_banners','homepage_sections','faqs','islamic_guidance']);
const ROLE_DEFAULTS = {
  super_admin: ['*'],
  admin: ['cms','cms_read','notifications','notifications_read','profiles','appeals','users','audit','permissions_read','login_history','finance'],
  moderator: ['profiles','appeals','cms_read','notifications_read'],
  finance_manager: ['finance','notifications_read','login_history'],
  support_staff: ['appeals','notifications','notifications_read','login_history'],
};
const PERMISSIONS = new Set(['cms','notifications','profiles','appeals','users','audit','permissions_read','login_history','cms_read','notifications_read','finance','admin_core']);
const SCHEMAS = {
  homepage_banners: ['title','subtitle','imageUrl','buttonText','buttonUrl','placement','isActive','startsAt','endsAt','sortOrder'],
  homepage_sections: ['sectionKey','title','subtitle','body','imageUrl','ctaText','ctaUrl','isPublished','sortOrder'],
  faqs: ['question','answer','category','isActive','sortOrder'],
  islamic_guidance: ['title','summary','content','category','references','verificationStatus','verifiedBy','isFeatured','seoTitle','seoDescription','isPublished','sortOrder'],
  notifications: ['userId','title','message','type','category','targetUrl','isRead','isBroadcast'],
  profile_appeals: ['userId','profileId','reason','details','status','adminNote','reviewedBy','reviewedAt'],
  login_history: [],
  staff_permissions: ['uid','role','permissions','updatedBy'],
};
const MAX = 100;
const send = (res, code, body) => res.status(code).json(body);
const safeId = (v) => typeof v === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(v);
const textField = (v, max=3000) => typeof v === 'string' && v.length <= max;
const safeUrl = (v) => typeof v !== 'string' || !v || v.startsWith('/') || v.startsWith('#') || /^https:\/\//i.test(v);

async function permissionFor(auth, permission) {
  if (auth.role === 'super_admin') return true;
  const snap = await adminDb.collection('staff_permissions').doc(auth.uid).get();
  const configured = snap.exists && Array.isArray(snap.get('permissions')) ? snap.get('permissions') : ROLE_DEFAULTS[auth.role] || [];
  return configured.includes('*') || configured.includes('admin_core') || configured.includes(permission);
}
async function requirePermission(req, res, permission) {
  const auth = await requireStaff(req, ROLES);
  if (auth.error) { send(res, auth.status, { error: auth.error }); return null; }
  if (!(await permissionFor(auth, permission))) { send(res, 403, { error: 'PERMISSION_DENIED', permission }); return null; }
  return auth;
}
async function audit(auth, action, collection, id, summary) {
  await adminDb.collection('admin_audit_logs').add({ actorUid: auth.uid, actorEmail: auth.email, actorRole: auth.role, action, targetCollection: collection, targetId: id || '', summary: String(summary || action).slice(0,500), createdAt: FieldValue.serverTimestamp() });
}
function cleanData(collection, data) {
  const allowed = new Set(SCHEMAS[collection] || []);
  return Object.fromEntries(Object.entries(data || {}).filter(([k]) => allowed.has(k)));
}
function validRecord(collection, data) {
  const limits = { homepage_banners: {title:160,subtitle:500,imageUrl:1500,buttonText:80,buttonUrl:1000,placement:40}, homepage_sections: {sectionKey:80,title:200,subtitle:500,body:8000,imageUrl:1500,ctaText:80,ctaUrl:1000}, faqs:{question:500,answer:4000,category:80}, islamic_guidance:{title:200,summary:1000,content:12000,category:80,references:1500,verifiedBy:160,seoTitle:160,seoDescription:320}, notifications:{userId:128,title:160,message:2000,type:40,category:60,targetUrl:1000}, profile_appeals:{userId:128,profileId:128,reason:300,details:3000,adminNote:2000} };
  for (const [key, max] of Object.entries(limits[collection] || {})) if (data[key] !== undefined && !textField(data[key], max)) return false;
  if (collection === 'homepage_banners' && (!data.title || !safeUrl(data.imageUrl) || !safeUrl(data.buttonUrl))) return false;
  if (collection === 'homepage_sections' && (!data.sectionKey || !data.title || !safeUrl(data.imageUrl) || !safeUrl(data.ctaUrl))) return false;
  if (collection === 'islamic_guidance' && data.verificationStatus && !['pending_review','verified'].includes(data.verificationStatus)) return false;
  for (const key of ['isActive','isPublished','isRead','isBroadcast','isFeatured']) if (data[key] !== undefined && typeof data[key] !== 'boolean') return false;
  if (data.sortOrder !== undefined && (!Number.isFinite(Number(data.sortOrder)) || Number(data.sortOrder) < 0)) return false;
  if (collection === 'notifications' && !safeUrl(data.targetUrl)) return false;
  if (collection === 'faqs' && (!data.question || !data.answer)) return false;
  if (collection === 'islamic_guidance' && (!data.title || !data.content)) return false;
  if (collection === 'notifications' && (!data.title || !data.message || (!data.userId && data.isBroadcast !== true))) return false;
  if (collection === 'profile_appeals' && (!data.userId || !data.reason)) return false;
  if (collection === 'staff_permissions') return safeId(data.uid) && Array.isArray(data.permissions) && data.permissions.every(p => PERMISSIONS.has(p)) && ROLES.includes(data.role);
  return true;
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') { res.setHeader('Allow','GET, POST, PATCH, DELETE'); return res.status(204).end(); }
  if (!['GET','POST','PATCH','DELETE'].includes(req.method)) return send(res,405,{error:'METHOD_NOT_ALLOWED'});
  try {
    const body = req.body || {};
    const collection = String((req.method === 'GET' || req.method === 'DELETE') ? (req.query.collection || body.collection || '') : body.collection || '');
    if (!COLLECTIONS.has(collection)) return send(res,400,{error:'INVALID_COLLECTION'});
    const permission = ['homepage_banners','homepage_sections','faqs','islamic_guidance'].includes(collection) ? (req.method === 'GET' ? 'cms_read' : 'cms')
      : collection === 'notifications' ? (req.method === 'GET' ? 'notifications_read' : 'notifications')
      : collection === 'profile_appeals' ? 'appeals'
      : collection === 'login_history' ? 'login_history'
      : collection === 'staff_permissions' ? 'permissions_read' : 'audit';
    const auth = await requirePermission(req,res,permission); if (!auth) return;

    if (req.method === 'GET') {
      if (collection === 'staff_permissions' && auth.role !== 'super_admin' && !(await permissionFor(auth,'permissions_read'))) return send(res,403,{error:'FORBIDDEN'});
      let q = adminDb.collection(collection).orderBy('createdAt','desc').limit(Math.min(Math.max(Number(req.query.limit)||50,1),MAX));
      if (collection === 'staff_permissions') q = adminDb.collection(collection).limit(MAX);
      const snap = await q.get();
      return send(res,200,{items:snap.docs.map(d=>({id:d.id,...d.data()}))});
    }

    if (req.method === 'DELETE') {
      if (!DELETABLE.has(collection)) return send(res,405,{error:'DELETE_NOT_ALLOWED'});
      const id = String(req.query.id || body.id || '');
      if (!safeId(id)) return send(res,400,{error:'INVALID_ID'});
      const targetRef = adminDb.collection(collection).doc(id);
      const snap = await targetRef.get();
      if (!snap.exists) return send(res,404,{error:'RECORD_NOT_FOUND'});
      await targetRef.delete();
      await audit(auth,'management_delete',collection,id,`Deleted ${collection} record ${id}`);
      return send(res,200,{ok:true,id});
    }

    if (req.method === 'POST') {
      if (collection === 'staff_permissions') {
        if (auth.role !== 'super_admin') return send(res,403,{error:'SUPER_ADMIN_ONLY'});
        const data = cleanData(collection,body.data);
        if (!validRecord(collection,data)) return send(res,400,{error:'INVALID_PERMISSION_RECORD'});
        if (data.uid === auth.uid && data.role !== 'super_admin') return send(res,400,{error:'CANNOT_CHANGE_OWN_SUPER_ADMIN_ROLE'});
        const userSnap = await adminDb.collection('users').doc(data.uid).get();
        if (!userSnap.exists) return send(res,404,{error:'USER_NOT_FOUND'});
        const roleSnap = await adminDb.collection('user_roles').doc(data.uid).get();
        if (!roleSnap.exists || roleSnap.get('role') !== data.role) return send(res,400,{error:'ROLE_MUST_MATCH_EXISTING_STAFF_ROLE'});
        await adminDb.collection(collection).doc(data.uid).set({...data,updatedBy:auth.uid,updatedAt:FieldValue.serverTimestamp()},{merge:true});
        await audit(auth,'staff_permissions_update',collection,data.uid,'Updated custom staff permissions');
        return send(res,200,{ok:true,id:data.uid});
      }
      const data = cleanData(collection,body.data);
      if (!validRecord(collection,data)) return send(res,400,{error:'INVALID_RECORD'});
      if (collection === 'islamic_guidance') {
        if (!data.verificationStatus) data.verificationStatus = 'pending_review';
        if (data.isPublished === true && data.verificationStatus !== 'verified') return send(res,400,{error:'ISLAMIC_GUIDANCE_VERIFICATION_REQUIRED'});
      }
      if (collection === 'notifications' && data.userId && !safeId(data.userId)) return send(res,400,{error:'INVALID_USER_ID'});
      if (collection === 'notifications' && data.userId) { const recipient=await adminDb.collection('users').doc(data.userId).get(); if(!recipient.exists)return send(res,404,{error:'NOTIFICATION_RECIPIENT_NOT_FOUND'}); }
      if (collection === 'notifications' && data.isBroadcast === true) {
        if (!['super_admin','admin'].includes(auth.role)) return send(res,403,{error:'BROADCAST_ADMIN_ONLY'});
        let totalCreated = 0; let lastDoc = null;
        for (let page = 0; page < 5; page++) {
          let uq = adminDb.collection('users').where('isActive','==',true).orderBy('__name__').limit(400);
          if (lastDoc) uq = uq.startAfter(lastDoc);
          const users = await uq.get();
          if (users.empty) break;
          const batch = adminDb.batch();
          users.docs.forEach(u=>{ const ref=adminDb.collection('notifications').doc(); batch.set(ref,{...data,userId:u.id,isBroadcast:true,isRead:false,createdAt:FieldValue.serverTimestamp()}); });
          await batch.commit();
          totalCreated += users.size;
          lastDoc = users.docs[users.docs.length - 1];
          if (users.size < 400) break;
        }
        await audit(auth,'notification_broadcast',collection,'',`Broadcast sent to ${totalCreated} active users`);
        return send(res,201,{created:totalCreated});
      }
      if (collection === 'profile_appeals') {
        const user = await adminDb.collection('users').doc(data.userId).get();
        if (!user.exists) return send(res,404,{error:'USER_NOT_FOUND'});
      }
      const ref = await adminDb.collection(collection).add({...data,createdBy:auth.uid,createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});
      await audit(auth,'management_create',collection,ref.id,`Created ${collection} record`);
      return send(res,201,{id:ref.id});
    }

    const id = String(body.id || ''); const patch = body.data;
    if (!safeId(id) || !patch || typeof patch !== 'object' || Array.isArray(patch)) return send(res,400,{error:'INVALID_UPDATE'});
    if (collection === 'staff_permissions') return send(res,405,{error:'USE_PERMISSION_UPSERT'});
    const allowedPatch = cleanData(collection,patch);
    if (!Object.keys(allowedPatch).length) return send(res,400,{error:'EMPTY_UPDATE'});
    if (!validRecord(collection,{...allowedPatch, ...(collection==='homepage_banners'?{title:allowedPatch.title||'ok'}:{}), ...(collection==='homepage_sections'?{sectionKey:allowedPatch.sectionKey||'ok',title:allowedPatch.title||'ok'}:{}), ...(collection==='faqs'?{question:allowedPatch.question||'ok',answer:allowedPatch.answer||'ok'}:{}), ...(collection==='islamic_guidance'?{title:allowedPatch.title||'ok',content:allowedPatch.content||'ok'}:{}), ...(collection==='notifications'?{title:allowedPatch.title||'ok',message:allowedPatch.message||'ok',userId:allowedPatch.userId||'system'}:{}), ...(collection==='profile_appeals'?{userId:allowedPatch.userId||'system',reason:allowedPatch.reason||'review'}:{})})) return send(res,400,{error:'INVALID_UPDATE_DATA'});
    const targetRef = adminDb.collection(collection).doc(id);
    const targetSnap = await targetRef.get();
    if (!targetSnap.exists) return send(res,404,{error:'RECORD_NOT_FOUND'});
    if (collection === 'islamic_guidance' && allowedPatch.isPublished === true) {
      const eff = allowedPatch.verificationStatus || targetSnap.get('verificationStatus');
      if (eff !== 'verified') return send(res,400,{error:'ISLAMIC_GUIDANCE_VERIFICATION_REQUIRED'});
    }
    if (collection === 'profile_appeals' && ['approved','rejected','resolved'].includes(allowedPatch.status)) {
      allowedPatch.reviewedBy=auth.uid; allowedPatch.reviewedAt=FieldValue.serverTimestamp();
      if (allowedPatch.status === 'approved') {
        const appealedUid = String(targetSnap.get('userId') || '');
        if (appealedUid) await adminDb.collection('users').doc(appealedUid).set({isActive:true,updatedAt:FieldValue.serverTimestamp()},{merge:true});
      }
    }
    await targetRef.set({...allowedPatch,updatedAt:FieldValue.serverTimestamp()},{merge:true});
    await audit(auth,'management_update',collection,id,`Updated ${collection} record`);
    return send(res,200,{ok:true});
  } catch (error) {
    console.error('Admin management API:',error);
    return send(res,500,{error:'INTERNAL_SERVER_ERROR'});
  }
}
