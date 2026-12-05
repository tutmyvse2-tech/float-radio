import {authorized,adminHeaders} from '../_shared/requests.js';
export async function onRequest(context) {
 const path=new URL(context.request.url).pathname;
 const login=['/admin/login','/admin/login/','/admin/login/index.html'].includes(path);
 if(!['GET','HEAD'].includes(context.request.method))return new Response('Method not allowed',{status:405,headers:adminHeaders});
 if(!login&&!await authorized(context.request,context.env))return new Response(null,{status:303,headers:{...adminHeaders,Location:'/admin/login/'}});
 const original=await context.next();const response=new Response(original.body,original);for(const [key,value] of Object.entries(adminHeaders))response.headers.set(key,value);return response;
}
