'use strict';
// Everything that is drawn: city, sky, rain, reflections, robots, weapons, sprites and the final image pass.
const GFX = {};
{
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), NDL = 6;
const COLORS = GFX.COLORS = [[.10, .85, 1], [1, .16, .56], [1, .50, .08], [.25, 1, .42], [.62, .32, 1], [1, .88, .15], [1, .14, .12], [.72, .86, 1]];
GFX.css = c => 'rgb(' + c.map(v => Math.round(Math.pow(v, 1 / 2.2) * 255)).join(',') + ')';
const U = GFX.U = {
  uTime: { value: 0 }, uCam: { value: V3() }, uFlip: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) },
  uLight: { value: null }, uTexA: { value: null }, uTexB: { value: null }, uRoad: { value: null }, uRoof: { value: null }, uSign: { value: null }, uEnv: { value: null }, uRefl: { value: null }, uReflOn: { value: 0 }, uEnvOn: { value: 0 },
  uNL: { value: 0 }, uDL: { value: Array.from({ length: NDL }, () => new THREE.Vector4(0, -99, 0, 1)) }, uDC: { value: Array.from({ length: NDL }, () => V3()) }, uScale: { value: TEX.scale },
  uSheet: { value: null }, uFlash: { value: 0 }, uZone: { value: new THREE.Vector4(0, 0, 0, 0) }, uZoneC: { value: V3() }, uZoneY: { value: new THREE.Vector2(-9, 9) },
  // sky: horizon, zenith, two glows near the horizon, clouds. uMist hides the depths below a rooftop map
  uSky: { value: Array.from({ length: 5 }, () => V3()) }, uSun: { value: new THREE.Vector4(0, 1, 0, 0) }, uSunC: { value: V3() }, uMist: { value: 0 },
  uBr: { value: Array.from({ length: 56 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uOff: { value: Array.from({ length: 10 }, () => new THREE.Vector4()) }, uOffN: { value: 0 },
  // main direction of the baked light, light in the air, and the bodies that cast a shadow
  uDir: { value: null }, uVol: { value: null }, uVolY: { value: new THREE.Vector2(.4, .9) }, uCap: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uCapN: { value: 0 }, uAir: { value: 0 }
};
const COMMON = `
uniform float uTime,uFlip,uFlash,uAir; uniform vec3 uCam; uniform vec4 uDL[${NDL}]; uniform vec3 uDC[${NDL}]; uniform int uNL; uniform vec3 uSky[5],uSunC; uniform vec4 uSun; uniform float uMist; uniform vec4 uBr[56];
// how broken a thing is, 0 whole to 1 gone. i is its number plus one, 0 for things that cannot break
float brk(float i){ int k=int(i+.5)-1; return k<0?0.:uBr[k/4][k%4]; }
float h21(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
vec3 dyn(vec3 p, vec3 n){ vec3 s=vec3(0.); for(int i=0;i<${NDL};i++){ if(i>=uNL) break; vec3 d=uDL[i].xyz-p; float q=dot(d,d),r=uDL[i].w; float a=max(0.,1.-q/(r*r)); s+=uDC[i]*a*a*max(0.,dot(n,d)/sqrt(q+.02))/(1.+q*.35); } return s; }
vec3 skyCol(vec3 d){ float y=max(d.y,0.); vec3 c=mix(uSky[0],uSky[1],pow(y,.45)); float a=atan(d.x,d.z); c+=uSky[2]*pow(1.-y,6.)*(.5+.5*sin(a*2.+1.)); c+=uSky[3]*pow(1.-y,7.)*(.5+.5*sin(a*3.+4.));
 vec2 q=d.xz/(d.y+.28)*1.3+uTime*.006; float cl=vn(q*1.4)*.6+vn(q*3.1)*.3+vn(q*7.)*.1; c+=uSky[4]*smoothstep(.42,.85,cl)*smoothstep(0.,.25,d.y); if(uSun.w>.5){ float s=max(0.,dot(d,uSun.xyz)); c+=uSunC*(pow(s,900.)*9.*(2.-uSun.w)+pow(s,60.)*.35+pow(s,7.)*.12); }
 if(uMist>.5&&d.y<0.){ vec2 p=(uCam.xz+d.xz/max(-d.y,.03)*(uCam.y+22.))*.022+uTime*.004; float m=vn(p)*.55+vn(p*2.3+4.)*.3+vn(p*5.1)*.15,k=smoothstep(.0,.16,-d.y); vec3 lit=uSky[0]*1.5+uSky[2]*.5+uSunC*.10*(.6+.4*dot(normalize(d.xz+1e-4),normalize(uSun.xz+1e-4))),dk=uSky[0]*.42+uSky[1]*1.6; c=mix(c,mix(dk,lit,smoothstep(.28,.74,m)),k*.9); }
 return c*(1.+uFlash*5.); }
// the sky near the horizon without clouds, cheap enough to run for every fogged pixel
vec3 fogCol(vec3 d){ vec3 c=mix(uSky[0],uSky[1],pow(d.y,.45)); vec2 q=d.xz/sqrt(max(dot(d.xz,d.xz),1e-4)); float s2=2.*q.x*q.y,c2=q.y*q.y-q.x*q.x,s3=q.x*(3.-4.*q.x*q.x),c3=q.y*(4.*q.y*q.y-3.); float h=1.-d.y,h2=h*h,h6=h2*h2*h2; c+=uSky[2]*h6*(.5+.5*(s2*.5403+c2*.8415)); c+=uSky[3]*h6*h*(.5-.5*(s3*.6536+c3*.7568)); if(uSun.w>.5) c+=uSunC*.12*pow(max(0.,dot(d,uSun.xyz)),7.); return c*(1.+uFlash*5.); }
vec3 fogIt(vec3 c, vec3 w){ vec3 d=w-uCam; float l=length(d); d/=max(l,.001); float f=1.-exp(-l*(uMist>.5?.0038:.0060)*(1.-.35*uAir)-max(0.,l-60.)*.005); f*=1.-smoothstep(10.,60.,w.y)*.35; if(uMist>.5) f=mix(f,1.,smoothstep(-3.,-24.,w.y)); return mix(c,fogCol(vec3(d.x,abs(d.y)*.25,d.z))*1.15,f); }
`;
GFX.mat = {};
const mk = (name, vs, fs, o = {}, extra = {}) => GFX.mat[name] = new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, extra), vertexShader: COMMON + vs, fragmentShader: COMMON + fs, ...o });
GFX.mk = mk; GFX.COMMON = COMMON; GFX.broken = new Float32Array(224); GFX.setBroken = (i, v) => { if (GFX.broken[i] !== v) { GFX.broken[i] = v; U.uBr.value[i >> 2].setComponent(i & 3, v); } }; GFX.lit = l => l.brk >= 0 ? 1 - GFX.broken[l.brk] : 1;

// ---------- city surfaces
const CITYV = `attribute vec3 aT; attribute vec3 aM; attribute vec2 aU,aL; varying vec3 vW,vN,vT; varying vec2 vU,vL; flat varying vec3 vM; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=vec3(w.x,w.y*uFlip,w.z); vN=normal; vT=aT; vU=aU; vL=aL; vM=aM; gl_Position=projectionMatrix*viewMatrix*w; if(uFlip<0.&&aM.x>3.5&&aM.x<4.5) gl_Position=vec4(2.,2.,2.,1.); }`; // the ground is left out of its own reflection here; a discard would cost phones their hidden-surface removal
mk('depth', 'invariant gl_Position;' + CITYV, 'void main(){ gl_FragColor=vec4(0.); }', { colorWrite: false });
mk('city', 'invariant gl_Position;' + CITYV,
`precision highp sampler2DArray; varying vec3 vW,vN,vT; varying vec2 vU,vL; flat varying vec3 vM; uniform sampler2D uLight,uDir,uRoad,uRoof,uRefl,uSheet; uniform sampler2DArray uTexA,uTexB; uniform samplerCube uEnv; uniform float uScale[11],uReflOn,uEnvOn; uniform vec2 uRes; uniform vec4 uZone,uOff[10]; uniform int uOffN,uCapN; uniform vec4 uCap[8]; uniform vec3 uZoneC; uniform vec2 uZoneY;
// soft shadow of everyone nearby, thrown away from where the light mostly comes from: two balls per body, softer with distance
float bodies(vec3 p, vec3 d){ float s=1.; for(int i=0;i<8;i++){ if(i>=uCapN) break; vec3 c=uCap[i].xyz-p; if(dot(c,c)>36.) continue; for(int k=0;k<2;k++){ vec3 b=c+vec3(0.,k==0?.45:1.2,0.); float t=dot(b,d); if(t<=0.) continue; float w=.07+t*.16; s*=1.-uCap[i].w*smoothstep(.34+w,.34-w,length(b-d*t))/(1.+t*.22); } } return s; }
void main(){ int m=int(vM.x+.5); vec3 n=normalize(vN); vec3 v=uCam-vW; if(uFlip<0.) v.y=-uCam.y-vW.y; float dist=length(v); v/=dist; vec2 uv=vU/uScale[m]; bool gnd=m==4&&n.y>.5;
#ifdef MIRROR
 { // what the wet road shows: colour, baked light, lamps and lit windows, nothing finer
  vec4 A=texture(uTexA,vec3(uv,float(m))); vec3 L=vec3(.040,.042,.050); if(vM.z<.5){ L=texture2D(uLight,vL).rgb; L=L*L*6.; } vec3 e=vec3(0.);
  if(A.a>.03){ vec2 wc=m==2?vec2(6.,4.):m==3?vec2(4.,5.):vec2(3.,3.); vec2 id=floor(uv*wc); float h=h21(id+vM.y*17.3); float on=step(h21(vec2(id.y,vM.y*3.1))<.18?.35:.80,h); vec3 wcM=h21(id*1.7+vM.y)<.60?vec3(1.,.68,.38):(h21(id*2.3)<.5?vec3(.66,.82,1.):vec3(.96,.88,.74)); e=wcM*on*.7*A.a*(.35+.75*h21(id+3.))*.95; }
  gl_FragColor=vec4(fogIt(A.rgb*2.*vT*.9*(L*.62+dyn(vW,n))+e,vW),1.); return; }
#else
 vec4 A=texture(uTexA,vec3(uv,float(m))),B=texture(uTexB,vec3(uv,float(m))); vec3 alb=A.rgb*2.*vT; float rough=B.z; vec4 gr=texture2D(uSheet,vU*vec2(.43,.37)+.3); alb*=1.10-gr.g*.70-gr.r*.10; rough=clamp(rough+(gr.g-.3)*.4-gr.r*.12,.04,1.); vec3 T=abs(n.y)>.5?vec3(1,0,0):normalize(cross(vec3(0,1,0),n)); vec3 Bt=abs(n.y)>.5?vec3(0,0,-1):vec3(0,1,0); vec2 nm=(B.xy-.5)*2.; vec3 nn=normalize(n+(T*nm.x+Bt*nm.y)*.75);
 vec3 L=vec3(0.),Lf=vec3(0.),ld=n; float dk=0.; if(vM.z<.5){ L=texture2D(uLight,vL).rgb; L=L*L*6.; if(vW.y<5.2) for(int k=0;k<10;k++){ if(k>=uOffN) break; vec3 q=vW-uOff[k].xyz; L*=1.-.8*uOff[k].w*smoothstep(8.,1.,length(q.xz)); } if(uMist>.5) L/=1.+.20*max(L.r,max(L.g,L.b));
  vec3 D=texture2D(uDir,vL).rgb*2.-1.; dk=min(1.,length(D)); ld=D/max(dk,.01); L*=mix(1.,bodies(vW,ld),min(1.,dk*1.15)); Lf=L; L*=clamp((.30+dot(nn,D))/(.30+max(0.,dot(n,D))),.25,1.9); } else L=vec3(.040,.042,.050);
 vec3 c; vec3 emi=vec3(0.);
 if(A.a>.03){ vec2 wc=m==2?vec2(6.,4.):m==3?vec2(4.,5.):vec2(3.,3.); vec2 id=floor(uv*wc); float h=h21(id+vM.y*17.3); float fl=h21(vec2(id.y,vM.y*3.1)); float on=step(fl<.18?.35:.80,h); vec3 wcM=h21(id*1.7+vM.y)<.60?vec3(1.,.68,.38):(h21(id*2.3)<.5?vec3(.66,.82,1.):vec3(.96,.88,.74)); vec2 q=fract(uv*wc);
  if(vM.z>.5||uFlip<0.||dist>48.) emi=wcM*on*(.35+.65*vn(q*vec2(3.,7.)+id*9.))*A.a*(.35+.75*h21(id+3.))*.95;
  else { // look into a room: walk the view ray to the back wall, side wall, floor or ceiling
   vec2 sz=uScale[m]/wc; vec3 rd=vec3(-dot(v,T)/sz.x,-dot(v,Bt)/sz.y,max(.02,dot(v,n))/(2.2+1.6*h21(id+7.))); vec2 tt=(step(vec2(0.),rd.xy)-q)/(max(abs(rd.xy),vec2(1e-3))*(step(vec2(0.),rd.xy)*2.-1.)); float tz=1./rd.z,t=min(min(tt.x,tt.y),tz); vec3 hp=vec3(q,0.)+rd*t; float k=h21(id+vec2(vM.y,5.)); if(vW.y<3.4&&uMist<.5) k=.3+.4*k; vec3 rm;
   if(t==tz){ float f=smoothstep(.02,.0,abs(hp.x-.3-.4*k)-.14)*smoothstep(.02,0.,abs(hp.y-.62)-.10); rm=vec3(.62)*(.65+.5*hp.y); rm*=1.-f*.75; rm*=.35+.95*hp.y*hp.y; if(vW.y<3.4||k>.45){ vec2 g=vec2(hp.x*(15.+6.*k),hp.y*5.5),gi=floor(g),gf=fract(g); float r1=h21(gi+k*31.),r2=h21(gi*1.7+k*13.); // shelves with goods or files
     float it=step(gf.y,.30+.55*r1)*step(.07,gf.x)*step(.12,r2); vec3 go=mix(vec3(.30,.26,.21),vec3(.07)+.24*r1*vec3(1.,.9,.8)+.10*vec3(h21(gi+3.),h21(gi+5.),h21(gi+9.)),.8); float on2=step(hp.y,.80)*step(.10,abs(fract(hp.x*3.+k)-.5)*-1.+.60); rm=mix(rm,mix(vec3(.055,.05,.045),go*(.45+.8*hp.y),it)*(1.-.75*step(.92,gf.y)),on2); }
    else { float sh=smoothstep(.015,-.015,hp.y-.24-.22*vn(vec2(hp.x*4.+k*9.,k*7.))); rm=mix(rm,vec3(.07,.065,.06),sh*.92); } }
   else if(t==tt.y) rm=rd.y>0.?vec3(.55)+6.*smoothstep(.10,.06,abs(hp.x-.5))*step(abs(hp.z-.5),.32):vec3(.16)*(.6+hp.z); else rm=vec3(.42)*(.5+.5*hp.y)*(1.-.35*hp.z);
   float bl=k>.72?step(.35,fract(q.y*13.))*.8+.1:0.; if(k<.28) bl=smoothstep(.02,-.02,abs(q.x-.5)-.14-.2*k)*-.9+.9; rm=mix(rm,vec3(.42)*(.7+.3*sin(q.x*40.)*step(k,.28)),bl); // blinds or curtains
   if(vW.y<3.4&&uMist<.5) on=max(on,step(.45,h21(vec2(floor(id.x*.5),vM.y+2.)))*.8); emi=wcM*rm*A.a*(on*(.42+.62*h21(id+3.))+.022); if(vW.y<3.4) emi*=.62; } }
 float wet=0.; vec3 spec=vec3(0.); vec3 R;
 if(gnd){
  vec2 g=vW.xz; vec4 rd=texture2D(uRoad,(g+vec2(46.,38.))/vec2(92.,76.)); alb=mix(alb,rd.rgb*(.6+A.r*.6),rd.a*.8);
  float roof=texture2D(uRoof,(g+vec2(46.,38.))/vec2(92.,76.)).r*31.9; float open=1.-smoothstep(.6,2.2,roof);
  float pd=vn(g*.23+3.)*.6+vn(g*.71)*.3+vn(g*2.3)*.1; float puddle=smoothstep(.50,.60,pd)*mix(.25,1.,open); wet=mix(.45,1.,open);
  vec2 rp=vec2(0.); if(uMist<.5&&open>.1&&dist<26.) for(int k=0;k<2;k++){ vec2 p=g*(2.7+float(k)*1.3)+float(k)*7.3; vec2 id=floor(p); vec2 f=fract(p)-.5; float h=h21(id); float t=fract(uTime*(.9+h*.5)+h*7.); vec2 o=(vec2(h21(id+1.),h21(id+2.))-.5)*.5; vec2 dd=f-o; float r=length(dd); rp+=dd/max(r,.01)*sin((r-t*.45)*46.)*smoothstep(.07,.0,abs(r-t*.45))*(1.-t); }
  rp*=smoothstep(26.,8.,dist)*open; alb*=mix(1.,.55,wet); vec3 rn=normalize(vec3(nm.x*mix(.30,.02,puddle),1.,-nm.y*mix(.30,.02,puddle))+vec3(rp.x,0.,rp.y)*(.10+.16*puddle));
  float fr=.035+.965*pow(1.-max(0.,dot(v,rn)),5.); vec2 su=gl_FragCoord.xy/uRes; su+=rn.xz*vec2(.32,.55)/(1.+dist*.05); su.y-=0.; float lod=mix(4.6,.4,puddle)+nm.x*0.;
  vec2 st=vec2(0.,mix(.045,.006,puddle)); lod=max(.4,lod-1.); vec3 rf=uReflOn>.5?textureLod(uRefl,su,lod).rgb*.4+(textureLod(uRefl,su+st,lod).rgb+textureLod(uRefl,su-st,lod).rgb)*.3:skyCol(reflect(-v,rn)); spec=rf*(fr*1.0+mix(.10,.30,puddle))*wet; nn=normalize(mix(nn,rn,.7));
 } else { float fall=n.y>.5?0.:smoothstep(.45,.75,vn(vec2(vU.x*5.,vU.y*.35+uTime*.05))*.6+gr.g*.6)*(1.-A.a); float up=n.y>.5?.55:0.; if(fall+up>0.&&vM.x!=7.){ vec2 rc=(vW.xz+n.xz*.6+vec2(46.,38.))/vec2(92.,76.); float out1=smoothstep(.4,-.6,texture2D(uRoof,rc).r*31.9-vW.y); fall=(fall+up)*out1; rough=mix(rough,.10,fall*.75); alb*=1.-fall*.35; } R=reflect(-v,nn); float gl=1.-rough; float fr=.04+.96*pow(1.-max(0.,dot(v,nn)),5.); float occ=clamp(dot(L,vec3(.33))*2.2+.12,0.,1.3); if(uEnvOn>.5&&uFlip>0.) spec=textureLod(uEnv,R,rough*6.5).rgb*(fr*.55+.10*gl)*gl*occ*1.5; if(A.a>.3) spec*=2.; }
 // sheen of the baked light itself: lamps glint on wet ground, steel and tiles
 { float gl=gnd?mix(.45,.93,wet*.6+.4*(1.-rough)):1.-rough; vec3 h=normalize(ld+v); float nh=max(0.,dot(nn,h)); spec+=Lf*dk*dk*pow(nh,mix(6.,170.,gl*gl))*mix(.02,.55,gl*gl)*(gnd?wet:1.); }
 vec3 dl=dyn(vW,nn); c=alb*(L*.62+dl)+spec+emi;
 vec3 hv; if(uFlip>0.) for(int i=0;i<${NDL};i++){ if(i>=uNL) break; vec3 d=uDL[i].xyz-vW; float q=dot(d,d); if(q<uDL[i].w*uDL[i].w){ hv=normalize(normalize(d)+v); c+=uDC[i]*pow(max(0.,dot(nn,hv)),60.)*(gnd?.9:.35)*(1.-rough)/(1.+q*.2); } }
 // capture zone outline, projected on whatever stands in it
 if(uZone.z>0.&&n.y>.5&&vW.y>uZoneY.x&&vW.y<uZoneY.y){ vec2 q=abs(vW.xz-uZone.xy)-uZone.zw; float d=max(q.x,q.y); float e=smoothstep(.16,.03,abs(d+.1))+step(d,0.)*(.03+.08*smoothstep(.90,1.,sin((vW.x+vW.z)*2.2-uTime*2.5))); c+=uZoneC*e*.45; }
 gl_FragColor=vec4(fogIt(c,vW),1.);
#endif
 }`, { glslVersion: null }); { const M = GFX.mat.mirror = GFX.mat.city.clone(); M.uniforms = GFX.mat.city.uniforms; M.defines = { MIRROR: 1 }; }

// ---------- lit solids (cars, robots, guns). ambient cube from the baked probes
mk('solid', `attribute vec3 aCol; attribute float aGlow,aPart; varying vec3 vW,vN,vC; varying float vG; void main(){ float br=brk(aPart); vec3 p=position; if(br>0.){ vec3 j=vec3(h21(floor(p.xz*2.3)),h21(floor(p.zy*2.3)+3.),h21(floor(p.xy*2.3)+7.))-.5; p+=j*vec3(.26,.16,.26)*br; p.y-=.07*br; } vec4 w=modelMatrix*vec4(p,1.); vW=vec3(w.x,w.y*uFlip,w.z); vN=normalize(mat3(modelMatrix)*normal); vN.y*=uFlip; vC=mix(aCol,vec3(.012,.010,.009)+aCol*.05,br); vG=aGlow; if(br>.4){ vG=0.; if(aGlow>.5) vC=vec3(.01); } gl_Position=projectionMatrix*viewMatrix*w; }`,
`varying vec3 vW,vN,vC; varying float vG; uniform samplerCube uEnv; uniform float uEnvOn; void main(){ vec3 n=normalize(vN),v=normalize(uCam-vW); vec3 c=vC; if(vG<.5){ float fr=pow(1.-max(0.,dot(n,v)),4.); if(uEnvOn>.5) c+=textureLod(uEnv,reflect(-v,n),1.8).rgb*(.05+.5*fr); c+=dyn(vW,n)*vC*2.; } else c=vC*vG; gl_FragColor=vec4(fogIt(c,vW),1.); }`);
GFX.COMMON = COMMON;

// ---------- neon signs and light strips
// aS: cell, look (0 lit letters, 1 lit box, 2 painted board, 3 its metal sides), seed, width by height. aL: light that falls on it
mk('sign', `attribute vec3 aCol,aInk,aL; attribute vec2 aU; attribute vec4 aS,aR; attribute float aId; varying vec2 vU; flat varying vec4 vR; varying vec3 vC,vI,vL,vW; flat varying vec4 vS; varying float vB; void main(){ vB=brk(abs(aId)); vec3 p=position; if(aId<0.&&vB>.5) p=vec3(0.,-9.,0.); vec4 w=modelMatrix*vec4(p,1.); vW=vec3(w.x,w.y*uFlip,w.z); vU=aU; vC=aCol; vI=aInk; vL=aL; vS=aS; vR=aR; gl_Position=projectionMatrix*viewMatrix*w; }`,
`varying vec2 vU; varying vec3 vC,vI,vL,vW; flat varying vec4 vS,vR; varying float vB; uniform sampler2D uSign,uSheet; void main(){ int look=int(vS.y+.5); float s=vS.z; vec3 amb=vL+uSky[0]*.35,c;
 float dirt=texture2D(uSheet,vec2(vU.x*vS.w,vU.y)*.31+s*.37).g,run=vn(vec2(vU.x*vS.w*9.+s*7.,vU.y*1.3+s)); // stains and the marks of running water
 if(look==3) c=vec3(.10,.10,.105)*(.5+run)*amb+vC*.02;
 else { vec2 cu=vR.xy+vU*vR.zw; float d=texture2D(uSign,vec2((mod(vS.x,4.)+floor(vS.x/16.)*4.+cu.x)*.125,1.-(mod(floor(vS.x/4.),4.)+1.-cu.y)*.25)).r,w=clamp(fwidth(d)*.8,.004,.5),f=smoothstep(.5-w,.5+w,d); vec2 e2=min(vU,1.-vU)*vec2(max(vS.w,1.),max(1./vS.w,1.)); float rim=smoothstep(.055,.045,min(e2.x,e2.y));
  float part=floor(vS.w>1.?vU.x*vS.w*1.1:(1.-vU.y)/vS.w*1.1),dead=step(.93,h21(vec2(part,s+1.))); float fl=1.-.8*step(.97,h21(vec2(floor(uTime*15.),s)))*step(.62,h21(vec2(s,2.))); // a few letters are burnt out, a few signs flicker
  if(look==0){ float core=smoothstep(.5-w,.66+w,d),halo=pow(clamp(d*2.,0.,1.),2.2); f*=1.-dead*.93; halo*=1.-dead*.8; c=vec3(.030,.032,.036)*(.5+run)*amb+(vC*(f*1.15+halo*.20+rim*.05)+vec3(.75)*core*f*max(vC.r,max(vC.g,vC.b)))*fl; }
  else if(look==1){ float tube=.80+.20*sin((vS.w>1.?vU.y*3.:vU.x*3.)*6.283); vec3 pane=mix(vC,vI,f); c=pane*(.44*tube*(1.-.75*dead)*fl*(1.-.55*dirt-.30*run*smoothstep(.4,.9,run)))*(1.-rim)+vec3(.10)*rim*amb+pane*amb*.1; }
  else { float rust=smoothstep(.52,.74,run*.62+dirt*.55+.22*smoothstep(.25,.0,vU.y)); vec3 alb=mix(vC,vI,f*(1.-.55*smoothstep(.35,.7,dirt)))*(.62+.60*(1.-dirt)); alb=mix(alb,vec3(.17,.075,.032),rust*.85); alb=mix(alb,vec3(.10),rim); c=alb*amb*1.25+alb*vec3(1.,.80,.55)*.32*smoothstep(.0,1.3,vU.y)*step(.5,h21(vec2(s,8.))); } }
 if(vB>0.){ float sp=step(.93,h21(vec2(floor(uTime*13.),s+5.)))*step(.45,h21(floor(vU*vec2(5.,3.))+s)); float cr=smoothstep(.10,.0,abs(vn(vU*vec2(7.,5.)+s)-.5)); c*=mix(1.,.012+sp*.55,vB); c+=vec3(.02,.022,.03)*cr*vB; } gl_FragColor=vec4(fogIt(c,vW),1.); }`);
mk('glow', `attribute vec3 aCol; attribute float aPart; varying vec3 vC,vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=vec3(w.x,w.y*uFlip,w.z); vC=aCol*(1.-.985*brk(aPart)); gl_Position=projectionMatrix*viewMatrix*w; }`, `varying vec3 vC,vW; void main(){ gl_FragColor=vec4(fogIt(vC,vW),1.); }`);
mk('shaft', `attribute vec3 aCol; attribute float aK,aId; varying vec3 vC,vW,vN; varying float vK; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=vec3(w.x,w.y*uFlip,w.z); vC=aCol*(1.-brk(aId)); vN=normal; vK=aK; gl_Position=projectionMatrix*viewMatrix*w; }`, `varying vec3 vC,vW,vN; varying float vK; void main(){ vec3 v=normalize(uCam-vW); float f=abs(dot(normalize(vN),v)); float near=smoothstep(.5,4.,length(uCam-vW)); gl_FragColor=vec4((1.-.75*uAir)*vC*pow(f,1.6)*vK*vK*near*(.8+.2*vn(vW.xz*2.+uTime*.3)),1.); }`, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
mk('holo', `attribute vec3 aCol; varying vec3 vW,vN; void main(){ vec3 p=position; float g=step(.985,h21(vec2(floor(uTime*9.),floor(p.y*6.)))); p.x+=g*.12; vec4 w=modelMatrix*vec4(p,1.); vW=vec3(w.x,w.y*uFlip,w.z); vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`, `varying vec3 vW,vN; void main(){ vec3 v=normalize(uCam-vW); float f=pow(1.-abs(dot(normalize(vN),v)),1.5); float s=.55+.45*step(.45,fract(vW.y*16.-uTime*1.2)); vec3 c=mix(vec3(.05,.75,1.),vec3(1.,.2,.7),smoothstep(3.,6.2,vW.y+sin(uTime*.7)*.6)); gl_FragColor=vec4(c*(.10+f*1.0)*s,1.); }`, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
mk('sky', `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*vec3(position.x,position.y*uFlip,position.z),1.); gl_Position=p.xyww; }`, `varying vec3 vD; void main(){ gl_FragColor=vec4(skyCol(normalize(vD)),1.); }`, { side: THREE.DoubleSide, depthWrite: false });
mk('zone', `attribute vec2 aU; varying vec2 vU; varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vU=aU; gl_Position=projectionMatrix*viewMatrix*w; }`, `varying vec2 vU; varying vec3 vW; uniform vec3 uZoneC; void main(){ float h=vU.y; float a=pow(1.-h,3.2)*.20+smoothstep(.03,.0,h)*.8; a*=.75+.25*sin(vU.x*3.+uTime*2.); a+=smoothstep(.93,1.,sin(vU.x*6.283*.5))*pow(1.-h,1.5)*.25; a*=smoothstep(.4,2.6,length(uCam-vW)); gl_FragColor=vec4(uZoneC*a*.45,1.); }`, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

// ---------- marks left by shots: a dark scorch whose middle glows and cools
mk('mark', `attribute vec2 aU; attribute vec4 aC; varying vec2 vU; varying vec4 vC; varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=vec3(w.x,w.y*uFlip,w.z); vU=aU; vC=aC; gl_Position=projectionMatrix*viewMatrix*w; gl_Position.z-=.0006*gl_Position.w; }`, `varying vec2 vU; varying vec4 vC; varying vec3 vW; void main(){ float age=uTime-vC.w,r=length(vU); r+=(vn(vU*3.+vC.w*7.)-.5)*.5; float a=smoothstep(.95,.25,r)*.82*smoothstep(24.,16.,age); if(age<0.||age>24.) a=0.; vec3 c=vC.rgb*exp(-age*3.6)*pow(smoothstep(.5,.0,r),2.)*(.4+vn(vU*9.)*1.2)*2.*step(0.,age); gl_FragColor=vec4(vec3(.012,.012,.016)*a+c,a); }`, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
const makeMarks = (W, cap = 220) => {
  const g = new THREE.BufferGeometry(), p = new Float32Array(cap * 18), u = new Float32Array(cap * 12), c = new Float32Array(cap * 24).fill(-99); let n = 0; const Q = [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]; for (let i = 0; i < cap; i++) u.set(Q, i * 12);
  const P = new THREE.BufferAttribute(p, 3), C = new THREE.BufferAttribute(c, 4); g.setAttribute('position', P); g.setAttribute('aU', new THREE.BufferAttribute(u, 2)); g.setAttribute('aC', C); const m = new THREE.Mesh(g, GFX.mat.mark); m.frustumCulled = false; m.renderOrder = 6; W.add(m);
  GFX.decal = (x, y, z, nx, ny, nz, s, col) => { const a = Math.random() * 6.28, up = Math.abs(ny) > .7, t = V3(up ? 1 : -nz, 0, up ? 0 : nx).normalize(), N = V3(nx, ny, nz), b = N.clone().cross(t).normalize(); t.crossVectors(b, N); const ca = Math.cos(a) * s, sa = Math.sin(a) * s, k = n++ % cap; for (let i = 0; i < 6; i++) { const q = Q[i * 2], w = Q[i * 2 + 1], e = q * ca - w * sa, f = q * sa + w * ca; p.set([x + t.x * e + b.x * f + nx * .006, y + t.y * e + b.y * f + ny * .006, z + t.z * e + b.z * f + nz * .006], k * 18 + i * 3); c.set([...col, U.uTime.value], k * 24 + i * 4); } P.needsUpdate = C.needsUpdate = true; };
  GFX.decal.clear = () => { c.fill(-99); C.needsUpdate = true; };
};
// ---------- small signs of life: steam from street vents, traffic between the towers, patrol drones
GFX.life = t => {
  const S = GFX.sp, h = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
  MAP.vents.forEach((v, k) => { for (let i = 0; i < 6; i++) { const f = (t * .23 + i / 6 + h(k)) % 1, n = Math.floor(t * .23 + i / 6 + h(k)) * 7 + i + k * 31; S.add(v[0] + (h(n) - .5) * .4 + f * f * 1.1, v[1] + .15 + f * 2.7, v[2] + (h(n + 3) - .5) * .4 + f * .4, .28 + f * 1.0, GFX.steam?.[k] || [.12, .13, .14], (1 - f) * Math.min(1, f * 7) * .62, .22, 1, h(n) * 6); } });
  for (let n = 0; n < 26; n++) { const lane = n % 4, f = ((t * (.018 + lane * .004) + n * .137) % 1) * 2 - 1, d = lane & 1 ? -1 : 1, y = 27 + lane * 6 + h(n) * 2, X = lane < 2 ? f * 90 * d : (lane === 2 ? -44 : 46), Z = lane < 2 ? (lane ? 44 : -46) : f * 90 * d, L = 4.5 * d, c = n % 3 ? [1, .16, .12] : [.8, .9, 1]; S.add(X, y, Z, .8, c, 1.1); S.beam(lane < 2 ? X - L : X, y, lane < 2 ? Z : Z - L, X, y, Z, .16, c, 1.2, 1); }
  for (let k = 0; k < 3; k++) { const a = t * (.10 + k * .03) * (k & 1 ? -1 : 1) + k * 2.1, x = Math.sin(a) * (17 + k * 5), z = Math.cos(a * 1.3) * (12 + k * 3), y = 11.5 + k * 1.6 + Math.sin(t * .8 + k) * .5, D = GFX.drones[k]; D.position.set(x, y, z); D.rotation.set(0, a * 1.2 + 1.5, Math.sin(t + k) * .12); const on = (t * 1.1 + k * .3) % 1 < .12; if (on) S.add(x, y - .22, z, .9, [1, .15, .12], 2); S.beam(x, y - .15, z, x + Math.sin(t * .5 + k) * 2.5, y - 5.5, z + Math.cos(t * .4 + k) * 2.5, .55, [.35, .6, 1], .10); S.add(x, y - .1, z, .5, [.5, .8, 1], .9); }
};
const droneGeo = () => { const b = new Build(), D = [.05, .055, .07]; b.box(0, 0, 0, .7, .22, .9, D, 0, .2); b.box(0, -.13, -.32, .22, .1, .2, [.6, .9, 1.4], 1); for (const x of [-1, 1]) for (const z of [-1, 1]) { b.box(x * .5, .03, z * .45, .5, .05, .08, D); b.cyl(x * .78, .04, z * .5, .30, .30, .05, 10, [.09, .1, .12]); } return b.geo(); };

// ---------- geometry builder: flat shaded primitives with colour, glow and body part
class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.g = []; this.a = []; this.m = new THREE.Matrix4(); this.st = []; this.part = 0; }
  push(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { this.st.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V3(s, s, s))); return this; }
  pop() { this.m = this.st.pop(); return this; }
  tri(a, b, c, col, glow = 0, N) { const A = V3(...a).applyMatrix4(this.m), B = V3(...b).applyMatrix4(this.m), C = V3(...c).applyMatrix4(this.m), n = B.clone().sub(A).cross(C.clone().sub(A)).normalize(); [A, B, C].forEach((q, i) => { const w = N ? V3(...N[i]).transformDirection(this.m) : n; this.p.push(q.x, q.y, q.z); this.n.push(w.x, w.y, w.z); this.c.push(...col); this.g.push(glow); this.a.push(this.part); }); return this; }
  quad(a, b, c, d, col, glow = 0, N) { return this.tri(a, b, c, col, glow, N && [N[0], N[1], N[2]]).tri(a, c, d, col, glow, N && [N[0], N[2], N[3]]); }
  // box centred at x,y,z with bevelled long edges; tx, tz taper the top
  box(x, y, z, w, h, d, col, glow = 0, bev = 0, tx = 1, tz = 1) {
    const X = w / 2, Y = h / 2, Z = d / 2, b = Math.min(bev, X * .6, Z * .6), ring = (yy, kx, kz) => { const q = [[X, -Z + b], [X, Z - b], [X - b, Z], [-X + b, Z], [-X, Z - b], [-X, -Z + b], [-X + b, -Z], [X - b, -Z]].map(([a, c]) => [x + a * kx, y + yy, z + c * kz]); return b ? q : [q[1], q[4], q[5], q[0]]; };
    const L = ring(-Y, 1, 1), T = ring(Y, tx, tz), n = L.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.quad(L[j], L[i], T[i], T[j], col, glow); } for (let i = 1; i < n - 1; i++) { this.tri(T[0], T[i + 1], T[i], col, glow); this.tri(L[0], L[i], L[i + 1], col, glow); } return this;
  }
  // tube along local z from z0 to z1
  tube(x, y, z0, z1, r0, r1, n, col, glow = 0) { if (z0 > z1) { [z0, z1] = [z1, z0]; [r0, r1] = [r1, r0]; } for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, c = Math.cos(a), s = Math.sin(a), e = Math.cos(b), f = Math.sin(b), N = [[c, s, 0], [e, f, 0], [e, f, 0], [c, s, 0]]; this.quad([x + c * r0, y + s * r0, z0], [x + e * r0, y + f * r0, z0], [x + e * r1, y + f * r1, z1], [x + c * r1, y + s * r1, z1], col, glow, z1 > z0 ? N : N); if (z1 > z0) { this.tri([x, y, z0], [x + e * r0, y + f * r0, z0], [x + c * r0, y + s * r0, z0], col, glow); this.tri([x, y, z1], [x + c * r1, y + s * r1, z1], [x + e * r1, y + f * r1, z1], col, glow); } } return this; }
  cyl(x, y0, y1, z, r0, r1, n, col, glow = 0) { this.push(x, 0, z, -Math.PI / 2); this.tube(0, 0, y0, y1, r0, r1, n, col, glow); return this.pop(); }
  ball(x, y, z, r, col, glow = 0, n = 10, sy = 1) { const P = (i, j) => { const a = i / n * 6.2832, b = j / (n / 2) * Math.PI; return [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]; }, T = q => [x + q[0] * r, y + q[1] * r * sy, z + q[2] * r]; for (let j = 0; j < n / 2; j++) for (let i = 0; i < n; i++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); if (j) this.tri(T(a), T(b), T(c), col, glow, [a, b, c]); if (j < n / 2 - 1) this.tri(T(a), T(c), T(d), col, glow, [a, c, d]); } return this; }
  geo() { const g = new THREE.BufferGeometry(), F = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); F('position', this.p, 3); F('normal', this.n, 3); F('aCol', this.c, 3); F('aGlow', this.g, 1); F('aPart', this.a, 1); return g; }
}
GFX.Build = Build; const WH = [1, 1, 1];

// weapons, hands and robots live in models.js

// ---------- baked probes: six-sided ambient light anywhere in the map
let PR = null; const PX = 37, PZ = 29, PY0 = [1, 2.9, 5.4, 8];
GFX.probe = (x, y, z, out) => { if (!PR) return; const PY = MAP.probeY || PY0, fx = Math.max(0, Math.min(PX - 1.001, (x + 36) / 2)), fz = Math.max(0, Math.min(PZ - 1.001, (z + 28) / 2)); let l = 0; while (l < 2 && y > PY[l + 1]) l++; const ty = Math.max(0, Math.min(1, (y - PY[l]) / (PY[l + 1] - PY[l]))), i = fx | 0, k = fz | 0, a = fx - i, b = fz - k; for (let s = 0; s < 6; s++) { let r = 0, g = 0, u = 0; for (let q = 0; q < 8; q++) { const w = (q & 1 ? a : 1 - a) * (q & 2 ? b : 1 - b) * (q & 4 ? ty : 1 - ty); if (!w) continue; const o = (((l + (q >> 2)) * PZ + k + (q >> 1 & 1)) * PX + i + (q & 1)) * 18 + s * 3; r += PR[o] * w; g += PR[o + 1] * w; u += PR[o + 2] * w; } out[s].set(r, g, u); } };

// ---------- billboards
class Sprites {
  constructor(scene, cap) {
    this.cap = cap; this.n = 0; const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const mkA = k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; }; g.setAttribute('iP', this.p = mkA(4)); g.setAttribute('iC', this.c = mkA(4)); g.setAttribute('iD', this.d = mkA(4));
    const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: COMMON + `attribute vec4 iP,iC,iD; varying vec2 vU; varying vec4 vC; varying float vK,vF,vS; void main(){ vU=position.xy; vC=iC; vK=iD.w; vS=iD.z; vec3 p=iP.xyz; p.y*=uFlip; vec4 m; float L=length(iD.xyz);
 if(vK>19.5){ vec3 dir=iD.xyz; dir.y*=uFlip; vec3 a=p+dir*(position.y*.5+.5); vec3 e=(uFlip<0.?vec3(uCam.x,uCam.y,uCam.z):uCam)-a; vec3 sd=normalize(cross(dir,e)); m=viewMatrix*vec4(a+sd*position.x*iP.w,1.); }
 else { m=viewMatrix*vec4(p,1.); float a=iD.x; vec2 q=position.xy; q=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a)); m.xy+=q*iP.w; m.z+=iD.y; }
 vF=exp(-length(m.xyz)*.010); gl_Position=projectionMatrix*m; }`,
      fragmentShader: `varying vec2 vU; varying vec4 vC; varying float vK,vF,vS; uniform sampler2D uSheet; uniform float uTime; float cl(vec2 u){ return min(1.,texture2D(uSheet,u).g*4.4); } void main(){ float r=length(vU),a,al=1.; vec3 c=vC.rgb;
 if(vK>19.5){ float s=1.-abs(vU.x); a=s*s*.5+smoothstep(.75,1.,s)*1.4; a*=vK>20.5?smoothstep(-1.,.6,vU.y)*smoothstep(1.,.92,vU.y):1.; }
 else { if(r>1.) discard;
  if(vK<.5){ a=1.-r; a=a*a*a+.3*smoothstep(.22,.0,r); }
  else if(vK<1.5){ // smoke: a cloud that wears away as it thins out, lighter on top
   float q=cl(vU*.17+vS)*.62+cl(vU*.41+vS*1.7)*.38; a=smoothstep(1.,.25,r+(.42-q)*.9); a*=smoothstep(.0,.35,q-(.30-vC.a*.6))*.95; c*=.65+.55*vU.y*.5+q*.9; }
  else if(vK<2.5) a=smoothstep(.12,.02,abs(r-.86));
  else if(vK<3.5){ vec2 q=abs(vU); a=max(0.,1.-r)*(.02/(q.x*q.y+.02)); a*=a; a+=smoothstep(.25,.0,r); }
  else if(vK<4.5) a=pow(1.-r,1.4);
  else if(vK<5.5){ // fire: white in the middle, colour outside, dark tips; vC.a is what is left of its life
   float q=cl(vU*.085+vS-vec2(0.,uTime*.05))*.68+cl(vU*.21+vS*1.3)*.32; float T=min(1.,vC.a),f=1.-r*.85+(q-.42)*1.7-(1.-T)*1.3; f*=smoothstep(1.,.8,r); a=smoothstep(.06,.55,f); float hot=smoothstep(.62,1.35,f)*T*T,m=max(c.r,max(c.g,c.b)); c=mix(c*c/m*.16,c,smoothstep(.12,.85,f)); c=mix(c,m*vec3(1.2,1.1,.95),hot)*(.5+1.3*hot)*(.35+.65*T); gl_FragColor=vec4(c*a*vF,a*.92*vF); return; }
  else if(vK<6.5) { a=smoothstep(.80,.95,r)*smoothstep(1.,.95,r); a*=smoothstep(.36,.62,cl(vU*.23+vS))*(.55+.45*vU.y); a+=.02*r*smoothstep(1.,.9,r); } // pressure wave
  else { // muzzle flash: a few uneven tongues around a white core
   float t=atan(vU.y,vU.x),n=3.+floor(fract(vS*7.)*3.); float p=pow(abs(cos(t*n*.5+vS*20.)),7.)*(.55+.45*sin(t*2.+vS*40.)); a=smoothstep(1.,.0,r/(.24+.76*p)); a=a*a*1.5+smoothstep(.34,.0,r)*1.6; c=mix(c,vec3(max(c.r,max(c.g,c.b))),smoothstep(.9,1.8,a)); } }
 a*=vF; gl_FragColor=vec4(c*a,min(1.,a*vC.a)); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  // kinds: 0 glow 1 smoke 2 ring 3 star 4 soft 5 fire 6 pressure wave 7 muzzle flash. solid 0 adds light, 1 covers. seed varies clouds and flames
  add(x, y, z, s, c, k = 1, solid = 0, kind = 0, rot = 0, push = 0, seed = rot * 3.7 % 1) { if (this.n >= this.cap) return; const a = this.n++ * 4; this.p.array.set([x, y, z, s], a); this.c.array.set([c[0] * k, c[1] * k, c[2] * k, solid], a); this.d.array.set([rot, push, seed, kind], a); }
  // beam from a to b. head 1 fades toward the start
  beam(x, y, z, X, Y, Z, w, c, k = 1, head = 0) { if (this.n >= this.cap) return; const a = this.n++ * 4; this.p.array.set([x, y, z, w], a); this.c.array.set([c[0] * k, c[1] * k, c[2] * k, 0], a); this.d.array.set([X - x, Y - y, Z - z, head ? 21 : 20], a); }
  end() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const a of [this.p, this.c, this.d]) { a.clearUpdateRanges?.(); a.addUpdateRange?.(0, this.n * 4); a.needsUpdate = true; } }
}

// ---------- the city
const cityGeo = keep => {
  const p = [], n = [], t = [], m = [], u = [], l = [], { faces, AW, AH } = FACES; faces.forEach((f, i) => { if (!keep(f)) return;
    const seed = Math.round(Math.abs(f.n[0]) > .5 ? f.o[0] * 3 + f.o[2] * .1 : f.o[2] * 3 + f.o[0] * .1), fl = Math.abs(f.n[1]) > .5, vs = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]; const list = f.tri ? (f.up ? [[0, 0], [1, 0], [1, 1]] : [[0, 0], [1, 0], [0, 1]]) : vs; const flip = f.tri && ((f.u[0] ? f.n[2] < 0 : f.n[0] > 0));
    const ud = f.u.map(q => q / f.U); for (const [s, r] of flip ? [list[0], list[2], list[1]] : list) { const q = [0, 1, 2].map(k => f.o[k] + f.u[k] * s + f.v[k] * r); p.push(...q); n.push(...f.n); const hz = f.mat === MAP.MAT.hazard; t.push(...(hz ? [.40, .40, .43] : f.tint)); m.push(hz ? MAP.MAT.concrete : f.mat, seed, f.far); /* columns: concrete, their warning bands are models */ if (fl) u.push(q[0], -q[2]); else u.push(ud[0] * q[0] + ud[2] * q[2], q[1]); l.push((f.ax + .5 + s * (f.w - 1)) / AW, (f.ay + .5 + r * (f.h - 1)) / AH); }
  });
  const g = new THREE.BufferGeometry(); for (const [k, a, c] of [['position', p, 3], ['normal', n, 3], ['aT', t, 3], ['aM', m, 3], ['aU', u, 2], ['aL', l, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, c)); return g;
};
// signs stand a little off their wall, as boxes. both: readable from behind too
const signGeo = GFX.signGeo = (list = MAP.signs, gone = 1) => { const A = { position: [], aCol: [], aInk: [], aL: [], aU: [], aS: [], aR: [], aId: [] }, six = Array.from({ length: 6 }, () => V3()); list.forEach((q, i) => {
  const r = { s: [1, 0, 0, 1], n: [-1, 0, 0, -1], e: [0, -1, 1, 0], w: [0, 1, -1, 0] }[q.face], X = q.w / 2, Y = q.h / 2, t = q.deep ?? (gone < 0 ? .03 : q.y > 5 ? .24 : .09), look = q.look || 0, id = ((q.brk ?? -1) + 1) * gone, ink = q.ink || [.02, .02, .02]; six.forEach(v => v.set(.05, .05, .055)); GFX.probe(q.x + r[2] * .8, q.y, q.z + r[3] * .8, six);
  const lit = (x, y, z) => { const o = V3().addScaledVector(six[x > 0 ? 0 : 1], Math.abs(x)).addScaledVector(six[y > 0 ? 2 : 3], Math.abs(y)).addScaledVector(six[z > 0 ? 4 : 5], Math.abs(z)); return [o.x, o.y, o.z]; }, P = (a, b, k) => [q.x + r[0] * a * X + r[2] * k, q.y + b * Y, q.z + r[1] * a * X + r[3] * k];
  const face = (p, uv, L, S) => { for (const j of [0, 1, 2, 0, 2, 3]) { A.position.push(...p[j]); A.aCol.push(...q.col); A.aInk.push(...ink); A.aL.push(...L); A.aU.push(...uv[j]); A.aS.push(...S); A.aR.push(...(q.rect || [0, 0, 1, 1])); A.aId.push(id); } }, U = [[0, 0], [1, 0], [1, 1], [0, 1]], k0 = q.both ? -t : 0;
  face([P(-1, -1, t), P(1, -1, t), P(1, 1, t), P(-1, 1, t)], U, lit(r[2], 0, r[3]), [q.cell, look, i, q.w / q.h]); if (q.both) face([P(1, -1, -t), P(-1, -1, -t), P(-1, 1, -t), P(1, 1, -t)], U, lit(-r[2], 0, -r[3]), [q.cell, look, i, q.w / q.h]);
  if (t > .05) { const S = [0, 3, i, 1], e = lit(r[0], 0, r[1]), w = lit(-r[0], 0, -r[1]); face([P(1, -1, t), P(1, -1, k0), P(1, 1, k0), P(1, 1, t)], U, e, S); face([P(-1, -1, k0), P(-1, -1, t), P(-1, 1, t), P(-1, 1, k0)], U, w, S); face([P(-1, 1, t), P(1, 1, t), P(1, 1, k0), P(-1, 1, k0)], U, lit(0, 1, 0), S); face([P(-1, -1, k0), P(1, -1, k0), P(1, -1, t), P(-1, -1, t)], U, lit(0, -1, 0), S); } });
  const g = new THREE.BufferGeometry(); for (const k in A) g.setAttribute(k, new THREE.Float32BufferAttribute(A[k], { aU: 2, aS: 4, aR: 4, aId: 1 }[k] || 3)); return g; };
// light panels, bridge strips and cables: plain glowing or dark shapes
const glowGeo = () => { const b = new Build(); for (const l of MAP.lamps) { b.part = l.brk + 1; b.box(l.x, l.y - .02 + (l.post ? .08 : .02), l.z, l.w, .05, l.d, l.col.map(c => c * (l.post ? 3.2 : 2.6))); if (l.post) b.box(l.x, l.y + .14, l.z, l.w + .12, .08, l.d + .12, [.03, .03, .04]); } b.part = 0;
  const S = (x0, y, z0, x1, z1, c, k = 2.2) => b.box((x0 + x1) / 2, y, (z0 + z1) / 2, Math.max(.05, Math.abs(x1 - x0)), .05, Math.max(.05, Math.abs(z1 - z0)), c.map(v => v * k)), G = [.2, 1, .45]; for (const q of MAP.strips) S(...q);
  for (const [x, z, X, Z, h] of MAP.cables) for (let k = 0; k < 2; k++) { let a = null; for (let i = 0; i <= 10; i++) { const t = i / 10, q = [x + (X - x) * t + k * .3, h + k * .4 - Math.sin(t * 3.1416) * 1.3, z + (Z - z) * t]; if (a) { const L = Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]); b.push((a[0] + q[0]) / 2, (a[1] + q[1]) / 2, (a[2] + q[2]) / 2, Math.asin((q[1] - a[1]) / L), Math.atan2(-(q[0] - a[0]), -(q[2] - a[2]))); b.box(0, 0, 0, .03, .03, L, [.012, .012, .018]); b.pop(); } a = q; } }
  return b.geo(); };
const shaftGeo = () => { const p = [], n = [], c = [], k = [], d = []; const cone = (x, y, z, r0, r1, h, col, s, id = 0) => { for (let i = 0; i < 20; i++) { const P = (j, r, yy) => [x + Math.cos(j / 20 * 6.2832) * r, yy, z + Math.sin(j / 20 * 6.2832) * r], N = j => [Math.cos(j / 20 * 6.2832), .2, Math.sin(j / 20 * 6.2832)], q = [[P(i, r0, y), N(i), 1], [P(i, r1, y - h), N(i), 0], [P(i + 1, r1, y - h), N(i + 1), 0], [P(i, r0, y), N(i), 1], [P(i + 1, r1, y - h), N(i + 1), 0], [P(i + 1, r0, y), N(i + 1), 1]]; for (const [a, b, e] of q) { p.push(...a); n.push(...b); c.push(...col.map(v => v * s)); k.push(e); d.push(id); } } }; for (const l of MAP.lamps) if (l.post) cone(l.x, l.y - .02, l.z, .6, 2.6, 4.9, l.col, .11, l.brk + 1); const g = new THREE.BufferGeometry(); for (const [a, b, m] of [['position', p, 3], ['normal', n, 3], ['aCol', c, 3], ['aK', k, 1], ['aId', d, 1]]) g.setAttribute(a, new THREE.Float32BufferAttribute(b, m)); return g; };
const holoGeo = () => { const b = new Build(); b.push(0, 0, 0, 0, 0, 0, 1); const O = []; for (let i = 0; i < 3; i++) { b.push(0, 4.5, 0, .5 + i * .9, i * 1.1, i * .4); for (let k = 0; k < 40; k++) { const a = k / 40 * 6.2832, c = (k + 1) / 40 * 6.2832, r = 1.75 - i * .28, w = .07; b.quad([Math.cos(a) * r, -w, Math.sin(a) * r], [Math.cos(c) * r, -w, Math.sin(c) * r], [Math.cos(c) * r, w, Math.sin(c) * r], [Math.cos(a) * r, w, Math.sin(a) * r], WH); } b.pop(); } b.ball(0, 4.5, 0, .85, WH, 0, 14); b.cyl(0, 2.6, 3.7, 0, .12, .7, 16, WH); b.pop(); return b.geo(); };

// ---------- rain: streaks that stop at roofs
const makeRain = (scene, n) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = Math.random(); g.setAttribute('iR', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ uniforms: Object.assign({ uAmt: { value: 1 } }, U), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: COMMON + `attribute vec4 iR; uniform sampler2D uRoof; varying float vA; varying vec2 vU; void main(){ vec3 B=vec3(26.,15.,26.); vec3 q=iR.xyz*B; q.y-=uTime*(17.+iR.w*6.); q.x+=q.y*.0; vec3 o=uCam-B*vec3(.5,.42,.5); vec3 w=mod(q-o,B)+o; float roof=texture2D(uRoof,(w.xz+vec2(46.,38.))/vec2(92.,76.)).r*31.9; float ok=step(roof-.1,w.y)*step(0.,w.y); vec3 e=uCam-w; float d=length(e); vec3 dir=vec3(.05,1.,.02); vec3 sd=normalize(cross(dir,e)); w+=dir*position.y*(.42+iR.w*.3)+sd*position.x*(.0035+d*.0006); vA=ok*smoothstep(.7,2.5,d)*smoothstep(13.,7.,d)*.17; vU=vec2(position.x,position.y); vec3 L=dyn(w,vec3(0.,1.,0.)); vA+=min(.5,dot(L,vec3(.1)))*ok*smoothstep(.7,2.,d); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, fragmentShader: `varying float vA; varying vec2 vU; void main(){ gl_FragColor=vec4(vec3(.62,.70,.95)*vA*(1.-abs(vU.x))*sin(vU.y*3.14),1.); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 9; scene.add(o); return o; };

// ---------- final image
class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc.add(this.q); const vs = `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`, M = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: f, depthTest: false, depthWrite: false });
    this.down = M({ t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } }, `varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float th; void main(){ vec3 c=(min(texture2D(t,v+px*vec2(-1,-1)).rgb,vec3(9.))+min(texture2D(t,v+px*vec2(1,-1)).rgb,vec3(9.))+min(texture2D(t,v+px*vec2(-1,1)).rgb,vec3(9.))+min(texture2D(t,v+px).rgb,vec3(9.)))*.25; if(th>0.){ float l=max(c.r,max(c.g,c.b)); c*=max(0.,l-th)/max(l,.001);} gl_FragColor=vec4(c,1.); }`);
    this.blur = M({ t: { value: null }, d: { value: new THREE.Vector2() } }, `varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,v).rgb*.227; c+=(texture2D(t,v+d*1.385).rgb+texture2D(t,v-d*1.385).rgb)*.316; c+=(texture2D(t,v+d*3.23).rgb+texture2D(t,v-d*3.23).rgb)*.0702; gl_FragColor=vec4(c,1.); }`);
    // light in the air: walk along the view, collect the baked light that mist and rain scatter towards us
    this.air = M({ dp: { value: null }, uVol: U.uVol, uVolY: U.uVolY, uCam: U.uCam, uTime: U.uTime, uOff: U.uOff, uOffN: U.uOffN, inv: { value: new THREE.Matrix4() }, den: { value: 1 } }, `varying vec2 v; precision highp sampler3D; uniform sampler2D dp; uniform sampler3D uVol; uniform vec2 uVolY; uniform vec3 uCam; uniform mat4 inv; uniform float den,uTime; uniform vec4 uOff[10]; uniform int uOffN;
void main(){ vec4 w=inv*vec4(v*2.-1.,texture2D(dp,v).r*2.-1.,1.); vec3 d=w.xyz/w.w-uCam; float l=length(d); d/=l; l=min(l,46.); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),T=1.; vec3 s=vec3(0.); float a=0.;
 for(int i=0;i<14;i++){ float b=(float(i)+1.)/14.; b=b*b*l; float t=mix(a,b,j),dt=b-a; a=b; vec3 p=uCam+d*t; vec3 q=vec3((p.x+37.5)/75.,(p.z+29.5)/59.,((p.y-uVolY.x)/uVolY.y+.5)/12.); if(q.z>1.05) { if(d.y>0.) break; continue; } vec3 e=smoothstep(vec3(0.),vec3(.02,.02,.0),q)*smoothstep(vec3(1.),vec3(.98,.98,.86),q); vec3 L=texture(uVol,vec3(q.xy,max(q.z,.042))).rgb; L=L*L*6.*e.x*e.y*e.z; for(int k=0;k<10;k++){ if(k>=uOffN) break; L*=1.-.85*smoothstep(7.,1.,length(p-uOff[k].xyz+vec3(0.,2.,0.))); }
  float n=.75+.5*sin(p.x*.55+uTime*.16+sin(p.z*.43)*1.7)*sin(p.z*.6-uTime*.11+p.y*.9); float k=den*n*(.35+exp(-max(0.,p.y-uVolY.x)*.32)); float o=exp(-k*dt); s+=T*L*(1.-o); T*=o; }
 gl_FragColor=vec4(s,T); }`);
    this.lay = M({ t: { value: null } }, `varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor=texture2D(t,v); }`); Object.assign(this.lay, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    this.soft = M({ t: { value: null }, d: { value: new THREE.Vector2() } }, `varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){ gl_FragColor=texture2D(t,v)*.30+(texture2D(t,v+d*1.4)+texture2D(t,v-d*1.4))*.27+(texture2D(t,v+d*3.2)+texture2D(t,v-d*3.2))*.08; }`);
    // the eye gets used to dark and bright places: one pixel that follows the average brightness
    this.eye = M({ t: { value: null }, was: { value: null }, k: { value: 1 } }, `uniform sampler2D t,was; uniform float k; void main(){ float s=0.; for(int y=0;y<6;y++) for(int x=0;x<8;x++) s+=log(dot(texture2D(t,(vec2(x,y)+.5)/vec2(8.,6.)).rgb,vec3(.3,.6,.1))+.004); float n=exp(s/48.),o=texture2D(was,vec2(.5)).r; gl_FragColor=vec4(k>.99||!(o>0.)?n:mix(o,n,k)); }`);
    const e = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }); this.e1 = e(); this.e2 = e(); this.fresh = 1;
    this.fin = M({ eye: { value: null },  t: { value: null }, b1: { value: null }, b2: { value: null }, hurt: { value: 0 }, low: { value: 0 }, dead: { value: 0 }, dash: { value: 0 }, over: { value: 0 }, scope: { value: 0 }, tm: U.uTime, asp: { value: 1 }, bri: { value: 1 }, ex: { value: 1 }, px: { value: new THREE.Vector2() } }, `varying vec2 v; uniform sampler2D t,b1,b2,eye; uniform float hurt,low,dead,dash,over,scope,tm,asp,bri,ex; uniform vec2 px; vec3 sq(vec3 c){ return c/(1.+max(c.r,max(c.g,c.b))); } float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.54); } vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 c=v-.5; float r=length(c*vec2(1.,.8)); vec2 o=c*r*r*(.006+hurt*.03+dash*.02); vec3 s=vec3(texture2D(t,v-o).r,texture2D(t,v).g,texture2D(t,v+o).b); if(dash>.02){ vec3 a=s; for(int i=1;i<5;i++) a+=texture2D(t,v-c*float(i)*.014*dash*smoothstep(.1,.6,r)).rgb; s=a/5.; }
 { vec3 m=sq(texture2D(t,v).rgb),n=sq(texture2D(t,v+vec2(0.,px.y)).rgb),q=sq(texture2D(t,v-vec2(0.,px.y)).rgb),e=sq(texture2D(t,v+vec2(px.x,0.)).rgb),w=sq(texture2D(t,v-vec2(px.x,0.)).rgb); vec3 lo=min(m,min(min(n,q),min(e,w))),hi=max(m,max(max(n,q),max(e,w))); vec3 k=clamp(m+(m*4.-n-q-e-w)*.28,lo,hi); s*=(dot(k,vec3(.3,.6,.1))+.002)/(dot(m,vec3(.3,.6,.1))+.002); }
 s+=texture2D(b1,v).rgb*.26+texture2D(b2,v).rgb*.30; s*=1.-smoothstep(.35,.9,r)*.34; float e=smoothstep(.22,.72,r); s=mix(s,vec3(.42,.02,.025)*(.4+s*1.6),e*min(.85,hurt+low*(.30+.12*sin(tm*6.)))); s+=vec3(.35,.10,.5)*over*e*.5; float g=dot(s,vec3(.3,.6,.1)); s=mix(s,vec3(g)*vec3(.7,.8,1.),dead*.8); if(scope>.01){ float q=length(c*vec2(asp,1.)); s*=mix(1.,smoothstep(.49,.46,q),scope); }
 s*=1.25*bri*ex*clamp(pow(.040/texture2D(eye,vec2(.5)).r,.32),.70,1.45);
 // film: colours wash out towards white as they get bright, shadows go slightly cool, no channel is ever pure
 float pk=max(s.r,max(s.g,s.b)); s=mix(s,vec3(dot(s,vec3(.3,.59,.11))),.10+.35*smoothstep(1.2,7.,pk)); s=aces(max(s-.004,0.)); s=pow(s,vec3(1./2.2));
 s=mix(s,s*s*(3.-2.*s),.50); float lu=dot(s,vec3(.3,.59,.11)); s+=vec3(-.006,.001,.010)*(1.-lu)*(1.-lu)*smoothstep(.0,.2,lu)+vec3(.012,.006,-.010)*lu*lu; s+=(h(v*917.+fract(tm))-.5)*.022*(1.-lu*.6); gl_FragColor=vec4(s,1.); }`);
  }
  size(w, h, ms) { this.dispose(); const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }; this.a = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples: Math.min(ms, GFX.maxMs ??= (() => { const g = GFX.r.getContext(), l = g.getInternalformatParameter(g.RENDERBUFFER, g.RGBA16F, g.SAMPLES); return l?.length ? l[0] : 0; })()) }); const m = k => new THREE.WebGLRenderTarget(Math.max(2, w / k | 0), Math.max(2, h / k | 0), o); if (!GAME.touch) { this.a.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.v1 = m(3); this.v2 = m(3); } this.h = m(2); this.s1 = m(4); this.s2 = m(4); this.w1 = m(12); this.w2 = m(12); this.fin.uniforms.asp.value = w / h; }
  dispose() { this.a?.depthTexture?.dispose(); for (const k of ['v1', 'v2', 'a', 's1', 's2', 'w1', 'w2', 'h']) this[k]?.dispose(); }
  pass(m, to) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  // after the city, before the weapon in your hands
  mist(cam) { const A = this.air.uniforms, S = this.soft.uniforms; A.dp.value = this.a.depthTexture; A.inv.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); A.den.value = MAP.mist || .0020; this.pass(this.air, this.v1); S.t.value = this.v1.texture; S.d.value.set(1 / this.v1.width, 0); this.pass(this.soft, this.v2); S.t.value = this.v2.texture; S.d.value.set(0, 1 / this.v1.height); this.pass(this.soft, this.v1); this.lay.uniforms.t.value = this.v1.texture; this.pass(this.lay, this.a); }
  finish() { const D = this.down.uniforms, B = this.blur.uniforms, F = this.fin.uniforms, dn = (s, t, th) => { D.t.value = s.texture; D.px.value.set(.5 / t.width, .5 / t.height); D.th.value = th; this.pass(this.down, t); }, bl = (x, y, k) => { B.t.value = x.texture; B.d.value.set(k / x.width, 0); this.pass(this.blur, y); B.t.value = y.texture; B.d.value.set(0, k / x.height); this.pass(this.blur, x); }; dn(this.a, this.h, .8); dn(this.h, this.s1, 0); bl(this.s1, this.s2, 1); dn(this.s1, this.w1, 0); bl(this.w1, this.w2, 1); bl(this.w1, this.w2, 2.2); { const E = this.eye.uniforms, now = U.uTime.value, dt = Math.min(.1, Math.max(0, now - (this.at ?? now))); this.at = now; E.t.value = this.w1.texture; E.was.value = this.e1.texture; E.k.value = this.fresh ? 1 : 1 - Math.exp(-dt * 1.6); this.fresh = 0; this.pass(this.eye, this.e2); [this.e1, this.e2] = [this.e2, this.e1]; F.eye.value = this.e1.texture; } F.t.value = this.a.texture; F.b1.value = this.s1.texture; F.b2.value = this.w1.texture; this.pass(this.fin, null); }
}

// ---------- set-up and frame
GFX.init = async (canvas, progress = () => { }) => {
  const r = GFX.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; THREE.ColorManagement.enabled = false;
  progress(.1, 'Painting surfaces'); await new Promise(q => setTimeout(q, 20)); try { await Promise.race([document.fonts.load('800 40px "Big Shoulders Display"'), new Promise(q => setTimeout(q, 2500))]); } catch { }
  await TEX.load(); [U.uTexA.value, U.uTexB.value] = await TEX.make(); U.uSign.value = await TEX.signs(); U.uSheet.value = GFX.sheet(); GFX.viewGuns(); GFX.worldGuns(); GFX.robotGeo(); await new Promise(q => setTimeout(q, 20));
  const sc = GFX.scene = new THREE.Scene(), W = GFX.world = new THREE.Group(); sc.add(W); GFX.cam = new THREE.PerspectiveCamera(80, 1, .05, 900);
  const mesh = (g, m, o = 0) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = o; W.add(q); return q; };
  mesh(new THREE.IcosahedronGeometry(1, 3), GFX.mat.sky, 5); GFX.holo = mesh(holoGeo(), GFX.mat.holo, 8);
  { const p = [], u = []; const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; for (const [s, h] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { p.push(a[0] + (b[0] - a[0]) * s, h, a[1] + (b[1] - a[1]) * s); u.push((i + s) * 4, h); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(u, 2)); GFX.zone = mesh(g, GFX.mat.zone, 8); GFX.zone.visible = false; }
  GFX.sp = new Sprites(W, 2900); makeMarks(W); { const g = droneGeo(); GFX.drones = [0, 1, 2].map(() => mesh(g, GFX.mat.solid, 1)); } GFX.rain = makeRain(sc, 2600); GFX.post = new Post(r);
  GFX.vscene = new THREE.Scene(); GFX.vcam = new THREE.PerspectiveCamera(54, 1, .01, 10);
  GFX.envT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  GFX.q = { scale: 1, refl: 2, rain: 1 }; GFX.resize(); await GFX.setMap(MAP.id, (p, t) => progress(.6 + p * .4, t));
};
// everything that belongs to one map. Runs again when a match uses another one; anything map-specific must be built and freed here
const FIRST_SKY = [[.026, .056, .064], [.005, .010, .016], [.050, .014, .040], [.006, .050, .056], [.018, .030, .034]];
let built = -1; GFX.setMap = async (id, progress = () => { }) => {
  useMap(id); if (built === MAP.id) return; const pause = () => new Promise(q => setTimeout(q, 20)); progress(0, 'Loading city light'); await pause();
  const B = await MAP.light(), pic = src => new Promise((ok, no) => new THREE.TextureLoader().load(src, t => { t.flipY = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; ok(t); }, undefined, no)), [img, dir, air] = await Promise.all([B.light, B.dir, B.vol].map(pic));
  let vol; { const c = document.createElement('canvas'); c.width = 75; c.height = 708; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(air.image, 0, 0); vol = new THREE.Data3DTexture(new Uint8Array(g.getImageData(0, 0, 75, 708).data.buffer), 75, 59, 12); vol.format = THREE.RGBAFormat; vol.minFilter = vol.magFilter = THREE.LinearFilter; vol.needsUpdate = true; air.dispose(); }
  const pb = Uint8Array.from(atob(B.probes), c => c.charCodeAt(0)); PR = new Float32Array(pb.length); for (let i = 0; i < pb.length; i++) PR[i] = (pb[i] / 255) ** 2 * 6;
  progress(.5, 'Building ' + MAP.name); await pause(); for (const k of ['uLight', 'uDir', 'uVol', 'uRoad', 'uRoof']) U[k].value?.dispose(); U.uLight.value = img; U.uDir.value = dir; U.uVol.value = vol; U.uVolY.value.set(...(MAP.vol || [.4, .9])); GFX.post.fresh = 1; [U.uRoad.value, U.uRoof.value] = TEX.ground();
  U.uSky.value.forEach((v, i) => v.set(...(MAP.sky || FIRST_SKY)[i])); const sun = MAP.sun; U.uSun.value.set(...(sun ? sun.dir : [0, 1, 0]), sun ? sun.soft ? 2 : 1 : 0); U.uSunC.value.set(...(sun ? sun.col : [0, 0, 0])); U.uMist.value = MAP.pit ? 1 : 0; GFX.post.fin.uniforms.ex.value = MAP.ex || 1;
  if (GFX.city) { GFX.world.remove(GFX.city); for (const m of GFX.city.children) m.geometry.dispose(); } const C = GFX.city = new THREE.Group(); GFX.world.add(C); const add = (g, m, o = 0) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = o; C.add(q); return q; };
  { const g = cityGeo(f => !f.low && !f.far); GFX.pre = add(g, GFX.mat.depth, -1); GFX.high = add(g, GFX.mat.city, 1); } /* laptops lay down depth first, so hidden walls are never shaded */ GFX.low = add(cityGeo(f => f.low), GFX.mat.city, 1); add(signGeo(), GFX.mat.sign, 1); add(glowGeo(), GFX.mat.glow, 1); GFX.dry = []; for (const q of [...GFX.cars(), ...GFX.scenery(), ...GFX.flats()]) { C.add(q); GFX.dry.push(q); } for (const q of GFX.skyline()) C.add(q); GFX.props(C); { const A = Array.from({ length: 6 }, () => new THREE.Vector3()); GFX.steam = MAP.vents.map(v => { GFX.probe(v[0], v[1] + 1.4, v[2], A); return ['x', 'y', 'z'].map(q => .02 + .07 * A.reduce((s, a) => s + a[q], 0)); }); } /* steam has the colour of the light around it */ GFX.gear.set(); GFX.shafts = add(shaftGeo(), GFX.mat.shaft, 8); GFX.holo.visible = !!MAP.holo;
  GFX.decal.clear(); // one reflection cube for everything that is not the road
  const cc = new THREE.CubeCamera(.1, 900, GFX.envT); cc.position.set(...MAP.env); U.uCam.value.copy(cc.position); U.uEnv.value = null; U.uEnvOn.value = U.uReflOn.value = 0; GFX.rain.visible = false; GFX.scene.add(cc); cc.update(GFX.r, GFX.scene); GFX.scene.remove(cc); U.uEnv.value = GFX.envT.texture; U.uEnvOn.value = 1; built = MAP.id; progress(.96, 'Warming up'); await pause(); warm(); progress(1, 'Ready');
};
// The city is drawn at d pixels per layout pixel. The last pass scales it up to the canvas, which stays sharp, and sharpens it.
GFX.resize = () => { const w = innerWidth, h = innerHeight, R = devicePixelRatio || 1, d = GFX.q.px ? Math.min(R, GFX.q.px) : Math.min(R, 1.5) * GFX.q.scale, o = Math.max(d, Math.min(R, GFX.q.px ? 2 : 1.5)); GFX.r.setPixelRatio(1); GFX.r.setSize(Math.max(2, w * o | 0), Math.max(2, h * o | 0), false); const W = Math.max(2, w * d | 0), H = Math.max(2, h * d | 0); GFX.post.size(W, H, d <= 1.1 || GFX.q.px ? 4 : 2); GFX.post.fin.uniforms.px.value.set(1 / W, 1 / H); U.uRes.value.set(W, H); GFX.refl?.dispose(); const k = GFX.q.refl > 1 ? GFX.q.refl : 2; GFX.refl = new THREE.WebGLRenderTarget(W / k | 0, H / k | 0, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); U.uRefl.value = GFX.refl.texture; GFX.cam.aspect = GFX.vcam.aspect = w / h; };
// dynamic lights for this frame
let nl = 0; GFX.lightsBegin = () => { nl = U.uNL.value = 0; for (let i = 0; i < NDL; i++) { U.uDC.value[i].set(0, 0, 0); U.uDL.value[i].set(0, -99, 0, 1); } }; GFX.light = (x, y, z, r, c, k) => { if (nl >= NDL) return; U.uDL.value[nl].set(x, y, z, r); U.uDC.value[nl++].set(c[0] * k, c[1] * k, c[2] * k); U.uNL.value = nl; };
// who casts a shadow right now: the nearest few, and yourself
const casters = c => { let n = 0; const S = typeof GAME !== 'undefined' && GAME.on && GAME.s, put = (x, y, z, k) => U.uCap.value[n++].set(x, y, z, k); if (S) { if (S.alive && S.P && !GAME.film) put(S.P.x, S.P.y, S.P.z, .75); const L = []; for (const r of S.bots.values()) if (r.g.visible) L.push([r.g.position, r.g.position.distanceToSquared(c)]); L.sort((a, b) => a[1] - b[1]); for (const [p, d] of L) { if (n >= (GAME.touch ? 4 : 8) || d > 1600) break; put(p.x, p.y, p.z, .85); } } U.uCapN.value = n; };
// draws everything once while the loading bar is still up. A shader or model that first shows up in a fight would stop the picture for a moment
const warm = () => {
  const off = [], T = new THREE.Group(), R = [0, 1, 2].map(k => new GFX.Robot(T, 0, k)), all = s => s.traverse(m => { if (!m.visible) { off.push(m); m.visible = true; } }), c = GFX.cam; for (const g of [...GFX.worldGuns(), ...GFX.robotGeo().flat()]) { const m = new THREE.Mesh(g, R[0].m); m.frustumCulled = false; T.add(m); }
  GFX.scene.add(T); all(GFX.scene); all(GFX.vscene); c.position.set(...MAP.env); c.rotation.set(0, 0, 0); try { GFX.frame(); } catch { } GFX.scene.remove(T); R.forEach(r => r.dispose()); for (const m of off) m.visible = false; GFX.post.fresh = 1;
};
// robots out of view are left out, in the picture and in the reflection (y = -1)
const FR = new THREE.Frustum(), FM = new THREE.Matrix4(), BALL = new THREE.Sphere(V3(), 1.8); let gone = []; const cull = (c, y) => { if (!GAME.on || !GAME.s?.bots) return; FR.setFromProjectionMatrix(FM.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); for (const { g } of GAME.s.bots.values()) if (g.visible) { BALL.center.set(g.position.x, (g.position.y + 1) * y, g.position.z); if (!FR.intersectsSphere(BALL)) { g.visible = false; gone.push(g); } } }, back = () => { for (const g of gone) g.visible = true; gone.length = 0; };
GFX.frame = () => {
  const r = GFX.r, c = GFX.cam; c.updateProjectionMatrix(); c.updateMatrixWorld(); U.uCam.value.copy(c.position); casters(c.position); const air = !GAME.touch && GFX.q.refl && GFX.post.v1; U.uAir.value = air ? 1 : 0; GFX.holo.rotation.y = U.uTime.value * .4;
  if (GFX.q.refl && c.position.y < 14) { // draw the city upside down, then let the wet road show it
    U.uFlip.value = -1; U.uReflOn.value = 0; U.uRefl.value = null; GFX.world.scale.y = -1; GFX.world.updateMatrixWorld(true); GFX.rain.visible = GFX.low.visible = false; for (const q of GFX.dry) q.visible = !q.userData.dry && q.geometry.boundingSphere.center.distanceTo(c.position) - q.geometry.boundingSphere.radius < 13; GFX.high.material = GFX.mat.mirror; GFX.pre.visible = false; cull(c, -1); r.setRenderTarget(GFX.refl); r.clear(); r.render(GFX.scene, c); back(); GFX.high.material = GFX.mat.city; GFX.world.scale.y = 1; GFX.world.updateMatrixWorld(true); U.uFlip.value = 1; U.uRefl.value = GFX.refl.texture; U.uReflOn.value = 1;
  } else U.uReflOn.value = 0;
  GFX.low.visible = true; GFX.pre.visible = !GAME.touch; // phones sort this out themselves
  for (const q of GFX.dry) q.visible = !(GFX.q.bare && q.userData.dry); GFX.rain.visible = GFX.q.rain > 0 && MAP.rain !== false; cull(c, 1); r.setRenderTarget(GFX.post.a); r.clear(); r.render(GFX.scene, c); back(); if (air) GFX.post.mist(c); if (GFX.vscene.visible) { r.setRenderTarget(GFX.post.a); r.clearDepth(); GFX.vcam.updateProjectionMatrix(); r.render(GFX.vscene, GFX.vcam); } GFX.post.finish();
};
}
