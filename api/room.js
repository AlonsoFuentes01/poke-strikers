import {randomUUID} from 'node:crypto';
import {createServer} from 'node:http';
import {WebSocketServer} from 'ws';

// Transient, two-player transport. No accounts, persistent game data or public room list.
const rooms=new Map();
const server=createServer((req,res)=>{
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
  'Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self' wss: ws:; frame-ancestors 'none'"});
 res.end(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>Poké Strikers · Prueba de conexión</title>
 <style>body{background:#08182f;color:#edf7ff;font:18px/1.5 system-ui;margin:10vh auto;padding:24px;max-width:540px}button,a{font:inherit;color:#ffdf75}button{background:#ffdf75;color:#08182f;font-weight:700;padding:12px 22px;border:none;border-radius:8px}</style>
 <h1>Poké Strikers</h1><h2>Prueba de conexión</h2>
 <p id="status" role="status">Comprueba si dos jugadores pueden intercambiar datos por el servidor en este navegador.</p>
 <button id="test">Probar conexión</button>　<a href="/">Volver al juego</a>
 <script>
 const btn=document.getElementById('test'),label=document.getElementById('status');
 btn.onclick=()=>{
  btn.disabled=true;label.textContent='Conectando dos jugadores…';
  const code=Array.from(crypto.getRandomValues(new Uint8Array(5)),v=>(v%32).toString(32)).join('').toUpperCase();
  const sockets=[];let done=false,attempt=0;
  const timer=setTimeout(()=>finish('Sin respuesta del servidor.'),15000);
  function finish(s){if(done)return;done=true;clearTimeout(timer);btn.disabled=false;label.textContent=s;for(const w of sockets)w.close()}
  function run(role){
   if(done)return;
   const w=new WebSocket(location.origin.replace(/^http/,'ws')+'/api/room');sockets.push(w);
   w.onopen=()=>w.send(JSON.stringify({role,code}));
   w.onmessage=e=>{
    const m=JSON.parse(e.data);
    if(m.room==='waiting')setTimeout(()=>run('guest'),400);
    if(m.room==='missing'&&attempt++<5){w.onclose=null;setTimeout(()=>run('guest'),500);return}
    if(m.room==='paired'&&role==='guest')w.send('{"t":"pg","ts":123}');
    if(m.t==='pg'&&role==='host')w.send('{"t":"pn","ts":123}');
    if(m.t==='pn'&&role==='guest'&&m.ts===123)finish('Conexión correcta. Ambos jugadores enviaron y recibieron datos.');
   };
   w.onclose=e=>finish('Conexión interrumpida ('+e.code+').');
  }
  run('host');
 };
 </script></html>`);
});
const wss=new WebSocketServer({server,maxPayload:32768,perMessageDeflate:false,
 verifyClient:({origin,req})=>{
  try{return !!origin&&new URL(origin).host===req.headers.host&&
    req.url.split('?')[0]==='/api/room'}catch{return false}
 }
});
function control(ws,room){if(ws.readyState===1)ws.send(JSON.stringify({room}))}
// La cola de la liga de dispositivo existe sólo durante la búsqueda.
// Los puntos de esta modalidad jamás se importan al ranking verificado.
const seekers=new Map();
function unlist(ws){
 const entry=seekers.get(ws);if(!entry)return;
 clearTimeout(entry.timeout);seekers.delete(ws)
}
function enqueue(ws,m,seat){
 if(!/^[a-z0-9_]{3,18}$/i.test(m.name)||typeof m.name!=='string'||!Number.isInteger(m.rating)||
    Math.abs(m.rating)>10000||typeof m.id!=='string'||!/^[a-f0-9]{32}$/.test(m.id)||rooms.size>=1024||seekers.size>=512)return ws.close(1008);
 const rivals=Array.from(seekers.values()).filter(n=>n.ws.readyState===1&&n.id!==m.id)
   .sort((a,b)=>Math.abs(a.rating-m.rating)-Math.abs(b.rating-m.rating));
 const other=rivals[0];
 if(!other){
  const timeout=setTimeout(()=>{unlist(ws);ws.close(4004,'timeout')},55000);
  seekers.set(ws,{ws,seat,name:m.name,rating:m.rating,id:m.id,timeout});
  control(ws,'searching');return
 }
 unlist(other.ws);
 let code;
 do{code=randomUUID().slice(0,5).toUpperCase()}while(rooms.has(code));
 // Reutilizar los dos sockets evita que las reconexiones acaben en procesos distintos.
 const resume=randomUUID(),duel={host:other.ws,guest:ws};
 rooms.set(resume,duel);other.seat(duel,'host',resume);seat(duel,'guest',resume);
 for(const [socket,role,player] of [[other.ws,'host',m],[ws,'guest',other]]){
  socket.send(JSON.stringify({room:'match',code,resume,role,rival:player.name,rating:player.rating}));
 }
}

const common=['team','ready'];
const allowed={
 host:new Set([...common,'start','s','pn','ka','menu']),
 guest:new Set([...common,'i','e','rdy','pg'])
};
wss.on('connection',ws=>{
 let pair,role,code,windowStart=Date.now(),count=0;
 const timeout=setTimeout(()=>ws.close(1008,'join'),7000);
 ws.on('error',()=>ws.terminate());
 ws.on('close',closeCode=>{
  clearTimeout(timeout);unlist(ws);
  if(!pair||rooms.get(code)!==pair)return;
  rooms.delete(code);
  const other=role==='host'?pair.guest:pair.host;
  if(other)other.close(closeCode===4000||closeCode===1000?4001:4010,'partner left');
 });
 ws.on('message',(data,binary)=>{
  if(binary)return ws.close(1003);
  const now=Date.now();if(now-windowStart>1000){windowStart=now;count=0}
  if(++count>140)return ws.close(1008,'rate');
  let m;try{m=JSON.parse(data.toString())}catch{return ws.close(1007)}
  if(seekers.has(ws))return ws.close(1008);
  if(!pair&&m?.role==='ladder'){
   clearTimeout(timeout);enqueue(ws,m,(duel,side,key)=>{pair=duel;role=side;code=key});return
  }
  if(!pair){
   if(!m||!['host','guest'].includes(m.role)||typeof m.code!=='string'||!/^[A-Z0-9]{5}$/.test(m.code))return ws.close(1008);
   clearTimeout(timeout);if(m.resume!==undefined&&!/^[a-f0-9-]{36}$/.test(m.resume))return ws.close(1008);
   code=m.resume||m.code;role=m.role;
   const existing=rooms.get(code);
   if(role==='host'){
    if(existing||rooms.size>=1024){control(ws,'busy');return ws.close(4002)}
    pair={host:ws,guest:null};rooms.set(code,pair);control(ws,'waiting');return;
   }
   if(!existing||existing.host.readyState!==1){control(ws,'missing');return ws.close(4004)}
   if(existing.guest){control(ws,'busy');return ws.close(4002)}
   pair=existing;pair.guest=ws;
   const ok=JSON.stringify({room:'paired',resume:m.resume||randomUUID()});
   pair.host.send(ok);ws.send(ok);return;
  }
  if(!m||m.room!==undefined||!allowed[role].has(m.t))return ws.close(1008);
  const other=role==='host'?pair.guest:pair.host;
  if(!other||other.readyState!==1)return;
  if(other.bufferedAmount>524288)return other.close(4008,'backpressure');
  other.send(data,{binary:false});
 });
});
export default server;
