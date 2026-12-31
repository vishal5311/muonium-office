/* ================= realism.js: physically based look for a single-page three.js r170 scene, no image files =================
   PBR map packs made on the GPU, weathering, baked bounce light with emissive surfaces as real sources, local reflection probes,
   contact-hardening soft shadows, planar wet-ground reflection, ambient occlusion, volumetric light, subsurface scattering, erosion.
   const R = Realism(THREE, renderer);  R.fx.<name> = 0 or 1 switches an effect live. */
function Realism(THREE, renderer) {
  const fx = { maps: 1, wear: 1, gi: 1, ibl: 1, shadows: 1, mirror: 1, ao: 1, volume: 1, sss: 1 };
  const one = () => { const t = new THREE.Data3DTexture(new Uint16Array(4), 1, 1, 1); t.type = THREE.HalfFloatType; t.needsUpdate = true; return t; };
  const U = { uTime: { value: 0 }, uMaps: { value: 1 }, uWear: { value: 1 }, uGI: { value: 0 }, uIbl: { value: 1 }, uSssOn: { value: 1 }, uSoft: { value: 1 }, uMirror: { value: null }, uMirrorM: { value: new THREE.Matrix4() }, uMirrorOn: { value: 0 }, giR: { value: one() }, giG: { value: one() }, giB: { value: one() }, giS: { value: one() }, uSky: { value: new THREE.Vector3(.1, .1, .1) }, uWet: { value: 0 }, giMin: { value: new THREE.Vector3() }, giSize: { value: new THREE.Vector3(1, 1, 1) } };

  /* ---- full-screen passes ---- */
  const fsScene = new THREE.Scene(), fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); fsQuad.frustumCulled = false; fsScene.add(fsQuad);
  const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const fsMat = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false });
  const blit = (m, target) => { const old = renderer.getRenderTarget(), sh = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false; fsQuad.material = m; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); renderer.setRenderTarget(old); renderer.shadowMap.needsUpdate = sh; };

  /* ---- PBR packs: one tileable texture per surface. RG = normal, B = roughness, A = height ---- */
  const PACK_GLSL = `
  varying vec2 vUv; uniform int kind;
  float h1(vec2 p){p=fract(p*vec2(.1031,.1030)+.07);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y*7.13);}
  vec2 h2(vec2 p){return vec2(h1(p),h1(p+19.7));}
  float pn(vec2 x,vec2 per){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h1(mod(i,per)),h1(mod(i+vec2(1,0),per)),f.x),mix(h1(mod(i+vec2(0,1),per)),h1(mod(i+vec2(1,1),per)),f.x),f.y);}
  float fbm(vec2 u,vec2 per){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*pn(u*per,per);per*=2.;a*=.55;}return s;}
  vec3 vor(vec2 u,float per){vec2 x=u*per,i=floor(x),f=fract(x);float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec2 g=vec2(z,y),c=mod(i+g,per);float d=length(g+h2(c)-f);if(d<a){b=a;a=d;id=h1(c+5.);}else if(d<b)b=d;}return vec3(a,b-a,id);}
  float H(vec2 u){
    if(kind==0){vec3 p=vor(u,22.);return .6*fbm(u,vec2(6.))+.35*fbm(u,vec2(5.,28.))-.35*smoothstep(.3,.08,p.x)*step(.72,p.z);}         // hand-trowelled lime plaster
    if(kind==1){vec3 p=vor(u,46.),q=vor(u,90.);return .55*smoothstep(0.,.4,p.y)*(.45+.55*p.z)+.2*smoothstep(0.,.4,q.y)+.35*fbm(u,vec2(5.));}   // asphalt aggregate
    if(kind==2)return .22*fbm(u,vec2(40.))+.12*fbm(u,vec2(6.));                                                                             // honed stone
    if(kind==3){vec3 p=vor(u,9.),q=vor(u,24.);return .7*fbm(u,vec2(4.))+.4*smoothstep(.5,.1,p.x)*step(.55,p.z)+.2*smoothstep(.45,.1,q.x);}      // soil and stones
    if(kind==4)return .5*fbm(u,vec2(3.,90.))+.3*fbm(u,vec2(4.));                                                                             // brushed metal
    return .3*abs(sin(u.x*201.06))*abs(sin(u.y*201.06+3.1416*step(0.,sin(u.x*201.06))))+.3*fbm(u,vec2(6.));}                                // weave
  void main(){float e=1./512.;float h=H(vUv);vec2 d=vec2(H(vUv-vec2(e,0))-H(vUv+vec2(e,0)),H(vUv-vec2(0,e))-H(vUv+vec2(0,e)));
    float k=kind==1?2.2:kind==3?2.:kind==4?3.:kind==5?3.:3.4;vec2 n=clamp(d*k,-1.,1.);
    float r=kind==1?.62-.25*h:kind==2?.4+.35*fbm(vUv+.3,vec2(7.)):kind==4?.35+.5*fbm(vUv,vec2(9.)):.42+.35*fbm(vUv+.5,vec2(10.));
    gl_FragColor=vec4(n*.5+.5,clamp(r,0.,1.),clamp(h,0.,1.));}`;
  const packs = ['plaster', 'asphalt', 'stone', 'earth', 'metal', 'cloth'].map((_, kind) => { const rt = new THREE.WebGLRenderTarget(512, 512, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8, depthBuffer: false }); const m = fsMat({ kind: { value: kind } }, PACK_GLSL); blit(m, rt); m.dispose(); return rt.texture; });
  const PACK = { plaster: 0, asphalt: 1, stone: 2, earth: 3, metal: 4, cloth: 5 };

  /* ---- soft shadows: blocker search, then a blur as wide as the gap between object and ground ---- */
  {
    const c = THREE.ShaderChunk.shadowmap_pars_fragment, a = c.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'), b = c.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )');
    THREE.ShaderChunk.shadowmap_pars_fragment = (c.slice(0, a) + '#elif defined( SHADOWMAP_TYPE_PCF_SOFT )\n shadow = pcss( shadowMap, shadowCoord.xyz, shadowRadius );\n' + c.slice(b)).replace('float getShadow(', `
    uniform float uSoft;
    float lz(float z){return 9./(18.-z*17.5);}   // spot shadow cameras: near .5, far 18
    float pcss(sampler2D m,vec3 c,float rad){
      float ph=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))),zb=0.,n=0.,sr=(rad<0.?.03:.012)*uSoft;
      for(int i=0;i<6;i++){float r=sqrt((float(i)+.5)/6.),t=float(i)*2.39996+ph;float z=unpackRGBAToDepth(texture2D(m,c.xy+vec2(cos(t),sin(t))*r*sr));if(z<c.z){zb+=z;n+=1.;}}
      if(n<.5)return 1.; zb/=n;
      float w=rad<0.?clamp((lz(c.z)-lz(zb))/lz(zb)*.02*-rad,.0012,.035):clamp((c.z-zb)*rad,.0004,.014); w*=uSoft; float s=0.;
      for(int i=0;i<10;i++){float r=sqrt((float(i)+.5)/10.),t=float(i)*2.39996+ph;s+=step(c.z,unpackRGBAToDepth(texture2D(m,c.xy+vec2(cos(t),sin(t))*r*w)));}
      return s/10.;}
    float getShadow(`);
  }

  /* ---- material patch ---- */
  const NOISE = `
  varying vec3 vWP; varying vec3 vWN; uniform float uTime,uMaps,uWear,uGI,uIbl,uSssOn,uScale,uBump,uPeel,uMirrorOn; uniform sampler2D uPack,uMirror; uniform mat4 uMirrorM; uniform sampler3D giR,giG,giB,giS; uniform vec3 uSky; uniform float uWet; uniform vec3 giMin,giSize,uSss; uniform vec4 uLp[10],uLd[10]; uniform vec3 uLc[10]; uniform float uGain;
  float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
  float fb(vec3 p){return n3(p)*.5+n3(p*2.1)*.3+n3(p*4.3)*.2;}
  vec3 skyAt(vec3 p,vec3 n){vec3 q=(p+n*.85-giMin)/giSize;return max(dot(texture(giS,q),vec4(1.,n)),0.)*uSky;}
  vec3 giAt(vec3 p,vec3 n){vec3 q=(p+n*.85-giMin)/giSize;vec4 s=vec4(1.,n);return max(vec3(dot(texture(giR,q),s),dot(texture(giG,q),s),dot(texture(giB,q),s)),0.);}
  `;
  // [colour, roughness] code per surface kind; vWP is the world position in metres, up is 1 on floors
  const WEAR = {
    wall: ['float st=n3(vec3(vWP.x*3.,vWP.y*.35,vWP.z*3.)),bl=fb(vWP*.7),side=1.-up;diffuseColor.rgb*=mix(1.,.55+.75*bl,.8)*mix(1.,.72,smoothstep(.55,.9,st)*side);' +
      'float pq=fb(vWP*.62+31.)+.10*(pk.a-.5),peel=smoothstep(.665,.678,pq)*side*uWear*uPeel,lip=smoothstep(.645,.665,pq)*(1.-peel)*side*uWear*uPeel;vec3 under=vec3(.30,.27,.24)*(.7+.6*pk.a);diffuseColor.rgb=mix(diffuseColor.rgb,under,peel*.85);diffuseColor.rgb*=1.-.35*lip;' +   // flaking paint
      'float cr=abs(n3(vWP*vec3(1.1,.8,1.1)+9.)-.5)+.05*abs(n3(vWP*7.)-.5);diffuseColor.rgb*=1.-.6*uWear*side*(1.-smoothstep(.0,.011,cr))*smoothstep(.45,.62,fb(vWP*.3+3.));' +   // hairline cracks
      'float damp=side*uWear*smoothstep(1.7,.15,vWP.y+.9*(fb(vWP*1.3)-.5))*step(-.2,vWP.y);diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.55,.46),damp*.75);', 'roughnessFactor=mix(roughnessFactor,.98,peel);roughnessFactor*=1.-.25*damp;'],
    road: ['float a=fb(vWP*.45),gr=n3(vWP*9.);diffuseColor.rgb*=.7+.5*a+.18*(gr-.5);float pud=smoothstep(.74-.34*uWet,.84-.34*uWet,fb(vWP*.28+7.)-.05*(pk.a-.4))*up;float oil=smoothstep(.62,.7,fb(vWP*vec3(.9,1.,1.5)+40.))*uWear*up;' +
      'float patchy=step(.7,n3(floor(vWP*vec3(.32,0.,.7))+.5))*uWear*up;diffuseColor.rgb*=1.-.28*patchy;float ck=abs(n3(vWP*vec3(.8,1.,.8)+17.)-.5)+.06*abs(n3(vWP*6.)-.5);diffuseColor.rgb*=1.-.55*uWear*up*(1.-smoothstep(0.,.012,ck));diffuseColor.rgb*=(1.-.45*pud)*(1.-.35*oil);', 'roughnessFactor=mix(roughnessFactor,.08,pud);roughnessFactor=mix(roughnessFactor,.3,oil*(1.-pud));'],
    floor: ['vec2 jq=abs(fract(vWP.xz/vec2(2.4,2.4)+vec2(.5,.0))-.5);float jn=smoothstep(.4965,.4985,max(jq.x,jq.y))*up;float fa=fb(vWP*.6);diffuseColor.rgb*=(.72+.5*fa)*(1.-.55*jn);float outd=smoothstep(-.2,.4,vWP.z);float pw=smoothstep(.62-.34*uWet,.72-.22*uWet,fb(vWP*.33+7.));float pud=mix(.5+.3*fb(vWP*.9+4.),(.12+.5*uWet)+(.88-.5*uWet)*pw*(.25+.75*uWet),outd)*up*(1.-.8*jn);diffuseColor.rgb*=1.-.38*pud*outd*(.3+.7*uWet);', 'roughnessFactor=mix(roughnessFactor,.12,pud);'],
    wood: ['float wg=fb(vec3(vWP.x*13.,vWP.y*.8,vWP.z*13.));float wb=h3(floor(vec3(vWP.x*3.1,0.,vWP.z*3.1)));diffuseColor.rgb*=(.5+.9*wg)*(.8+.35*wb);', 'roughnessFactor*=.8+.4*wg;'],
    concrete: ['float cg=fb(vWP*.8);float cs=n3(vec3(vWP.x*2.6,vWP.y*.3,vWP.z*2.6));vec2 cp=ax==0?vWP.zy:ax==2?vWP.xy:vWP.xz;vec2 cq=abs(fract(cp/vec2(2.4,1.8))-.5);float cj=smoothstep(.4945,.4975,max(cq.x,cq.y))*uPeel;diffuseColor.rgb*=(.66+.55*cg)*mix(1.,.82,smoothstep(.55,.9,cs))*(1.-.5*cj);', ''],
    tile: ['vec2 q=abs(fract(vWP.xz/.8)-.5);float ln=smoothstep(.47,.49,max(q.x,q.y))*step(.5,vWN.y);diffuseColor.rgb*=mix(1.,.9+.2*h3(floor(vec3(vWP.x/.8,1.,vWP.z/.8))),step(.5,vWN.y))*(1.-.35*ln);float foot=fb(vWP*vec3(.5,1.,.5)+60.);diffuseColor.rgb*=1.-.35*uWear*up*smoothstep(.45,.7,foot);', 'roughnessFactor=mix(roughnessFactor,.85,ln);roughnessFactor*=mix(1.,.65+.9*smoothstep(.35,.7,foot),uWear);'],
    earth: ['float s=fb(vec3(vWP.x*.35,vWP.y*2.2,vWP.z*.35)),p=n3(vWP*3.5);diffuseColor.rgb*=.5+.9*s;diffuseColor.rgb*=mix(1.,1.5,smoothstep(.72,.8,p));', ''],
    metal: ['float ru=smoothstep(.6,.72,fb(vWP*2.3+11.))*uWear*uBump;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.075,.03),ru*.8);', 'roughnessFactor=mix(roughnessFactor,.9,ru);'],
    glass: ['', 'roughnessFactor+=.3*uWear*smoothstep(.45,.75,fb(vWP*vec3(1.6,.7,1.6)+5.));'],   // smears on the panes
    clear: ['', ''], foliage: ['', ''], none: ['', '']
  };
  function patch(m, { kind = 'none', pack = 'plaster', scale = .5, bump = 0, peel = 1, sss = [0, 0, 0], lamps } = {}) {
    const own = { uPack: { value: packs[PACK[pack]] }, uScale: { value: scale }, uBump: { value: bump }, uPeel: { value: peel }, uSss: { value: new THREE.Vector3(...sss) }, uLp: { value: lamps.p }, uLd: { value: lamps.d }, uLc: { value: lamps.c }, uGain: lamps.gain }, W = WEAR[kind], emis = !!m.emissiveMap;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U, own);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
        mat4 wm=modelMatrix;
        #ifdef USE_INSTANCING
        wm=modelMatrix*instanceMatrix;
        #endif
        ${kind === 'foliage' ? 'vec3 rt0=wm[3].xyz;float gust=sin(uTime*1.3+rt0.x*.35+rt0.z*.2)*.6+sin(uTime*2.9+rt0.z*.9+rt0.x)*.4;transformed+=vec3(.05,.02,.035)*gust*length(position);' : ''}
        vWP=(wm*vec4(transformed,1.)).xyz; vWN=mat3(wm)*normal;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE)
        .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', `float sunK=smoothstep(-9.,-2.5,vWP.z)*step(abs(vWP.x),16.9);vec3 irradiance = dotNL * directLight.color * max(sunK,step(-.2,vWP.z));
          { float bk=saturate(-dot(geometryNormal,directLight.direction)),wr=saturate((dot(geometryNormal,directLight.direction)+.45)/1.45)-dotNL,fw=pow(saturate(dot(-geometryViewDir,normalize(directLight.direction+geometryNormal*.35))),3.);
            reflectedLight.directDiffuse+=uSssOn*uSss*directLight.color*(bk*.7+fw*.8+max(wr,0.))*BRDF_Lambert(material.diffuseColor)*max(sunK,step(-.2,vWP.z)); }`))
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 an=abs(normalize(vWN)); float up=smoothstep(.6,.8,normalize(vWN).y); int ax=an.y>an.x&&an.y>an.z?1:an.x>an.z?0:2; vec2 muv=(ax==1?vWP.xz:ax==0?vWP.zy:vWP.xy)*uScale;
          vec4 pk=texture2D(uPack,muv); diffuseColor.rgb*=mix(1.,.72+.56*pk.a,uMaps*min(uBump,1.));
          ${W[0]}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,clamp(roughnessFactor*(.35+1.3*pk.b),.04,1.),uMaps*min(uBump,1.));\n${W[1]}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          vec2 dn=(pk.rg*2.-1.)*uBump*uMaps${kind === 'road' || kind === 'floor' ? '*(1.-.94*pud)' : ''}; vec3 dW=ax==1?vec3(dn.x,0.,dn.y):ax==0?vec3(0.,dn.y,dn.x):vec3(dn.x,dn.y,0.); normal=normalize(normal+(viewMatrix*vec4(dW,0.)).xyz);`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (emis ? 'totalEmissiveRadiance*=vColor;' : ''))
        .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
          for(int i=0;i<10;i++){ if(uLc[i].r+uLc[i].g+uLc[i].b<=0.)break; vec3 L=uLp[i].xyz-vWP; float ld=length(L); L/=ld; float w4=clamp(1.-pow(ld/uLp[i].w,4.),0.,1.); float at=w4*w4/(ld*ld+.25); float sp=uLd[i].w<-1.5?1.:smoothstep(uLd[i].w,mix(uLd[i].w,1.,.6),dot(-L,uLd[i].xyz)); if(at*sp<1e-5)continue;
            IncidentLight dl; dl.color=uLc[i]*at*sp*uGain; dl.direction=normalize((viewMatrix*vec4(L,0.)).xyz); dl.visible=true; RE_Direct(dl,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight); }`)
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
          { vec3 wn=inverseTransformDirection(normal,viewMatrix); vec3 gsk=skyAt(vWP,wn); vec3 gi=giAt(vWP,wn)*uGain*1.9+gsk; vec3 thru=(giAt(vWP,-wn)+skyAt(vWP,-wn))*uSss*uSssOn*.7;
            iblIrradiance*=uIbl*mix(1.,.12,uGI); irradiance=mix(irradiance,gi+thru,uGI);
            float occ=mix(1.,clamp(.35+dot(gi,vec3(.5))*1.6,0.,1.),uGI); radiance*=uIbl*occ; clearcoatRadiance*=uIbl*occ; }`)
        .replace('#include <opaque_fragment>', `
          ${kind === 'clear' ? 'float fz=pow(1.-saturate(abs(dot(normal,normalize(vViewPosition)))),4.);diffuseColor.a=mix(.14,.85,fz);' : ''}
          ${kind === 'road' || kind === 'floor' ? `if(uMirrorOn>0.&&up>.5&&vWP.y>-.08&&vWP.y<.1){ vec4 mp=uMirrorM*vec4(vWP,1.); vec3 vd=normalize(cameraPosition-vWP); float cs=saturate(vd.y),F=.03+.97*pow(1.-cs,5.);
            float film=mix(.10+.4*uWet,1.,pud); vec2 mu=mp.xy/mp.w+(pk.rg-.5)*(1.-pud)*.012+pud*.0012*vec2(sin(vWP.x*9.+uTime*1.7),cos(vWP.z*8.+uTime*1.3));
            vec3 rf=textureLod(uMirror,mu,mix(3.6,.3,pud)).rgb; outgoingLight+=min(rf,vec3(4.))*F*film*2.6*uMirrorOn; }` : ''}
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'realism-' + kind + (emis ? 'e' : ''); return m;
  }

  /* ---- planar reflection of the ground plane y = 0. Objects with userData.noMirror are left out; the mirror camera sees layer 0 only ---- */
  const mirrorRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), mc = new THREE.PerspectiveCamera(); U.uMirror.value = mirrorRT.texture;
  function renderMirror(scene, camera, planeY = .012) {
    U.uMirrorOn.value = 0; if (!fx.mirror || camera.position.y < .3) return;
    camera.updateMatrixWorld(); const M = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * planeY, 0, 0, 1, 0, 0, 0, 0, 1);
    // reflect position, forward and up, then rebuild a proper camera (keeps triangle winding)
    const e = camera.matrixWorld.elements, p = camera.position.clone().applyMatrix4(M), f = new THREE.Vector3(-e[8], e[9], -e[10]), u = new THREE.Vector3(e[4], -e[5], e[6]);
    mc.position.copy(p); mc.up.copy(u); mc.lookAt(p.clone().add(f)); mc.near = camera.near; mc.far = camera.far; mc.updateMatrixWorld(); mc.projectionMatrix.copy(camera.projectionMatrix);
    U.uMirrorM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY).applyMatrix4(mc.matrixWorldInverse), c = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = mc.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(c.x) + P[8]) / P[0], (Math.sign(c.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); c.multiplyScalar(2 / c.dot(q)); P[2] = c.x; P[6] = c.y; P[10] = c.z + 1; P[14] = c.w; mc.projectionMatrixInverse.copy(mc.projectionMatrix).invert();
    const hid = []; scene.traverse(o => { if (o.userData.noMirror && o.visible) { o.visible = false; hid.push(o); } });
    const old = renderer.getRenderTarget(); renderer.setRenderTarget(mirrorRT); renderer.clear(); renderer.render(scene, mc); renderer.setRenderTarget(old); hid.forEach(o => o.visible = true); U.uMirrorOn.value = 1;
  }

  /* ---- scene pass: colour + depth, then ambient occlusion and light in the air at half size ---- */
  const main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }), half = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
  const NL = 20, A = { tDepth: { value: main.depthTexture }, PI4: { value: new THREE.Matrix4() }, P4: { value: new THREE.Matrix4() }, CW: { value: new THREE.Matrix4() }, cam: { value: new THREE.Vector3() }, lp: { value: Array.from({ length: NL }, () => new THREE.Vector4()) }, lc: { value: Array.from({ length: NL }, () => new THREE.Vector3()) }, nl: { value: 0 }, bmin: { value: new THREE.Vector3() }, bmax: { value: new THREE.Vector3() }, sm: { value: null }, smM: { value: new THREE.Matrix4() }, mcol: { value: new THREE.Vector3() }, on: { value: new THREE.Vector2(1, 1) }, asp: { value: 1 } };
  const halfMat = fsMat(A, `#include <packing>
  varying vec2 vUv; uniform sampler2D tDepth,sm; uniform mat4 PI4,P4,CW,smM; uniform vec3 cam,bmin,bmax,mcol; uniform vec4 lp[${NL}]; uniform vec3 lc[${NL}]; uniform int nl; uniform vec2 on; uniform float asp;
  vec3 vp(vec2 u){vec4 q=PI4*vec4(vec3(u,texture2D(tDepth,u).r)*2.-1.,1.);return q.xyz/q.w;}
  float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
  void main(){
    float d=texture2D(tDepth,vUv).r,j=ign(gl_FragCoord.xy),ao=1.; vec3 p=vp(vUv); bool sky=d>.99999;
    if(on.x>0.&&!sky){ vec2 e=vec2(textureSize(tDepth,0)); e=1.5/e; vec3 l=p-vp(vUv-vec2(e.x,0.)),r=vp(vUv+vec2(e.x,0.))-p,b=p-vp(vUv-vec2(0.,e.y)),t=vp(vUv+vec2(0.,e.y))-p; vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t));
      float R=1.3,sr=min(R*P4[1][1]*.5/-p.z,.14),o=0.; for(int i=0;i<14;i++){float k=(float(i)+j)/14.,a=float(i)*2.39996+j*6.283;vec3 v=vp(vUv+vec2(cos(a)/asp,sin(a))*sr*(.08+.92*k))-p;float dd=length(v)+1e-4;o+=max(0.,dot(v,n)/dd-.12)*smoothstep(R*1.4,R*.2,dd);} ao=clamp(1.-o/14.*2.6,0.,1.); }
    vec3 vol=vec3(0.);
    if(on.y>0.){ vec4 w=PI4*vec4(vUv*2.-1.,1.,1.); vec3 rd=normalize((CW*vec4(w.xyz/w.w,0.)).xyz); float tm=sky?1e4:length(p); vec3 ta=(bmin-cam)/rd,tb=(bmax-cam)/rd,mn=min(ta,tb),mx=max(ta,tb); float t0=max(max(mn.x,mn.y),max(mn.z,0.)),t1=min(min(mx.x,mx.y),min(mx.z,tm));
      if(t1>t0){ // lamps: closed-form in-scattering along the ray, shaped to the downward cone
        for(int i=0;i<${NL};i++){ if(i>=nl)break; vec3 q=cam-lp[i].xyz; float b=dot(rd,q),c=dot(q,q),h=sqrt(max(c-b*b,.02)),a=(atan((t1+b)/h)-atan((t0+b)/h))/h; vec3 cp=q+rd*clamp(-b,t0,t1); float dn=-cp.y/(length(cp)+.15); vol+=lc[i]*max(a,0.)*smoothstep(.25,.95,dn)*exp(-dot(cp,cp)/(lp[i].w*lp[i].w)); } }
      if(sky)vol*=.35; }
    gl_FragColor=vec4(vol,ao);}`);
  const compMat = fsMat({ tC: { value: main.texture }, tH: { value: half.texture }, tDepth: A.tDepth, px: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2(1, 700) } }, `
  varying vec2 vUv; uniform sampler2D tC,tH,tDepth; uniform vec2 px,nf; float lz(float d){return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}
  void main(){ vec3 c=texture2D(tC,vUv).rgb; float z=lz(texture2D(tDepth,vUv).r),w=0.; vec4 s=vec4(0.); for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){vec2 u=vUv+(vec2(x,y)-.5)*px; float k=exp(-abs(lz(texture2D(tDepth,u).r)-z)*2.2)+1e-3; s+=texture2D(tH,u)*k; w+=k;} s/=w;
    float l=dot(c,vec3(.3,.6,.1)); gl_FragColor=vec4(c*mix(s.a,1.,smoothstep(.35,1.1,l))+s.rgb,1.); }`);
  const air = { lamps: [], moon: null, moonColor: new THREE.Vector3(.0012, .0017, .0032), min: new THREE.Vector3(-30, -13, -20), max: new THREE.Vector3(30, 8, 20) };
  function scenePass(scene, camera) {
    return { enabled: true, needsSwap: false, renderToScreen: false, dispose() {}, setSize(w, h) { main.setSize(w, h); half.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); mirrorRT.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); compMat.uniforms.px.value.set(2 / w, 2 / h); A.asp.value = w / h; },
      render(r, write, read) {
        U.uMaps.value = fx.maps; U.uWear.value = fx.wear; U.uIbl.value = fx.ibl; U.uSssOn.value = fx.sss; U.uSoft.value = fx.shadows; renderMirror(scene, camera);
        r.setRenderTarget(main); r.clear(); r.render(scene, camera); A.on.value.set(fx.ao, fx.volume); A.PI4.value.copy(camera.projectionMatrixInverse); A.P4.value.copy(camera.projectionMatrix); A.CW.value.copy(camera.matrixWorld); A.cam.value.copy(camera.position); A.bmin.value.copy(air.min); A.bmax.value.copy(air.max);
        A.nl.value = Math.min(NL, air.lamps.length); air.lamps.slice(0, NL).forEach((l, i) => { A.lp.value[i].set(...l.p, l.r); A.lc.value[i].set(...l.c); }); if (air.moon?.shadow.map) { A.sm.value = air.moon.shadow.map.texture; A.smM.value.copy(air.moon.shadow.matrix); A.mcol.value.copy(air.moonColor); }
        compMat.uniforms.nf.value.set(camera.near, camera.far); blit(halfMat, half); blit(compMat, read);
      } };
  }

  /* ---- local image-based lighting: photograph the scene itself from a point, prefilter it for every roughness ---- */
  function probe(scene, pos, sky) { const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType }), c = new THREE.CubeCamera(.15, 400, rt); c.layers.enable(1); c.children.forEach(k => k.layers.enable(1)); c.position.set(...pos); scene.add(c); if (sky) scene.add(sky); const m = U.uMirrorOn.value; U.uMirrorOn.value = 0; c.update(renderer, scene); U.uMirrorOn.value = m; if (sky) scene.remove(sky); scene.remove(c); const g = new THREE.PMREMGenerator(renderer), t = g.fromCubemap(rt.texture).texture; g.dispose(); rt.dispose(); return t; }

  /* ---- global illumination: a 3D grid of directional light (L1), baked in script. Emissive surfaces are sources, walls block them, light bounces twice ----
     emitters: { p, n|null, L:[r,g,b] radiance, a: area }, lamps: { p, I:[r,g,b], r: range }  (lamps light surfaces for the bounce only, their direct light is real-time) */
  function* bakeGI({ meshes, emitters, lamps, moonDir, moonE, sky, min, size, cell = 1, rays = 24 }) {
    const vs = .5, X = Math.round(size[0] / vs), Y = Math.round(size[1] / vs), Z = Math.round(size[2] / vs), solid = new Uint8Array(X * Y * Z), alb = new Float32Array(X * Y * Z * 3), vi = (x, y, z) => { const i = (x - min[0]) / vs | 0, j = (y - min[1]) / vs | 0, k = (z - min[2]) / vs | 0; return x < min[0] || y < min[1] || z < min[2] || i >= X || j >= Y || k >= Z ? -1 : i + X * (j + Y * k); };
    let tick = performance.now(); const due = () => performance.now() - tick > 10;
    for (const m of meshes) { const P = m.geometry.attributes.position.array, C = m.geometry.attributes.color.array, I = m.geometry.index.array;
      for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2], ar = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2; if (ar < .04) continue;
        const n = Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(wx, wy, wz), Math.hypot(ux - wx, uy - wy, uz - wz)) / .4); for (let s = 0; s <= n; s++) for (let t = 0; t <= n - s; t++) { const f = s / n, g = t / n, v = vi(P[a] + ux * f + wx * g, P[a + 1] + uy * f + wy * g, P[a + 2] + uz * f + wz * g); if (v >= 0) { solid[v] = 1; alb[v * 3] = C[a]; alb[v * 3 + 1] = C[a + 1]; alb[v * 3 + 2] = C[a + 2]; } }
        if (due()) { yield 0; tick = performance.now(); } } }
    const nx = Math.round(size[0] / cell), ny = Math.round(size[1] / cell), nz = Math.round(size[2] / cell), N = nx * ny * nz, D = new Float32Array(N * 12), S = new Float32Array(N * 12), ce = (x, y, z) => { const i = Math.min(nx - 1, Math.max(0, (x - min[0]) / cell | 0)), j = Math.min(ny - 1, Math.max(0, (y - min[1]) / cell | 0)), k = Math.min(nz - 1, Math.max(0, (z - min[2]) / cell | 0)); return i + nx * (j + ny * k); };
    const clear = (ax, ay, az, bx, by, bz, skip) => { let dx = bx - ax, dy = by - ay, dz = bz - az; const L = Math.hypot(dx, dy, dz), n = Math.ceil(L / .42); for (let i = 1; i < n; i++) { const t = i / n; if (t * L < skip || (1 - t) * L < .35) continue; const v = vi(ax + dx * t, ay + dy * t, az + dz * t); if (v >= 0 && solid[v]) return false; } return true; };
    const put = (B, c, r, g, b, x, y, z) => { c *= 12; B[c] += r * .25; B[c + 1] += r * .5 * x; B[c + 2] += r * .5 * y; B[c + 3] += r * .5 * z; B[c + 4] += g * .25; B[c + 5] += g * .5 * x; B[c + 6] += g * .5 * y; B[c + 7] += g * .5 * z; B[c + 8] += b * .25; B[c + 9] += b * .5 * x; B[c + 10] += b * .5 * y; B[c + 11] += b * .5 * z; };
    const around = function* (p, R, fn) { for (let k = Math.max(0, (p[2] - R - min[2]) / cell | 0); k <= Math.min(nz - 1, (p[2] + R - min[2]) / cell | 0); k++) for (let j = Math.max(0, (p[1] - R - min[1]) / cell | 0); j <= Math.min(ny - 1, (p[1] + R - min[1]) / cell | 0); j++) for (let i = Math.max(0, (p[0] - R - min[0]) / cell | 0); i <= Math.min(nx - 1, (p[0] + R - min[0]) / cell | 0); i++) { const x = min[0] + (i + .5) * cell, y = min[1] + (j + .5) * cell, z = min[2] + (k + .5) * cell, d = Math.hypot(p[0] - x, p[1] - y, p[2] - z); if (d < R) fn(i + nx * (j + ny * k), x, y, z, Math.max(d, .05)); } if (due()) { yield 0; tick = performance.now(); } };
    for (const e of emitters) { const n = e.n, q = n ? [e.p[0] + n[0] * .3, e.p[1] + n[1] * .3, e.p[2] + n[2] * .3] : e.p, W = Math.max(...e.L) * e.a, R = Math.min(12, Math.sqrt(W / .004)); yield* around(q, R, (c, x, y, z, d) => { const dx = (q[0] - x) / d, dy = (q[1] - y) / d, dz = (q[2] - z) / d; let co = 1; if (n) { co = -(dx * n[0] + dy * n[1] + dz * n[2]); if (co <= .02) return; } const E = e.a * co / (d * d + e.a / Math.PI + .3) * (1 - (d / R) ** 4); if (E * Math.max(...e.L) < .0012 || !clear(q[0], q[1], q[2], x, y, z, .55)) return; put(D, c, e.L[0] * E, e.L[1] * E, e.L[2] * E, dx, dy, dz); }); }
    for (const l of lamps) yield* around(l.p, l.r, (c, x, y, z, d) => { if (!clear(...l.p, x, y, z, .6)) return; const E = (1 - (d / l.r) ** 4) ** 2 / Math.max(d, 1) ** 1.8; put(S, c, l.I[0] * E, l.I[1] * E, l.I[2] * E, (l.p[0] - x) / d, (l.p[1] - y) / d, (l.p[2] - z) / d); });
    for (let c = 0; c < N; c++) { const x = min[0] + (c % nx + .5) * cell, y = min[1] + ((c / nx | 0) % ny + .5) * cell, z = min[2] + ((c / nx / ny | 0) + .5) * cell; if (clear(x, y, z, x + moonDir[0] * 50, y + moonDir[1] * 50, z + moonDir[2] * 50, .3)) put(S, c, ...moonE, ...moonDir); if (!(c & 255) && due()) { yield 0; tick = performance.now(); } }
    let src = new Float32Array(N * 12), B; for (let i = 0; i < src.length; i++) src[i] = S[i] + D[i];
    const dirs = Array.from({ length: rays }, (_, i) => { const y = 1 - (i + .5) * 2 / rays, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
    for (let b = 0; b < 2; b++) {
      B = new Float32Array(N * 12); const w = 4 * Math.PI / rays;
      for (let c = 0; c < N; c++) { const x = min[0] + (c % nx + .5) * cell, y = min[1] + ((c / nx | 0) % ny + .5) * cell, z = min[2] + ((c / nx / ny | 0) + .5) * cell, ro = c * 2.4 % 6.283, cr = Math.cos(ro), sr = Math.sin(ro);
        for (const d of dirs) { const dx = d[0] * cr - d[2] * sr, dy = d[1], dz = d[0] * sr + d[2] * cr; let t = .3, r = 0, g = 0, bl = 0, hit = false; for (; t < 26; t += .46) { const v = vi(x + dx * t, y + dy * t, z + dz * t); if (v < 0) break; if (solid[v]) { hit = true; const q = ce(x + dx * (t - .8), y + dy * (t - .8), z + dz * (t - .8)) * 12, ax = Math.abs(dx), ay = Math.abs(dy), az = Math.abs(dz), k = ay > ax && ay > az ? 2 : ax > az ? 1 : 3, s = -Math.sign(k === 2 ? dy : k === 1 ? dx : dz); r = Math.max(0, src[q] + s * src[q + k]) * alb[v * 3] / Math.PI; g = Math.max(0, src[q + 4] + s * src[q + 4 + k]) * alb[v * 3 + 1] / Math.PI; bl = Math.max(0, src[q + 8] + s * src[q + 8 + k]) * alb[v * 3 + 2] / Math.PI; break; } }
          if (!hit) { const k = dy > 0 ? 1 : .3; r = sky[0] * k; g = sky[1] * k; bl = sky[2] * k; } if (r + g + bl > 0) put(B, c, r * w, g * w, bl * w, dx, dy, dz); }
        if (!(c & 63) && due()) { yield 0; tick = performance.now(); } }
      for (let i = 0; i < src.length; i++) src[i] = S[i] + D[i] + B[i];
    }
    const T = [0, 1, 2].map(ch => { const a = new Uint16Array(N * 4); for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) a[i * 4 + k] = THREE.DataUtils.toHalfFloat(D[i * 12 + ch * 4 + k] + B[i * 12 + ch * 4 + k]); const t = new THREE.Data3DTexture(a, nx, ny, nz); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; });
    U.raw = { D, B, N, dim: [nx, ny, nz] };
    [U.giR.value, U.giG.value, U.giB.value] = T; U.giMin.value.set(...min); U.giSize.value.set(...size); return { cells: N, emitters: emitters.length };
  }
  /* gi.bin: Int8, 16 values per cell (R,G,B lamp light and sky, each as mean + direction), signed square root */
  function loadGI(buf, { min, size, dim, scale }) { const [nx, ny, nz] = dim, N = nx * ny * nz, q = new Int8Array(buf), L = new Uint16Array(256 * 16); for (let k = 0; k < 16; k++) for (let i = -128; i < 128; i++) { const v = i / 127; L[k * 256 + i + 128] = THREE.DataUtils.toHalfFloat(Math.sign(v) * v * v * scale[k]); }
    const T = [0, 1, 2, 3].map(ch => { const a = new Uint16Array(N * 4); for (let k = 0; k < 4; k++) { const o = (ch * 4 + k) * N, l = (ch * 4 + k) * 256 + 128; for (let i = 0; i < N; i++) a[i * 4 + k] = L[l + q[o + i]]; } const t = new THREE.Data3DTexture(a, nx, ny, nz); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; });
    [U.giR.value, U.giG.value, U.giB.value, U.giS.value] = T; U.giMin.value.set(...min); U.giSize.value.set(...size); }
  return { loadGI, fx, U, patch, probe, bakeGI, scenePass, air, main };
}

export { Realism };
