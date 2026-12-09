import { auth } from '../lib/firebase';
export type ManagementCollection = 'homepage_banners'|'homepage_sections'|'faqs'|'islamic_guidance'|'notifications'|'profile_appeals'|'login_history'|'staff_permissions';
async function call<T>(path:string,method:'GET'|'POST'|'PATCH'|'DELETE',body?:Record<string,unknown>):Promise<T>{
 const user=auth.currentUser;if(!user)throw new Error('লগইন প্রয়োজন।');
 const token=await user.getIdToken();const response=await fetch(path,{method,headers:{Authorization:`Bearer ${token}`,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.error||'সার্ভার অনুরোধ ব্যর্থ হয়েছে।');return result as T;
}
export async function listManagementRecords<T>(collection:ManagementCollection,limit=100):Promise<T[]>{const r=await call<{items:T[]}>(`/api/admin/management?collection=${encodeURIComponent(collection)}&limit=${limit}`,'GET');return r.items||[];}
export function createManagementRecord(collection:ManagementCollection,data:Record<string,unknown>){return call<{id:string;created?:number}>('/api/admin/management','POST',{collection,data});}
export function updateManagementRecord(collection:ManagementCollection,id:string,data:Record<string,unknown>){return call<{ok:true}>('/api/admin/management','PATCH',{collection,id,data});}
export function deleteManagementRecord(collection:ManagementCollection,id:string){return call<{ok:true;id:string}>(`/api/admin/management?collection=${encodeURIComponent(collection)}&id=${encodeURIComponent(id)}`,'DELETE');}
export function saveStaffPermissions(data:Record<string,unknown>){return call<{ok:true}>('/api/admin/management','POST',{collection:'staff_permissions',data});}
export async function managementOperation<T>(action:string,data:Record<string,unknown>={}):Promise<T>{return call<T>('/api/admin/operations','POST',{action,...data});}
export async function fetchMaintenance(){return call<{maintenance:{enabled:boolean;message?:string;scheduledStartAt?:string;scheduledEndAt?:string}}>('/api/admin/operations','GET');}
export async function recordLoginHistory(){const user=auth.currentUser;if(!user)return;const token=await user.getIdToken();await fetch('/api/auth/login-history',{method:'POST',headers:{Authorization:`Bearer ${token}`}}).catch(()=>undefined);}
