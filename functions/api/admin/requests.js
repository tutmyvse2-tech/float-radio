import {json,authorized,mutationAllowed,readJson} from '../../_shared/requests.js';
export async function onRequest({request,env}) {
  if(!await authorized(request,env))return json({error:'access_denied'},403);
  if(!env.REQUESTS_DB)return json({error:'not_configured'},503);
  try{
    if(request.method==='GET'){
      const raw=new URL(request.url).searchParams.get('cursor');if(raw!==null&&!/^\d{1,16}$/.test(raw))return json({error:'cursor'},400);
      const cursor=raw?Number(raw):Number.MAX_SAFE_INTEGER;if(!Number.isSafeInteger(cursor)||cursor<1)return json({error:'cursor'},400);
      const result=await env.REQUESTS_DB.prepare('SELECT seq,id,type,name,country,website,genre,stream,comment,status,note,created,updated,version FROM station_requests WHERE seq < ? ORDER BY seq DESC LIMIT 201').bind(cursor).all();
      const items=result.results.slice(0,200);return json({items,nextCursor:result.results.length>200?items.at(-1).seq:null});
    }
    if(request.method==='PATCH'){
      if(!mutationAllowed(request))return json({error:'origin_or_type'},403);
      let data;try{data=await readJson(request)}catch{return json({error:'invalid'},400)}
      if(!data||typeof data.id!=='string'||!/^FR-[a-f0-9-]{36}$/.test(data.id)||!['new','checking','reviewed','rejected'].includes(data.status)||typeof data.note!=='string'||data.note.length>3000||!Number.isSafeInteger(data.version)||data.version<1)return json({error:'invalid'},400);
      const updated=new Date().toISOString();
      const saved=await env.REQUESTS_DB.prepare('UPDATE station_requests SET status=?, note=?, updated=?, version=version+1 WHERE id=? AND version=? RETURNING id,version,updated').bind(data.status,data.note.trim(),updated,data.id,data.version).first();
      return saved?json({ok:true,...saved}):json({error:'conflict'},409);
    }
    return json({error:'method'},405);
  }catch{return json({error:'storage_unavailable'},503)}
}
