// Public generative features are paused: editorial use/model/budget needs separate approval.
// No provider calls, secrets, new bindings, or usage claims in this endpoint.
export async function onRequest({request}) {
  const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'};
  if(request.method==='GET'&&new URL(request.url).pathname==='/api/ai/health')return Response.json({ok:true,enabled:false,reason:'editorial_mode_pending'},{headers});
  if(request.method!=='POST')return Response.json({error:'method_not_allowed'},{status:405,headers:{...headers,Allow:'GET, POST'}});
  return Response.json({error:'ai_paused',reason:'editorial_mode_pending'},{status:503,headers});
}
