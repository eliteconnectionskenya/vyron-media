function authorized(request, env) { return Boolean(env.ADMIN_TOKEN && request.headers.get("Authorization") === "Bearer " + env.ADMIN_TOKEN); }
export async function onRequestGet({request,env}) {
 if(!authorized(request,env)) return Response.json({error:"Unauthorized"},{status:401});
 try { const {results=[]}=await env.DB.prepare("SELECT title,url,publisher,summary,category,discovered_at FROM discoveries WHERE status='new' ORDER BY discovered_at DESC LIMIT 100").all(); return Response.json({discoveries:results},{headers:{"Cache-Control":"no-store"}}); }
 catch { return Response.json({error:"Discovery table unavailable. Apply schema.sql first."},{status:503}); }
}
