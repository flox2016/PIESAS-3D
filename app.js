import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import * as THREE from 'https://esm.sh/three@0.160.0';
import { STLLoader } from 'https://esm.sh/three@0.160.0/examples/jsm/loaders/STLLoader.js';
import { OrbitControls } from 'https://esm.sh/three@0.160.0/examples/jsm/controls/OrbitControls.js';
const SUPABASE_URL='https://zzkrpmgzwodpgbevpsas.supabase.co';
const SUPABASE_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp6a3JwbWd6d29kcGdiZXZwc2FzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5MjY1NjksImV4cCI6MjExMjUwMjU2OX0.EIdDMapxLFKdXCR65VuQmuAYDPdjqqnXEsaRPEEoC-M';
const db=createClient(SUPABASE_URL,SUPABASE_KEY);
const $=s=>document.querySelector(s);let allPieces=[];
$('#enter').onclick=()=>{ $('#welcome').classList.add('hidden');$('#shop').classList.remove('hidden');loadPieces();window.scrollTo(0,0)};
$('#back').onclick=()=>{$('#shop').classList.add('hidden');$('#welcome').classList.remove('hidden')};
// Obtiene la ruta de la pieza relativa a la carpeta real de esta app.
// Así funciona tanto desde el catálogo como al abrir un enlace compartido directamente.
function getSharedSlug(){
 const basePath=new URL('./',import.meta.url).pathname;
 const relativePath=location.pathname.startsWith(basePath)?location.pathname.slice(basePath.length):'';
 const lastPart=relativePath.split('/').filter(Boolean).pop()||'';
 try{return decodeURIComponent(lastPart)}catch{return lastPart}
}
const sharedSlug=getSharedSlug();
if(sharedSlug && sharedSlug!=='index.html'){
 $('#welcome').classList.add('hidden');
 $('#shop').classList.remove('hidden');
 loadPieces();
}
$('#search').addEventListener('input',renderPieces);$('#close').onclick=()=>{if(viewerCleanup){viewerCleanup();viewerCleanup=null}$('#detail').classList.add('hidden')};
function money(n){return new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:0}).format(n||0)}
async function loadPieces(){
 const box=$('#pieces');
 box.innerHTML='<p class="empty">Cargando piezas…</p>';
 const {data,error}=await db.from('piezas').select('id,nombre,descripcion,precio,logo_path,limitada,stock,slug').eq('publicada',true).order('creado_en',{ascending:false});
 if(error){
  box.innerHTML='<p class="empty">No se pudieron cargar las piezas desde Supabase. Revisá los permisos de lectura de la tabla piezas.</p>';
  console.error('PIESAS 3D · Error al cargar piezas:',error);
  return;
 }
 allPieces=data||[];
 renderPieces();
 const slug=getSharedSlug();
 if(slug&&slug!=='index.html'){
  const found=allPieces.find(p=>String(p.slug||'').trim()===slug);
  if(found)openPiece(found);
  else{
   box.innerHTML='<p class="empty">No encontramos esta pieza. Comprobá que esté publicada y que el enlace sea correcto.</p>';
   console.error('PIESAS 3D · No se encontró la pieza compartida:',slug,'Piezas recibidas:',allPieces.length);
  }
 }
}
function renderPieces(){const q=$('#search').value.trim().toLocaleLowerCase('es');const list=allPieces.filter(p=>(p.nombre+' '+p.descripcion).toLocaleLowerCase('es').includes(q));const box=$('#pieces');if(!list.length){box.innerHTML='<p class="empty">No Hay Nada por ahora</p>';return}box.innerHTML=list.map(p=>'<article class="piece" data-id="'+p.id+'"><div class="piece-image"></div><div class="piece-info"><h3>'+esc(p.nombre)+'</h3><p>'+esc(p.descripcion.slice(0,105))+'</p><div class="price">'+money(p.precio)+'</div>'+(p.limitada?'<small>Stock: '+p.stock+'</small>':'<small>Disponibilidad ilimitada</small>')+'</div></article>').join('');box.querySelectorAll('.piece').forEach((el,i)=>{const p=list[i];el.onclick=()=>openPiece(p);if(p.logo_path)db.storage.from('piezas-3d').createSignedUrl(p.logo_path,300).then(({data})=>{if(data)el.querySelector('.piece-image').innerHTML='<img src="'+data.signedUrl+'" alt="">'});else el.querySelector('.piece-image').innerHTML='<div style="height:175px;display:grid;place-items:center;font-size:55px">🆕</div>'})}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
async function openPiece(p){const {data:files}=await db.from('piezas_archivos').select('*').eq('pieza_id',p.id).order('orden');const cfg=await db.from('configuracion').select('*').eq('id',1).maybeSingle();const phone=cfg.data?.whatsapp||'';let chosen=files?.[0];$('#detail-content').innerHTML='<p class="eyebrow">PIEZA 3D</p><h2>'+esc(p.nombre)+'</h2><p>'+esc(p.descripcion)+'</p><div class="viewer" id="viewer"><div style="height:100%;display:grid;place-items:center;color:#9aabc8">Seleccioná un modelo para visualizarlo</div></div><div class="variant" id="variants"></div><h2 class="price">'+money(p.precio)+'</h2><p>'+(p.limitada?'Unidades disponibles: '+p.stock:'Disponibilidad ilimitada')+'</p><div id="buyarea"></div><button class="secondary" id="share">Compartir pieza ↗</button>';const variants=$('#variants');(files||[]).forEach(f=>{const b=document.createElement('button');b.textContent=f.nombre+' · '+f.color;b.onclick=()=>{chosen=f;showSTL(f)};variants.append(b)});if(chosen)showSTL(chosen);const buy=$('#buyarea');if(p.limitada&&p.stock<=0)buy.innerHTML='<p class="notice">Producto sin stock.</p>';else if(!phone)buy.innerHTML='<p class="notice">Perdón, pero no tenemos un teléfono para que preguntes.</p>';else{const msg=(cfg.data?.mensaje_compra||'Hola, quiero comprar {pieza}.').replaceAll('{pieza}',p.nombre);buy.innerHTML='<a class="buy" href="https://wa.me/'+phone.replace(/\D/g,'')+'?text='+encodeURIComponent(msg)+'" target="_blank" rel="noopener">Comprar por WhatsApp</a>'}$('#share').onclick=async()=>{const url=new URL(encodeURIComponent(p.slug),new URL('./',import.meta.url)).href;try{await navigator.clipboard.writeText(url);$('#share').textContent='¡Enlace copiado!'}catch{prompt('Copiá este enlace',url)}};$('#detail').classList.remove('hidden')}
let viewerCleanup=null;
async function showSTL(file){
 const host=$('#viewer');
 if(viewerCleanup){viewerCleanup();viewerCleanup=null}
 host.innerHTML='<div style="height:100%;display:grid;place-items:center;color:#9aabc8">Cargando modelo 3D…</div>';
 try{
  if(!file?.stl_path)throw new Error('El registro no contiene la ruta stl_path.');
  const {data,error}=await db.storage.from('piezas-3d').createSignedUrl(file.stl_path,600);
  if(error)throw new Error('Supabase no pudo generar el enlace del STL: '+error.message);
  const signedUrl=data?.signedUrl||data?.signedURL;
  if(!signedUrl)throw new Error('Supabase no devolvió una URL firmada.');
  const response=await fetch(new URL(signedUrl,SUPABASE_URL).toString(),{cache:'no-store'});
  if(!response.ok)throw new Error('No se pudo descargar el STL para visualizarlo (HTTP '+response.status+').');
  const buffer=await response.arrayBuffer();
  if(!buffer.byteLength)throw new Error('El archivo STL está vacío.');
  const geometry=new STLLoader().parse(buffer);
  if(!geometry.attributes?.position?.count)throw new Error('El archivo no contiene triángulos STL válidos.');
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.center();
  geometry.computeBoundingSphere();
  host.innerHTML='';
  const width=Math.max(host.clientWidth,320),height=Math.max(host.clientHeight,240);
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x0a1223);
  const camera=new THREE.PerspectiveCamera(45,width/height,.01,100000);
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.setSize(width,height);
  host.append(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xffffff,0x405070,2));
  const light=new THREE.DirectionalLight(0xffffff,2);
  light.position.set(1,1,2);
  scene.add(light);
  const material=new THREE.MeshStandardMaterial({color:0xdce5f5,metalness:.2,roughness:.55});
  const mesh=new THREE.Mesh(geometry,material);
  scene.add(mesh);
  const radius=Math.max(geometry.boundingSphere?.radius||1,.01);
  camera.near=Math.max(radius/1000,.001);
  camera.far=radius*100;
  camera.position.set(radius*2.8,radius*2.2,radius*3.8);
  camera.lookAt(0,0,0);
  camera.updateProjectionMatrix();
  const controls=new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=true;
  controls.dampingFactor=.07;
  controls.target.set(0,0,0);
  controls.update();
  let frame=0,disposed=false;
  const resize=()=>{
   if(!host.isConnected)return;
   const w=Math.max(host.clientWidth,1),h=Math.max(host.clientHeight,1);
   camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);
  };
  const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(resize):null;
  if(observer)observer.observe(host);else window.addEventListener('resize',resize);
  const animate=()=>{
   if(disposed||!host.isConnected)return;
   frame=requestAnimationFrame(animate);
   controls.update();
   renderer.render(scene,camera);
  };
  animate();
  viewerCleanup=()=>{
   disposed=true;cancelAnimationFrame(frame);
   if(observer)observer.disconnect();else window.removeEventListener('resize',resize);
   controls.dispose();geometry.dispose();material.dispose();renderer.dispose();
  };
 }catch(err){
  console.error('PIESAS 3D · Error al abrir STL:',err);
  host.innerHTML='<div style="min-height:100%;display:grid;place-items:center;padding:20px;text-align:center;color:#ffb8bd"><div><b>No se pudo abrir el modelo 3D.</b><br><small style="display:block;margin-top:10px;color:#d5deef;overflow-wrap:anywhere">'+String(err?.message||err).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))+'</small></div></div>';
 }
}
