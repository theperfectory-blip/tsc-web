'use strict';
/* Reglas de llave FV: config oculto, pedidos con tÃ¡cticas y datos en vivo. */
const HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const PROJECT = process.env.GCLOUD_PROJECT || 'demo-tsc-web';
const ROOT = `http://${HOST}/v1/projects/${PROJECT}/databases/(default)/documents`;
const b64 = x => Buffer.from(JSON.stringify(x)).toString('base64url');
function token(uid){ const now=Math.floor(Date.now()/1000); const c={iss:`https://securetoken.google.com/${PROJECT}`,aud:PROJECT,iat:now,exp:now+3600,auth_time:now,sub:uid,user_id:uid,firebase:{sign_in_provider:'password',identities:{}}}; return `${b64({alg:'none',kid:'test',typ:'JWT'})}.${b64(c)}.`; }
function val(v){ if(v===null)return {nullValue:null}; if(typeof v==='boolean')return {booleanValue:v}; if(Number.isInteger(v))return {integerValue:String(v)}; if(typeof v==='number')return {doubleValue:v}; if(Array.isArray(v))return {arrayValue:{values:v.map(val)}}; if(typeof v==='object')return {mapValue:{fields:fields(v)}}; return {stringValue:String(v)}; }
function fields(o){return Object.fromEntries(Object.entries(o).map(([k,v])=>[k,val(v)]));}
function headers(auth){const h={'Content-Type':'application/json'}; if(auth)h.Authorization=`Bearer ${auth}`; return h;}
const auth={pres:token('pres5'),admin:token('admin1'),otherAdmin:token('admin2'),owner:'owner'};
const request=async(path,method='GET',body,who)=>fetch(`${ROOT}/${path}`,{method,headers:headers(who),...(body?{body:JSON.stringify(body)}:{})});
async function put(path,data){const r=await request(path,'PATCH',{fields:fields(data)},auth.owner);if(!r.ok)throw Error(`seed ${path}: ${r.status} ${await r.text()}`);}
async function create(path,data,who){const [col,id]=path.split('/');return request(`${col}?documentId=${id}`,'POST',{fields:fields(data)},who);}
async function createTime(path,data,who,field='creadoEn'){return fetch(`${ROOT}:commit`,{method:'POST',headers:headers(who),body:JSON.stringify({writes:[{update:{name:`projects/${PROJECT}/databases/(default)/documents/${path}`,fields:fields(data)},updateTransforms:[{fieldPath:field,setToServerValue:'REQUEST_TIME'}]}]})});}
async function update(path,data,who){const mask=Object.keys(data).map(k=>'updateMask.fieldPaths='+encodeURIComponent(k)).join('&');return request(`${path}?${mask}&currentDocument.exists=true`,'PATCH',{fields:fields(data)},who);}
async function del(path,who){return request(path,'DELETE',null,who);}
async function query(col,who,uid){const structuredQuery={from:[{collectionId:col}]};if(uid)structuredQuery.where={fieldFilter:{field:{fieldPath:'uid'},op:'EQUAL',value:{stringValue:uid}}};const r=await fetch(`${ROOT}:runQuery`,{method:'POST',headers:headers(who),body:JSON.stringify({structuredQuery})});return {status:r.status,rows:r.ok?await r.json():[]};}
let total=0,failed=0;
async function expect(name,want,promise){const res=await promise;const got=typeof res==='number'?res:res.status;const ok=got===want;total++;if(!ok)failed++;console.log(`${ok?'OK':'FALLA'} ${name}: ${got} (esperado ${want})`);}
async function main(){
 const base={email:null,username:null,photoURL:null,timezone:'America/Santiago',createdAt:'2026-12-15',lockEdits:false};
 await put('users/pres5',{...base,uid:'pres5',role:'president',teamId:5});
 await put('users/admin1',{...base,uid:'admin1',role:'admin',teamId:5});
 await put('users/admin2',{...base,uid:'admin2',role:'admin',teamId:5});
 await put('teams/5',{name:'Club Cinco',logo:null});
 const formation={uid:'pres5',teamId:'5',teamName:'Club Cinco',pes5Club:'FK Tupadre',tipo:'formacion',pes5ClubIdx:5,formacion:{nombre:'4-4-2',slots:[{slot:0,jugador:1,prof:1,lat:null,posNombre:'PT'}]},lines:[],totalCost:0,estado:'pendiente',creadoEn:'2026-12-15'};
 const tactical={...formation,tactica:{bloques:{principal:{slots:[]}}}};
 await put('pedidos_fv/fv-before-config',tactical);
 const live={uid:'pres5',teamId:'5',lado:'local',ops:[{tipo:'cambio'}],salieron:[],resumen:['cambio'],base:'abc',venceEn:9999999999999,estado:'pendiente'};
 const state={estadoJson:'{}',lecturaJson:'{}',firmas:{local:'a',visitante:'b'},publicadoPor:'admin1'};
 await expect('sin config, formaciÃ³n clÃ¡sica de main permitida',200,create('pedidos_pes5/fv-main',formation,auth.pres));
 await expect('sin config, formaciÃ³n con tÃ¡ctica cerrada al presidente',403,create('pedidos_pes5/fv-tactica-closed',tactical,auth.pres));
 await expect('sin config, formaciÃ³n con tÃ¡ctica cerrada al admin',403,create('pedidos_pes5/fv-tactica-admin-closed',tactical,auth.otherAdmin));
 await expect('sin config, pedidos_fv cerrado al presidente',403,create('pedidos_fv/fv-closed',tactical,auth.pres));
 await expect('sin config, pedidos_fv cerrado al admin',403,create('pedidos_fv/fv-admin-closed',tactical,auth.otherAdmin));
 await expect('sin config, get de pedidos_fv denegado',403,request('pedidos_fv/fv-before-config','GET',null,auth.admin));
 await expect('sin config, update de pedidos_fv denegado',403,update('pedidos_fv/fv-before-config',{estado:'aplicado'},auth.admin));
 await expect('sin config, delete de pedidos_fv denegado',403,del('pedidos_fv/fv-before-config',auth.admin));
 await expect('sin config, consulta amplia de pedidos_fv denegada',403,(await query('pedidos_fv',auth.otherAdmin)).status);
 await expect('sin config, pedidos_vivo cerrado al presidente',403,createTime('pedidos_vivo/fv-closed',live,auth.pres));
 await expect('sin config, pedidos_vivo cerrado al admin',403,createTime('pedidos_vivo/fv-admin-closed',live,auth.otherAdmin));
 await expect('sin config, publicaciÃ³n de vivo_estado cerrada',403,createTime('vivo_estado/actual',state,auth.otherAdmin,'actualizadoEn'));
 await expect('no admin no puede crear llave',403,create('config/fv_probadores',{uids:['pres5']},auth.pres));
 await expect('admin crea llave con lista vÃ¡lida',200,create('config/fv_probadores',{uids:['admin1']},auth.admin));
 await expect('config oculto al presidente no probador',403,request('config/fv_probadores','GET',null,auth.pres));
 await expect('config visible al admin probador',200,request('config/fv_probadores','GET',null,auth.admin));
 await expect('admin no probador no consulta pedidos_fv',403,(await query('pedidos_fv',auth.otherAdmin)).status);
 await expect('admin probador consulta amplia pedidos_fv',200,(await query('pedidos_fv',auth.admin)).status);
 await expect('presidente no probador no consulta pedidos_fv ni con su uid',403,(await query('pedidos_fv',auth.pres,'pres5')).status);
 await put('pedidos_fv/fv-seed-tactica',tactical);
 await put('pedidos_vivo/fv-seed',live);
 await put('vivo_estado/actual',state);
 await expect('admin no probador no lee pedido tÃ¡ctico',403,request('pedidos_fv/fv-seed-tactica','GET',null,auth.otherAdmin));
 await expect('admin no probador no actualiza pedido tÃ¡ctico',403,update('pedidos_fv/fv-seed-tactica',{estado:'aplicado'},auth.otherAdmin));
 await expect('admin no probador no lee pedidos en vivo',403,request('pedidos_vivo/fv-seed','GET',null,auth.otherAdmin));
 await expect('presidente no probador no lee pedido tactico',403,request('pedidos_fv/fv-seed-tactica','GET',null,auth.pres));
 await expect('presidente no probador no actualiza pedido tactico',403,update('pedidos_fv/fv-seed-tactica',{estado:'cancelado'},auth.pres));
 await expect('presidente no probador no lee pedidos en vivo',403,request('pedidos_vivo/fv-seed','GET',null,auth.pres));
 await expect('admin no probador no actualiza pedidos en vivo',403,update('pedidos_vivo/fv-seed',{estado:'enviado'},auth.otherAdmin));
 await expect('presidente no probador no actualiza pedidos en vivo',403,update('pedidos_vivo/fv-seed',{estado:'cancelado'},auth.pres));
 await expect('admin no probador no lee vivo_estado',403,request('vivo_estado/actual','GET',null,auth.otherAdmin));
 await expect('presidente no probador no lee vivo_estado',403,request('vivo_estado/actual','GET',null,auth.pres));
 await expect('admin no probador no publica vivo_estado',403,createTime('vivo_estado/segundo',state,auth.otherAdmin,'actualizadoEn'));
 await expect('presidente no puede editar la llave',403,update('config/fv_probadores',{uids:['admin1','pres5']},auth.pres));
 await expect('admin rechaza uid no string',403,create('config/fv_bad_type',{uids:['admin1',7]},auth.admin));
 await expect('admin rechaza mas de 20 uids',403,create('config/fv_too_many',{uids:Array.from({length:21},(_,i)=>'u'+i)},auth.admin));
 await expect('admin agrega al presidente a la llave',200,update('config/fv_probadores',{uids:['admin1','pres5']},auth.admin));
 await expect('presidente probador lee config',200,request('config/fv_probadores','GET',null,auth.pres));
 await expect('presidente probador puede pedir formaciÃ³n tÃ¡ctica',200,create('pedidos_fv/fv-tactica-open',tactical,auth.pres));
 await expect('presidente probador consulta pedidos_fv con where uid',200,(await query('pedidos_fv',auth.pres,'pres5')).status);
 await expect('presidente probador no hace consulta amplia de pedidos_fv',403,(await query('pedidos_fv',auth.pres)).status);
 await expect('pedidos_fv exige costo cero',403,create('pedidos_fv/fv-costo-malo',{...tactical,totalCost:1},auth.pres));
 await expect('presidente probador cancela su pedido pendiente de pedidos_fv',200,update('pedidos_fv/fv-tactica-open',{estado:'cancelado',canceladoEn:'2026-12-15T00:00:00.000Z'},auth.pres));
 await expect('admin probador lee pedido tÃ¡ctico',200,request('pedidos_fv/fv-tactica-open','GET',null,auth.admin));
 await expect('admin probador resuelve pedido tÃ¡ctico',200,update('pedidos_fv/fv-tactica-open',{estado:'aplicado'},auth.admin));
 await expect('admin no probador no borra pedidos_fv',403,del('pedidos_fv/fv-tactica-open',auth.otherAdmin));
 await expect('admin probador puede borrar pedidos_fv',200,del('pedidos_fv/fv-tactica-open',auth.admin));
 await expect('presidente probador crea pedido en vivo',200,createTime('pedidos_vivo/fv-open',live,auth.pres));
 await expect('admin probador lee pedido en vivo',200,request('pedidos_vivo/fv-open','GET',null,auth.admin));
 await expect('presidente probador cancela su pedido',200,update('pedidos_vivo/fv-open',{estado:'cancelado'},auth.pres));
 await expect('admin probador publica vivo_estado',200,createTime('vivo_estado/fv-open',state,auth.admin,'actualizadoEn'));
 await expect('presidente probador lee vivo_estado',200,request('vivo_estado/fv-open','GET',null,auth.pres));
 await expect('admin probador actualiza vivo_estado',200,createTime('vivo_estado/fv-open',{...state,lecturaJson:'{}'},auth.admin,'actualizadoEn'));
 await expect('admin probador publica fase sin-partido',200,createTime('vivo_estado/fv-fase',{...state,fase:'sin-partido'},auth.admin,'actualizadoEn'));
 await expect('admin probador publica fase desconectado',200,createTime('vivo_estado/fv-fase',{...state,fase:'desconectado'},auth.admin,'actualizadoEn'));
 await expect('vivo_estado rechaza campo no permitido',403,createTime('vivo_estado/fv-extra',{...state,fase:'sin-partido',otro:1},auth.admin,'actualizadoEn'));
 console.log(`rules-fv-key: ${total-failed}/${total} OK`);if(failed)process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1;});

