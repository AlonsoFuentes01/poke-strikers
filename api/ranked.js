import {randomBytes,randomInt,scrypt,createHash,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
const derive=promisify(scrypt);
const hex=n=>randomBytes(n).toString('hex');
const hash=s=>createHash('sha256').update(s).digest('hex');
const cookie='__Host-psid', ttl=7*86400;
const fail=(msg,status=400)=>{throw Object.assign(new Error(msg),{status})};
const nameKey=name=>'u:'+name.toLowerCase();
const unavailable='Las cuentas online están en mantenimiento.';
const profile=name=>({name,rating:1000,games:0,wins:0,draws:0});
async function db(path,method='GET',data){
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 const headers={apikey:key,'Content-Type':'application/json',Prefer:'return=representation'};
 if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key;
 const res=await fetch(process.env.SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/ps_'+path,{
  method,headers,body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(5500),redirect:'error'
 });
 if(res.status===409)fail('Ese usuario ya existe.',409);
 if(!res.ok)throw Error('Storage unavailable');
 return res.json()
}
// Reintentar sobre la última revisión si otro proceso emparejó o puntuó antes.
async function transaction(fn){
 for(let i=0;i<9;i++){
  const [{rev,payload}]=await db('ladder?id=eq.1&select=rev,payload');
  const now=Date.now(),d={profiles:{},sessions:{},queue:{},games:{},limits:{},...payload};
  for(const key of ['sessions','queue','games','limits']){
   for(const [id,v] of Object.entries(d[key]))if(v.expires<=now)delete d[key][id]
  }
  const result=fn(d,now);
  if(result.readOnly)return result.data;
  const rows=await db('ladder?id=eq.1&rev=eq.'+rev+'&select=rev','PATCH',{payload:d,rev:rev+1});
  if(rows.length)return result;
  await new Promise(resolve=>setTimeout(resolve,randomInt(25,100)*(i+1)))
 }
 fail('Mucha actividad. Inténtalo de nuevo.',503)
}
async function identify(input,ip,oldSession,res){
 const {password,name,op}=input;
 if(typeof name!=='string'||!/^[a-z0-9_]{3,18}$/i.test(name))fail('Usa de 3 a 18 letras, números o guion bajo.');
 if(typeof password!=='string'||password.length<10||password.length>128)fail('Usa entre 10 y 128 caracteres.');
 const user=nameKey(name);
 await transaction((d,now)=>{
  for(const [k,max] of [['ip:'+hash(ip),30],[user,10],['global',240]]){
   const lim=d.limits[k]??={expires:now+300000,n:0};
   if(++lim.n>max)fail('Demasiados intentos. Espera cinco minutos.',429)
  }
  return {}
 });
 const register=op==='register';
 const [entry]=register?[]:await db('credentials?username=eq.'+encodeURIComponent(user)+'&select=salt,digest');
 const salt=entry?.salt||hex(16);
 const key=await derive(password,salt,32,{N:65536,r:8,p:2,maxmem:128*1024*1024});
 if(register)await db('credentials?select=username','POST',{username:user,salt,digest:key.toString('hex')});
 else if(!entry||!timingSafeEqual(key,Buffer.from(entry.digest,'hex')))fail('Usuario o contraseña incorrectos.',401);
 const token=hex(32);
 const result=await transaction((d,now)=>{
  delete d.sessions[oldSession];delete d.limits[user];
  const mine=Object.keys(d.sessions).filter(k=>d.sessions[k].user===user).sort((a,b)=>d.sessions[b].expires-d.sessions[a].expires);
  for(const id of mine.slice(4))delete d.sessions[id];
  d.sessions[hash(token)]={user,expires:now+ttl*1000};
  d.profiles[user]??=profile(name);
  return {me:d.profiles[user]}
 });
 setCookie(res,token);return result
}
function setCookie(res,token){
 res.setHeader('Set-Cookie',cookie+'='+token+'; Path=/; Max-Age='+(token?ttl:0)+'; HttpOnly; Secure; SameSite=Strict')
}
function roomCode(){
 const alphabet='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
 return Array.from({length:5},()=>alphabet[randomInt(alphabet.length)]).join('')
}
const read=data=>({readOnly:true,data});
function play(d,now,sid,input){
 const {op,id,score}=input,user=d.sessions[sid]?.user,me=d.profiles[user];
 if(op==='me')return read({me:me||null});
 if(!me)fail('Inicia sesión de nuevo.',401);
 if(op==='board'){
  const top=Object.values(d.profiles).filter(p=>p.games).sort((a,b)=>b.rating-a.rating||b.wins-a.wins).slice(0,10);
  return read({me,top})
 }
 if(op==='logout'){delete d.sessions[sid];delete d.queue[user];return {}}
 const games=Object.values(d.games);
 const active=games.find(g=>!g.state&&g.players.includes(user));
 if(op==='cancel'){
  delete d.queue[user];
  if(active&&!active.started.length&&(!id||id===active.id))active.state='cancelled';
  return {}
 }
 if(op==='join'||op==='poll'){
  let g=active;
  if(g&&g.started.includes(user))fail('Ya tienes un partido en curso. Si se interrumpió, espera a que caduque.',409);
  if(!g){
   if(op==='poll'&&!d.queue[user])return read({state:'expired'});
   const q=d.queue[user]??={since:now,sid};
   if(q.sid!==sid)fail('Ya estás buscando en otro dispositivo.',409);
   q.expires=now+22000;
   const other=Object.keys(d.queue).filter(k=>k!==user&&d.sessions[d.queue[k].sid]&&
    Math.abs(me.rating-d.profiles[k].rating)<=120+(now-Math.min(q.since,d.queue[k].since))/80)
    .sort((a,b)=>Math.abs(me.rating-d.profiles[a].rating)-Math.abs(me.rating-d.profiles[b].rating))[0];
   if(!other)return {state:'waiting'};
   let code=roomCode();while(games.some(m=>m.code===code))code=roomCode();
   g={id:hex(16),players:[user,other],code,expires:now+240000,started:[],reports:{}};
   d.games[g.id]=g;delete d.queue[user];delete d.queue[other]
  }
  const side=g.players.indexOf(user);
  return {state:'paired',id:g.id,code:g.code,role:side?'guest':'host',rival:d.profiles[g.players[1-side]].name}
 }
 const g=games.find(m=>m.id===id&&m.players.includes(user));
 if(!g)return read({state:'expired'});
 const side=g.players.indexOf(user);
 const status=()=>({state:g.state||'pending',me,delta:g.delta?(side?-g.delta:g.delta):0});
 if(g.state||op==='result')return read(status());
 if(op==='start'){
  if(!g.started.includes(user)){
   g.started.push(user);g.expires=now+(g.started.length===2?600000:45000);g.since=now
  }
  return status()
 }
 if(op==='leave'){
  if(!Object.keys(g.reports).length)g.state='cancelled';
  return status()
 }
 if(op!=='report'||g.started.length!==2||now-g.since<60000)fail('Partido sin validar.',409);
 if(!Array.isArray(score)||score.length!==2||!score.every(v=>Number.isInteger(v)&&v>=0&&v<=99))fail('Marcador inválido.');
 if(g.reports[user])return read(status());
 g.reports[user]=score;
 const [a,b]=g.players,[x,y]=[g.reports[a],g.reports[b]];
 if(x&&y){
  if(x[0]!==y[0]||x[1]!==y[1])g.state='disputed';
  else{
   const A=d.profiles[a],B=d.profiles[b],win=Math.sign(x[0]-x[1]);
   const delta=Math.round(32*((1+win)/2-1/(1+10**((B.rating-A.rating)/400))));
   A.rating+=delta;B.rating-=delta;g.delta=delta;
   A.games++;B.games++;
   if(win>0)A.wins++;else if(win<0)B.wins++;else{A.draws++;B.draws++}
   g.state='settled'
  }
 }
 return status()
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');
 res.setHeader('Content-Type','application/json; charset=utf-8');
 res.setHeader('X-Content-Type-Options','nosniff');
 try{
  if(req.method!=='POST')fail('Usa POST.',405);
  if(!/^application\/json\b/i.test(req.headers['content-type']||'')||req.headers.origin!=='https://'+req.headers.host)fail('Origen no válido.',403);
  const input=typeof req.body==='string'?JSON.parse(req.body):req.body;
  if(!input||JSON.stringify(input).length>1024)fail('Solicitud no válida.');
  if(!process.env.SUPABASE_URL||!process.env.SUPABASE_SERVICE_ROLE_KEY){
   if(input.op==='me')return res.end(JSON.stringify({configured:false,me:null}));
   fail(unavailable,503)
  }
  const session=hash((req.headers.cookie||'').match(/(?:^|;\s*)__Host-psid=([a-f0-9]{64})(?:;|$)/)?.[1]||'');
  const ip=req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress||'';
  const out=['register','login'].includes(input.op)?await identify(input,ip,session,res):
    await transaction((d,now)=>play(d,now,session,input));
  if(input.op==='logout')setCookie(res,'');
  res.end(JSON.stringify(out))
 }catch(e){
  res.statusCode=Number.isInteger(e.status)?e.status:503;
  res.end(JSON.stringify({error:e.status?e.message:unavailable}))
 }
}
