const fs=require('fs'),assert=require('node:assert/strict');
function test(path,rtt){
 // Simulación a 60 FPS con muestras de red a 30 Hz. Ejecutar desde la raíz.
 const source=fs.readFileSync(path,'utf8'),extract=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
 const r2=x=>Math.round(x*100)/100,cl=(x,a,b)=>Math.min(Math.max(a,x),b),HX=30,HZ=18,PACE=.7,SURF=1;
 const P=[{spd:.215,t:1}],B={x:1.9,z:0},Loot={speed:()=>1},Terrain={block(){},frozen:()=>false,receive(){}};
 const NETG={rtt},NET={ping:rtt},sta=1,matchCountdown=-1,over=false,paused=false,camIntroLeft=0,held=()=>false;let input=0;
 const netSend=()=>{},axes=()=>[input,0],motion=eval(extract(source.includes('function guestInput(')?'function guestInput(':'function guestPush(','function netSnapApply(')+';({guestPush,guestMotion,input:typeof guestInput==="function"?guestInput:()=>{}})');
 const speed=P[0].spd*1.35*PACE*49.2,step=1000/60;
 let first=null,worst=0,prevX=0,error=0,total=0,ballDelta=0;
 const packets=[];
 for(let j=0;j<=185;j++){
  const now=j*step;input=j>=30&&j<90?1:0;
  if(j%2===0){
   const x=speed*cl((now-rtt/2-500)/1000,0,1);
   packets.push({due:now+rtt/2+[0,5,-4,15,-3,8,-2][j%7],m:{at:now,T:5000-j,p:[[x,0,1,0,1,0,0,0]],b:[x+1.9,0,0,0,0],bo:0,bt:-1,ctl:0,rate:speed}})
  }
  while(packets.length&&packets[0].due<=now+.001){
   const {m}=packets.shift();if(motion.guestPush(m,now))NETG.snap=m;
  }
  motion.input(now);motion.guestMotion(step/1000,now);
  const x=P[0].x||0,truth=speed*cl((now-500)/1000,0,1);
  if(first===null&&x>.02)first=now-500;
  if(j>30){
   worst=Math.max(worst,Math.abs(x-prevX));error+=Math.abs(x-truth);total++;
   ballDelta=Math.max(ballDelta,Math.abs(B.x-x-1.9));
  }
  prevX=x;
 }
 return {rtt,first:Math.round(first),error:+(error/total).toFixed(3),worst:+worst.toFixed(3),ballDelta:+ballDelta.toFixed(3)}
}
for(const rtt of [40,110,180]){
 const trace=test('index.html',rtt);
 assert(trace.first>0&&trace.first<=34,'El invitado no responde a tiempo');
 assert(trace.worst<.4,'Salto de posición durante la carrera');
 assert(trace.ballDelta<.01,'El balón se separó del portador');
 assert(trace.error<.5,'Error medio de predicción');
 console.log(trace)
}
// Las dos caras del sorteo deben usar el mismo paquete local y remoto.
const src=fs.readFileSync('index.html','utf8');
const draw=src.slice(src.indexOf('function netHostStart()'),src.indexOf('function guestStart(m)'));
for(const side of [0,1])for(const away of ['glacier','volcano']){
 const NET={vote:'volcano',rivalVote:away,peerTeam:'B'},sel=['A','B'];
 const crypto={getRandomValues:()=>[side]},teamDef=k=>k,pickBiomeWeather=k=>k==='glacier'?'snow':'fog';
 let sent,shown;
 const netSend=m=>sent=structuredClone(m),runDraw=m=>shown=m;
 eval(draw+';netHostStart()');
 assert.deepEqual(sent,shown);
 assert.equal(sent.std,side?away:'volcano');
 assert.equal(sent.wx,pickBiomeWeather(sent.std))
}
console.log('OK · sorteo compartido, votos iguales y distintos');
