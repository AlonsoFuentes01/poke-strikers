// Shared scenery for the three 60 x 36 arenas. Coordinates are in pitch units.
// Terrain covers 160 × 96 world units, with the pitch centred at (0,0).
(function(global){
'use strict';
const art='./assets/arena/';
const themes={
 city:{
  sprites:[[3,2,61,64],[70,4,64,62],[138,27,64,39],[221,2,33,64]],
  stone:[0x372d49,0x725263,0xa67569,0xe1a875,0xffdc90],
  motes:[0xff81ac,0xffc6ca,0xffedab],shadow:0x123542,
  debris:[[.18,.5,.2],[.36,.24,.14]],scuff:['70,48,30','38,96,44','56,40,26']
 },
 volcano:{
  sprites:[[2,73,64,61],[71,70,62,64],[138,95,64,39],[217,70,42,64]],
  stone:[0x221831,0x413053,0x694871,0xa56a79,0xffb537],
  motes:[0xff671d,0xffab28,0xffef8a],shadow:0x1a092b,
  debris:[[.9,.32,.09],[.27,.17,.28]],scuff:['42,22,44','255,118,62','53,30,50']
 },
 glacier:{
  sprites:[[5,138,58,64],[74,138,55,64],[138,163,64,39],[219,138,38,64]],
  stone:[0x1d2b60,0x375089,0x5683bc,0x85c8e8,0xe6fcff],
  motes:[0x7eefff,0xcdffff,0xffffff],shadow:0x1e4e91,
  debris:[[.75,.96,1],[.3,.71,.92]],scuff:['48,103,160','220,252,255','108,207,247']
 }
};
// A low broadcast angle keeps both goals the same size. The taller desktop
// frame can reveal more of the terraces. Wide phones retain a closer crop.
function matchView(aspect,halfHeight,touch,forest=false){
 const span=Math.min(68.5,Math.max(touch?32.3:35.5,68.5/aspect));
 const halfWidth=span*aspect*.5;
 const depth=Math.min(.69,(forest?(touch ? .468 : .445):touch ? .555 : .525)+Math.max(0,span-39)*.006);
 const forward=Math.sqrt(1-depth*depth);
 const skyline=28.15*depth+24.5*forward;
 const shift=Math.min(skyline-1-span*.5,span*.5-depth*18-(touch?3.66:4.3),forest?4.96:6.1);
 return {
  zoom:2*halfHeight/span,
  intro:Math.max(halfHeight/28.6,halfHeight*aspect/74),
  y:145*depth,z:145*forward,lookZ:-shift/depth,
  tilt:Math.asin(depth)/1.39,touch,
  pan:halfWidth<33?33-halfWidth:Math.min(4.5,halfWidth-33),
  tracking:Math.max(.17,(33-halfWidth)/30)
 };
}

function cards(){
 for(const button of document.querySelectorAll('#stadiumPick [data-stadium]')){
  const id=button.dataset.stadium;
  if(themes[id])button.style.setProperty('--md-thumb','url("'+art+(id==='volcano'?'jungle-rim.webp':id+'-gate.webp')+'")');
 }
}

// Buffer the visible faces of the masonry and the frame in a single mesh.
// Pixel clusters remain unlit, like the adjacent sprites. +Z faces the audience.
function batch(T,root,name,params={}){
 const xyz=[],uv=[],rgb=[],index=[];
 const color=new T.Color();
 function quad(a,b,c,d,tint,rect=[0,0,1,1]){
  const j=xyz.length/3;
  xyz.push(...a,...b,...c,...d);
  color.setHex(tint).convertSRGBToLinear();
  for(let i=0;i<4;i++)rgb.push(color.r,color.g,color.b);
  const [l,t,r,h]=rect;
  uv.push(l,1-t,r,1-t,r,1-h,l,1-h);
  index.push(j,j+1,j+2,j+2,j+3,j);
 }
 function block(x,y,z,w,h,d,front,top=front){
  const l=x-w/2,r=x+w/2,b=y-h/2,u=y+h/2,n=z+d/2,f=z-d/2;
  if(h>0)quad([l,u,n],[r,u,n],[r,b,n],[l,b,n],front);
  if(d>0)quad([l,u,f],[r,u,f],[r,u,n],[l,u,n],top);
 }
 function finish(){
  const geom=new T.BufferGeometry();
  for(const [key,arr,n] of [['position',xyz,3],['uv',uv,2],['color',rgb,3]])
   geom.setAttribute(key,new T.Float32BufferAttribute(arr,n));
  geom.setIndex(index);
  const material=new T.MeshBasicMaterial({vertexColors:true,fog:false,toneMapped:false,side:T.DoubleSide,...params});
  const mesh=new T.Mesh(geom,material);
  mesh.name=name;root.add(mesh);return mesh;
 }
 return {quad,block,finish};
}

// Caldera HD. A shared surface for spectators, substitutes and the walk-in.
// Source rows, distance to the rock at each row, and depth in the tunnel.
// The meadow, bare cliff faces and stairs have different slopes as the
// camera moves. The centre path has a separate profile for the two teams.
const rimProfile=[
 [0,30.6,30.6],[179,29.5,29.5],[205,27.57,29.3],
 [255,27.43,28.1],[267,26.57,27.55],[289,24.87,25.63],
 [321,24.69,22.77],[332,23.73,22.28],[351,22.21,21.44],
 [387,20.12,19.85],[406,18.44,18.44]
];
const meadowScale=23.65;
function calderaPoint(u,v){
 const i=rimProfile.findIndex(([end],k)=>k>0&&end>=v);
 const [a,b,c]=rimProfile[i-1],[f,g,h]=rimProfile[i],t=(v-a)/(f-a);
 const shelf=b+(g-b)*t,path=c+(h-c)*t;
 const gate=Math.min(1,Math.max(0,(146-Math.abs(u-836))/42));
 const depth=shelf+(path-shelf)*gate;
 return [(u-836)/meadowScale,.012+((406-v)/meadowScale-(depth-18.44)*.445)/.89553,-depth];
}
function entranceLift(z){
 if(z>=-18.44)return 0;
 const i=rimProfile.findIndex((row,k)=>k>0&&row[2]<=-z);
 if(i<1)return 0;
 const [a,,b]=rimProfile[i-1],[f,,g]=rimProfile[i];
 return calderaPoint(836,a+(f-a)*(-z-b)/(g-b))[1];
}
function calderaLedges(T,root,map,shade){
 const cliffs=batch(T,root,'Caldera',{map});
 // Outermost side strips and canopy extend beyond the zoomed-out intro.
 // Neither the tunnel nor the stairs repeat on wider displays.
 const columns=[[-1064,0],[-682,173],[-320,0],[-140,136],[0,0],
  [690,690],[732,732],[940,940],[982,982],[1672,1672],
  [1812,1576],[1992,1672],[2354,1578],[2736,1672]];
 for(let j=1;j<columns.length;j++){
  const [l,u]=columns[j-1],[r,w]=columns[j];
  for(let i=1;i<rimProfile.length;i++){
   const a=rimProfile[i-1][0],b=rimProfile[i][0];
   cliffs.quad(calderaPoint(l,a),calderaPoint(r,a),calderaPoint(r,b),calderaPoint(l,b),
    0xffffff,[u/1672,a/406,w/1672,b/406]);
  }
  for(let k=0;k<3;k++){
   const a=-k*105,b=a-105;
   const sc=k%2===0?.14:0;
   cliffs.quad(calderaPoint(l,b),calderaPoint(r,b),calderaPoint(r,a),calderaPoint(l,a),
    [0xb5d4b2,0x90b7a3,0x739f91][k],[u/1672,sc,w/1672,.14-sc]);
  }
 }
 for(const {x,y,z,scale} of calderaSeats()){
  shade.block(x,y+.01,z,scale*1.31,0,.38,0x081d15);
  shade.block(x,y+.009,z+.25,scale*.86,0,.12,0x081d15);
 }
 return cliffs.finish();
}
// Irregular clusters; separate space for railings, flowers and the path.
const calderaGroups=[
 [[346,201,9],[382,193,8]],
 [[467,198,3],[514,194,2],[573,201,15]],
 [[1160,195,4],[1203,201,14]],
 [[1265,200,0],[1308,193,10],[1352,198,3]],
 [[391,276,2],[432,268,5],[478,279,0]],
 [[551,273,10],[593,280,1],[670,271,7]],
 [[1063,278,8],[1143,272,12],[1187,278,13]],
 [[1264,269,6],[1307,278,14]]
];
function calderaAnchor(u,v){
 const [x,y,z]=calderaPoint(u,v);
 return {x,y:y+.039,z:z+.14};
}
function calderaSeats(){
 return calderaGroups.flatMap((group,g)=>group.map(([u,v,slot],i)=>({
  ...calderaAnchor(u,v),slot,row:v<245?1:0,
  scale:[.94,.81,.95,.84,.97,.88,1][(3*g+i)%7]*(v<245?.9:1),
  phase:g*3.11+i*2.47
 })));
}
// Index -1 denotes the HTML trainer. All others stand on the front ledge.
const calderaBenches=[
 [[337,346],[424,344],[510,347],[594,345]],
 [[1127,346],[1211,345],[1295,347],[1380,344]]
];
function calderaBench(team,index){
 return calderaAnchor(...calderaBenches[team][index+1]);
}

// Geometry, seats and clearances share the same coordinates. Both rows
// stand on their own riser, behind the reserved coaching area.
function seating(){
 const plan=[];
 for(const side of [-1,1])for(const outside of [false,true])for(const row of [0,1]){
  const x=side*(outside?35.55:13.5),span=outside?15:16.9;
  const z=outside?-24.54-row*1.64:-25.89-row*1.42;
  const y=(outside?1.2:3.38)+row*1.82;
  const seats=outside?7:8,pitch=outside?2.05:1.99;
  plan.push({x,y,z,span,seats,pitch,side,outside,row});
 }
 return plan;
}
function risers(stone,theme){
 const s=theme.stone;
 for(const {x,y,z,span,seats,pitch,side,outside} of seating()){
  const band=side<0?0xc83847:0x2d71cb;
  const trim=side<0?0xff925d:0x7fd3fe;
  const d=outside?1.56:1.40,near=z+d/2;
  stone.block(x,y*.5,z,span,y,d,s[0],s[2]);
  stone.block(x,y-.38,near,span,.55,.06,s[1],s[2]);
  stone.block(x,y-.27,near+.045,span,.19,.08,band,trim);
  stone.block(x,y-.11,near+.11,span+.05,.13,.14,s[2],s[4]);
  for(let i=0;i<seats;i++){
   const seat=x+pitch*(i-(seats-1)/2);
   stone.block(seat,y+.045,z,pitch-.12,.09,d-.18,s[2],s[3]);
   stone.block(seat,y+.096,z+.01,pitch*.73,.012,d*.65,s[1],s[1]);
   stone.block(seat,y-.29,near+.1,.16,.17,.08,trim);
  }
 }
}

function terraces(T,root,stone,shade,theme,random){
 if(theme!==themes.volcano)risers(stone,theme);
 const flags=batch(T,root,'Banderas');
 const cloth=[],s=theme.stone;
 let flagQuads=0;
 for(const sign of [-1,1]){
  const red=sign<0,team=red?0xed3544:0x298df7,rim=red?0x9f2144:0x1e4299;
  // Narrow fabric strips with pinned hoists and free tips. The gold fleck
  // and the white chevron are woven into the moving cloth.
  for(const [px,z,top,w,h,dir] of [[4.54,-26.8,9.95,2.42,1.69,1],[22.35,-24.06,7.8,2.35,1.55,1],[27.9,-23.58,6.48,2.13,1.52,-1],[31.14,-16.9,3.75,2,1.34,1],[31.14,16.88,3.96,2,1.34,1]]){
   if(theme===themes.volcano&&z<-19)continue;
   const pole=px*sign;
   stone.block(pole,top*.5,z,.18,top,.20,0x382340,s[4]);
   stone.block(pole-.028,top*.5,z+.108,.07,top,.02,0xffd476);
   stone.block(pole,top+.12,z,.32,.29,.25,0xe78633,0xffdf74);
   stone.block(pole,top+.18,z+.15,.16,.12,0,0xffef9e);
   shade.block(pole,.029,z,.57,0,.42,theme.shadow);
   const cuts=12,start=flagQuads;
   for(let i=0;i<cuts;i++){
    const l=pole+dir*sign*i*w/cuts,r=pole+dir*sign*(i+1)*w/cuts;
    function strip(a,b,c){
     flags.quad([l,top-h*a,z],[r,top-h*a,z],[r,top-h*b,z],[l,top-h*b,z],c);
     flagQuads++;
    }
    const center=.50+.05*Math.min(4,i%6);
    strip(0,.12,0xffcf55);
    strip(.12,center-.22,team);
    strip(center-.22,center-.05,0xfff4d4);
    strip(center-.05,.85,team);
    strip(.85,1,rim);
   }
   cloth.push({start,cuts,phase:random()*6.28});
  }
 }
 const banner=flags.finish();
 banner.frustumCulled=false;
 const p=banner.geometry.attributes.position;
 p.setUsage(T.DynamicDrawUsage);
 const clothPos={p,base:p.array.slice()};
 let last=-1;
 return function(t,cheer,luma,wind){
  const step=Math.floor(t*18);
  if(step===last)return;
  last=step;
  const sec=step/18;
  banner.material.color.setScalar(luma);
  for(const f of cloth)for(let i=0;i<=f.cuts;i++){
   const u=i/f.cuts;
   const phase=sec*(cheer>0?9:5.6)-u*5+f.phase;
   const pull=Math.sin(phase)*u;
   const flutter=(pull*.14+u*.064*Math.sin(phase*2.1))*(1+wind*.38);
   for(let j=0;j<5;j++)for(let end=0;end<2;end++){
    const strip=i-end;
    if(strip<0||strip===f.cuts)continue;
    const start=(f.start+strip*5+j)*4;
    for(let side=0;side<2;side++){
     const k=(start+(side?3-end:end))*3;
     clothPos.p.array[k+1]=clothPos.base[k+1]+flutter-u*u*.15;
     clothPos.p.array[k+2]=clothPos.base[k+2]+.25*pull;
    }
   }
  }
  p.needsUpdate=true;
 };
}

// Animated pixel accents. Six frame sets are stored in one small RGBA texture.
// A single dynamic vertex buffer is used for all the moving cutouts.
function weatherAtlas(T,textures){
 const size=16,width=size*8,height=size*6,buf=new Uint8Array(width*height*4);
 for(let f=0;f<8;f++){
  const p=f*Math.PI/4;
  function ink(row,x,y,c,opacity=255){
   x=Math.round(x);y=Math.round(y);
   if(x<0||x>=size||y<0||y>=size)return;
   const k=((height-1-(row*size+y))*width+f*size+x)*4;
   buf[k]=c>>16;buf[k+1]=c>>8;buf[k+2]=c;buf[k+3]=opacity;
  }
  // Petal tumbling in the wind.
  const span=2+Math.round(3*Math.abs(Math.cos(p)));
  for(let x=-span;x<=span;x++){
   const y=8+Math.round(Math.sin(p+x*.4)*1.8+x*.35);
   const thick=Math.abs(x)<span?2:0;
   for(let v=-thick;v<=thick;v++)ink(0,x+8,y+v,v===thick?0xf56796:v<0?0xffe6cc:0xffb3c5);
  }
  // Birds with two articulated wings. Draw a darker underside for contrast.
  for(let i=-7;i<=7;i++){
   const d=Math.abs(i);
   const y=8-d*.42+(1-Math.cos(d*.43))*(Math.sin(p)*2.08+.38);
   ink(1,8+i,y+1,0x303653);ink(1,8+i,y,0xfffad8);
   if(d<=1)ink(1,8+i,y+2,0x303653);
  }
  // Fire tongues and smaller sparks, with short staggered tails.
  for(let y=0;y<=14;y++){
   const s=y/14,dx=(1-s)*2.4*Math.sin(p+y*.35),w=.28+s*5.4;
   for(let x=1;x<15;x++){
    const u=Math.abs(x-8-dx)/w;
    const v=u+.16*Math.sin(x*3.4+p*2+y*.6);
    if(v<1&&y>1+Math.sin(p))ink(2,x,y,v>.75?0xf74219:v>.45||y<6?0xff9221:y<11?0xffef49:0xfff9c4);
   }
  }
  for(let i=0;i<7;i++){
   const x=8+Math.sin(p+i*.73)*1.5;
   ink(3,x,i+4,i<=2?0xfffad1:0xff9029,255-i*29);
   if(i<4)ink(3,x+1,i+4,i<2?0xffdf47:0xfa4b12);
  }
  // Two kinds of reflected light on the ice.
  const extent=[1,3,5,7,6,4,3,1][f];
  for(let i=-extent;i<=extent;i++){
   ink(4,8,8+i,0xffffff);ink(4,8+i*.74,8,0xf3ffff);
   if(Math.abs(i)<extent*.45){
    ink(4,8+i,8+i,0x9affff);ink(4,8+i,8-i,0x9affff);
   }
  }
  for(let k=0;k<6;k++)for(let j=0;j<6;j++){
   const a=k*Math.PI/3+p,y=8+j*Math.cos(a),x=8+j*Math.sin(a);
   ink(5,x,y,0xf0ffff,230);
  }
 }
 const tex=new T.DataTexture(buf,width,height,T.RGBAFormat);
 tex.magFilter=tex.minFilter=T.NearestFilter;tex.encoding=T.sRGBEncoding;tex.generateMipmaps=false;
 tex.needsUpdate=true;textures.push(tex);return tex;
}

function atmosphere(T,root,mode,props,textures,random){
 const hot=mode==='volcano',frozen=mode==='glacier';
 const sprites=batch(T,root,'Aire y luces',{map:weatherAtlas(T,textures),transparent:true,
  alphaTest:.04,opacity:.94,depthWrite:false});
 const items=[];
 function emit(row,x,z,y,w,h=w,kind='air'){
  sprites.quad([x,y+h,z],[x+w,y+h,z],[x+w,y,z],[x,y,z],0xffffff);
  items.push({row,x,y,z,w,h,kind,phase:random(),rate:.68+random()*.73});
 }
 // Most of the movement is along the sidelines. Only a few very small
 // particles cross the grass, so the ball and both goal areas stay readable.
 for(let i=0;i<88;i++){
  const side=i%2?1:-1,outer=i<40;
  const x=outer?side*(30.6+random()*5.4):random()*61-30.5;
  const z=outer?random()*36-18:side*(17.1+random()*5);
  const w=(hot ? .55 : frozen ? .50 : .63)*(.58+.65*random());
  emit(hot?3:frozen?5:0,x,z,.1,w);
 }
 for(const p of props){
  if(p.id===3&&(hot||frozen)){
   const fire=hot?2:4;
   emit(fire,p.x,p.z,p.h*(hot ? .76 : .70),p.h*(hot ? .39 : .28),p.h*(hot ? .54 : .28),'light');
  }
  if(frozen&&p.id===1)emit(4,p.x-.12*p.h,p.z,p.h*.67,p.h*.41,p.h*.41,'light');
 }
 if(frozen){
  for(let i=0;i<22;i++)emit(4,random()*49-24.5,(i%2?1:-1)*(11+random()*6),.11,.79,.79,'glint');
 }else if(hot){
  // Sparks rise from the peripheral falls, well clear of the HUD.
  for(let i=0;i<34;i++){
   const side=i%2?1:-1;
   const [x,y,z]=calderaPoint(836+side*(713+random()*48),343+random()*49);
   emit(3,x,z+.5,y,.23+random()*.19,.47,'eject');
  }
 }else{
  for(let i=0;i<7;i++)emit(1,0,-27.6,i%2,1.52,.98,'bird');
 }
 const mesh=sprites.finish();
 mesh.frustumCulled=false;mesh.renderOrder=1;
 const {position,uv}=mesh.geometry.attributes;
 position.setUsage(T.DynamicDrawUsage);uv.setUsage(T.DynamicDrawUsage);
 let last=-1;
 return function(t,wind,cheer,desktop){
  const step=Math.floor(t*(desktop?30:22));
  if(last===step)return;
  last=step;
  const tilt=root.userData.tilt||0;
  const angle=.44+tilt*1.07,co=Math.cos(angle),si=Math.sin(angle);
  const up=Math.cos(tilt*1.39),back=Math.sin(tilt*1.39);
  for(let i=0;i<items.length;i++){
   const a=items[i],n=i*4,ph=a.phase*6.2832;
   let {x,y,z,w,h}=a,f=Math.floor(t*8*a.rate+ph)%8;
   const age=(t*a.rate*(hot ? .32 : .177)+a.phase)%1;
   const envelope=Math.min(1,age*7,(1-age)*6);
   if(a.kind==='bird'){
    const path=(t*.062+.64)%1;
    x=path*107-55-(i%7)*1.93;y=18.6+Math.sin(path*10)*1.37+(i%3)*1.3;
    f=(Math.floor(t*7.8)+i*3)%8;
   }else if(a.kind==='eject'){
    y+=age*3.8-1.5*age*age;
    x+=age*(a.phase-.5)*12;
    w*=envelope;h*=envelope;
   }else if(a.kind==='light'){
    // Keep the flame or glint attached to its own lantern as the camera tilts.
    z-=a.y*back; y*=up;z+=co*.13;y+=si*.13;
    if(!hot){
     const flash=(t*.55*a.rate+a.phase)%1;
     const v=Math.max(0,1-Math.abs(flash-.5)*5);
     w*=v;h*=v;f=Math.floor(flash*8);
    }else{
     h*=1+Math.sin(t*9+ph)*.18;f=Math.floor(t*12+ph)%8;
    }
   }else if(a.kind==='glint'){
    const k=(t*.28+a.phase)%1;
    const v=Math.max(0,1-Math.abs(k-.5)*8);
    w*=v;h*=v;f=Math.floor(k*8);
   }else if(a.kind==='air'){
    const reach=1+wind*.56;
    const wave=Math.sin(t*2.3+ph);
    x+=(hot?wave*.46:((age-.5)*6.8+wave*.94)*reach);
    z+=(hot?-.56:1)*((age-.5)*3.5+Math.sin(ph+t*1.9)*.86);
    y+=hot?age*4.6:(1-age)*4.1;
    const size=envelope*(cheer>0?1.36:1);
    w*=size;h*=size;
   }
   const base=a.kind==='light'||a.kind==='wall'?0:.5;
   const y1=y+co*h*(1-base),y0=y-co*h*base,z1=z-si*h*(1-base),z0=z+si*h*base;
   // On-ice glints and the lowest particles should not sink into the ground.
   const rise=Math.max(0,.07-y0);
   position.setXYZ(n,x-w*.5,y1+rise,z1);position.setXYZ(n+1,x+w*.5,y1+rise,z1);
   position.setXYZ(n+2,x+w*.5,y0+rise,z0);position.setXYZ(n+3,x-w*.5,y0+rise,z0);
   const l=f/8,r=(f+1)/8,v=1-a.row/6;
   uv.setXY(n,l,v);uv.setXY(n+1,r,v);uv.setXY(n+2,r,v-1/6);uv.setXY(n+3,l,v-1/6);
  }
  position.needsUpdate=uv.needsUpdate=true;
 };
}

function lightSet(mesh,part,uniforms){
 const mat=mesh.material;
 mat.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,uniforms,{uPart:{value:part}});
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vArenaPos;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nvArenaPos=position;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',
   '#include <common>\nvarying vec3 vArenaPos;uniform float uClock,uStage,uSun,uPart,uShow,uBeat;')
   .replace('#include <color_fragment>',`#include <color_fragment>
// The low sun catches the upper-left faces. Cool fill keeps the dark outlines.
vec3 point=vArenaPos;
float sunAmount=uSun;
float warm=step(.5,uStage)*(1.-step(1.5,uStage));
float frost=step(1.5,uStage);
vec3 sunlight=mix(vec3(1.,.77,.38),vec3(.95,.33,.08),warm);
sunlight=mix(sunlight,vec3(.76,.94,1.),frost);
vec3 shadeTint=mix(vec3(.62,.74,.98),vec3(.72,.55,.78),warm);
float litFace=clamp(.64-point.x*.011+point.y*.035,0.,1.);
float pool=sin(point.x*.29+point.z*.132+sin(uClock*.45)*.34)*.5+.5;
float albedo=max(diffuseColor.g,diffuseColor.r);
if(uPart<1.5){
 // Soften the distant rooftops into layers of sunlit air behind the seats.
 float high=smoothstep(1.,21.,point.y);
 float haze=(.07+.19*high)*(1.-smoothstep(-33.,34.,point.x)*.58);
 float shafts=point.x+point.y*.41+sin(uClock*.23)*.61;
 float column=exp(-.024*(shafts+15.)*(shafts+15.))+.5*exp(-.075*(shafts-12.)*(shafts-12.));
 vec3 sky=mix(vec3(.59,.72,.94),vec3(.93,.47,.26),warm);
 sky=mix(sky,vec3(.62,.85,1.),frost);
 diffuseColor.rgb=mix(diffuseColor.rgb*mix(shadeTint,vec3(1.09,1.0,.95),litFace),sky,haze*sunAmount);
 diffuseColor.rgb+=sunlight*(.024+.092*high)*sunAmount*column;
 diffuseColor.rgb*=.76+.24*smoothstep(-.35,5.4,point.y);
 if(uShow>0.){
  float pulse=.5+.5*sin(uBeat*3.3+point.x*.56);
  float skyline=smoothstep(4.,8.,point.y);
  if(frost>.5){
   float band=point.y-9.-2.2*sin(point.x*.22+uBeat*1.62)-1.25*cos(point.x*.52-uBeat*1.19);
   float ribbon=exp(-band*band*.48)+.35*exp(-.13*(band-2.8)*(band-2.8));
   diffuseColor.rgb+=uShow*skyline*ribbon*mix(vec3(.03,.8,.40),vec3(.37,.18,.76),pulse)*(.66+.25*sin(point.x*3.1+uBeat));
  }else{
   diffuseColor.rgb+=uShow*skyline*mix(vec3(.19,.052,.084),vec3(.44,.071,.009),warm)*pulse;
  }
 }
 // Recess the passage behind the teams. A second, smaller arch and the
 // stair treads disappear into cool shade beyond the sunlit threshold.
 if(abs(point.x)<3.28 && point.y<8.45 && albedo<.028){
  vec2 cell=(floor(point.xy*10.)+.5)*.1;
  float u=abs(cell.x),v=cell.y-(frost>.5 ? .87 : 1.);
  float distArch=length(vec2(u,max(0.,v-3.45)));
  float reveal=1.-smoothstep(2.64,3.31,distArch);
  vec3 ember=mix(vec3(1.,.49,.12),vec3(.12,.72,1.),frost);
  ember=mix(ember,vec3(1.,.19,.034),warm);
  vec3 granite=mix(vec3(.052,.047,.113),vec3(.057,.136,.237),frost);
  granite=mix(granite,vec3(.106,.037,.060),warm);
  vec3 inset=granite*(.21+.44*step(1.46,distArch)+.37*step(2.46,distArch));
  float archTrim=step(1.46,distArch)*step(distArch,1.68)+step(2.34,distArch)*step(distArch,2.5);
  inset+=archTrim*.42*granite;
  float steps=step(v,1.37-.38*u);
  float lining=step(abs(1.37-v-.38*u),.10);
  inset=mix(inset,granite*(1.36-.66*v+.44*step(.68,fract(v*3.3))),steps);
  inset+=ember*lining*.15;
  vec2 lamp=vec2(u-2.16,v-2.8);
  inset+=ember*(.71+.09*sin(uClock*3.))*exp(-4.7*dot(lamp,lamp));
  inset+=vec3(.92,.83,.5)*step(abs(lamp.x),.14)*step(abs(lamp.y),.21);
  diffuseColor.rgb=mix(diffuseColor.rgb,inset,reveal*step(-.05,v));
 }
}else if(uPart>3.5){
#ifdef USE_MAP
 // Keep canopy texels sharp. Only the falling lava shifts with time.
 vec2 at=vec2(vUv.x,1.-vUv.y);
 float canopyHeight=smoothstep(7.1,12.8,point.y);
 // Pick uneven clusters of leaves high over the terrace, avoiding
 // mirrored smoke or masonry in the wide shot.
 if(point.y>11.45){
  vec2 cell=floor(point.xy*6.);
  float h=fract(sin(dot(cell,vec2(17.12,45.72)))*9623.27);
  float canopyEdge=12.19+.4*sin(point.x*1.7)+.35*cos(point.x*.69)+.42*h;
  if(point.y>canopyEdge){
   vec2 p=cell/6.;
   float layer=.26*sin(p.x*1.66+sin(p.y*1.2))+.21*sin(p.y*2.+cos(p.x*.66))+.19*sin(p.y*3.35+p.x*2.42);
   float fleck=fract(sin(dot(floor(cell*.5),vec2(31.72,52.9)))*1689.8);
   float c=floor(clamp(.31+layer+.28*h+.24*fleck,0.,1.)*7.)/7.;
   vec3 foliage=mix(vec3(.006,.029,.032),vec3(.05,.18,.04),c);
   foliage+=vec3(.31,.43,.008)*smoothstep(.6,1.,c);
   float leafPatch=.52+.23*sin(p.x*.51+p.y*.32)+.23*sin(p.y*.91-p.x*.24);
   diffuseColor.rgb=foliage*leafPatch;
  }
 }
 float flicker=.5+.26*sin(uClock*3.4+point.x*.52)+.24*sin(uClock*1.9-point.y);
 float glow=smoothstep(.25,.78,diffuseColor.r-diffuseColor.b);
 float waterline=smoothstep(25.,29.,abs(point.x))*step(.36,glow);
 if(waterline>.01){
  float rip=sin(uClock*4.2+point.y*3.6+cos(point.y*2.2-uClock*3.1));
  vec2 q=vUv+vec2(0.,floor(rip*2.+.5)/406.);
  diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(map,q).rgb,.43*waterline);
 }
 float leaves=smoothstep(.027,.13,diffuseColor.g-diffuseColor.b);
 float value=dot(diffuseColor.rgb,vec3(.24,.68,.08));
 float window=.5+.5*sin(point.x*.78+point.y*.24+sin(uClock*.62)*.27);
 vec3 key=mix(vec3(.69,.94,.91),vec3(1.01,1.03,.98),smoothstep(.08,.7,value));
 diffuseColor.rgb*=key*(.63+.40*smoothstep(.045,.55,value));
 diffuseColor.rgb*=mix(vec3(.97,.99,1.),vec3(.69,.94,.97),leaves);
 diffuseColor.rgb*=(1.-.37*canopyHeight)*(.84+.16*uSun)*(.93+.10*window);
 float flow=sin(point.y*5.9+point.x*1.9+uClock*5.1);
 diffuseColor.rgb+=vec3(1.,.39,.035)*glow*(.07+.13*flicker+.25*uShow+.09*waterline*flow);
 vec2 lamp=vec2(abs(at.x-.5)-.043,at.y-.51);
 diffuseColor.rgb+=vec3(.39,.11,.01)*exp(-dot(lamp*vec2(73.,21.),lamp*vec2(73.,21.)))*(.74+.33*flicker);
#endif
}else{
 float crown=smoothstep(.1,4.6,point.y);
 float falloff=clamp(.23+.57*litFace+.22*crown+.22*(pool-.5),0.,1.);
 diffuseColor.rgb*=mix(shadeTint,vec3(1.16,1.08,.99),falloff);
 diffuseColor.rgb*=.75+.25*smoothstep(-.12,1.68,point.y);
 diffuseColor.rgb+=sunlight*sunAmount*(.12*albedo+.012)*(.4+.6*pool)*falloff;
 if(uPart>2.5){
  // Crystal, flower and leaf tips. Subtle warm or blue reflection near the foot.
  float fleck=smoothstep(.23,.68,albedo);
  diffuseColor.rgb+=sunlight*fleck*(crown*.15+.05)*sunAmount;
  if(warm>.5){
   float shrub=step(diffuseColor.r*.85,diffuseColor.g);
   diffuseColor.rgb*=mix(vec3(.49,.57,.47),vec3(.105,.207,.28),shrub);
   vec2 pixel=floor(point.xy*5.);
   float flake=fract(sin(dot(pixel,vec2(31.6,57.8)))*32851.);
   float glint=smoothstep(.53,.95,.39*flake+.31*pool+.28*sin(point.y*2.8+point.x*1.4)+.19);
   diffuseColor.rgb+=vec3(.104,.124,.003)*shrub*glint*fleck;
   diffuseColor.rgb*=.52+.46*pool+.24*flake;
   diffuseColor.rgb+=vec3(.045,.012,.003)*(1.-shrub)*fleck;
  }
 }
}
`);
 };
 mat.customProgramCacheKey=()=>'arena-forest-v2';
}

// The viewer is on +Z. The morning sun comes from over the left shoulder.
// Use one light vector for the sky, models and projected pixel silhouettes.
const solar=Object.freeze({x:-15,y:28,z:33});
const dx=-solar.x/solar.y,dz=-solar.z/solar.y;
function sunshine(wx){
 return Math.max(.08,1-.65*(wx?.cloud||0)-.46*(wx?.dark||0)-.15*(wx?.fog||0));
}
function shadowInk(T,map){
 const m=new T.MeshBasicMaterial({map,side:T.DoubleSide,fog:false,transparent:true,
  depthWrite:false,opacity:.44,toneMapped:false});
 m.color.setHex(0x1d2150).convertSRGBToLinear();
 // Only coverage is shared with the drawing. Never tint the shade with the
 // character's palette or draw a dark box around a transparent animation.
 m.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    float coverage=texture2D(map,vUv).a;
    if(coverage<.06)discard;
    diffuseColor.a*=coverage*(.98-.22*vUv.y);
  `);
 };
 m.customProgramCacheKey=()=>'arena-silhouette-v1';
 return m;
}
function projectedGarden(T,root,plants,leaves){
 // Keep the shadows fixed to the actual plant heights and roots, independent
 // of the tilt used to display flat artwork to the viewer.
 const geom=plants.geometry.clone();
 const shade=new T.Mesh(geom,shadowInk(T,plants.material.map));
 shade.name='Sombras de la arboleda';shade.renderOrder=-5;
 shade.frustumCulled=false;root.add(shade);
 const p=geom.attributes.position;
 p.setUsage(T.DynamicDrawUsage);
 for(let i=0;i<leaves.length;i++){
  const {l,r,h,z}=leaves[i],a=i*4;
  p.setXYZ(a,l+dx*h,.019,z+dz*h);p.setXYZ(a+1,r+dx*h,.019,z+dz*h);
  p.setXYZ(a+2,r,.019,z);p.setXYZ(a+3,l,.019,z);
 }
 return {shade,breeze(i,offset){
  const a=4*i,{l,r,h}=leaves[i];
  p.setX(a,l+dx*h+offset);p.setX(a+1,r+dx*h+offset);
 },update(light,changed){
  shade.material.opacity=.13+.38*light;
  if(changed)p.needsUpdate=true;
 }};
}
function stadiumShadows(T,root,HX,GW){
 const pen=batch(T,root,'Sombras de la arquitectura',{transparent:true,depthWrite:false});
 const tint=0x23204a;
 // Project the uprights, rails and crossbars onto the lawn from the same sun.
 function beam(x0,y0,z0,x1,y1,z1,w){
  const x=x0+dx*y0,z=z0+dz*y0,u=x1+dx*y1,v=z1+dz*y1;
  const scale=w*.5/(Math.hypot(u-x,v-z)||1);
  const a=(v-z)*scale,b=(x-u)*scale;
  pen.quad([x-a,.021,z-b],[x+a,.021,z+b],[u+a,.021,v+b],[u-a,.021,v-b],tint);
 }
 for(const side of [-1,1]){
  const x=HX*side,back=(HX+2.5)*side;
  for(const end of [-GW,GW]){
   beam(x,0,end,x,3.8,end,.38);beam(back,0,end,back,3.48,end,.19);
   beam(x,3.8,end,back,3.48,end,.24);
  }
  beam(x,3.8,-GW,x,3.8,GW,.39);
  beam(back,3.48,-GW,back,3.48,GW,.21);
  for(let i=1;i<5;i++)beam(x+side*i*.5,3.5,-GW,x+side*i*.5,3.5,GW,.046);
  for(const e of [-1,1]){
   const m=31.14*side,n=e*16.9;
   beam(m,0,n,m,3.86,n,.15);
   beam(m,3.3,n,m+2*side,3.15,n,1.22);
  }
  for(const f of [5.3,21.6,27.9,42.6]){
   const z=f>22?-22.3:-21.7;
   beam(f*side,0,z,f*side,2,z,.92);
  }
 }
 // The near parapet has a continuous shadow running behind it.
 beam(-65,.88,24.1,65,.88,24.1,2.05);
 const mesh=pen.finish();mesh.renderOrder=-4;
 return mesh;
}

// Local light around torch heads and crystals. One radial falloff shared by all
// lamps. The quads face the lens and remain anchored to the moving cutouts.
function lanterns(T,root,mode,props,textures){
 const hot=mode==='volcano',ice=mode==='glacier';
 const size=64,rgba=new Uint8Array(size*size*4);
 for(let i=0;i<size*size;i++){
  const radius=Math.hypot((i%size)-31.5,(i>>6)-31.5)/32;
  const fall=Math.max(0,1-radius);
  rgba[i*4]=rgba[i*4+1]=rgba[i*4+2]=255;
  rgba[i*4+3]=Math.round(255*(.62*fall**2.8+.38*fall**10));
 }
 const aura=new T.DataTexture(rgba,size,size,T.RGBAFormat);
 aura.magFilter=aura.minFilter=T.LinearFilter;aura.needsUpdate=true;textures.push(aura);
 const batchLights=batch(T,root,'Resplandor',{map:aura,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
 const entries=[];
 function lantern(x,y,z,r,color,wall=false){
  const q=[x,y,z];batchLights.quad(q,q,q,q,color);
  entries.push({x,y,z,r,wall,phase:x*.73+z});
 }
 for(const p of props){
  if(p.id===3)lantern(p.x,p.h*.82,p.z,p.h*(hot?1.3:.93),hot?0xff7027:ice?0x70e8ff:0xffca50);
  if(ice&&p.id===1)lantern(p.x,p.h*.68,p.z,p.h*.85,0x5edfff);
 }
 for(const side of [-1,1]){
  if(hot){
   const [x,y,z]=calderaPoint(side<0?762:904,205);
   lantern(x,y,z+.34,2.62,0xff982c,true);
   const [fx,fy,fz]=calderaPoint(side<0?120:1613,324);
   lantern(fx,fy,fz+.25,5.1,0xff6413,true);
  }
  if(ice)lantern(side*9.24,9.27,-27.17,2.67,0xffcc76,true);
 }
 const glow=batchLights.finish();
 glow.frustumCulled=false;glow.renderOrder=2;
 const p=glow.geometry.attributes.position;
 p.setUsage(T.DynamicDrawUsage);
 let last=-1;
 return function(time,level){
  const step=Math.floor(time*18);
  if(last===step)return;last=step;
  const tilt=(root.userData.tilt||0)*1.39,up=Math.cos(tilt),back=Math.sin(tilt);
  const angle=.445+tilt*.29,co=Math.cos(angle),si=Math.sin(angle);
  glow.material.opacity=hot ? .88 : ice ? .57 : .44+.30*(1-level);
  for(let i=0;i<entries.length;i++){
   const {x,y,z,r,wall,phase}=entries[i];
   const w=r*(1+Math.sin(time*(hot?8.4:2.2)+phase)*(hot ? .108 : .057));
   const Y=(wall?y:y*up)+si*.37,Z=(wall?z:z-y*back)+co*.37;
   const a=4*i;
   p.setXYZ(a,x-w,Y+w*co,Z-w*si);p.setXYZ(a+1,x+w,Y+w*co,Z-w*si);
   p.setXYZ(a+2,x+w,Y-w*co,Z+w*si);p.setXYZ(a+3,x-w,Y-w*co,Z+w*si);
  }
  p.needsUpdate=true;
 };
}

// Read the existing 756 x 250 mural in sections. Each facade has its own
// silhouette, front plane and projecting cap. The distant ridge stays back.
function buildFront(skyline,mode){
 const hot=mode==='volcano',ice=mode==='glacier';
 const X=x=>(x-378)*76/756,Y=y=>24.5-y*24.55/250;
 const far=-31.3;
 function panel(left,right,top,bottom,z,offset,ink=0xffffff){
  const a=X(left),b=X(right),u=Y(top)+offset,v=Y(bottom)+offset;
  skyline.quad([a,u,z],[b,u,z],[b,v,z],[a,v,z],ink,[left/756,top/250,right/756,bottom/250]);
 }
 panel(0,756,0,250,far,-1.42);
 function section(profile,z,base=250){
  const lift=(z+28.15)*.39;
  for(let j=1;j<profile.length;j++){
   const [from,y0]=profile[j-1],[to,y1]=profile[j];
   for(let x=from;x<to;x+=3){
    const next=Math.min(to,x+3),top=Math.round(y0+(y1-y0)*(x-from)/(to-from));
    panel(x,next,top,base,z,lift);
    const a=X(x),b=X(next),y=Y(top);
    // Visible upper edges reveal the depth during the camera move.
    skyline.quad([a,y-1.42,far],[b,y-1.42,far],[b,y+lift,z],[a,y+lift,z],0xf3d4ae,
      [x/756,top/250,next/756,(top+2)/250]);
   }
  }
 }
 function pair(profile,z,base){
  section(profile,z,base);
  section([...profile].reverse().map(([x,y])=>[756-x,y]),z,base);
 }
 if(hot){
  pair([[0,154],[82,154],[82,128],[159,128],[161,96],[220,96],[220,72],[269,72]],-29.92);
  section([[262,103],[318,49],[318,42],[378,1],[438,42],[438,49],[494,103]],-29.17);
  pair([[195,95],[244,95],[244,54],[282,54],[282,108],[314,108]],-28.59);
  section([[308,118],[447,118]],-27.91);
 }else if(ice){
  pair([[0,187],[124,187],[144,147],[216,147],[244,104],[282,98]],-29.97);
  section([[266,105],[292,97],[378,9],[464,97],[490,105]],-29.18);
  pair([[210,77],[232,42],[242,15],[252,42],[273,77]],-28.64);
  section([[318,162],[378,123],[438,162]],-27.86);
 }else{
  pair([[0,182],[105,183],[105,166],[175,166],[207,114],[250,114],[250,160],[298,160]],-29.93);
  section([[282,91],[305,78],[329,42],[365,23],[390,23],[423,41],[452,79],[474,91]],-29.18);
  pair([[246,66],[273,19],[301,66]],-28.6);
  pair([[0,193],[85,191],[86,183],[172,183],[173,188],[215,188],[215,165],[299,165]],-28.34);
  section([[289,162],[308,144],[345,130],[411,130],[448,144],[467,162]],-27.88);
 }
}
function hallDetails(T,root,mode,stone){
 const hot=mode==='volcano',ice=mode==='glacier';
 const accent=hot?0xffb643:ice?0xbdffff:0xffde78,low=hot?0x613250:ice?0x304981:0x73413e;
 const depth=-27.44;
 // Projecting courses on the jambs and an articulated arch surround.
 const archY=hot?5.74:ice?5.27:4.58;
 for(const side of [-1,1]){
  for(let j=0;j<5;j++){
   const h=(archY-1)/5;
   stone.block(side*3.55,1+h*(j+.5),depth,.56,h-.035,.33,low,accent);
   stone.block(side*3.49,1+h*(j+.5),depth+.19,.33,h-.15,.06,hot?0xc88342:ice?0x9dbef2:0xe1b783);
  }
  for(const y of [1.19,archY]){
   stone.block(side*3.61,y,depth,.96,.30,.45,low,accent);
   stone.block(side*3.61,y+.17,depth,.99,.14,.51,accent);
  }
 }
 // A low wall breaks the mural behind the upper seats. Lanterns sit on
 // individual plinths just above its coping, never among the spectators.
 for(const side of [-1,1]){
  const center=13.5*side,z=-27.72;
  stone.block(center,6.36,z,16.95,2.45,.14,low,accent);
  for(let n=0;n<8;n++){
   const x=center+(n-3.5)*1.99;
   stone.block(x,6.33,z+.093,1.93,2.16,.062,ice?0x335388:hot?0x352439:0x574051);
   stone.block(x,5.66,z+.14,1.84,.21,.04,low);
   stone.block(x,7.27,z+.14,1.84,.08,.04,low);
  }
  stone.block(center,7.61,z,17.08,.25,.27,low,accent);
  stone.block(center,7.78,z,17.17,.12,.35,accent);
  if(hot||ice){
   const x=side*9.24;
   stone.block(x,8.04,z,1.5,.51,.48,low,accent);
   stone.block(x,8.34,z,2.1,.31,.65,low,accent);
   stone.block(x,8.53,z,2.3,.13,.68,accent);
   if(ice){
    stone.block(x,9.27,z,.96,1.36,.4,0x293860);
    stone.block(x,9.27,z+.23,.72,.98,.10,0xffdc68);
    stone.block(x,9.99,z,1.38,.19,.61,0x2b3971,accent);
   }
  }
 }
 const crown=hot?3.04:ice?2.92:2.65;
 function pt(i,r,z){
  const theta=i*Math.PI/17;
  return [Math.cos(theta)*(3.21+r),archY+Math.sin(theta)*(crown+r),z];
 }
 for(let n=0;n<17;n++){
  const z=depth+.24+(n===8 ? .16 : 0);
  const h=n===8 ? .94 : .49;
  stone.quad(pt(n+.02,h,z),pt(n+.98,h,z),pt(n+.98,0,z),pt(n+.02,0,z),n===8?accent:low);
  stone.quad(pt(n+.09,h-.07,z+.014),pt(n+.91,h-.07,z+.014),pt(n+.91,.08,z+.014),pt(n+.09,.08,z+.014),
   hot?0xf5ab4a:ice?0xcbe4ff:0xf4d8aa);
 }
}

// Local and online matches use the same scoreboard tick. No wall-clock
// timers, network events, collisions or changes to the weather selection.
function matchEvent(ticks){
 if(ticks==null||ticks<=0)return null;
 const elapsed=(5400-ticks)/60-8;
 if(elapsed<0||elapsed%23>=7)return null;
 const sec=elapsed%23,cycle=Math.floor(elapsed/23);
 return {sec,cycle,strength:Math.max(0,Math.min(1,sec*1.4,(7-sec)*1.25))};
}
function festival(T,root,mode,random){
 const hot=mode==='volcano',ice=mode==='glacier';
 const pen=batch(T,root,'Fiesta del estadio',{depthWrite:false,transparent:true});
 const colors=hot?[0xff4415,0xff9925,0xffe176]:ice?[0x80edff,0xc8faff,0x5eaccf]:
  [0xff93b0,0xffc8e6,0xfff4c7,0xff7982];
 const samples=[],n=hot?128:ice?129:168;
 for(let i=0;i<n;i++){
  const x=random(),h=random(),p=random(),s=random();
  samples.push({x,h,p,s});
  for(const color of [colors[i%colors.length],hot?0xffed85:ice?0xf7ffff:0xfff0ed]){
   const o=[0,0,0];pen.quad(o,o,o,o,color);
  }
 }
 const mesh=pen.finish(),attr=mesh.geometry.attributes.position;
 mesh.frustumCulled=false;mesh.renderOrder=2;
 attr.setUsage(T.DynamicDrawUsage);
 // All event sprites share a single vertex upload, only during an event.
 function quad(k,x,y,z,w,h,skew){
  attr.setXYZ(k,x-w+skew,y+h,z);attr.setXYZ(k+1,x+w+skew,y+h,z);
  attr.setXYZ(k+2,x+w-skew,y-h,z);attr.setXYZ(k+3,x-w-skew,y-h,z);
 }
 let prev=-1;
 return function(show){
  mesh.visible=!!show;
  if(!show){prev=-1;return;}
  const {sec,cycle,strength}=show;
  mesh.material.opacity=strength;
  const step=Math.floor(sec*30);
  if(prev===step)return;
  prev=step;
  const dir=cycle%2?-1:1;
  for(let i=0;i<n;i++){
   const a=samples[i],k=8*i,side=i%2?1:-1;
   const age=(a.p+sec*(hot ? .76 : .26)*(1+.29*a.s))%1;
   const scale=Math.min(1,age*8,(1-age)*6);
   if(hot){
    // Jets of molten rock arc from the basins, then fall outside the lines.
    const z=(i%4<2?1:-1)*(8.5+7*a.x);
    const wave=.72+.28*Math.sin(sec*4+side*dir*1.8+z*.5);
    const x=side*(31.14+1.34*a.s+age*(a.x-.3)*4.6);
    const y=.48+4*age*(1-age)*(3.4+7.2*a.h)*wave;
    const w=(.07+.19*a.s)*scale;
    quad(k,x,y,z,w,w*(1.28+2.2*Math.abs(1-2*age)),age*.084);
    quad(k+4,x,y+.04,z+.06,w*.54,w*1.08,0);
   }else if(ice&&i<57){
    // Staggered facets grow from the edge of the frozen lake.
    const z=i<30?20.58:-18.74;
    const x=(i<30?i-14.5:i-43)*2.08;
    const rise=Math.max(0,Math.sin(sec*2.55-dir*x*.23))**3;
    const h=strength*(.17+rise*(.34+a.h*1.16));
    const w=.31+.23*a.x;
    quad(k,x,h*.5,z,w,h*.5,.085);
    quad(k+4,x-w*.24,h*.61,z+.04,w*.31,h*.4,.055);
   }else{
    // A petal gust or a snow squall curls in from the touchlines.
    const x=dir*(age*78-39);
    const z=side*(a.x<.86?13.2+7.8*a.h:4+11*a.h);
    const phase=a.s*25+sec*3;
    const y=.6+(1-age)*4.3+Math.sin(phase+x*.64)*.74;
    const w=(.066+.135*a.s)*scale*(a.x<.86?1:.63);
    const tilt=Math.sin(phase)*w;
    quad(k,x,y,z,w,ice?w*.33:w*.64,tilt*.61);
    quad(k+4,x,y+w*.37,z+.04,ice?w*.29:w*.54,ice?w:w*.49,tilt*.42);
   }
  }
  attr.needsUpdate=true;
 };
}

function build({THREE:T,cityG,mode,pitchMat,HX,HZ,GW,DUGX,SCENIC_TEXTURES}){
 const root=new T.Group();cityG.add(root);
 root.name='Arena · '+mode;
 const theme=themes[mode],s=theme.stone,hot=mode==='volcano',ice=mode==='glacier';
 const loader=new T.TextureLoader();
 let seed=2049;
 const random=()=>((seed=seed*16807%2147483647)-1)/2147483646;
 function texture(file){
  const tex=loader.load(art+file,undefined,undefined,()=>console.warn('Arena: '+file));
  tex.encoding=T.sRGBEncoding;tex.magFilter=tex.minFilter=T.NearestFilter;
  tex.generateMipmaps=false;SCENIC_TEXTURES.push(tex);
  return tex;
 }
 pitchMat.map=texture(hot?'jungle-turf.webp':mode+'-ground.png');
 pitchMat.needsUpdate=true;

 // The entrance stays at x=0 behind the last player's starting position.
 // Mirror only the outer landscape for wide screens, never the gate.
 let gate;
 if(!hot){
  const skyline=batch(T,root,'Portón',{map:texture(mode+'-gate.webp')});
  function panorama(x,end,u,v){
   const z=-28.15;
   skyline.quad([x,24.5,z],[end,24.5,z],[end,-.05,z],[x,-.05,z],0xffffff,[u,0,v,1]);
  }
  buildFront(skyline,mode);
  for(const sign of [-1,1]){
   panorama(sign*38,sign*57,sign>0?1:0,sign>0?.75:.25);
   panorama(sign*57,sign*76,sign>0?.75:.25,sign>0?1:0);
  }
  gate=skyline.finish();
 }

 const stone=batch(T,root,'Gradas y porterías');
 const block=stone.block;
 if(!hot)hallDetails(T,root,mode,stone);
 const shade=batch(T,root,'Sombras de contacto',{transparent:true,opacity:.38,depthWrite:false});
 if(hot)gate=calderaLedges(T,root,texture('jungle-rim.webp'),shade);
 const grove=batch(T,root,'Vegetación y rocas',{map:texture('grove.png'),alphaTest:.53});
 const leaves=[];
 function prop(id,x,z,h,flip=false){
  const source=hot&&id===0?themes.city:theme;
  const [a,b,w,d]=source.sprites[id],half=h*w/d*.5;
  const uv=[a/272,b/204,(a+w)/272,(b+d)/204];
  if(flip)[uv[0],uv[2]]=[uv[2],uv[0]];
  const l=x-half,r=x+half;
  // Mesh vertices are pivoted from the foot of each drawing as the view tilts.
  grove.quad([l,h,z],[r,h,z],[r,0,z],[l,0,z],0xffffff,uv);
  leaves.push({id,x,h,z,l,r});
  for(let i=0;i<3;i++)
   shade.block(x+.12,.024,z+(i-1)*h*.075,half*(i===1?1.76:1.23),0,h*.075,theme.shadow);
 }
 // Volcanic shelves replace the benches, masonry and their ornaments.
 for(const sign of [-1,1]){
  const cx=sign*DUGX,team=sign<0?0xe64846:0x368ce8;
  const trim=sign<0?0xff9670:0x7ce8ff;
  if(!hot){
   for(const [center,width,z,height] of [[cx,16.8,-23.78,1.3]]){
    block(center,height*.5,z,width,height,2.7,s[0],s[2]);
    block(center,height-.07,z+.25,width+.18,.14,2.36,s[2],s[3]);
    for(let i=-4;i<=4;i++){
     block(center+i*width/9,height*.46,z+1.39,width/9-.075,height*.72,.09,s[1],s[2]);
     block(center+i*width/9,height+.02,z+.88,width/9-.06,.04,.82,s[2],s[4]);
    }
    block(center,height+.35,z-1.06,width,.73,.35,s[1],s[4]);
    block(center,height+.37,z-.86,width-.18,.28,.08,team,trim);
    shade.block(center,.022,z+1.55,width+.45,0,.85,theme.shadow);
   }
   // Short pennants, piers and planters leave the walk-in corridor open.
   for(const x of [5.3,21.6,27.9,42.6]){
    const z=x>22?-22.3:-21.7;
    block(sign*x,.96,z,.92,1.92,.94,s[1],s[3]);
    block(sign*x,1.93,z,1.08,.25,1.08,s[3],s[4]);
    block(sign*x,.99,z+.49,.50,1.1,.06,team,trim);
   }
   for(const x of [6.6,10.1,13.65,17.2,20.25,30.5,34,37.7,41])
    prop(2,sign*x,-20.2,1.85+random()*.42,sign>0);
   prop(3,sign*4.64,-22.1,4.1,sign>0);
   prop(0,sign*24.7,-23.2,6.4);
   prop(1,sign*24,-20.9,3.8,true);
   prop(3,sign*26.35,-20.9,3.6,sign<0);
  }
  if(hot){
   // Keep the waterline and the front face of the cliff unobstructed.
   // Break the far bank into staggered groups, keeping roots off the lava.
   for(let i=0;i<12;i++){
    const z=-19+i*4.42+random()*1.5;
    prop(0,sign*(42.05+random()*1.8),z,6.9+random()*2.9,i%2===1);
    if(i%3!==1)prop(2,sign*(39.6+random()*.4),z+2,1.63+random()*.83,i%2===0);
    prop(0,sign*(48.3+random()*1.8),z+1.5,9+random()*3.4,sign<0);
    prop(0,sign*(55.8+random()),z,10+random()*4.5,i%2===0);
   }
   for(let i=0;i<6;i++){
    prop(0,sign*(41.9+i*3.55),38+random()*5,6.1+random()*2.6,i%2===1);
   }
   for(let i=0;i<6;i++)prop(0,sign*(42.9+i*4.38),54+random()*4,8.4+random()*3.2,i%2===0);
   continue;
  }
  // Both touchlines are planted outside the playable rectangle, including
  // when the camera follows the ball to a corner.
  for(const dir of [-1,1]){
   for(let i=0;i<4;i++){
    const kind=i===2&&mode!=='city'?1:2;
    prop(kind,sign*(HX+1.64),dir*(8.2+2.72*i),1.65+.31*random()+(kind===1?.54:0),i%2===1);
   }
   prop(3,sign*(HX+2.36),dir*17.85,3.28,sign<0);
   prop(3,sign*(HX+4.26),dir*6.95,3.31,sign<0);
   prop(0,sign*36.7,dir*13.25,6.2+.85*random(),sign<0);
   prop(1,sign*35.75,dir*9.35,3.85,sign<0);
   prop(2,sign*35.66,dir*3.2,2.67);
   prop(1,sign*35.8,dir*17.65,4.6,true);
   // Low side stones directly beside the net.
   block(sign*32.98,.23,dir*3,1,.46,5.9,s[0],s[2]);
   block(sign*32.98,.49,dir*3,1.05,.13,5.7,s[3],s[4]);
  }
  for(let i=0;i<10;i++){
   prop(random()>.68?1:0,sign*(47+random()*3),-21+i*5.4,5+random()*4,sign>0);
   prop(i%3===0?1:0,sign*(54+random()*3),-21+i*5.7,7+random()*4,sign<0);
  }
  for(let i=0;i<13;i++){
   prop(2,sign*(1.4+2.86*i),HZ+5.1,1.52+random()*.41,i%2===0);
  }
  for(let i=0;i<11;i++){
   const x=sign*(2.7+5.45*i),z=38+random()*4;
   prop(random()>.64?1:0,x,z,5.5+random()*3,sign<0);
   prop(random()>.48?1:0,x+2.7,z+6,6.6+random()*3,sign>0);
   prop(2,x-1.2,z+9,3.5+random()*2);
   prop(random()>.5?1:0,x+random()*2,z+17,7.2+random()*4,sign>0);
  }
  // Foreground stone parapet and hanging team colours.
  for(let i=0;i<24;i++){
   const x=sign*(1.35+2.7*i);
   block(x,.68,25,2.7,1.36,1.6,s[0],s[1]);
   block(x,.81,25.82,2.59,.88,.08,s[2],s[3]);
   block(x,1.5,25,2.61,.3,1.74,s[3],s[4]);
   if(i%4===1){
    prop(3,x,26,3.2,sign>0);
    block(x,.29,26.14,1.65,.56,.17,s[0],s[3]);
   }else{
    block(x,.91,25.92,1.9,1.03,.08,team,trim);
    block(x,.46,25.99,1.94,.15,.08,s[4]);
    block(x,.93,25.99,.32,.37,.08,trim);
   }
  }
 }
 // Stagger the nearby crowns. The near field remains clear of silhouettes
 // during both the walk-in and the lower match view.
 for(const sign of [-1,1]){
  if(hot)continue;
  const shapes=ice?[[0,34,33,8.4],[0,29,31,6.5],[1,24,29,4.5],[1,20,29,4.1],[0,38,28,7.4]]:
   [[0,33,32,8],[1,27.5,31,6.6],[0,23.5,29.5,5.3],[1,18.6,29,4.1],[0,37.4,29,7.6]];
  for(const [id,x,z,h] of shapes)prop(id,sign*x,z+(sign<0 ? .5 : 0),h,sign<0);
  // Break the long continuous line of the low border with small clusters.
  for(const x of [8.6,15.3,22.4,29.9])prop(2,x*sign,23.76,2.22+.32*Math.sin(x*sign),sign>0);
 }
 const animateTerrace=terraces(T,root,stone,shade,theme,random);
 const plantMesh=grove.finish();
 const gardenShadow=projectedGarden(T,root,plantMesh,leaves);
 const stoneShadow=stadiumShadows(T,root,HX,GW);
 const dark=0x332a4d,pearl=0xfff4da;
 const nets=batch(T,root,'Red trenzada',{transparent:true,opacity:.58,depthWrite:false});
 for(const sign of [-1,1]){
  const line=sign*HX,back=sign*(HX+2.5),mid=(line+back)/2;
  const band=sign<0?0xe54349:0x3885e4;
  // From above the leading crossbar sits precisely over the goal line.
  shade.block(mid,.031,0,2.62,0,2*GW+.35,0x161432);
  for(const end of [-GW,GW]){
   block(line,1.8,end,.44,3.6,.44,dark);
   block(line,1.8,end+.04,.27,3.60,.44,pearl);
   block(back,1.74,end,.22,3.48,.22,dark,s[3]);
   block(mid,.11,end,2.56,.22,.24,dark,pearl);
   block(mid,3.53,end,2.62,.21,.29,dark,pearl);
   for(let j=1;j<5;j++)nets.block(line+sign*j*.5,1.74,end,.052,3.48,0,pearl);
   for(let j=1;j<7;j++)nets.block(mid,j*.5,end,2.5,.05,0,pearl);
  }
  block(back,3.48,0,.27,.32,GW*2+.32,dark,band);
  block(line,3.60,0,.44,.39,GW*2+.36,dark,dark);
  block(line,3.80,0,.25,.05,GW*2+.21,pearl,pearl);
  for(const dir of [-1,1])for(let k=0;k<2;k++)
   block(line,3.84,dir*(GW-.24-.68*k),.37,.05,.35,band);
  for(let j=1;j<5;j++)nets.block(line+sign*j*.5,3.48,0,.06,0,GW*2,pearl);
  for(let j=-10;j<=10;j++)nets.block(mid,3.48,j*.5,2.50,0,.064,pearl);
 }
 const walls=stone.finish();shade.finish().renderOrder=-2;nets.finish().renderOrder=1;

 const uniforms={uSun:{value:1},uClock:{value:0},uShow:{value:0},uBeat:{value:0},uStage:{value:hot?1:ice?2:0}};
 lightSet(gate,hot?4:1,uniforms);lightSet(walls,2,uniforms);lightSet(plantMesh,3,uniforms);
 const animateAir=atmosphere(T,root,mode,leaves,SCENIC_TEXTURES,random);
 const act=festival(T,root,mode,random);
 const lights=lanterns(T,root,mode,leaves,SCENIC_TEXTURES);
 let lastBreeze=-1;
 const lava=hot ? global.PMD_VOLCANO_FX?.build({THREE:T,scene:root,HX,HZ,SCENIC_TEXTURES}) : null;
 let tilt=-1;
 function orient(mix){
  if(mix===tilt)return;
  tilt=mix;root.userData.tilt=mix;
  const pos=plantMesh.geometry.attributes.position;
  // Tip the cutouts up towards the camera, with a small footprint at full tilt.
  const a=mix*1.39,dy=Math.cos(a),dz=Math.sin(a);
  for(let i=0;i<leaves.length;i++){
   const {h,z}=leaves[i];
   for(let j=i*4;j<i*4+2;j++){
    pos.setY(j,h*dy);pos.setZ(j,z-h*dz);
   }
  }
  pos.needsUpdate=true;
 }
 function tick(dt,t,weather,cheer=0,desktop=true,show=null){
  act(show);
  // Match the field when a storm passes, without tinting the players.
  const light=weather ? 1-.32*weather.cloud-.24*weather.dark : 1;
  gate.material.color.setScalar(light);
  walls.material.color.setScalar(light);
  plantMesh.material.color.setScalar(light);
  lava?.tick(dt,t);
  const time=t*.001;
  animateTerrace(time,cheer,light,weather?.rain||0,desktop);
  const wind=weather?.rain||0;
  animateAir(time,wind,cheer,desktop);
  const step=Math.floor(time*15);
  const windy=lastBreeze!==step;
  if(windy){
   // Only the crowns move. Pins at the roots keep shadows and trunks together.
   lastBreeze=step;
   const pos=plantMesh.geometry.attributes.position;
   for(let i=0;i<leaves.length;i++){
    const {id,x,z,h,l,r}=leaves[i];
    if(id===3||(ice||hot)&&id!==0)continue;
    const wave=Math.sin(step*.21+x*.43+z*.16)+.57*Math.cos(step*.095+z*.36);
    const drift=wave*h*(ice ? .014 : .029)*(1+.68*wind);
    gardenShadow.breeze(i,drift);
    pos.setX(i*4,l+drift);pos.setX(i*4+1,r+drift);
   }
   pos.needsUpdate=true;
  }
  const level=sunshine(weather);
  uniforms.uShow.value=show?.strength||0;uniforms.uBeat.value=show?.sec||0;
  uniforms.uClock.value=time;uniforms.uSun.value=level;
  gardenShadow.update(level,windy);
  stoneShadow.material.opacity=.10+.32*level;
  lights(time,level);
 }
 // A small light map from the same grass texture anchors actors to the
 // shadow patches. Sample on the CPU without a per-frame GPU readback.
 let irradiance=null;
 const meadow=pitchMat.map;
 function leafLight(x,z){
  if(!hot||Math.abs(x)>30||Math.abs(z)>18||!meadow.image?.width)return 1;
  if(irradiance===null){
   try{
    const c=document.createElement('canvas');c.width=60;c.height=36;
    const q=c.getContext('2d'),img=meadow.image;
    q.drawImage(img,img.width*50/160,img.height*14/96,img.width*60/160,img.height*36/96,0,0,60,36);
    const data=q.getImageData(0,0,60,36).data;
    irradiance=Float32Array.from({length:60*36},(_,i)=>Math.min(1,Math.max(.36,(data[i*4+1]-77)/120)));
   }catch(_){irradiance=false;}
  }
  if(!irradiance)return 1;
  const u=Math.min(58.999,Math.max(0,x+29.5)),v=Math.min(34.999,Math.max(0,z+17.5));
  const i=Math.floor(u)+60*Math.floor(v),a=u%1,b=v%1;
  return ((1-a)*irradiance[i]+a*irradiance[i+1])*(1-b)+((1-a)*irradiance[i+60]+a*irradiance[i+61])*b;
 }
 return {orient,tick,leafLight};

}
global.PixelArena={build,cards,themes,matchView,solar,sunshine,shadowInk,seating,matchEvent,calderaSeats,calderaBench,entranceLift};
})(window);
