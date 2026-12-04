function authorized(request,env){return Boolean(env.ADMIN_TOKEN && request.headers.get("Authorization")==="Bearer "+env.ADMIN_TOKEN);}
export async function onRequestPatch({request,env,params}){
 if(!authorized(request,env)) return Response.json({error:"Unauthorized"},{status:401});
 const id=Number(params.id); if(!Number.isSafeInteger(id)||id<1) return Response.json({error:"Invalid discovery ID"},{status:400});
 let data; try{data=await request.json()}catch{return Response.json({error:"Valid JSON required"},{status:400});}
 if(!["reviewed","dismissed"].includes(data.status)) return Response.json({error:"Status must be reviewed or dismissed"},{status:400});
 try{const result=await env.DB.prepare("UPDATE discoveries SET status=? WHERE id=? AND status='new'").bind(data.status,id).run();return Response.json({ok:true,changes:result.meta?.changes||0});}
 catch{return Response.json({error:"Could not update discovery"},{status:503});}
}
