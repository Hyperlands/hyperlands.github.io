// 场景「银河与萤火」（夏季夜晚）：天色、银河、一颗颗算的星、流星、薄云 / 远山、近林和雾 / 静水倒影 / 两岸的草和鸢尾 / 萤火虫。一块画布
// 照片只给银河的云气、山、草和花的样子；星、云的聚散、雾、水、草怎么弯、谁被萤火照亮都是算的。天上的先画进一张小图，水里从那儿取倒影，所以永远同步
homeScenes['milky-way'].mount = function (box, opt) {
  'use strict';
  box.classList.add('s-milky');
  var G = SceneGL.create(box);
  if (!G) { box.classList.add('no-gl'); return { ready: Promise.resolve(), start: function () {}, stop: function () {}, destroy: function () {} }; }  // 静态图见 scene.css
  var gl = G.gl, X = SceneGL.glsl;
  // 图集里每一片：左、上、宽、高，根在哪（plants.avif 的像素，由 plants.py 打印）。0～4 草丛，5～10 鸢尾，11 12 矮草，13 14 灌木，15～17 草带
  var FR = [[834,14,198,440,90.3],[1692,14,278,371,149.1],[1436,14,242,398,178.3],[1180,14,242,402,48.1],[14,492,248,270,128],[406,14,118,445,60.6],[14,14,162,464,89.5],[700,14,120,442,55.1],[190,14,202,453,102.4],[1046,14,120,440,61],[538,14,148,444,60.3],[1046,776,602,136,301],[14,954,602,136,301],[14,776,483,164,241.5],[511,776,521,147,260.4],[276,492,483,242,241.3],[773,492,489,242,244.4],[1276,492,503,242,251.7]], ATLAS = [2048, 1104];
  // 岸：横坐标是离画面正中多少屏宽，纵坐标是根在地平线下多少屏高（越大越近）。land 山谷图的高宽比；iris 花多的几处 [x, 深, 多大一片]；bush 灌木 [x, 深, 高是深的几倍]
  var sizes = {
    p: { land: .21912, near: .150, banks: [[[-.66,.008],[-.34,.013],[-.19,.028],[-.155,.038],[-.20,.050],[-.32,.064],[-.44,.078],[-.66,.086]], [[.66,.008],[.38,.013],[.26,.028],[.232,.040],[.262,.054],[.268,.080],[.30,.114],[.355,.138],[.44,.148],[.66,.150]]],
      iris: [[.36,.075,.09],[.44,.094,.08],[-.37,.044,.09]],
      bush: [[.47,.024,1.9],[.40,.040,1.05],[-.50,.022,1.9],[-.43,.034,.95],[.33,.021,1.0]] },
    l: { land: .18566, near: .42, banks: [[[-.62,.010],[-.25,.017],[-.14,.042],[-.112,.062],[-.16,.082],[-.28,.112],[-.42,.145],[-.62,.17]], [[.62,.010],[.30,.016],[.165,.030],[.118,.048],[.126,.080],[.145,.130],[.170,.190],[.235,.265],[.32,.335],[.40,.395],[.62,.43]]],
      iris: [[.20,.105,.08],[.30,.13,.09],[.42,.10,.10],[.24,.19,.06],[-.20,.06,.08]],
      bush: [[.20,.050,1.35],[.29,.036,1.15],[.41,.030,1.6],[.49,.050,1.3],[-.26,.043,1.35],[-.40,.036,1.7],[-.50,.050,1.4],[.35,.066,.75]] }
  };

  // —— 着色器共用：天空坐标、薄云、山挡住哪里 ——
  var VIEW = X.noise + `
uniform vec3 uR;         // 宽、高（CSS 像素），每个 CSS 像素几个点
uniform vec4 uT;         // 时间，滚动 0～1，两层薄云各飘了多远
uniform vec4 uQ;         // 银河图的中线 x、地平线 y、图宽（CSS 像素），没滚动时地平线以上多高
uniform vec4 uRo;        // 天转了多少（cos sin），绕哪一点转（以图宽为单位）
uniform vec4 uLa;        // 山谷图：左、上、宽、高
uniform vec4 uMirR;      // 倒影小图盖住的 左、宽、高，地平线 y
uniform float uVe;       // 薄云有多浓：刚打开时没有，之后才来
uniform float uUp;       // 开场：星空从地平线往上亮到哪 0～1
uniform sampler2D uGa,uCi,uLand;uniform float uHv;   // uHv：银河换成大图后，写死层数的取样要多退 log2(up) 层
vec2 at(vec4 f){return vec2(f.x,-f.y)/uR.z+vec2(0,uR.y);}
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
// 天空坐标：银河和星都定在这上面，一起极慢地转。y 从地平线往上
vec2 heaven(vec2 p){vec2 a=vec2(p.x-uQ.x,uQ.y-p.y)/uQ.z-uRo.zw;return vec2(a.x*uRo.x+a.y*uRo.y,a.y*uRo.x-a.x*uRo.y)+uRo.zw;}
vec2 earth(vec2 q){vec2 a=q-uRo.zw;a=vec2(a.x*uRo.x-a.y*uRo.y,a.y*uRo.x+a.x*uRo.y)+uRo.zw;return vec2(uQ.x+a.x*uQ.z,uQ.y-a.y*uQ.z);}
vec3 galaxy(vec2 q,float lod){vec2 u=vec2(q.x+.5,1.-(q.y+.055)/1.3331);if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return vec3(0);return textureLod(uGa,u,lod+step(.5,lod)*uHv).rgb;}
float shown(float h){return smoothstep(0.,.42,uUp*1.45-h*1.02);}
// 高空薄云 0～1：照片只当丝缕的纹理，哪里有由慢慢变的一张大图定
float veil(vec2 p,float lod){
  float h=(uQ.y-p.y)/uQ.w,m=min(h,1.);vec2 a=vec2((p.x-uQ.x)/uR.y,-(m*(2.1-.6*m)+(h-m)*.9)*uQ.w/uR.y),wa=a-vec2(uT.z,0.),wb=a-vec2(uT.w,0.);
  vec4 n=noise(wa*vec2(1.25,2.6)+vec2(9.,uT.x*.006));
  float d=textureLod(uCi,wa*vec2(.80,1.45)+vec2(.2,.05),lod).r*.62+textureLod(uCi,wb*vec2(.47,1.05)+vec2(.55,.42),lod).r*.55;
  return smoothstep(0.,.80,d-(1.00-(.54+(n.x-.5)*1.25+(n.y-.5)*.35)*.95))*smoothstep(0.,.10,h)*uVe;
}
float ridge(vec2 p){vec2 u=(p-uLa.xy)/uLa.zw;if(u.y<0.||p.y>uQ.y)return p.y>uQ.y?1.:0.;return smoothstep(.03,.27,texture(uLand,clamp(u,vec2(.001),vec2(.999))).a);}
`;
  // 地平线以上的整幅景：天色、银河、薄云、山、雾
  var WORLD = VIEW + `
vec3 dome(float h,float x){
  vec3 c=mix(vec3(.300,.385,.360),vec3(.192,.278,.330),smoothstep(0.,.12,h));c=mix(c,vec3(.102,.172,.262),smoothstep(.08,.36,h));c=mix(c,vec3(.040,.088,.165),smoothstep(.30,.68,h));c=mix(c,vec3(.018,.048,.104),smoothstep(.60,1.10,h));
  return c*mix(vec3(.88,.96,.98),vec3(1.10,1.02,1.06),smoothstep(-.1,1.1,x));
}
float puff(vec2 q,float s){return fbm(q*vec2(1.,2.6)+vec2(-uT.x*s,uT.x*s*.12))*.62+fbm(q*vec2(2.3,5.2)+vec2(-uT.x*s*1.7,-uT.x*s*.2)+5.)*.38;}
vec3 world(vec2 p){
  float h=(uQ.y-p.y)/uQ.w,x=p.x/uR.x,on=shown(h);vec3 sky=dome(h,x)*mix(.34,1.,smoothstep(0.,.5,uUp*1.3-h*.35)),c=sky;
  vec2 u=(p-uLa.xy)/uLa.zw;vec4 l=u.y>0.?texture(uLand,clamp(u,vec2(.001),vec2(.999))):vec4(0);float cov=smoothstep(.03,.27,l.a);
  if(cov<1.){
    vec2 q=heaven(p);q+=(noise(q*9.+uT.x*.006).xy-.5)*.0016;float d=veil(p,.0);
    vec3 e=galaxy(q,0.);float w=lum(galaxy(q,5.6)),E=lum(e),breath=.94+.12*noise(q*2.6+vec2(uT.x*.018,-uT.x*.011)).x;    // 云气一片片极慢地明暗
    c*=1.-.62*clamp((w*1.15-E)*1.5,0.,1.)*on*(1.-d*.6);                                                                       // 暗带比旁边的天还暗
    e=mix(vec3(E),e,.88)*vec3(1.,.97,1.02);e*=mix(.70,1.,smoothstep(.02,.22,h))*breath;
    e=.98*(1.-exp(-e*1.06));c+=e*on*(1.-.40*d)*(1.-c*.35);
    // 薄云：本身是淡淡的灰蓝，朝着银河的薄边被它照亮，厚处暗一点
    vec3 lit=galaxy(q,5.2);float to=veil(p+vec2((q.x*.2+.03)*-uR.y*.30,uR.y*.012),1.),edge=clamp(.42+(d-to)*1.9,0.,1.)*(1.-.45*d);
    c=mix(c,sky*1.10+vec3(.034,.046,.066)+(lit*vec3(.80,.86,1.)+vec3(.050,.062,.080))*edge*1.25,d*.74*(1.-.52*smoothstep(.08,.34,w)));
  }
  if(cov>0.){
    float dep=clamp((texture(uLand,vec2(clamp(u.x,.001,.999),min(u.y+.012,.999))).a-.31)/.69,0.,1.),up=(uQ.y-p.y)/uLa.w,g=lum(l.rgb);
    vec3 m=mix(l.rgb,vec3(g),.35)*mix(vec3(.60,.80,.98),vec3(.70,.80,.98),dep)*mix(.92,.86,dep)+vec3(.007,.014,.022);
    m=mix(m,sky*vec3(.52,.55,.62),dep*(.22+.42*exp(-max(up,0.)*4.)));
    float top=lum(sky)*mix(.50,.74,dep);m*=min(1.,top/max(lum(m),.001));                                                 // 山不许比背后的天亮
    m*=mix(.42,1.,smoothstep(0.,.6,uUp));
    float f=smoothstep(.36,.80,puff(vec2(x*uR.x,p.y-uQ.y)/uLa.w*1.05,.045))*dep*exp(-max(up,0.)*5.0)*1.9;                  // 山谷里的雾，在近林背后
    m=mix(m,sky*vec3(.84,.86,.90)+vec3(.012,.016,.018),clamp(f,0.,.86)*mix(.2,1.,uUp));
    c=mix(c,m,cov);
  }
  return c;
}
// 贴着湖面的一层薄雾：地平线上下都有，慢慢往一边流
vec2 mist(vec2 p){
  float e=(uQ.y-p.y)/uLa.w,x=p.x/uLa.w,n=puff(vec2(x*.95,e*1.4),.060),t=.15+.15*noise(vec2(x*.8-uT.x*.03,2.)).x;
  float a=smoothstep(.24,.70,n)*(e>0.?exp(-pow(e/t,2.)):exp(-pow(e/.075,2.)));return vec2(a*(.80+.35*exp(-pow((p.x/uR.x-.54)/.26,2.)))*mix(.15,1.,uUp),n);
}
vec3 fog(vec3 c,vec2 p){vec2 m=mist(p);return mix(c,dome(.06,p.x/uR.x)*(.60+.42*smoothstep(.4,.8,m.y)),m.x*.74);}
`;
  var mirP = G.program(WORLD + `
layout(location=0) out vec4 o;layout(location=1) out vec4 o1;uniform vec2 uMz;
void main(){vec2 u=gl_FragCoord.xy/uMz,p=vec2(uMirR.x+u.x*uMirR.y,uMirR.w-u.y*uMirR.z);o=vec4(fog(world(p),p),1);o1=vec4(0);}`);

  // —— 整幅：上面是景，下面是水 ——
  var main = G.program(WORLD + X.lake.replace('uniform vec4 uMirR;', '').replace(/uSt/g, 'uT') + `
out vec4 o;
uniform sampler2D uMiS,uBk;  // 倒影小图里只有星和流星的那一张；岸上草木的倒影
uniform vec4 uTx[2];         // 字块的位置，见 gl.js 的 G.text()
uniform float uSq;           // 往下滚时倒影压扁一点：第二屏还看得见银河
vec3 cap(vec3 c,float top,float m){float l=dot(c*c,vec3(.2126,.7152,.0722))+1e-4,k=l*pow(1.+pow(l/top,4.),-.25);return c*mix(1.,sqrt(k/l),m);}   // 亮处柔和封顶，暗处不动
float near(vec2 p,float r){float m=0.;for(int i=0;i<2;i++){vec2 d=max(abs(p-uTx[i].xy)-uTx[i].zw,0.);m=max(m,1.-smoothstep(0.,1.,length(d)/r));}return m;}
vec4 star(vec2 q,float lod){vec2 u=vec2((q.x-uMirR.x)/uMirR.y,max(q.y,0.)/(uMirR.z*uSq));return textureLod(uMiS,vec2(u.x,min(u.y,.995)),lod);}
void main(){
  vec2 p=at(gl_FragCoord);vec3 c;
  if(p.y<uQ.y)c=world(p);
  else{
    vec2 wv;float dy=max(p.y-uQ.y,.3),el=dy/uR.y;c=lake(p,vec2(0),wv);
    // 水里的星：单独一张，拉成竖着的一小段，被水纹扯碎；挨着字的地方收掉，免得看成标点
    vec2 k=vec2((p.x-uLk.x)/uLk.y,1.);vec3 v=normalize(vec3(k.x,-dy/uLk.y,1.)),n=normalize(vec3(0.,1.,-clamp(wv.y*.34,-.012,.012))),r=reflect(v,n);r.y=abs(r.y);      // 只让水纹上下挪它，横着不挪：永远是直的，断成几截也在一条竖线上
    vec2 q=vec2(p.x,uLk.y*r.y/max(r.z,.2)),st=vec2(0.,uMirR.z/float(textureSize(uMiS,0).y)*2.4);
    vec3 s=(star(q,.4).rgb*.34+(star(q+st,.5).rgb+star(q-st,.5).rgb)*.26+(star(q+st*2.,.8).rgb+star(q-st*2.,.8).rgb)*.17)*(.35+1.3*smoothstep(.30,.66,noise(vec2(p.x/uR.y*26.,p.y/uR.y*230.+uT.x*.5)).x));
    float me=0.,bl=uR.y*.0042;vec2 q0=vec2(p.x,dy+(q.y-dy)*.22);for(int i=-4;i<=4;i++)me+=star(q0+vec2(0.,float(i)*bl),3.2).a*exp(-float(i*i)*.10);     // 流星：竖着抹开成一片柔光
    s+=vec3(.86,.95,1.)*me*.42*(.55+.75*noise(vec2(p.x/uR.y*5.,p.y/uR.y*120.+uT.x*.4)).y);
    float t2=smoothstep(.0,.55,uT.y),hu=near(p,uR.y*.05),sp=p.y/uR.y-(1.-uT.y);
    s*=1.-.96*max(hu,smoothstep(-.02,.10,sp)*(1.-smoothstep(.36,.46,abs(p.x/uR.x-.5)))*.88);
    float dk=smoothstep(.02,.46,el);
    c=mix(c,lum(c)*vec3(.80,.96,1.16),.14*(1.-t2))*mix(mix(vec3(.80,.82,.84),vec3(.36,.38,.41),dk),vec3(.98,.94,.98),t2*.92);                     // 越靠近脚下，倒影越淡、水越深
    c+=s*mix(mix(.62,.34,dk),.80,t2);
    c+=vec3(.010,.017,.027)*(.6+.8*dk);
    c*=1.+clamp(wv.y*7.,-.22,.34)*(1.-.5*dk);                                                              // 水纹迎光的一面微微亮
    vec2 bu=(p+vec2(wv.x*.9,wv.y*.55)*uR.y*.55*(.12+el*1.6))/uR.xy;vec4 b=textureLod(uBk,vec2(bu.x,1.-bu.y),.3+el*2.);c=c*(1.-b.a*.94)+b.rgb;
  }
  if(p.y>uQ.y){float e=(p.y-uQ.y)/uR.y;c+=vec3(.105,.140,.150)*exp(-e/.0045)*smoothstep(0.,.0008,e)*exp(-pow((p.x/uR.x-.56)/.24,2.))*(.45+.9*noise(vec2(p.x/uR.y*7.+uT.x*.05,e*900.)).z)*mix(.2,1.,uUp);}   // 远岸脚下一线水映着天光
  c=mix(c,fog(c,p),step(-.02*uR.y,uQ.y+.12*uR.y-p.y));
  if(p.y>uQ.y){float m=near(p,uR.y*.16);c=cap(c,.175,m*m);c=cap(c,.122,smoothstep(-.16,.10,p.y/uR.y-(1.-uT.y)));}
  else{c=cap(c,.140,near(p,uR.y*.12)*step(uR.y,uR.x));if(uR.x<1000.)c=cap(c,.135,1.-smoothstep(58.,150.,p.y+uT.y*uR.y));}   // 小屏的顶栏压在银河上：整条天往上柔和收住
  o=vec4(dither(clamp(c,0.,1.),gl_FragCoord.xy,fract(uT.x)),1.);
}`);

  // —— 星：一颗一个小方片，总光量不变，所以慢慢移动也不会因为取样乱闪。同一批画两次：天上、倒影小图 ——
  var PUT = `
uniform float uMi;   // 1 是画进倒影小图
vec4 put(vec2 p){return uMi>.5?vec4((p.x-uMirR.x)/uMirR.y*2.-1.,(uMirR.w-p.y)/uMirR.z*2.-1.,0,1):vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0,1);}
`;
  var stars = G.program(VIEW + `
in vec2 q,pp;in vec4 k;layout(location=0) out vec4 o;layout(location=1) out vec4 o1;uniform float uMi;
void main(){float r=dot(q,q),a=exp(-r*.5)*k.w;if(k.w>.9){float d=sqrt(r);a+=.085*k.w/(1.+r*.28)*smoothstep(9.5,3.,d);}
  if(a<.002)discard;a*=1.-ridge(pp);vec3 c=mix(k.rgb,vec3(1),clamp(a-.75,0.,.7))*a;
  if(uMi>.5){o=vec4(0);o1=vec4(c,0);}else o=vec4(c,0);}`, VIEW + PUT + `
layout(location=0) in vec4 a;out vec2 q,pp;out vec4 k;uniform vec4 uSt;   // a：天空坐标 x y，多亮，种子。uSt：多粗（CSS 像素），倒影小图一个点几个 CSS 像素，整体多亮，右上角顶栏多宽
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float s=a.w,s2=fract(s*57.3),s3=fract(s*911.7);vec2 p=earth(a.xy);float h=(uQ.y-p.y)/uQ.w;
  vec2 m=vec2(60.);gl_Position=vec4(2,2,2,1);k=vec4(0);q=pp=vec2(0);if(h<-.02||p.x<-m.x||p.x>uR.x+m.x||(uMi<.5&&p.y<-m.y))return;
  float g=lum(galaxy(a.xy,4.5)),fine=lum(galaxy(a.xy,2.));if(s2>.26+g*1.5-(g>.10?max(0.,g*1.1-fine)*2.2:0.)&&a.z<.9)return;                  // 银河里更密，暗带里少
  float low=smoothstep(.62,.02,h),d=veil(p,1.5),t=uT.x;
  // 闪：每颗自己的几个快慢相乘，越靠近地平线闪得越明显、越快
  float w=mix(.8,2.4,low)*(.7+.9*s3),tw=sin(t*w*1.9+s*400.)*.5+sin(t*w*3.1+s2*300.)*.3+sin(t*w*5.3+s3*200.)*.2;
  float f=a.z*(1.+tw*mix(.16,.68,low))*mix(1.,.40,pow(1.-clamp(h,0.,1.),5.))*pow(1.-d*.94,2.)*shown(h)*uSt.z;
  f*=1.-.93*smoothstep(uSt.w+70.,uSt.w,uR.x-p.x)*smoothstep(104.,70.,p.y+uT.y*uR.y);                                               // 顶栏的字旁边不放亮星
  float sg=uSt.x*(1.+.24*max(0.,log(a.z*1.8))),rs=max(sg,uMi>.5?uSt.y*.85:.70/uR.z);f*=sg*sg/(rs*rs)*(uMi>.5?1.5:1.);if(f<.006)return;
  float ct=s3+tw*.10*low;vec3 col=ct<.55?mix(vec3(.80,.89,1.),vec3(1.,.98,.95),ct/.55):mix(vec3(1.,.98,.95),vec3(1.,.79,.58),(ct-.55)/.45);col*=mix(vec3(1),vec3(1.,.92,.80),low*.6);
  float R=f>.9?9.5:3.4;q=c*R;pp=p+c*R*rs;k=vec4(col,f);gl_Position=put(pp);
}`);
  // 流星：头亮、尾长，飞过之后留一道很快散掉的痕
  var shoot = G.program(VIEW + `
in vec2 q,pp;layout(location=0) out vec4 o;layout(location=1) out vec4 o1;uniform float uMi;uniform vec4 uMb;
void main(){float x=q.x,w=mix(.16,1.,pow(clamp(x,0.,1.),.7)),a=exp(-q.y*q.y/(w*w)*5.)*pow(clamp(x,0.,1.),2.2)*smoothstep(1.,.985,x)*uMb.x,hd=exp(-(pow((1.-x)*uMb.y,2.)+q.y*q.y*1.4)*5.)*uMb.x;
  vec3 c=mix(vec3(.42,.72,.86),vec3(1.,.96,.88),smoothstep(.5,1.,x))*a*.85+vec3(1.,.98,.94)*hd*.8;c*=1.-ridge(pp);if(uMi>.5){o=vec4(0);o1=vec4(0,0,0,lum(c)*1.3);}else o=vec4(c,0);}`, VIEW + PUT + `
out vec2 q,pp;uniform vec4 uMe;uniform float uMw;   // 头 x y，尾 x y（CSS 像素）；半宽
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1),d=normalize(uMe.xy-uMe.zw),n=vec2(-d.y,d.x);float w=uMi>.5?max(uMw,3.2*uMirR.y/900.):uMw;q=vec2(c.x*1.03,c.y*2.-1.)*vec2(1.,1.6);pp=mix(uMe.zw,uMe.xy,q.x)+n*q.y*w;gl_Position=put(pp);}`);

  // —— 岸上的草和花：每丛一条细网格，根不动，越往上弯得越多。弯多少 = 过去两秒的风 × 一根弹簧的回响 ——
  var SEG = 8, NF = 10, STEP = 40, plants = G.program(X.noise + `
in vec2 q,pp,lo;in vec4 k,e;out vec4 o;uniform sampler2D uI;uniform vec4 uT,uFl[${NF}];uniform vec3 uR;uniform float uFlip,uDim;   // k：离根多高 0～1，明暗，虚多少，风；e：种类，远近，种子，淡
void main(){
  vec2 u=q;u.x+=(noise(vec2(q.x*60.+e.z*9.,q.y*26.-uT.x*1.3)).x-.5)*.0042*k.x*k.x*(.35+k.w*1.6)*step(e.x,.5);                       // 叶尖自己颤
  vec4 t=textureLod(uI,u,k.z);float f=.03+.02*k.z,a=t.a*e.w*smoothstep(0.,f,lo.x)*smoothstep(1.,1.-f,lo.x)*smoothstep(1.,1.-f,lo.y);if(a<.004)discard;
  float iris=step(.5,e.x),L=dot(t.rgb,vec3(.3,.59,.11)),pet=iris*smoothstep(.02,.16,t.b-t.g);
  vec3 amb=mix(vec3(.120,.170,.215),vec3(.420,.510,.540),pow(k.x,1.2))*k.y;amb=mix(amb,vec3(.40,.43,.56)*k.y,pet);
  vec3 lit=vec3(0);for(int i=0;i<${NF};i++){vec2 d=(pp-uFl[i].xy)/uFl[i].z;lit+=uFl[i].w/(1.+dot(d,d)*dot(d,d)*.6+dot(d,d)*2.2);}
  vec3 c=mix(vec3(L),t.rgb,mix(.80,1.,pet))*(amb+lit*vec3(1.12,.70,.20))+vec3(.004,.009,.015)*(1.-k.x);
  c=mix(c,vec3(.050,.085,.110)*(.4+k.x*.6),e.y);
  o=vec4(c*mix(1.,.62,uFlip)*uDim,1.)*a;}`, X.noise + `
layout(location=0) in vec4 a;layout(location=1) in vec4 b;   // a：根 x、深（屏宽、屏高），高（占深的多少），哪一片（负数是左右翻）；b：种子，明暗，种类，软硬
uniform vec3 uR;uniform vec4 uT,uCm,uGu,uF[36];uniform float uFlip;out vec2 q,pp,lo;out vec4 k,e;   // uCm：中线 x，地平线 y，镜头走了多远，开场亮度；uGu：两阵风各自的前沿和大小
float wind(vec2 g,float d){
  float n=noise(vec2(g.x*2.6-(uT.x-d)*.34,g.y*9.+3.)).x,w=.04+.24*smoothstep(.36,.86,n);
  for(int i=0;i<2;i++){vec2 s=i==0?uGu.xy:uGu.zw;float u=s.x-d*.62-g.x-(noise(vec2(g.y*20.,g.x*3.)).y-.5)*.16;w+=s.y*smoothstep(0.,.16,u)*exp(-max(u,0.)*2.4);}return w;}
void main(){
  int g=gl_VertexID/6,m=gl_VertexID%6;float up=(m==2||m==4||m==5)?1.:0.,sd=(m==1||m==2||m==4)?1.:0.,l=(float(g)+up)/float(${SEG}),z=1.-a.y*uCm.z;
  gl_Position=vec4(2,2,2,1);q=pp=lo=vec2(0);k=e=vec4(0);if(z<.16)return;z=1./z;
  int id=int(abs(a.w)-.5);vec4 r=uF[id*2];float ax=uF[id*2+1].x,H=a.y*a.z*uR.y*z,K=H/r.w;vec2 root=vec2(uCm.x+a.x*uR.x*z,uCm.y+a.y*uR.y*z);
  if(root.x<-H*2.5||root.x>uR.x+H*2.5||root.y-H*1.3>uR.y||(uFlip<.5?root.y<-9.:root.y+H<-9.))return;
  vec2 w=vec2(a.x+.5,a.y);float om=mix(3.1,2.1,smoothstep(.02,.16,a.y))*(.82+.4*b.x),B=0.;for(int i=0;i<8;i++){float d=.14+.30*float(i);B+=wind(w,d)*sin(om*d)*exp(-1.15*d);}B*=.30*(1.32+om*om)/om;
  float now=wind(w,.05);B=(B*.94+.016*sin(uT.x*(1.+b.x)+b.x*40.)+.03*now*sin(uT.x*(4.6+3.*b.x)+b.x*70.))*b.w;
  float x=(sd*r.z-ax)*K*sign(a.w);vec2 p=root+vec2(x+B*pow(l,1.7)*H*1.05,H*.055-l*H*(1.-.42*B*B*l));
  if(uFlip>.5)p.y=2.*root.y-p.y;
  q=vec2(r.x+sd*r.z,r.y+(1.-l)*(r.w-1.))/uF[35].zw;pp=p;lo=vec2(sd,l);
  k=vec4(l,b.y*uCm.w,clamp(log2(r.w/max(H*uR.z,1.))-.35+uFlip*.6,0.,3.),now);e=vec4(b.z,smoothstep(.040,.006,a.y)*.62,b.x,smoothstep(.16,.42,1./z));
  gl_Position=vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0,1);
}`);
  function inside(P, x, s) { for (var i = 0, j = P.length - 1, c = false; i < P.length; j = i++) if ((P[i][1] > s) !== (P[j][1] > s) && x < (P[j][0] - P[i][0]) * (s - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; }
  // 排好两岸：一行行从远到近，先铺密实的草带，再插一丛丛高草，花开在几处
  function plant(d, seed, asp) {
    var s = seed, A = [], R = function () { s = (s * 16807) % 2147483647; return s / 2147483647; }, flip = function (n) { return R() < .5 ? n : -n; };
    d.banks.forEach(function (P, side) {
      for (var y = .0095; y < .46; y *= 1.115) {
        var h = .36 * y, step = h * 1.55 / asp, x0 = side ? .10 : -.66, x1 = side ? .66 : -.10;       // 草带按高度铺，宽是高的两倍
        for (var x = x0 + step * R(); x < x1; x += step * (.75 + .5 * R())) {
          var sy = y * (.955 + .09 * R()); if (!inside(P, x, sy)) continue;
          var edge = !inside(P, x, sy * 1.13) || !inside(P, x + (side ? -1 : 1) * step * 1.1, sy), dark = .78 + .34 * R(), f = d.iris.reduce(function (m, q) { return Math.max(m, 1 - Math.hypot((x - q[0]) / q[2], (sy - q[1]) / q[1] * 2.2)); }, 0);
          var w = step * .62; if (inside(P, x - w, sy * 1.02) && inside(P, x + w, sy * 1.02) || Math.abs(x) > .5) A.push([x, sy, (y < .03 ? .30 : .34) * (.85 + .4 * R()), flip(y < .022 && R() < .6 ? 12 + (R() * 2 | 0) : 16 + (R() * 3 | 0)), R(), dark * .92, 0, .55]);
          for (var j = edge ? 3 : R() < .5 ? 1 : 0; j--;) A.push([x + (R() - .5) * step * (edge ? 1.3 : .7), sy * (.98 + .05 * R()), (edge ? .62 : .54) * (.66 + .55 * R()), flip([1, 2, 2, 3, 4, 5, 5][R() * 7 | 0]), R(), dark * (edge ? 1.06 : .95), 0, 1]);
          if (R() < f * .72) A.push([x + (R() - .5) * step, sy * (1.005 + .03 * R()), .66 * (.80 + .4 * R()), flip(6 + (R() * 6 | 0)), R(), 1 + .25 * R(), 1, .72]);
        }
      }
    });
    d.bush.forEach(function (b, i) { A.push([b[0], b[1], b[2], i % 2 ? -14 : 15, R(), .55 + .12 * R(), 0, .13]); });
    return A.sort(function (a, b) { return a[1] - b[1]; });
  }

  // —— 萤火虫（和水里的光）：小方片，加上去的光 ——
  var MAX = 220, buf = new Float32Array(MAX * 8), vbo = gl.createBuffer(), vao = gl.createVertexArray(), n = 0;
  var glow = G.program(X.noise + `
in vec2 q;in vec4 k;out vec4 o;uniform vec4 uT;   // k：多亮，芯有多大（占光晕），虚实，倒影 1
void main(){vec2 u=q;if(k.w>.5)u.x+=(noise(vec2(gl_FragCoord.y*.09,uT.x*1.6)).x-.5)*.9*smoothstep(0.,1.,abs(q.y));
  float r=length(u);if(r>1.)discard;float e=1.-r,core=mix(smoothstep(k.y,k.y*.35,r),smoothstep(k.y*1.25,k.y*.70,r)*.42,k.z),h=e*e*(.10/(.05+r)*.40+.16*e);
  o=vec4((vec3(1.,.60,.15)*h*1.25+mix(vec3(1.,.93,.62),vec3(1.,.70,.24),k.z*.7+k.w*.5)*core)*k.x,0.);}`, `
layout(location=0) in vec4 a;layout(location=1) in vec4 b;out vec2 q;out vec4 k;uniform vec3 uR;uniform vec4 uTx[2];   // a：x y、光晕半径、竖着拉长几倍
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=c;k=b;float m=0.;for(int i=0;i<2;i++){vec2 d=max(abs(a.xy-uTx[i].xy)-uTx[i].zw,0.);m=max(m,smoothstep(1.,.15,length(d)/(24.+a.z)));}
  k.x*=1.-.93*m;vec2 p=a.xy+c*a.z*vec2(1.,a.w);gl_Position=k.x<.004?vec4(2,2,2,1):vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0,1);}`);
  function slots(v, b, off, size) {   // 从第几个开始画：WebGL 没有现成的办法，改顶点指针
    gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    [0, 1].forEach(function (i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, off * 32 + i * 16); gl.vertexAttribDivisor(i, 1); });
  }
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW); gl.bindVertexArray(null);

  // —— 图：只下当前这套 ——
  var ga = G.image('scenes/milky-way/galaxy.avif', { mip: true, hd: 'scenes/milky-way/galaxy-4k.avif' }), ci = G.image('scenes/milky-way/cirrus.webp', { mip: true, repeat: true }), pl = G.image('scenes/milky-way/plants.avif', { alpha: true, mip: true });
  var both = Promise.all([ga.ready, ci.ready, pl.ready]), sets = {}, frames = new Float32Array(36 * 4);
  FR.forEach(function (f, i) { frames.set([f[0], f[1], f[2], f[3], f[4]], i * 8); }); frames.set(ATLAS, 35 * 4 + 2);
  function load(k) {
    if (sets[k]) return sets[k];
    var o = sets[k] = { ok: false, land: G.image(k === 'p' ? 'scenes/milky-way/land-p.avif' : 'scenes/milky-way/land-l.avif', { alpha: true, mip: true, hd: k === 'p' ? 'scenes/milky-way/land-p-4k.avif' : 'scenes/milky-way/land-l-4k.avif' }) };
    o.rows = plant(sizes[k], 77, k === 'p' ? .5625 : 1.7778); o.n = o.rows.length; o.vao = gl.createVertexArray(); o.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, o.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([].concat.apply([], o.rows)), gl.STATIC_DRAW);
    o.cut = [0, .034, .085].map(function (s) { var i = o.rows.findIndex(function (r) { return r[1] >= s; }); return i < 0 ? o.n : i; }).concat(o.n);
    // 星：亮度按真实的星等分布，绝大多数又细又暗。从亮到暗排，倒影只画前面一段
    var s = 4711, R = function () { s = (s * 16807) % 2147483647; return s / 2147483647; }, bx = k === 'p' ? [.64, 1.62] : [1.75, 1.05], N = Math.round(bx[0] * 2 * bx[1] * (G.phone ? 5200 : 9500)), A = [];
    for (var i = 0; i < N; i++) A.push([(R() * 2 - 1) * bx[0], R() * bx[1] - .02, Math.min(2.3, .10 * Math.pow(R(), -.48)), R()]);
    A.sort(function (a, b) { return b[2] - a[2]; }); o.stars = N; o.sky = gl.createVertexArray(); gl.bindVertexArray(o.sky); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([].concat.apply([], A)), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 1); gl.bindVertexArray(null);
    o.ready = Promise.all([both, o.land.ready]).then(function () { o.ok = true; }); return o;
  }

  var water = SceneGL.water(G, { sizeA: 1.7, sizeB: .36, slopeA: .013, slopeB: .017, g: .10, dir: [.3, -1], waves: 24, seed: 31 });
  var ms = G.phone ? 512 : 1024, mir = G.target(ms, ms, { mip: true, n: 2 }), bank = null;

  // —— 取景 ——
  var L = {}, set = null;
  G.onresize = function () {
    var W = G.W, H = G.H, a = W / H, k = a < 1 ? 'p' : 'l'; L.key = k; L.d = sizes[k];
    L.yH = H * (k === 'l' ? .595 : W < 761 ? Math.min(.545, 1 - (H > 700 ? 452 : 360) / H) : .584 - Math.max(0, a - .5625) * .40);
    L.S = k === 'p' ? Math.max(W * 1.10, L.yH * .98) : Math.max(L.yH * 1.95, W * .56);
    L.lw = k === 'p' ? Math.max(W * 1.03, H * .50) : W * 1.03; L.F = k === 'p' ? W * 1.0 : W * .60;
    var bw = Math.max(2, Math.round(W * G.K * .5)), bh = Math.max(2, Math.round(H * G.K * .5)); if (!bank || bank.w !== bw || bank.h !== bh) { if (bank) bank.free(); bank = G.target(bw, bh, { mip: true }); }
    if (set && load(k) !== set) load(k).ready.then(function () { set = load(L.key); });   // 转屏：另一套下好再换
  };

  var rnd = function (a, b) { return a + Math.random() * (b - a); }, ease = function (x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  // 萤火虫：home 在哪、多深、离地多高（都照岸的坐标），沿几条快慢不同的正弦合成的弯路飞；每只有自己的一亮一暗，暗的时候长
  var bugs = [], fled = [], lights = new Float32Array(NF * 4);
  function hatch() {
    bugs = []; var P = L.key === 'p', far = G.phone ? 20 : 40, mid = G.phone ? 9 : 17, near = P ? [[.355, .118, .95], [-.40, .115, .62], [-.31, .056, 1.15], [.27, .088, .5], [.42, .165, .9]] : [[.24, .20, .85], [.36, .26, .80], [.155, .115, .9], [-.27, .10, .9], [.31, .13, 1.1], [.43, .36, .62]];
    function add(x, s, h, i, at) { var P = rnd(5, 9.5); bugs.push({ x: x, s: s, h: h, p: [rnd(0, 7), rnd(0, 7), rnd(0, 7), rnd(0, 7)], w: rnd(.75, 1.25), P: P, f: at ? 1 - (T0 + at) / P % 1 : Math.random(), i: i, on: i < 2 ? .25 + i * .75 : i === 5 ? 2.6 + rnd(0, 1.8) : rnd(1.6, 4.2) }); }
    if (P) { add(-.33, .060, .55, 0); add(.38, .098, .62, 1); } else { add(.22, .150, .55, 0); add(-.24, .090, .5, 1); }                                       // 开场先亮的两只
    near.forEach(function (n, i) { add(n[0], n[1], n[2], 5, 4.2 + i * .75); });   // 开场停下的那几秒，近处这几只先后亮着
    for (var i = 0; i < far; i++) { var side = Math.random() < (P ? .5 : .32) ? -1 : 1, c = Math.random(); add(side * (P ? .08 + .46 * Math.pow(c, .7) : .06 + .46 * Math.pow(c, .8)), rnd(.012, .034), rnd(.15, 2.0), 9, i % 5 < 2 ? rnd(3.2, 6.4) : 0); }
    for (i = 0; i < mid; i++) { side = Math.random() < (P ? .45 : .30) ? -1 : 1; add(side * (P ? rnd(.20, .50) : rnd(.13, .50)), P ? rnd(.036, .095) : rnd(.045, .20), rnd(.35, 1.25), 9, i % 5 < 2 ? rnd(3.4, 6.2) : 0); }
  }
  function blink(b, t) {   // 半秒亮起，慢慢暗下去；隔几轮歇一次
    var c = t / b.P + b.f, i = Math.floor(c), p = c - i; if (b.i > 5 && ((i * 7 + b.f * 1e3 | 0) % 5) === 0) return 0; return ease(p / .09) * Math.pow(1 - ease((p - .11) / .29), 1.4);
  }
  var flies = [];
  function swarm(t, it, v, com) {
    var W = G.W, H = G.H, cx = com.uCm[0], y0 = com.uCm[1], f = com.uCm[2], out = [], u = Math.max(.55, Math.min(1.25, (L.key === 'p' ? W : W * .62) / 1300));
    function put(x, s, h, a, big) {   // x 屏宽、s 深、h 离地多高（占深的多少）
      var z = 1 - s * f; if (z < .12 || a < .01) return; z = 1 / z; var S = s * z * H, X0 = cx + x * W * z, Y = y0 + S; out.push({ x: X0, y: Y - h * S, s: s * z, d: s, r: (5 + S * .115) * (.6 + .4 * u) * (big || 1), a: a * ease((1 / z - .12) / .3), m: Y + h * S * .96 });
    }
    bugs.forEach(function (b) {
      var a = blink(b, t), k = b.w, p = b.p; if (opt.intro && it < 13) { var o = it - b.on; if (b.i === 5) a = Math.max(a, 1 - ease((it - 8.6 - b.f * 1.5) / 2.6)); a = o < 0 ? 0 : b.i < 2 && o < 2.6 ? ease(o / .5) * (1 - ease((o - 1.1) / 1.5) * .8) : a * ease(o / 1.2); }
      if (a > .01) put(b.x + (Math.sin(t * .31 * k + p[0]) * 1.1 + Math.sin(t * .83 * k + p[1]) * .42 + Math.sin(t * 1.7 * k + p[2]) * .10) * (.012 + b.s * .20), b.s, Math.max(.06, b.h + (Math.sin(t * .43 * k + p[3]) * .20 + Math.sin(t * 1.13 * k + p[0]) * .10 + Math.sin(t * 2.3 * k + p[1]) * .03)), a);
    });
    for (var i = fled.length - 1; i >= 0; i--) {                                                     // 被风惊起来的
      var g = fled[i], q = t - g.t; if (q < 0) continue; if (q > g.l) { fled.splice(i, 1); continue; }
      var e = 1 - Math.exp(-q * 1.1); put(g.x + g.vx * e + Math.sin(q * 2.1 + g.q) * .010, g.s, .25 + g.vh * e + Math.sin(q * 2.9 + g.q * 2) * .07, ease(q / .35) * (1 - ease((q - g.l * .45) / (g.l * .55))) * (.72 + .28 * Math.sin(q * 3.1 + g.q)));
    }
    // 往下滚时跟着飘下来的几只，待在第二屏两侧的水面上
    if (v > .03) for (i = 0; i < (G.phone ? 4 : 7); i++) {
      var sd = i % 2 ? 1 : -1, r1 = (i * .618 + .13) % 1, lag = .25 + .5 * r1, a2 = ease((v - .12 - lag * .3) / .35) * Math.max(blink({ P: 6.5 + 3 * r1, f: r1 }, t), v < .9 ? .25 * v : 0), x2 = W * .5 + sd * W * (.475 - .07 * ((i * .37) % 1)) + Math.sin(t * .37 + i * 2) * W * .018 + Math.sin(t * .9 + i) * W * .006, y2 = H * (.10 + .80 * ((i * .29 + .1) % 1)) - (1 - v) * H * (.22 + .3 * lag) + Math.sin(t * .5 + i * 3) * 16;
      if (a2 > .01) out.push({ x: x2, y: y2, s: .2, d: 9, r: (16 + 26 * r1) * u, a: a2 * .85, m: y2 + 60 + 90 * r1 });
    }
    out.sort(function (a, b) { return a.d - b.d; }); flies = out; n = 0;
    out.forEach(function (b) {   // 倒影：压在水上，草丛画在后面自然把它盖住
      if (n < MAX) buf.set([b.x, b.m, b.r * .85, 1.7, b.a * .34, .13, 0, 1], n++ * 8);
    });
    com.mirror = n; com.at = [n];
    out.forEach(function (b) { var big = b.r > 34 ? ease((b.r - 34) / 50) : 0; if (b.d >= .034 && com.at.length < 2) com.at.push(n); if (b.d >= .085 && com.at.length < 3) { com.at.push(n); } if (n < MAX) buf.set([b.x, b.y, b.r, 1, b.a * (1 - .25 * big), .15 - .02 * big, big * .75, 0], n++ * 8); });
    while (com.at.length < 4) com.at.push(n);
    lights.fill(0); out.slice().sort(function (a, b) { return b.a * b.r - a.a * a.r; }).slice(0, NF).forEach(function (b, i) { lights.set([b.x, b.y, b.r * 1.15 + 5, b.a * .85], i * 4); });
  }

  // —— 每一帧 ——
  var T0 = 74, born = -1, ca = .31, cb = .12, gust = [[-9, 0, 0], [-9, 0, 0]], breath = 11, met = null, next = 0, C = {};
  function blow(m) { gust.shift(); gust.push([G.t, m]); }
  function meteor(first) {
    var P = L.key === 'p', way = first ? 0 : Math.random(), l = first ? .50 : rnd(.30, .50), a = first ? .56 : way < .5 ? rnd(.38, .85) : Math.PI - rnd(.40, .95);   // 往右下或往左下
    var x = first ? (P ? .50 : .56) : way < .5 ? rnd(.12, .52) : rnd(.50, .88), y = first ? (P ? .80 : .86) : rnd(.62, .92), U = Math.min(G.W, L.yH);
    met = { t: G.t, d: first ? 1.05 : rnd(.75, 1.15), x: x * G.W, y: y * L.yH, dx: Math.cos(a) * l * U, dy: Math.sin(a) * l * U, b: first ? 1.7 : rnd(.7, 1.7), w: rnd(1.5, 2.3) };
  }
  G.frame = function () {
    if (!set || !set.ok || set !== sets[L.key]) return;
    var W = G.W, H = G.H, t = G.t + T0, dt = G.dt, d = L.d, v = G.v, it = opt.intro ? (born < 0 ? 0 : G.t - born) : 99, i;
    if (!bugs.length || L.bug !== L.key) { L.bug = L.key; hatch(); }
    var up = it > 20 ? 1 : ease((it - .7) / 3.5) * .6 + Math.max(0, Math.min(1, (it - .7) / 3.5)) * .4, page = v * .97 + G.more * .22, yH = L.yH - page * H - G.my * 3, cx = W / 2 - G.mx * 3;
    ca += dt * .0052; cb += dt * .0081;
    // 天绕着画面右上方一点极慢地转，来回一趟十五分钟，放多久银河都还在山谷上
    var an = .040 * Math.sin(G.t * .0070), P = L.key === 'p';
    breath -= dt; if (breath < 0) { breath = rnd(15, 24); blow(rnd(.22, .42)); }
    if (next === 0) next = G.t + (opt.intro ? 4.0 : rnd(4, 9)); if (G.t >= next && it > 3.9) { meteor(opt.intro && it < 6); next = G.t + rnd(20, 40); }
    var gu = gust.map(function (g) { var q = G.t - g[0]; return [-.25 + q * .62, q < 6 ? g[1] : 0]; }), big = gust[1], q = G.t - big[0], lw = L.lw, lh = lw * d.land;
    var rip = q < 4.2 ? Math.sin(Math.min(1, q / 4.2) * Math.PI) * big[1] : 0, f = 3.9 * .15 / d.near * (Math.pow(Math.min(1, v / .62), 1.35) + Math.max(0, v - .62) * 1.6 + G.more * .4), sq = 1 + .62 * ease(v) + .3 * Math.min(1, G.more), mh = Math.max(L.yH * 1.05, H * .90);
    var com = C; com.uR = [W, H, G.K]; com.uT = [t, v, ca, cb]; com.uQ = [cx + (P ? 0 : -W * .004), yH, L.S, L.yH]; com.uRo = [Math.cos(an), Math.sin(an), .85, .5]; com.uLa = [cx - lw / 2 - G.mx * 2, yH - lh, lw, lh]; com.uMirR = [W / 2 - W * .62, W * 1.24, mh, yH];
    com.uUp = up; com.uVe = .45 * up + .55 * ease((G.t - 7) / 10); com.uGa = ga.tex; com.uHv = Math.log2(ga.up); com.uCi = ci.tex; com.uLand = set.land.tex; com.uNoise = G.noise; com.uTx = G.text(); com.uCm = [cx, yH, f, .30 + .70 * up]; com.uGu = [].concat(gu[0], gu[1]);
    com.uF = frames; com.uI = pl.tex; com.uFl = lights; com.uSt = [Math.max(.52, Math.min(.86, .40 + (P ? W : W * .55) / 3400)), W * 1.24 / ms, 1, W < 480 ? 262 : W < 1000 ? 330 : 400];
    swarm(t, it, v, com); water.step(t);
    // 流星飞到哪了
    var ma = null; if (met) { var m = G.t - met.t, x = m / met.d; if (x > 1.9) met = null; else { var hd = 1 - Math.pow(1 - Math.min(1, x), 1.35), tl = Math.max(0, x < 1 ? hd - .72 : .28 + (x - 1) * .45), y1 = yH - met.y; ma = { uMe: [met.x + met.dx * hd, y1 + met.dy * hd, met.x + met.dx * tl, y1 + met.dy * tl], uMw: met.w * (P ? W / 1440 * .5 + .5 : 1), uMb: [met.b * ease(x / .18) * (x < 1 ? 1 - .25 * x : .75 * Math.pow(1 - (x - 1) / .9, 2)) * (x > .62 && x < .74 ? 1.25 : 1), 16, 0, 0] }; } }
    function lightsky(mi, count) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(set.sky); stars.use(com); stars.use({ uMi: mi }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); gl.bindVertexArray(null);
      if (ma) { shoot.use(com); shoot.use(ma); shoot.use({ uMi: mi }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } gl.disable(gl.BLEND);
    }
    gl.disable(gl.BLEND); mir.bind(); mirP.use(com); mirP.use({ uMz: [ms, ms] }); G.fill(); lightsky(1, set.stars * .30 | 0); mir.mips();
    // 岸的倒影
    function grass(from, to, flip) { if (to <= from) return; plants.use(com); plants.use({ uFlip: flip, uDim: 1 }); slots(set.vao, set.buf, from); gl.drawArraysInstanced(gl.TRIANGLES, 0, SEG * 6, to - from); }
    function dots(from, to) { if (to <= from) return; gl.blendFunc(gl.ONE, gl.ONE); glow.use(com); slots(vao, vbo, from); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, to - from); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
    bank.bind(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); if (v < .97) grass(0, set.n, 1); gl.disable(gl.BLEND); bank.mips();
    G.screen(); main.use(com); main.use({ uMir: mir.tex[0], uMiS: mir.tex[1], uBk: bank.tex[0], uW0: water.tex[0], uSq: sq, uLk: [cx, L.F, f * L.F / H, .42], uLs: [water.size[0], water.size[1], gu[1][0], rip * 1.7], uMirR: [W / 2 - W * .62, W * 1.24, mh * sq, yH] }); G.fill();
    if (yH > -20) { com.uMirR = [W / 2 - W * .62, W * 1.24, mh, yH]; lightsky(0, set.stars); }
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf, 0, n * 8); gl.enable(gl.BLEND);
    dots(0, com.mirror);
    for (i = 0; i < 3; i++) { if (v < .97) grass(set.cut[i], set.cut[i + 1], 0); dots(com.at[i], com.at[i + 1]); }
    gl.bindVertexArray(null); gl.disable(gl.BLEND);
  };

  G.width(); set = load(L.key);
  return {
    ready: Promise.all([G.compiled(), set.ready]).then(function () { G.first(); }).catch(function (e) { console.error(e); G.stop(); box.classList.add('no-gl'); G.canvas.remove(); return e; }),
    start: function () { if (born < 0) born = G.t; G.start(); }, stop: G.stop, destroy: G.destroy, view: G,
    gust: function () {   // 换项目时一阵风过湖面：倒影碎开再合拢，草弯下去弹回来，草丛里惊起一小群萤火虫
      blow(1); breath = Math.max(breath, 9); var P = L.key === 'p';
      for (var i = 0; i < (G.phone ? 8 : 14); i++) { var side = Math.random() < .42 ? -1 : 1, x = side * (P ? rnd(.26, .46) : rnd(.15, .42)); fled.push({ x: x, s: P ? (side < 0 ? rnd(.030, .066) : rnd(.040, .115)) : side < 0 ? rnd(.05, .10) : rnd(.06, .20), vx: rnd(.01, .07), vh: rnd(.5, 1.5), t: G.t + T0 + (x + .5 + .25) / .62 + rnd(0, .7), l: rnd(3.4, 5.6), q: rnd(0, 6) }); }
    }
  };
};
// 花饰页码：当前的是一只亮着的萤火，其余是没亮的小点（样式见 scene.css .b-milky-way）
homeScenes['milky-way'].bud = '<g class="lit"><circle class="ha" r="11"/><circle class="hb" r="6.4"/><circle class="co" r="3"/></g><g class="off"><circle r="2.1"/></g>';
homeScenes['milky-way'].fleuron = '<g class="lit"><circle class="ha" r="11"/><circle class="hb" r="6.4"/><circle class="co" r="3"/></g>';
