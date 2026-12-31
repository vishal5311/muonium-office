/* Everything that plays on a screen: 16 live tiles, drawn in GLSL, with typography laid over them from one canvas. */
export const TILES = [
  ['AI-generated film content', 'studios', 'High-fidelity visuals, cinematic environments and character animation, made to sit beside traditional footage.'],
  ['Ethical deepfake studio', 'studios', 'Consent-driven likeness models, de-aging and synthetic doubles that meet legal and brand-safety requirements.'],
  ['Digital avatars', 'studios', 'Multilingual spokespeople and interactive hosts for launches and product stories.'],
  ['AI voice & audio', 'studios', 'Lifelike, personalised audio that keeps a campaign speaking to each audience.'],
  ['Campaign localization', 'studios', 'One message, carried into every Indian language with fully licensed likeness models.'],
  ['Rapid previsualization', 'studios', 'Storyboards, test renders and voice samples early, so everyone is looking at the same film.'],
  ['Procedural worlds', 'gaming', 'Procedural complexity with artistic control: terrain, weather and layout that follow your direction.'],
  ['3D environments', 'gaming', 'AI-generated game environments, taken through to production-ready scenes.'],
  ['Unreal & Unity assets', 'gaming', 'Production-ready assets that drop into the engine you already use.'],
  ['NPC dialogue systems', 'gaming', 'Characters that answer in their own voice, inside the limits your writers set.'],
  ['Cinematic game trailers', 'gaming', 'Trailers directed like films, built from the world of the game itself.'],
  ['Web apps', 'tech', 'AI-powered software for creative platforms, in the browser.'],
  ['Mobile apps', 'tech', 'The same tools, designed for the phone from the start.'],
  ['SaaS platforms', 'tech', 'Multi-user products, from first prototype to running service.'],
  ['API systems', 'tech', 'Custom integrations and plugins for Unreal Engine, Unity and Adobe Creative Cloud.'],
  ['AI automation', 'tech', 'Pipelines that take over the repeat work so your team can stay on direction and craft.']
];
export const GLSL = `
float h11(float n){return fract(sin(n*127.1)*43758.5453);}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm2(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
mat2 rt(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float ell(vec3 p,vec3 r){float k0=length(p/r),k1=length(p/(r*r));return k0*(k0-1.)/k1;}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
/* layered valley at first light */
vec3 land(vec2 p,float t){
  float sx=.35+.05*sin(t*.1); vec2 s=vec2(sx,.12+.05*sin(t*.12)); float d=length(p-s);
  vec3 c=mix(vec3(.98,.62,.30),vec3(.12,.24,.46),smoothstep(-.1,1.,p.y+.12*fbm2(p*2.+t*.03)));
  c+=vec3(1.,.72,.38)*(.9*exp(-d*3.2)+smoothstep(.085,.075,d)*1.6);
  float cl=smoothstep(.5,.85,fbm2(vec2(p.x*1.3+t*.03,p.y*5.))); c=mix(c,vec3(1.,.74,.52),cl*.5*smoothstep(0.,.5,p.y));
  for(int i=0;i<6;i++){float f=float(i),y=.16-f*.18+(.34-f*.02)*(fbm2(vec2(p.x*(1.+f*.35)+f*9.+t*(.012+.014*f),f*3.))-.42);
    float m=smoothstep(.004,-.004,p.y-y); vec3 k=mix(vec3(.80,.52,.38),vec3(.035,.05,.07),pow(f/5.,.75)); k+=vec3(1.,.55,.25)*.35*exp(-abs(p.x-s.x)*1.6)*(1.-f/6.); k=mix(k,vec3(.95,.66,.44),(1.-f/6.)*.55*smoothstep(0.,-.35,p.y-y)); c=mix(c,k,m);} return c;}
/* a sculpted head */
float head(vec3 p){
  vec3 q=vec3(abs(p.x),p.yz); float d=ell(p-vec3(0,.16,-.06),vec3(.36,.42,.44));
  d=smin(d,ell(p-vec3(0,-.14,.08),vec3(.265,.36,.29)),.12);
  d=smin(d,ell(p-vec3(0,-.42,.20),vec3(.12,.09,.12)),.10);
  d=smin(d,ell(q-vec3(.19,-.06,.22),vec3(.10,.08,.10)),.09);
  d=smin(d,ell(q-vec3(.13,.115,.325),vec3(.13,.035,.06)),.05);
  d=-smin(-d,ell(q-vec3(.135,.035,.40),vec3(.075,.045,.07)),.05);
  d=smin(d,ell(q-vec3(.132,.032,.305),vec3(.052,.034,.05)),.015);
  d=smin(d,ell(p-vec3(0,-.02,.36),vec3(.036,.13,.06)),.05);
  d=smin(d,ell(p-vec3(0,-.10,.40),vec3(.055,.042,.062)),.035);
  d=smin(d,ell(p-vec3(0,-.215,.335),vec3(.095,.022,.045)),.022);
  d=smin(d,ell(p-vec3(0,-.262,.33),vec3(.08,.026,.045)),.022);
  d=smin(d,ell(q-vec3(.365,.0,-.03),vec3(.03,.10,.065)),.03);
  float nk=max(length((p.xz-vec2(0,-.10-.1*(p.y+.5))))-.175-.05*smoothstep(-.7,-1.,p.y),p.y+.25);
  d=smin(d,nk,.09); d=smin(d,ell(p-vec3(0,-1.16,-.12),vec3(.74,.30,.30)),.14); return d;}
vec3 bust(vec2 p,float t,float ang,int mode){
  vec3 ro=vec3(0,-.12,3.1),rd=normalize(vec3(p*.62,-2.2)); ro.xz*=rt(ang);rd.xz*=rt(ang);
  float d=1.9,h=1.;bool hit=false; for(int i=0;i<46;i++){h=head(ro+rd*d);if(h<.002){hit=true;break;}d+=h*.9;if(d>5.)break;}
  float gl=exp(-abs(length(p-vec2(0,.05))-.95)*5.); vec3 bg=mix(vec3(.02,.03,.05),vec3(.10,.15,.22),smoothstep(1.4,0.,length(p-vec2(.2,.1))));
  if(mode==1)bg=mix(vec3(.09,.035,.02),vec3(.62,.25,.10),smoothstep(1.5,.0,length(p-vec2(-.3,.2)))); if(!hit)return bg;
  vec3 x=ro+rd*d; vec2 e=vec2(.0035,0); vec3 n=normalize(vec3(head(x+e.xyy)-head(x-e.xyy),head(x+e.yxy)-head(x-e.yxy),head(x+e.yyx)-head(x-e.yyx)));
  vec3 l1=normalize(vec3(-.8,.7,.8)),l2=normalize(vec3(1.,.25,-.35)); l1.xz*=rt(ang);l2.xz*=rt(ang);
  float a=max(dot(n,l1),0.),b=pow(max(dot(n,l2)*.5+.5,0.),3.),f=pow(1.-max(dot(n,-rd),0.),3.),sp=pow(max(dot(reflect(rd,n),l1),0.),24.);
  vec3 c=vec3(.74,.50,.38)*(a*1.05+.05)+vec3(.12,.34,.62)*b*.8+vec3(.4,.7,1.)*f*.5+sp*.25;
  if(mode==1)c=vec3(.86,.60,.44)*(a+.06)+vec3(1.,.42,.16)*b*.8+vec3(1.,.7,.4)*f*.5+sp*.3;
  if(mode==0){ float cut=.75*sin(t*.5); float w=max(smoothstep(.07,.0,abs(fract(x.y*17.)-.5)),smoothstep(.07,.0,abs(fract(atan(x.x,x.z)*7.)-.5)));
    vec3 wire=vec3(.04,.07,.09)+vec3(.45,.86,1.)*w*(.35+.65*max(dot(n,-rd),0.)); c=mix(c,wire,step(cut,p.x)); c+=vec3(.6,.9,1.)*exp(-abs(p.x-cut)*60.)*1.2; }
  return c;}
/* voice */
vec3 wave(vec2 p,float t){vec3 c=mix(vec3(.04,.02,.05),vec3(.10,.04,.08),p.y*.5+.5);float env=exp(-p.x*p.x*.9);
  for(int i=0;i<9;i++){float f=float(i)/8.;float y=env*(.42-.18*f)*sin(p.x*(3.+f*5.)+t*(1.6+f)+f*4.)*(.5+.5*sin(t*1.1+f*3.+p.x*1.7));y+=env*.09*sin(p.x*26.+t*7.)*sin(t*2.3+f*5.);
    float d=abs(p.y-y); c+=mix(vec3(.95,.14,.15),vec3(1.,.62,.42),f)*(.0045/(d+.004)+.02*exp(-d*14.));}
  float b=step(.25,fract(p.x*16.)); float bh=.05+.22*env*vn(vec2(floor(p.x*16.)*3.1,t*5.)); c+=vec3(1.,.6,.3)*.28*b*step(abs(p.y+.62),bh*.5); return c;}
/* India-facing dotted globe */
vec3 globe(vec2 p,float t){vec3 c=mix(vec3(.02,.05,.09),vec3(.03,.13,.20),p.y*.5+.5);vec2 q=p-vec2(.35,-.02);float r=length(q)/.86; c+=vec3(.2,.6,.9)*.3*exp(-abs(r-1.)*9.);
  if(r<1.){vec3 n=vec3(q/.86,sqrt(1.-r*r));vec3 m=n;m.xz*=rt(t*.18);float la=asin(m.y),lo=atan(m.x,m.z);float rows=26.;float ro=floor(la/3.1416*rows+.5)/rows*3.1416;float cnt=max(floor(cos(ro)*52.),1.);vec2 g=vec2((fract(lo/6.2832*cnt)-.5)*6.2832/cnt*cos(ro),la-ro);
    float ld=smoothstep(.47,.53,fbm2(vec2(lo*1.7+4.,la*2.4+2.)));float dt=smoothstep(.034,.022,length(g));c=mix(c,vec3(.02,.06,.10),.7);c+=dt*mix(vec3(.10,.28,.38),vec3(.75,.95,1.),ld)*(.25+.75*n.z);}
  for(int i=0;i<6;i++){float f=float(i),a=f*1.05+t*.12;vec2 e=vec2(.35,-.02)+vec2(cos(a),sin(a*1.3)*.8)*.72,s=vec2(.35,-.02);float u=fract(t*.28+f*.17);vec2 m=mix(s,e,.5)+vec2(0,.32);vec2 z=mix(mix(s,m,u),mix(m,e,u),u);c+=vec3(1.,.6,.25)*.0016/(dot(p-z,p-z)+.0012);
    for(int k=1;k<8;k++){float w=u-float(k)*.03;if(w<0.)break;vec2 y=mix(mix(s,m,w),mix(m,e,w),w);c+=vec3(1.,.5,.2)*.0003/(dot(p-y,p-y)+.0008);}}
  return c;}
/* blocks city: mode 0 lit, mode 1 previs wire */
vec3 city(vec2 p,float t,int mode){
  vec3 ro=vec3(7.*sin(t*.1),5.6,7.*cos(t*.1)),ta=vec3(0,.6,0),w=normalize(ta-ro),u=normalize(cross(w,vec3(0,1,0))),v=cross(u,w),rd=normalize(p.x*u+p.y*v+2.1*w);
  vec3 bg=mode==1?mix(vec3(.05,.07,.09),vec3(.09,.13,.17),p.y*.5+.5):mix(vec3(.98,.60,.42),vec3(.36,.30,.55),p.y*.5+.5);
  float d=(ro.y-2.6)/-rd.y; if(rd.y>=0.)return bg; vec3 c=bg; d=max(d,0.);
  for(int i=0;i<90;i++){vec3 x=ro+rd*d;vec2 g=floor(x.xz/.62);vec2 f=(x.xz-(g+.5)*.62);float road=min(step(.5,mod(g.x,4.)),step(.5,mod(g.y,3.)));float hh=road*(.25+2.1*pow(h21(g+3.),3.)*exp(-dot(g,g)*.012)+.25*h21(g));
    if(x.y<hh&&max(abs(f.x),abs(f.y))<.27||x.y<0.){ if(x.y<=.0){x.y=0.;c=mode==1?vec3(.05,.08,.10)+vec3(.3,.6,.7)*.22*step(.46,max(abs(f.x),abs(f.y))/.62):mix(vec3(.42,.30,.32),vec3(.30,.22,.28),road); if(mode==0&&road<.5)c+=vec3(1.,.75,.4)*.5*step(.93,fract(x.x*.8+x.z*.8+t*.35))*step(abs(max(abs(f.x),0.)-.1),.04);}
      else{bool top=hh-x.y<.035;vec2 q=abs(f)/.27;bool sx=q.x>q.y;vec3 al=mix(vec3(.90,.66,.50),vec3(.42,.62,.72),h21(g+9.));if(mode==1){float ed=max(step(.93,min(q.x,q.y)),step(hh-x.y,.03));c=vec3(.08,.14,.18)*(top?1.5:sx?1.1:.7)+vec3(.42,.74,.86)*ed*.62;}
        else{c=al*(top?1.15:sx?.72:.42);if(!top){vec2 wn=fract(vec2(sx?f.y:f.x,x.y)*vec2(11.,11.));float on=step(.45,h21(floor(vec2(sx?f.y:f.x,x.y)*11.)+g*7.));c+=vec3(1.,.74,.36)*on*step(.3,wn.x)*step(.35,wn.y)*.55;}}}
      c=mix(c,bg,smoothstep(8.,19.,d));break;}
    d+=.085+.03*float(i>50);} return c;}
/* terrain */
float th(vec2 p){float h=0.,a=1.;mat2 m=mat2(1.6,1.2,-1.2,1.6);p*=.35;for(int i=0;i<5;i++){float n=vn(p);n=1.-abs(n*2.-1.);h+=a*n*n;a*=.46;p=m*p;}return h*1.15-1.1;}
vec3 terr(vec2 p,float t){vec3 ro=vec3(t*.35,1.45,t*.6),rd=normalize(vec3(p.x+.12,p.y*1.-.22,1.7));vec3 sun=normalize(vec3(.5,.22,1.));float s=max(dot(rd,sun),0.);
  vec3 sky=mix(vec3(.60,.86,.92),vec3(.10,.30,.52),smoothstep(-.1,.6,rd.y))+vec3(1.,.72,.42)*(pow(s,7.)*.6+pow(s,300.)*2.);float d=.2;vec3 c=sky;
  for(int i=0;i<64;i++){vec3 x=ro+rd*d;float h=x.y-th(x.xz);if(h<.004*d){vec2 e=vec2(.03,0);vec3 n=normalize(vec3(th(x.xz-e)-th(x.xz+e),.06,th(x.xz-e.yx)-th(x.xz+e.yx)));float df=max(dot(n,sun),0.);
    vec3 al=mix(vec3(.30,.24,.18),vec3(.13,.32,.17),smoothstep(.55,.85,n.y));al=mix(al,vec3(.9,.93,.96),smoothstep(.35,.6,x.y+.2*n.y)*smoothstep(.4,.7,n.y));c=al*(df*vec3(1.6,1.15,.75)+vec3(.20,.30,.42)*(.5+.5*n.y));c=mix(c,sky,1.-exp(-d*d*.012));break;}d+=max(h*.42,.02*d);if(d>18.)break;} return c;}
/* asset turntable */
vec3 gem(vec2 p,float t){vec3 bg=mix(vec3(.10,.10,.13),vec3(.34,.33,.38),smoothstep(1.4,0.,length(p-vec2(0,.2))));vec3 ro=vec3(0,.35,4.),rd=normalize(vec3(p-vec2(0,.05),-2.4));float d=2.;bool hit=false;vec3 x;
  float a=t*.5; for(int i=0;i<60;i++){x=ro+rd*d;x.xz*=rt(a);float ang=atan(x.x,x.z);vec2 q=vec2(length(x.xz)-.82,x.y);q*=rt(ang*1.5);q.y=abs(q.y)-.26;float h=length(q)-.17;q*=rt(ang*2.);if(h<.002){hit=true;break;}d+=h*.6;if(d>6.)break;}
  if(!hit){float g=(-.95-ro.y)/rd.y;if(rd.y<0.&&g>0.){vec3 f=ro+rd*g;bg=mix(bg,vec3(.05),.65*exp(-dot(f.xz,f.xz)*.7));vec2 gr=abs(fract(f.xz*1.5)-.5);bg+=.05*step(.48,max(gr.x,gr.y))*exp(-dot(f.xz,f.xz)*.2);}return bg;}
  vec3 dx=dFdx(x),dy=dFdy(x);float ang=atan(x.x,x.z);vec3 cc=vec3(sin(ang)*.82,0,cos(ang)*.82);vec2 lq=vec2(length(x.xz)-.82,x.y);lq*=rt(ang*1.5);vec2 nq=normalize(vec2(lq.x,abs(lq.y)-.26));nq.y*=sign(lq.y);nq*=rt(-ang*1.5);vec3 n=normalize(vec3(sin(ang)*nq.x,nq.y,cos(ang)*nq.x));n.xz*=rt(-a);
  vec3 r=reflect(rd,n);float e=smoothstep(.1,.9,r.y)+.6*smoothstep(.75,.8,sin(r.x*3.+1.))*step(0.,r.y);float side=step(0.,sin(ang*3.+t*.0));vec3 al=mix(vec3(1.,.66,.32),vec3(.55,.72,.80),side);return al*(.12+.95*e+.35*max(dot(n,normalize(vec3(-.5,.8,.6))),0.))+pow(1.-max(dot(n,-rd),0.),4.)*.5;}
/* planet */
vec3 planet(vec2 p,float t){vec3 c=vec3(.012,.014,.03)+vec3(.9)*step(.9975,h21(floor(p*190.)))*(.4+.6*h21(floor(p*190.)+3.));c+=vec3(.16,.06,.12)*fbm2(p*1.6+t*.02)*.7;vec2 q=p-vec2(.3,-.55);float R=1.12,r=length(q);
  vec3 L=normalize(vec3(-.75,.62,.12));if(r<R){vec3 n=vec3(q,sqrt(R*R-r*r))/R;vec3 m=n;m.xz*=rt(t*.05);float f=fbm2(vec2(atan(m.x,m.z)*2.,m.y*4.)+fbm2(m.xy*5.));float df=max(dot(n,L),0.);vec3 al=mix(vec3(.70,.32,.16),vec3(.95,.76,.52),f);c=al*df*1.5;float ci=smoothstep(.62,.72,vn(m.xy*26.))*smoothstep(.06,-.05,dot(n,L));c+=vec3(1.,.7,.35)*ci*.7;c+=vec3(1.,.55,.3)*pow(1.-n.z,3.)*smoothstep(-.2,.5,dot(n,L));}
  else c+=vec3(1.,.5,.25)*.6*exp(-(r-R)*9.)*smoothstep(-.3,.8,dot(normalize(q),L.xy));
  vec2 s=vec2(-1.3+mod(t*.12,2.8),.38+.1*sin(t*.3));float dd=seg(p,s,s-vec2(.5,.04));c+=vec3(.6,.85,1.)*(.0016/(dd+.003))*smoothstep(-.52,0.,p.x-s.x)*step(p.x,s.x+.01);c+=vec3(1.)*.0009/(dot(p-s,p-s)+.0004);return c;}
float rr(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
/* interface tiles */
vec3 ui(vec2 p,float t,int k){vec3 c=mix(vec3(.05,.08,.11),vec3(.08,.15,.20),p.y*.5+.5);float A=1.78;
  if(k==11){float o=rr(p-vec2(0,.05),vec2(1.3,.72),.05);c=mix(c,vec3(.93,.92,.88),smoothstep(.006,0.,o));c=mix(c,vec3(.12,.18,.22),step(o,0.)*step(.66,p.y));for(int i=0;i<3;i++)c=mix(c,vec3(.95,.55,.3),smoothstep(.02,.012,length(p-vec2(-1.2+.08*float(i),.715))));
    vec2 b=p-vec2(-.95+.0,0.);c=mix(c,land((p-vec2(.36,.24))*2.4,t),smoothstep(.006,0.,rr(p-vec2(.36,.24),vec2(.84,.34),.03)));for(int i=0;i<5;i++){float w=.18+.1*h11(float(i));c=mix(c,vec3(.55,.60,.62),smoothstep(.006,0.,rr(p-vec2(-1.17+w,.5-.17*float(i)),vec2(w,.022),.02)));}
    for(int i=0;i<3;i++){float hv=smoothstep(.8,1.,sin(t*.9-float(i)*2.1));c=mix(c,mix(vec3(.80,.82,.80),vec3(.16,.52,.62),hv),smoothstep(.006,0.,rr(p-vec2(-.24+.6*float(i),-.36+.03*hv),vec2(.24,.18),.03)));}
    vec2 cu=vec2(-.2+.6*(1.+cos(t*.9)),-.42);c=mix(c,vec3(.05),smoothstep(.03,.022,length(p-cu)));}
  else if(k==12){for(int i=0;i<3;i++){float f=float(i)-1.;vec2 q=p-vec2(f*.72,.04+.05*sin(t*.8+f*1.4));float o=rr(q,vec2(.27,.60),.07);c=mix(c,vec3(.02),smoothstep(.03,.02,o));if(o<-.02){vec2 z=q;z.y+=mod(t*.12+f*.3,1.);vec3 s=i==0?bust(q*2.3+vec2(0,-.1),t,.5*sin(t*.4),1):i==1?wave(q*2.2,t):vec3(.94,.91,.86);if(i==2){float r=mod(z.y,.24)-.12;s=mix(s,mix(vec3(.18,.50,.60),vec3(.98,.62,.36),h11(floor(z.y/.24))),smoothstep(.006,0.,rr(vec2(q.x,r),vec2(.21,.09),.03)));}c=s;}}}
  else if(k==13){vec2 q=p+vec2(0,.05);for(int i=0;i<24;i++){float f=float(i),x=-1.35+f*.117,h=(.16+.55*vn(vec2(f*.22+t*.25,2.))+.012*f);c=mix(c,mix(vec3(.10,.38,.46),vec3(1.,.62,.32),step(17.5,f)),smoothstep(.006,0.,rr(q-vec2(x,-.52+h*.5),vec2(.038,h*.5),.012)));}
    float y=.28+.22*(fbm2(vec2(q.x*1.6+t*.4,3.))-.5)*2.;c+=vec3(.8,.95,1.)*.006/(abs(q.y-y)+.006);c+=vec3(.2,.5,.6)*.12*step(q.y,y)*smoothstep(-.6,.5,q.y);}
  else if(k==14){vec2 P[7];P[0]=vec2(-1.2,.1);P[1]=vec2(-.5,.52);P[2]=vec2(-.5,-.36);P[3]=vec2(.2,.1);P[4]=vec2(.85,.55);P[5]=vec2(.95,.05);P[6]=vec2(.85,-.45);
    for(int i=0;i<8;i++){vec2 a=i<2?P[0]:i<4?P[i-1]:P[3],b=i==0?P[1]:i==1?P[2]:i<4?P[3]:i==4?P[4]:i==5?P[5]:i==6?P[6]:P[4];float m=(a.x+b.x)*.5;float d=1e9,u=fract(t*.45+float(i)*.21);vec2 pr=a;for(int j=1;j<=10;j++){float s=float(j)/10.;vec2 q=mix(a,b,vec2(s,smoothstep(0.,1.,s)));d=min(d,seg(p,pr,q));pr=q;}c+=vec3(.25,.6,.7)*.5*smoothstep(.012,.0,d);vec2 z=mix(a,b,vec2(u,smoothstep(0.,1.,u)));c+=vec3(1.,.65,.3)*.0016/(dot(p-z,p-z)+.0006);}
    for(int i=0;i<7;i++){float o=rr(p-P[i],i==3?vec2(.2,.15):vec2(.14,.09),.03);c=mix(c,i==3?vec3(1.,.62,.30):vec3(.13,.30,.36),smoothstep(.006,0.,o));c+=vec3(.6,.9,1.)*.35*smoothstep(.008,0.,abs(o));}}
  else {float ln=floor((p.y+t*.16)*11.),y=fract((p.y+t*.16)*11.);float x=(p.x+1.5);float ind=.16*floor(h11(ln*1.7)*4.);float g=floor(x*28.);float len=ind+.35+1.5*h11(ln+.3);float on=step(ind,x)*step(x,len)*step(.32,y)*step(y,.74)*step(.22,h21(vec2(floor(g*.27+h11(ln)*3.),ln)));vec3 k3=mix(vec3(.45,.82,.90),vec3(1.,.66,.36),step(.66,h21(vec2(floor(g*.27),ln*3.))));k3=mix(k3,vec3(.78,.84,.80),step(.5,h21(vec2(floor(g*.27)+4.,ln))));c=vec3(.03,.045,.06);c+=k3*on*.85*smoothstep(.1,.5,abs(p.y+.9)+.2);c+=vec3(.2,.5,.6)*.18*exp(-abs(p.y-.1)*14.);}
  return c;}
vec3 tile(int k,vec2 p,float t){
  if(k==0)return land(p,t); if(k==1)return bust(p*1.02,t,.35*sin(t*.35),0); if(k==2)return bust(p*1.05,t,.9*sin(t*.32),1); if(k==3)return wave(p,t); if(k==4)return globe(p,t);
  if(k==5)return city(p,t,1); if(k==6)return terr(p,t); if(k==7)return city(p,t+20.,0); if(k==8)return gem(p,t); if(k==9)return bust(p*1.1+vec2(-.55,0.),t,-.5+.2*sin(t*.5),0)*vec3(.9,1.,.95); if(k==10)return planet(p,t); vec3 c=ui(p,t,k);float m=smoothstep(0.,.10,c.b-c.r)*step(1.2,float(k==12?0:2));return mix(c,vec3(c.b*1.02,c.r+.22*(c.g-c.r),c.r+.26*(c.g-c.r)),m);}
`;
/* the twelve wall clips and the stills, in sheet order */
export const CLIPS = ['The golden city', 'The archer', 'The long road', 'The throne', 'Under the flame tree', 'The map to Rameswaram', 'The crown prince', 'Light through the forest', 'Before the battle', 'Morning in exile', 'Mist on the hills', 'Cold Gilt'];
export const FRAMES = ['Highway: rush hour', 'Highway: the call', 'Highway: the numbers', 'Highway: the launch'];
/* static typography for the 16 tiles */
export function chrome(THREE, serif, sans) {
  const c = document.createElement('canvas'); c.width = 3072; c.height = 1728; const g = c.getContext('2d'); g.scale(1.5, 1.5);
  TILES.forEach(([name], i) => { const x = i % 4 * 512, y = (i >> 2) * 288; g.save(); g.beginPath(); g.rect(x, y, 512, 288); g.clip(); g.translate(x, y);
    const lg = g.createLinearGradient(0, 170, 0, 288); lg.addColorStop(0, 'rgba(8,6,8,0)'); lg.addColorStop(1, 'rgba(8,6,8,.78)'); g.fillStyle = lg; g.fillRect(0, 170, 512, 118);
    g.fillStyle = '#fbf4e8'; g.font = `400 32px ${serif}`; g.fillText(name, 26, 258);
    if (i === 4) { g.font = `300 27px ${serif}, "Noto Sans Tamil", "Noto Sans", sans-serif`; ['வணக்கம்', 'नमस्ते', 'నమస్కారం', 'ನಮಸ್ಕಾರ', 'നമസ്കാരം', 'নমস্কার'].forEach((w, k) => { g.fillStyle = k ? 'rgba(251,244,232,.72)' : '#f3b45a'; g.fillText(w, 26, 48 + k * 31); }); }
    if (i === 9) { g.fillStyle = 'rgba(8,14,18,.72)'; g.beginPath(); g.roundRect(26, 40, 236, 150, 10); g.fill(); g.font = `400 18px ${sans}`; g.fillStyle = '#f3b45a'; g.fillText('Gatekeeper', 44, 70); g.fillStyle = '#eef4f2'; ['The bridge is closed', 'after dark, traveller.', 'Unless you brought light.'].forEach((s, k) => g.fillText(s, 44, 102 + k * 27)); }
    g.restore(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/* the main reel: seven beats, one idea each. text(t) draws the live titles */
export const REEL = [
  { k: 0, d: 6, big: 'Cinematic storytelling', small: 'for campaigns, creators and studios' },
  { k: 1, d: 5.5, big: 'Consent first', small: 'Ethical deepfake studio' },
  { k: 3, d: 5, big: 'A voice for every line', small: 'AI voice & audio' },
  { k: 4, d: 7, words: ['வணக்கம்', 'नमस्ते', 'నమస్కారం', 'ನಮಸ್ಕಾರ', 'നമസ്കാരം', 'নমস্কার', 'Hello'], small: 'Campaign localization' },
  { k: 5, k2: 7, d: 6, big: 'See it before you shoot it', small: 'Rapid previsualization' },
  { k: 6, d: 6, big: 'Worlds, on direction', small: 'AI-generated film content' }
];
const total = REEL.reduce((a, r) => a + r.d, 0);
export function beat(t) { t = ((t % total) + total) % total; for (let i = 0; i < REEL.length; i++) { if (t < REEL[i].d) return { i, u: t, r: REEL[i], next: REEL[(i + 1) % REEL.length] }; t -= REEL[i].d; } }
const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 4);
export function drawTitles(g, W, H, t, serif, sans) {
  const { u, r } = beat(t), out = Math.min(1, Math.max(0, (r.d - .35 - u) / .4)); g.clearRect(0, 0, W, H); g.textBaseline = 'alphabetic';
  const s = H / 430; g.fillStyle = '#fff6e8';
  if (r.words) { const n = Math.min(r.words.length - 1, Math.floor(u / .92)), a = ease((u - n * .92) / .5) * out; g.globalAlpha = a; g.font = `300 ${84 * s}px ${serif}, "Noto Sans Tamil", "Noto Sans", sans-serif`; g.fillText(r.words[n], 60 * s, H * .56 + (1 - a) * 34 * s); }
  else { const w = r.big.split(' '); g.font = `200 ${70 * s}px ${serif}`; let x = 60 * s, y = H * .8 - 30 * s; w.forEach((k, i) => { const a = ease((u - .35 - i * .13) / .8) * out; g.globalAlpha = a; g.fillText(k, x, y + (1 - a) * 30 * s); x += g.measureText(k + ' ').width; }); }
  g.globalAlpha = ease((u - .9) / .8) * out * .85; g.font = `400 ${23 * s}px ${sans}`; g.fillText(r.small, 62 * s, H * .8 + 14 * s);
  g.globalAlpha = .5; g.fillRect(60 * s, H * .9, (W - 120 * s) * u / r.d, 1.5 * s); g.globalAlpha = 1;
}
