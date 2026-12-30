// Shared scenery for the three 60 x 36 arenas. Coordinates are in pitch units.
// Terrain covers 160 × 96 world units, with the pitch centred at (0,0).
(function(global){
'use strict';
const art='./assets/arena/';
const plates={volcano:'jungle',city:'puentes',glacier:'aurora'};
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
function matchView(aspect,halfHeight,touch,forest=false,city=false){
 if(city){
  // The two arches are 70 units apart. Leave a margin at either end
  // while preserving the closer crop on short touch screens.
  const span=Math.min(67,Math.max(26,84.8/aspect),Math.max(touch?32.3:35.5,(touch?74.2:80.4)/aspect));
  const halfWidth=.5*span*aspect;
  const depth=Math.min(.63,(touch ? .463 : citySin)+Math.max(0,span-46)*.007);
  const offset=Math.min(4.05,span*.5-depth*18-3.04);
  const introSpan=Math.max(span+1.2,Math.min(54,Math.max(42,88/aspect)));
  return {
   zoom:2*halfHeight/span,intro:Math.max(2*halfHeight/introSpan,2*halfHeight/Math.max(26,85.8/aspect)),
   y:145*depth,z:145*Math.sqrt(1-depth*depth),lookZ:-offset/depth,
   tilt:Math.asin(depth)/1.39,touch,
   pan:halfWidth<33?33-halfWidth:Math.max(0,Math.min(2.55,42.96-halfWidth)),
   tracking:Math.max(.09,(33-halfWidth)/30)
  };
 }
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
  if(themes[id])button.style.setProperty('--md-thumb','url("'+art+plates[id]+(id==='city'?'.webp':'-rim.webp')+'")');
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

// Ciudad: the banks, water, bridge openings and bleachers share a single
// atlas. Both halves use the same vertices at the foot of the steps.
// (u,v) are atlas pixels. The two touchlines remain at z = ±18.
const cityWidth=1672,cityHeight=941,cityScale=1160/60;
const citySin=.449,cityCos=Math.sqrt(1-citySin*citySin),cityJoin=390;
const cityRows=[
 // v, depth of shelf, depth of walk-in lane
 [0,33,33],[179,30.5,30.5],[210,27.77,29.43],
 [262,27.54,28.45],[285,25,27.8],[327,24.75,23.85],
 [340,23.14,22.78],[377,19.67,19.54],[390,18.49,18.49]
];
function cityRamp(v,i){
 const [v0,a,p]=cityRows[i-1],[v1,b,q]=cityRows[i],f=(v-v0)/(v1-v0);
 return [a+(b-a)*f,p+(q-p)*f];
}
function cityLift(z){
 const i=cityRows.findIndex((r,j)=>j>0&&r[2]<=-z);
 if(i<1)return 0;
 const [a,,p]=cityRows[i-1],[b,,q]=cityRows[i];
 return Math.max(0,cityPoint(836,a+(b-a)*(-z-p)/(q-p))[1]);
}
function ramp(a,b,x){
 const v=Math.max(0,Math.min(1,(x-a)/(b-a)));
 return v*v*(3-2*v);
}
// Survey of the two irregular stone edges. The grass is level right out
// to the goal posts. The canal sits lower, outside the playing rectangle.
const quay=[
 [300,146,1526],[352,181,1554],[389,181,1504],
 [439,122,1574],[507,143,1603],[572,95,1552],[614,51,1559],
 [684,73,1596],[729,100,1575],[764,139,1515],[821,199,1466]
];
function cityPoint(u,v){
 const x=(u-836)/cityScale;
 // The orthographic projection is calibrated at the normal viewing angle.
 // Each change in height is paired with depth so stone never slides off grass.
 const viewY=(550.5-v)/cityScale;
 if(v<cityJoin){
  const j=cityRows.findIndex((r,k)=>k>0&&r[0]>=v);
  const [shelf,stairs]=cityRamp(v,j);
  const drive=1-ramp(90,140,Math.abs(u-836));
  const depth=shelf+(stairs-shelf)*drive;
  const level=(viewY-depth*citySin)/cityCos;
  if(v<298)return [x,level,-depth];
  if(Math.abs(x)<30.4){
   const y=level*(1-ramp(383,390,v));
   return [x,y,(cityCos*y-viewY)/citySin];
  }
 }
 let j=1;
 while(j<quay.length-1&&quay[j][0]<v)j++;
 const [a,l,r]=quay[j-1],[b,L,R]=quay[j];
 const f=Math.max(0,Math.min(1,(v-a)/(b-a)));
 const side=Math.min(u-(l+(L-l)*f),r+(R-r)*f-u);
 const rim=1-ramp(-12,26,side);
 const front=ramp(749,817,v);
 const water=-1.95*Math.max(front,rim*ramp(307,371,v));
 let y=water;
 if(v<cityJoin){
  const j=cityRows.findIndex((r,k)=>k>0&&r[0]>=v);
  const rise=(viewY-cityRamp(v,j)[0]*citySin)/cityCos;
  y+=rise*(1-ramp(302,372,v)*rim)*(1-ramp(383,390,v));
 }
 return [x,y,(cityCos*y-viewY)/citySin];
}
// The grid is sparse on the playable grass, denser near the banks.
// A single strip at the waterline and one above it, independent of zoom.
function cityGrid(T,lower){
 const xs=[-726,-395,-138,0];
 for(let j=8;j<=264;j+=8)xs.push(j);
 for(let j=292;j<=1380;j+=32)xs.push(j);
 xs.push(690,732,746,836,926,940,982,1416);
 for(let j=1424;j<1672;j+=8)xs.push(j);
 xs.push(1672,1810,2067,2398);
 xs.sort((a,b)=>a-b);
 const cols=[...new Set(xs)];
 const rows=lower?[390,394,404,419,432,443,475,496,507,520,544,565,581,600,620,656,683,707,721,730,741,749,760,772,784,798,812,821,830,869,909,941,1011,1081,1151,1221]:
  [-400,-200,-80,0,97,179,210,262,285,298,308,318,327,340,349,355,361,370,377,383,390];
 const xyz=[],uv=[],rgb=[],tri=[],normals=[];
 const nx=cols.length;
 for(let j=0;j<rows.length;j++){
  const v=rows[j];
  for(let i=0;i<nx;i++){
   const u=cols[i],n=j*nx+i;
   const [x,y,z]=cityPoint(u,v);
   // The pitch is rotated -90 degrees about X and translated to z=16.
   if(lower)xyz.push(x,16-z,y);
   else xyz.push(x,y,z);
   normals.push(0,0,1);
   // Beyond the visible banks, extend just the outer foliage and water.
   // Never mirror the bridge, gate or its reflection.
   const ux=u<0?(i%2?0:86):u>1672?1672-((nx-i)%2===1?86:0):u;
   const vy=v<=941?v:941-(Math.round((v-941)/70)%2)*64;
   uv.push(ux/cityWidth,1-vy/cityHeight);
   const dim=1-.47*ramp(836,1330,Math.abs(u-836))-.28*ramp(941,1221,v);
   rgb.push(dim,dim,dim);
   if(j&&i)tri.push(n-nx-1,n-1,n,n-nx-1,n,n-nx);
  }
 }
 const mesh=new T.BufferGeometry();
 mesh.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 mesh.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 mesh.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 mesh.setIndex(tri);
 return mesh;
}
function cityTerraces(T,root,map,shade){
 const mat=new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,fog:false,toneMapped:false});
 const gate=new T.Mesh(cityGrid(T,false),mat);
 gate.name='Terrazas';root.add(gate);
 for(const {x,y,z,scale} of calderaSeats('city')){
  shade.block(x,y+.008,z,scale*1.31,0,.38,0x152a23);
  shade.block(x,y+.006,z+.25,scale*.86,0,.13,0x152a23);
 }
 return gate;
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
function entranceLift(z,mode){
 if(mode==='city')return cityLift(z);
 if(z>=-18.44)return 0;
 const i=rimProfile.findIndex((row,k)=>k>0&&row[2]<=-z);
 if(i<1)return 0;
 const [a,,b]=rimProfile[i-1],[f,,g]=rimProfile[i];
 return calderaPoint(836,a+(f-a)*(-z-b)/(g-b))[1];
}
function calderaLedges(T,root,map,shade,mode){
 const cliffs=batch(T,root,mode==='volcano'?'Caldera':'Terrazas',{map});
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
    [0xb5d4b2,0x90b7a3,0x739f91][k],mode==='volcano'?[u/1672,sc,w/1672,.14-sc]:[u/1672,-(k+1)*.26,w/1672,-k*.26]);
  }
 }
 for(const {x,y,z,scale} of calderaSeats(mode)){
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
function calderaAnchor(u,v,mode){
 const [x,y,z]=mode==='city'?cityPoint(u,v):calderaPoint(u,v);
 return {x,y:y+.039,z:z+.14};
}
// Locations are authored on the individual ledges, measured in atlas pixels.
// Keep the stairwell, lanterns, flowerbeds and the two technical areas free.
const terraceLayout={
 city:{
  seats:[
   [[389,202,3],[428,205,0],[485,200,4],[524,203,6]],
   [[1167,201,8],[1214,205,7],[1264,201,0],[1305,203,5]],
   [[365,278,1],[404,272,13],[450,279,10]],
   [[527,274,12],[570,278,8],[636,273,2],[679,276,7]],
   [[990,271,14],[1036,276,4],[1114,275,3],[1156,278,9]],
   [[1205,276,11],[1251,272,1],[1292,278,13]]
  ],
  bench:[[[399,336],[480,333],[563,337],[649,335]],[[1047,333],[1134,336],[1210,334],[1286,337]]],
  lights:[[778,219,0xffac48,2.6],[695,111,0xffcf74,1.79]]
 },
 glacier:{
  seats:[
   [[303,206,6],[355,208,11],[434,205,7],[480,206,5],[523,204,15]],
   [[1149,205,1],[1217,208,10],[1264,205,2],[1340,208,3],[1386,204,12]],
   [[279,287,15],[330,283,0],[376,286,2]],
   [[473,282,3],[520,286,4],[568,284,14],[642,281,9]],
   [[1024,285,7],[1073,281,13],[1155,284,12],[1206,281,8]],
   [[1280,282,6],[1333,286,14],[1382,286,0]]
  ],
  bench:[[[327,351],[422,346],[519,349],[613,346]],[[1061,350],[1154,347],[1250,350],[1347,346]]],
  lights:[[756,249,0xffa734,3.94],[605,103,0xffb660,3],[124,163,0x40f9ff,4.3]]
 }
};

function calderaSeats(mode){
 return (terraceLayout[mode]?.seats||calderaGroups).flatMap((group,g)=>group.map(([u,v,slot],i)=>({
  ...calderaAnchor(u,v,mode),slot,row:v<245?1:0,
  scale:[.94,.81,.95,.84,.97,.88,1][(3*g+i)%7]*(v<245?.9:1),
  phase:g*3.11+i*2.47
 })));
}
// Index -1 denotes the HTML trainer. All others stand on the front ledge.
const calderaBenches=[
 [[337,346],[424,344],[510,347],[594,345]],
 [[1127,346],[1211,345],[1295,347],[1380,344]]
];
function calderaBench(team,index,mode){
 return calderaAnchor(...(terraceLayout[mode]?.bench||calderaBenches)[team][index+1],mode);
}

function terraces(T,root,stone,shade,theme,random){
 const flags=batch(T,root,'Banderas');
 const cloth=[],s=theme.stone;
 let flagQuads=0;
 for(const sign of [-1,1]){
  const red=sign<0,team=red?0xed3544:0x298df7,rim=red?0x9f2144:0x1e4299;
  // Narrow fabric strips with pinned hoists and free tips. The gold fleck
  // and the white chevron are woven into the moving cloth.
  for(const [px,z,top,w,h,dir] of [[4.54,-26.8,9.95,2.42,1.69,1],[22.35,-24.06,7.8,2.35,1.55,1],[27.9,-23.58,6.48,2.13,1.52,-1],[31.14,-16.9,3.75,2,1.34,1],[31.14,16.88,3.96,2,1.34,1]]){
   if(z<-19)continue;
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
  const w=(hot ? .62 : frozen ? .54 : .68)*(.58+.65*random());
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
  for(let i=0;i<26;i++){
   const side=i%2?1:-1;
   emit(3,side*(33.22+random()*1.95),-17.76+random()*1.36,.13,.28+random()*.18,.58,"spray");
  }
  // Sparks rise from the peripheral falls, well clear of the HUD.
  for(let i=0;i<34;i++){
   const side=i%2?1:-1;
   const [x,y,z]=calderaPoint(836+side*(731+random()*53),343+random()*49);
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
    x=path*107-55-(i%7)*1.93;y=12.7+Math.sin(path*10)*1.37+(i%3)*.78;
    f=(Math.floor(t*7.8)+i*3)%8;
   }else if(a.kind==='spray'){
    x+=(a.phase-.5)*age*2.8;z+=age*1.37;
    y+=age*(1.-age)*4.6*a.rate;w*=envelope;h*=envelope;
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
    const reach=1.17+wind*.56;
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
   '#include <common>\nvarying vec3 vArenaPos;uniform float uClock,uStage,uSun,uPart,uShow,uBeat;float skyHash(vec2 p){\n vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));\n h+=dot(h,h.yzx+33.33);\n return fract((h.x+h.y)*h.z);\n}\nfloat skyNoise(vec2 p){\n vec2 i=floor(p),f=fract(p);\n f=f*f*(3.-2.*f);\n return mix(mix(skyHash(i),skyHash(i+vec2(1,0)),f.x),\n   mix(skyHash(i+vec2(0,1)),skyHash(i+vec2(1,1)),f.x),f.y);\n}\n')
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
if(uPart>3.5){
#ifdef USE_MAP
 if(warm<.5){
  vec2 at=vec2(vUv.x,1.-vUv.y);
  vec2 p=floor(point.xy*7.)/7.;
  float breeze=uClock*.44;
  float high=1.-smoothstep(.0,.23,at.y);
  float sunbeam=.5+.5*sin(p.x*.32+p.y*.21-breeze+sin(p.y*.69));
  float lamp=smoothstep(.26,.75,diffuseColor.r-diffuseColor.b)*smoothstep(.0,.065,at.y);
  float twinkle=.65+.23*sin(uClock*2.8+p.x*.76)+.12*cos(p.x+uClock*4.);
  if(frost>.5){
   if(at.y<0.){
    diffuseColor.rgb=mix(vec3(.003,.019,.13),vec3(.001,.002,.03),smoothstep(.0,.43,-at.y));
    float star=fract(sin(dot(p,vec2(27.745,63.12)))*3432.7);
    diffuseColor.rgb+=step(.996,star)*twinkle*vec3(.58,.78,1.);
   }
   float sky=high*(1.-smoothstep(.045,.18,diffuseColor.r));
   float pulse=sin(p.x*.29+breeze)+.57*sin(.67*p.x-breeze*1.3)+1.82*skyNoise(vec2(p.x*.11,breeze*.24));
   float arc=-at.y*17.-.4-.88*pulse;
   float ribbon=exp(-1.47*arc*arc)+.32*exp(-.49*(arc-1.5)*(arc-1.5));
   float silk=.67+.22*cos(p.x*3.3-breeze*2.)+.11*sin(p.x*8.+breeze*1.4);
   diffuseColor.rgb*=vec3(.83,.92,1.)*(.87+.13*sunbeam);
   diffuseColor.rgb+=mix(vec3(.01,.47,.34),vec3(.19,.084,.48),sunbeam)*ribbon*silk*sky*(.94+1.25*uShow);
   diffuseColor.rgb+=vec3(.025,.18,.21)*sky*sunbeam*smoothstep(.13,.55,diffuseColor.g);
   float icicle=smoothstep(.11,.58,diffuseColor.b-diffuseColor.r);
   diffuseColor.rgb+=vec3(.025,.16,.24)*icicle*smoothstep(.78,1.,sunbeam)*(.58+.42*sin(p.x*4.+uClock));
  }else{
   if(at.y<.033){
    vec2 uv=p*vec2(.125,.32)-vec2(breeze*.33,0.);
    float cover=.58*skyNoise(uv)+.27*skyNoise(uv*2.36)+.15*skyNoise(uv*5.14);
    vec3 clouds=mix(vec3(.55,.82,1.),vec3(1.,.985,.94),smoothstep(.52,.66,cover));
    // Continue the painted sky above the skyline. Near the trees,
    // sample the petals along a curved outline rather than a flat cut.
    float h=max(0.,-at.y);
    float rim=abs(at.x-.5);
    vec2 sampleUV=vec2(at.x,1.-h);
    float tree=smoothstep(.409,.456,rim);
    sampleUV.x+=sign(.5-at.x)*h*(1.18+tree*.5);
    vec3 crown=texture2D(map,sampleUV).rgb;
    float edge=rim-.44-h*1.53+.032*(skyNoise(p*.88)-.5);
    float petals=step(0.,edge)*step(h,.05)*step(at.y,0.);
    vec3 horizon=mix(vec3(.012,.25,.93),vec3(.009,.12,.63),smoothstep(.0,.31,h));
    vec3 openSky=mix(horizon,clouds,smoothstep(.54,.59,cover));
    float blue=smoothstep(.44,.68,diffuseColor.b)*smoothstep(.12,.19,diffuseColor.g);
    float skyMask=at.y<0.?1.:blue*(1.-smoothstep(.0,.033,at.y))*(1.-smoothstep(.394,.458,rim));
    vec3 paint=mix(diffuseColor.rgb,openSky,skyMask);
    diffuseColor.rgb=mix(paint,crown,petals);
   }
   float flower=step(diffuseColor.g*1.35,diffuseColor.r)*step(.18,diffuseColor.b);
   float leaf=smoothstep(.08,.29,diffuseColor.g-diffuseColor.r);
   if(at.y>.01&&at.y<.28&&abs(point.x)>21.&&flower+leaf>.5){
    float sway=sin(.89*p.x+.68*p.y+uClock*1.6)*1.5+.74*sin(1.62*p.y+uClock*2.);
    diffuseColor.rgb=texture2D(map,vUv+vec2(floor(sway)/1672.,0.)).rgb;
   }
   diffuseColor.rgb*=mix(vec3(1.05,.97,.97)*(.79+.21*sunbeam),vec3(.94,.94,.97),smoothstep(.37,.414,at.y));
   diffuseColor.rgb+=vec3(.085,.052,.019)*sunbeam*(flower+leaf)*(.72+uShow);
  }
  diffuseColor.rgb*=.73+.27*uSun;
  diffuseColor.rgb+=lamp*twinkle*vec3(.28,.083,.006);
 }else{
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
 // Falling streaks on the two rock faces dissolve into a pool of spray.
 float cascade=waterline*smoothstep(.29,.56,diffuseColor.r);
 float vein=skyNoise(vec2(floor(point.x*9.)*.53,point.y*1.72+uClock*5.8));
 diffuseColor.rgb+=cascade*vec3(.34,.25,.025)*smoothstep(.49,.79,vein);
 float fallX=point.x<0.?32.72:32.95;
 float spread=abs(abs(point.x)-fallX);
 float foam=1.-smoothstep(.12,.94,length(vec2(spread*.44,(1.-at.y)*13.)));
 float splash=skyNoise(vec2(point.x*2.8,point.y*3.1-uClock*3.5));
 float contact=foam*(.59+.41*splash);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.24,.012)+vec3(.5,.38,.09)*splash,contact);
 vec2 lamp=vec2(abs(at.x-.5)-.043,at.y-.51);
 diffuseColor.rgb+=vec3(.39,.11,.01)*exp(-dot(lamp*vec2(73.,21.),lamp*vec2(73.,21.)))*(.74+.33*flicker);
 }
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
  }else{
   diffuseColor.rgb*=mix(vec3(.47,.56,.65),vec3(.38,.53,.76),frost)*(.64+.36*pool);
  }
 }
}
`);
 };
 mat.customProgramCacheKey=()=>'living-terraces-4';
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
 }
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
  if(!hot)for(const [u,v,color,size] of terraceLayout[mode].lights){
   const [x,y,z]=(mode==='city'?cityPoint:calderaPoint)(side<0?u:1672-u,v);
   lantern(x,y,z+.4,size,color,true);
  }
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

// Stadium events follow the match clock.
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
    const x=side*(34.08+1.1*a.s+age*(a.x-.65)*3.6);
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
 const city=mode==='city';
 const district=city?texture('puentes.webp'):null;
 pitchMat.map=district||texture(plates[mode]+'-turf.webp');
 pitchMat.needsUpdate=true;

 const stone=batch(T,root,'Gradas y porterías');
 const block=stone.block;
 const shade=batch(T,root,'Sombras de contacto',{transparent:true,opacity:.38,depthWrite:false});
 const gate=city?cityTerraces(T,root,district,shade):calderaLedges(T,root,texture(plates[mode]+'-rim.webp'),shade,mode);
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
 // Frame the outer banks with trees and outcrops.
 for(const sign of [-1,1]){
  if(city){
   // Trees frame the outer side of the canal. Keep their crowns and
   // contact shadows off the mouths of the two bridges.
   for(let i=0;i<13;i++){
    const z=-17+i*4.9+random()*1.8;
    prop(i%4===1?1:0,sign*(47.7+random()*1.48),z,7.4+random()*2.2,i%2===0);
   }
   continue;
  }
  const tree=()=>0;
  const rock=ice?1:2;
  if(hot){
   // A broken rock lip and glints straddle the edge of the two surfaces.
   prop(2,sign*36.92,-17.48,2.53,sign<0);
   prop(2,sign*35.37,-16.95,1.39,sign>0);
   prop(2,sign*37.95,-15.4,1.71,sign<0);
  }
   // Keep the waterline and the front face of the cliff unobstructed.
   // Break the far bank into staggered groups, keeping roots off the lava.
   for(let i=0;i<12;i++){
    const z=-19+i*4.42+random()*1.5;
    prop(tree(i),sign*(42.05+random()*1.8),z,6.9+random()*2.9,i%2===1);
    if(i%3!==1)prop(rock,sign*(39.6+random()*.4),z+2,1.63+random()*.83,i%2===0);
    prop(tree(i+2),sign*(48.3+random()*1.8),z+1.5,9+random()*3.4,sign<0);
    prop(0,sign*(55.8+random()),z,10+random()*4.5,i%2===0);
   }
   for(let i=0;i<6;i++){
    prop(0,sign*(41.9+i*3.55),38+random()*5,6.1+random()*2.6,i%2===1);
   }
   for(let i=0;i<6;i++)prop(tree(i),sign*(42.9+i*4.38),54+random()*4,8.4+random()*3.2,i%2===0);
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
 lightSet(gate,4,uniforms);lightSet(walls,2,uniforms);lightSet(plantMesh,3,uniforms);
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
 // Evaluate the broad shafts on players and the ball without reading pixels
 // back from WebGL. The fine leaf pattern stays on the receiving surface.
 function leafLight(x,z,time){
  const t=time*(ice ? .52 : .75),across=x+15/33*z-1.66*t,along=z-15/33*x;
  const opening=.52+.252*Math.sin(across*.33+Math.sin(along*.17+t*.39)*.86)
    +.164*Math.sin(across*.68+along*.078+Math.sin(t*.85)*.84)
    +.183*Math.sin(across*.129-.05*along-.48*t);
  const b=Math.min(1,Math.max(0,(opening-.19)/.63));
  return .33+.67*b*b*(3-2*b);
 }
 return {orient,tick,leafLight,ground:city?cityGrid(T,true):null};

}
global.PixelArena={build,cards,themes,matchView,solar,sunshine,shadowInk,matchEvent,calderaSeats,calderaBench,entranceLift};
})(window);
