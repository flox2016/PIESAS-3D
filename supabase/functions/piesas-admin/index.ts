import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 try{
  const url=Deno.env.get("SUPABASE_URL")!, key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, secret=Deno.env.get("PIESAS_ADMIN_PASSWORD");
  if(!secret)return json({error:"Falta configurar PIESAS_ADMIN_PASSWORD en los secretos de la función."},500);
  const db=createClient(url,key);
  const ct=req.headers.get("content-type")||"";
  if(ct.includes("multipart/form-data")){
   const form=await req.formData();if(form.get("password")!==secret)return json({error:"Contraseña incorrecta."},401);
   const id=String(form.get("id")||"");const nombre=String(form.get("nombre")||"").trim();const descripcion=String(form.get("descripcion")||"").trim();const precio=Number(form.get("precio"));const limitada=String(form.get("limitada"))==="true";const stock=Number(form.get("stock"));
   const stls=form.getAll("stls").filter((x):x is File=>x instanceof File&&x.size>0);
   if(!nombre||!descripcion||!Number.isFinite(precio)||precio<0||(!id&&!stls.length)||(limitada&&(!Number.isInteger(stock)||stock<0)))return json({error:"Completá nombre, descripción, precio, stock y al menos un STL."},400);
   let pieceId=id;
   if(id){const {error}=await db.from("piezas").update({nombre,descripcion,precio,limitada,stock:limitada?stock:null,publicada:false}).eq("id",id);if(error)throw error;await db.from("piezas_archivos").delete().eq("pieza_id",id)}
   else{const {data,error}=await db.from("piezas").insert({nombre,descripcion,precio,limitada,stock:limitada?stock:null,publicada:false}).select("id").single();if(error)throw error;pieceId=data.id}
   const logo=form.get("logo");let logo_path;
   if(logo instanceof File&&logo.size){const path=pieceId+"/logo-"+crypto.randomUUID()+"-"+logo.name.replace(/[^a-zA-Z0-9._-]/g,"_");const {error}=await db.storage.from("piezas-3d").upload(path,logo,{upsert:true,contentType:logo.type||"image/png"});if(error)throw error;logo_path=path}
   if(stls.length){for(let i=0;i<stls.length;i++){const f=stls[i];if(!f.name.toLowerCase().endsWith(".stl"))throw new Error("Todos los modelos deben ser archivos STL.");const path=pieceId+"/"+crypto.randomUUID()+".stl";const {error}=await db.storage.from("piezas-3d").upload(path,f,{upsert:false,contentType="model/stl"});if(error)throw error;const {error:ie}=await db.from("piezas_archivos").insert({pieza_id:pieceId,nombre:f.name.replace(/\.stl$/i,""),color:"Color a elección",stl_path:path,orden:i});if(ie)throw ie}}
   const patch:any={publicada:true};if(logo_path)patch.logo_path=logo_path;const {error:pe}=await db.from("piezas").update(patch).eq("id",pieceId);if(pe)throw pe;
   return json({ok:true,id:pieceId});
  }
  const body=await req.json();if(body.password!==secret)return json({error:"Contraseña incorrecta."},401);
  switch(body.action){
   case "check":return json({ok:true});
   case "list":{const {data,error}=await db.from("piezas").select("*").order("creado_en",{ascending:false});if(error)throw error;return json({pieces:data})}
   case "delete":{const {data}=await db.from("piezas_archivos").select("stl_path").eq("pieza_id",body.id);const paths=(data||[]).map(x=>x.stl_path);if(paths.length)await db.storage.from("piezas-3d").remove(paths);const {error}=await db.from("piezas").delete().eq("id",body.id);if(error)throw error;return json({ok:true})}
   case "get_config":{const {data,error}=await db.from("configuracion").select("*").eq("id",1).single();if(error)throw error;return json({config:data})}
   case "save_config":{const {error}=await db.from("configuracion").upsert({id:1,whatsapp:body.whatsapp||null,mensaje_compra:body.mensaje_compra||"Hola, quiero comprar {pieza}."});if(error)throw error;return json({ok:true})}
   default:return json({error:"Acción desconocida."},400)
  }
 }catch(e){console.error(e);return json({error:e.message||"Error interno."},500)}
});