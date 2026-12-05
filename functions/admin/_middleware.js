import {authorized,adminHeaders} from '../_shared/requests.js';
export async function onRequest(context) {
  if(!await authorized(context.request,context.env))return new Response('Доступ закрыт. Настройте Cloudflare Access и войдите через разрешённый аккаунт владельца.',{status:403,headers:adminHeaders});
  const original=await context.next(); const response=new Response(original.body,original);for(const [key,value] of Object.entries(adminHeaders))response.headers.set(key,value);return response;
}
