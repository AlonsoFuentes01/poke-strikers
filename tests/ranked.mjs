import assert from 'node:assert/strict';
import handle from '../api/ranked.js';
import {randomUUID} from 'node:crypto';
// Reproducible in-memory PostgREST stand-in for cross-request CAS + unique keys.
const creds=new Map();
let store={payload:{},rev:0},now=Date.now();
Date.now=()=>now;
process.env.SUPABASE_URL='https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY='test';
global.fetch=async(url,{method,body})=>{
 const u=new URL(url),data=body?JSON.parse(body):null;
 if(u.pathname.endsWith('credentials')){
  if(method==='POST'){
   if(creds.has(data.username))return new Response('',{status:409});
   creds.set(data.username,data);return Response.json([{}])
  }
  const item=creds.get(u.searchParams.get('username').slice(3));return Response.json(item?[item]:[])
 }
 if(method==='GET')return Response.json([store]);
 if(u.searchParams.get('rev')!=='eq.'+store.rev)return Response.json([]);
 store=data;return Response.json([{rev:store.rev}])
};
function client(){
 let cookie='';
 return async (op,fields={},code=200)=>{
  const res={statusCode:200,setHeader(k,v){if(k==='Set-Cookie'){assert(v.includes('HttpOnly; Secure; SameSite=Strict'));cookie=v.split(';')[0]}},end(v){this.data=JSON.parse(v)}};
  await handle({body:{op,...fields},method:'POST',headers:{cookie,host:'game.test',origin:'https://game.test','content-type':'application/json'}},res);
  assert.equal(res.statusCode,code,op+' '+JSON.stringify(res.data));return res.data
 }
}
const A=client(),B=client(),C=client(),pw=randomUUID();
const name='Jugador1',cred={name,password:pw};
await C('join',{},401);
await A('register',cred);await B('register',{...cred,name:'jugador2'});
await C('register',{...cred,name:'JUGADOR1'},409);
await C('login',{name,password:randomUUID()},401);
assert.equal((await C('login',cred)).me.name,name);
await C('logout');assert.equal((await C('me')).me,null);
await A('join');await A('cancel');assert.equal((await A('poll')).state,'expired');
async function pair(){
 await Promise.all([A('join'),B('join')]);
 const [a,b]=await Promise.all([A('poll'),B('poll')]);
 assert.equal(a.id,b.id);assert.notEqual(a.role,b.role);assert.equal(a.code,b.code);
 const id=a.id;
 await Promise.all([A('start',{id}),B('start',{id})]);
 await A('report',{id,score:[2,1]},409);
 now+=93000;
 return {id,score:a.role==='host'?[2,1]:[1,2]}
}
const m=await pair();await Promise.all([A('report',m),B('report',m)]);
assert.equal((await A('report',m)).me.rating,1016);assert.equal((await B('result',m)).me.rating,984);
const n=await pair();await A('report',n);assert.equal((await B('report',{...n,score:[0,0]})).state,'disputed');
const o=await pair();await A('leave',o);assert.equal((await B('result',o)).state,'cancelled');
assert.equal((await A('board')).top.length,2);
assert.equal((await A('board')).me.games,1);assert(!JSON.stringify(store).includes(pw));
now+=8*86400000;assert.equal((await A('me')).me,null);
console.log('PASS registration, duplicate, invalid login, two sessions, logout, expiry, queue, CAS, settlement, duplicate result, disagreement and leave')
