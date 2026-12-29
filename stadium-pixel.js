// Shared scenery for the three 60 x 36 arenas. Coordinates are in pitch units.
// The ground is one continuous 8 px/unit map. Origin (640,256) is kick-off.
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
// On a desktop the upper terrace stays in the shot throughout play.
// The field dimensions, raycasting plane and mobile projection stay unchanged.
function desktopView(aspect,halfHeight){
 // Keep the top below the skyline even in a square or split-screen window.
 const visibleHeight=Math.min(69.5,Math.max(40,69.5/aspect));
 const halfWidth=visibleHeight*aspect*.5;
 const depth=Math.min(.84,.74+(visibleHeight-40)*.011);
 const forward=Math.sqrt(1-depth*depth);
 // Allow for ball tracking and a small margin below the top of the gate.
 const top=28.15*depth+24.5*forward;
 const shift=Math.min(4.8,3.60+(visibleHeight-40)*.13,top-1-visibleHeight*.5);
 return {
  zoom:2*halfHeight/visibleHeight,
  intro:Math.max(halfHeight/28.6,halfHeight*aspect/74),
  // Fixed camera distance. A parallel projection gives the two goals equal size.
  y:145*depth,
  z:145*forward,
  lookZ:-shift/depth,
  tilt:Math.asin(depth)/1.39,
  // Limit tracking by the free space behind either net.
  pan:halfWidth<33 ? 33-halfWidth : Math.min(4.5,halfWidth-33),
  tracking:Math.max(.17,(33-halfWidth)/30)
 };
}

function cards(){
 for(const button of document.querySelectorAll('#stadiumPick [data-stadium]')){
  const id=button.dataset.stadium;
  if(themes[id])button.style.setProperty('--md-thumb','url("'+art+id+'-gate.webp")');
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

// Hand-drawn, 16 px fans in the back rows. The front seats and both benches
// still use the game's original spectator animations and trainer images.
function supporterMap(T,textures){
 const colors=[
  [0xde7a4d,0xffc26a],[0x6881c7,0x98daf2],[0xc95c85,0xff9ab1],
  [0x619d79,0x96d286],[0x7c5097,0xcd94d4],[0xa98069,0xffdbab],
  [0x6298a3,0x97e1ca],[0xd7a045,0xffe176]
 ];
 const width=128,height=48,rgba=new Uint8Array(width*height*4);
 const heads=[
  ['....###..###....','...#OOO##OOO#...','..#OHHHHHHHHO#..','..#OHHHHHHHHO#..'],
  ['..##........##..','.#HH########HH#.','.#HOHHHHHHHHOH#.','..#OHHHHHHHHO#..'],
  ['.......##.......','.....##HH##.....','....#HHHHHH#....','..##HHHHHHHH##..']
 ];
 const face=[
  '..#HHHHHHHHHH#..','.#OHHHHHHHHHHO#.','.#HHCCHHHHCCHH#.','.#HH#CHHHH#CHH#.',
  '.#OH#HHHHHH#HO#.','..#HHHH##HHHH#..','..#OOHHHHHHOO#..','...#OOOOOOOO#...',
  '...##########...','...#OOHHHHOO#...','..#OOOHHHHOOO#..','..############..'
 ];
 for(let row=0;row<3;row++)for(let col=0;col<8;col++){
  const inks={'#':0x29213e,O:colors[col][0],H:colors[col][1],C:0xfff7d9};
  heads[row].concat(face).forEach((line,y)=>{
   for(let x=0;x<16;x++){
    const c=inks[line[x]];if(c===undefined)continue;
    const i=((height-1-row*16-y)*width+col*16+x)*4;
    rgba[i]=c>>16;rgba[i+1]=c>>8;rgba[i+2]=c;rgba[i+3]=255;
   }
  });
 }
 const tex=new T.DataTexture(rgba,width,height,T.RGBAFormat);
 tex.encoding=T.sRGBEncoding;tex.magFilter=tex.minFilter=T.NearestFilter;
 tex.needsUpdate=true;textures.push(tex);return tex;
}

function terraces(T,root,stone,shade,theme,textures,random){
 const fans=batch(T,root,'Afición',{map:supporterMap(T,textures),alphaTest:.5});
 const flags=batch(T,root,'Banderas');
 const scarves=batch(T,root,'Bufandas');
 const seats=[],cloth=[],s=theme.stone;
 let flagQuads=0;
 for(const sign of [-1,1]){
  const red=sign<0,team=red?0xed3544:0x298df7,rim=red?0x9f2144:0x1e4299;
  for(let row=1;row>=0;row--){
   const z=row?-27.25:-26.02,y=row?2.08:1.02;
   stone.block(sign*13.5,y/2,z,17.12,y,1.15,s[0],s[1]);
   for(let n=0;n<12;n++){
    const x=sign*(5.76+n*1.41+(row ? .22 : 0));
    const h=1.46+random()*.26,w=h*.48;
    const id=(n*3+row*2+(red?0:5))%8,kind=(n+Math.floor(random()*3))%3;
    const pts=[[x-w,y+h,z],[x+w,y+h,z],[x+w,y,z],[x-w,y,z]];
    fans.quad(...pts,0xffffff,[id/8,kind/3,(id+1)/8,(kind+1)/3]);
    const stripe=red?0xffa68c:0x93ebff;
    scarves.block(x,y+.26,z+.025,w*1.56,.30,0,rim);
    scarves.block(x,y+.31,z+.04,w*1.56,.16,0,team);
    for(const side of [-1,1])scarves.block(x+w*.46*side,y+.31,z+.055,.13,.16,0,stripe);
    seats.push({x,y,phase:random()*6.28,row});
   }
  }
  // Narrow fabric strips with pinned hoists and free tips. The gold fleck
  // and the white chevron are woven into the moving cloth.
  for(const [px,z,top,w,h,dir] of [[4.7,-25.76,4.92,2.65,1.85,1],[21.65,-21.6,4.7,2.56,1.6,1],[28,-22.12,4.65,2.6,1.55,1],[31.14,-16.9,3.75,2,1.34,1],[31.14,16.88,3.96,2,1.34,1],[38.8,-22.12,4.8,3,1.86,1]]){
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
 const crowd=fans.finish(),wrap=scarves.finish(),banner=flags.finish();
 const dynamic=[crowd,wrap,banner].map(mesh=>{
  mesh.frustumCulled=false;
  const p=mesh.geometry.attributes.position;
  p.setUsage(T.DynamicDrawUsage);
  return {p,base:p.array.slice()};
 });
 let last=-1;
 return function(t,cheer,luma,wind,desktop){
  // No texture uploads. Freeze the extra terraces while the phone looks down.
  const visible=desktop||(root.userData.tilt||0)<.86;
  crowd.visible=wrap.visible=banner.visible=visible;
  const step=Math.floor(t*18);
  if(!visible||step===last)return;
  last=step;
  const sec=step/18;
  crowd.material.color.setScalar(luma*.90);wrap.material.color.setScalar(luma);
  banner.material.color.setScalar(luma);
  const [people,ribbons,clothPos]=dynamic;
  // Keep faces close to square when the camera tilts down onto the seats.
  const seatScale=Math.min(1.55,.91/Math.cos((root.userData.tilt||0)*1.39));
  for(let i=0;i<seats.length;i++){
   const e=seats[i],phase=sec*3.3+e.phase;
   const wave=Math.max(0,Math.cos(2*Math.PI*(sec/7.8-e.x/66-e.row*.04)))**18;
   const jump=cheer>0 ? .42*Math.abs(Math.sin(phase*3.36)) : .04*Math.sin(phase)+wave*.25;
   const sway=.062*Math.sin(phase*.87);
   for(let j=0;j<4;j++){
    const k=(i*4+j)*3;
    people.p.array[k]=people.base[k]+sway;
    people.p.array[k+1]=e.y+(people.base[k+1]-e.y)*seatScale+jump;
   }
   for(let j=0;j<16;j++){
    const k=(i*16+j)*3;
    ribbons.p.array[k]=ribbons.base[k]+sway;
    ribbons.p.array[k+1]=e.y+(ribbons.base[k+1]-e.y)*seatScale+jump+wave*.2;
   }
  }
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
  for(const item of dynamic)item.p.needsUpdate=true;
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
  for(let i=0;i<38;i++)emit(3,-17.8,-27.96,22,.48,.62,'eject');
  for(const sign of [-1,1]){
   emit(2,sign*11.7,-27.94,19.3,3.22,3.34,'wall');
   emit(2,sign*9.0,-27.94,5.4,3.72,3.64,'wall');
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
 pitchMat.map=texture(mode+'-ground.png');
 pitchMat.needsUpdate=true;

 // The entrance stays at x=0 behind the last player's starting position.
 // Mirror only the outer landscape for wide screens, never the gate.
 const skyline=batch(T,root,'Portón',{map:texture(mode+'-gate.webp')});
 function panorama(x,end,u,v){
  const z=-28.15;
  skyline.quad([x,24.5,z],[end,24.5,z],[end,-.05,z],[x,-.05,z],0xffffff,[u,0,v,1]);
 }
 panorama(-38,38,0,1);
 for(const sign of [-1,1]){
  panorama(sign*38,sign*57,sign>0?1:0,sign>0?.75:.25);
  panorama(sign*57,sign*76,sign>0?.75:.25,sign>0?1:0);
 }
 const gate=skyline.finish();

 const stone=batch(T,root,'Gradas y porterías');
 const block=stone.block;
 const shade=batch(T,root,'Sombras de contacto',{transparent:true,opacity:.38,depthWrite:false});
 const grove=batch(T,root,'Vegetación y rocas',{map:texture('grove.png'),alphaTest:.53});
 const leaves=[];
 function prop(id,x,z,h,flip=false){
  const [a,b,w,d]=theme.sprites[id],half=h*w/d*.5;
  const uv=[a/272,b/204,(a+w)/272,(b+d)/204];
  if(flip)[uv[0],uv[2]]=[uv[2],uv[0]];
  const l=x-half,r=x+half;
  // Mesh vertices are pivoted from the foot of each drawing as the view tilts.
  grove.quad([l,h,z],[r,h,z],[r,0,z],[l,0,z],0xffffff,uv);
  leaves.push({id,x,h,z,l,r});
  for(let i=0;i<3;i++)
   shade.block(x+.12,.024,z+(i-1)*h*.075,half*(i===1?1.76:1.23),0,h*.075,theme.shadow);
 }
 // The two terraces have the same seating plan for all themes.
 for(const sign of [-1,1]){
  const cx=sign*DUGX,team=sign<0?0xe64846:0x368ce8;
  const trim=sign<0?0xff9670:0x7ce8ff;
  for(const [center,width,z,height] of [[cx,16.8,-24.1,1.3],[sign*35.25,15.6,-24.6,.48],[sign*35.25,15.6,-26.1,1.83]]){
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
 const animateTerrace=terraces(T,root,stone,shade,theme,SCENIC_TEXTURES,random);
 const plantMesh=grove.finish();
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

 const animateAir=atmosphere(T,root,mode,leaves,SCENIC_TEXTURES,random);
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
 function tick(dt,t,weather,cheer=0,desktop=true){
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
  if(!hot&&lastBreeze!==step){
   // Only the crowns move. Pins at the roots keep shadows and trunks together.
   lastBreeze=step;
   const pos=plantMesh.geometry.attributes.position;
   for(let i=0;i<leaves.length;i++){
    const {id,x,z,h,l,r}=leaves[i];
    if(id===3||ice&&id!==0)continue;
    const wave=Math.sin(step*.21+x*.43+z*.16)+.57*Math.cos(step*.095+z*.36);
    const drift=wave*h*(ice ? .014 : .029)*(1+.68*wind);
    pos.setX(i*4,l+drift);pos.setX(i*4+1,r+drift);
   }
   pos.needsUpdate=true;
  }
 }
 return {orient,tick};
}
global.PixelArena={build,cards,themes,desktopView};
})(window);
