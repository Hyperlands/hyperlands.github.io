// 场景「云海红山」（秋季清晨）：天色、残月、高空薄云 / 三重山 / 近山红林 / 在山与山之间流动的云海 / 一行雁。一块画布
// 照片只给山和高空薄云的样子。云海是算的：先在水平面上算一张云顶高低和受光的图，再从镜头往外一步步走过去，记下每座山前面隔了多少云、多亮；山按自己的远近去取，所以云能漫过山脊、绕到背后，山像岛一样时隐时现
homeScenes['red-hills'].mount = function (box, opt) {
  'use strict';
  box.classList.add('s-red');
  var G = SceneGL.create(box);
  if (!G) { box.classList.add('no-gl'); return { ready: Promise.resolve(), start: function () {}, stop: function () {}, destroy: function () {} }; }  // 静态图见 scene.css
  var gl = G.gl, X = SceneGL.glsl;
  // 取景，单位是概念底图的像素（竖 1530×2720，横 2720×1530）。hz 地平线 y，F 焦距；near、rest 两张山图盖住的 左 上 宽 高；moon 残月的 x、离地平线多高（天高的几分之几）、半径
  // 长度一律以「镜头比云面高多少」为 1。plane 每座山离镜头多远：1/距离 = a + b·s + c·u（s 是地平线往下、u 是正中往右，都除以 F），依次是 远山、后山、中山、小丘、近坡
  var sizes = {
    p: { w: 1530, h: 2720, hz: 887, F: 1836, near: [0, 1120, 1530, 1010], rest: [0, 780, 1530, 640], moon: [772, .70, 31],
      plane: [[.020, .20, 0], [.065, .25, 0], [.116, .25, 0], [.2126, .19, 0], [.240, .45, .16]] },
    l: { w: 2720, h: 1530, hz: 602, F: 2000, near: [0, 600, 2720, 930], rest: [0, 470, 2720, 660], moon: [688, .57, 22],
      plane: [[.020, .20, 0], [.060, .25, 0], [.095, .25, 0], [.145, .20, 0], [.200, .45, .10]] }
  };
  // 天色：离地平线多高（0 地平线，1 画面顶）处左、中、右三列的颜色；海色：地平线往下多深（1 是第一屏的底）处背光、受光两种颜色。照概念图取样
  var SKY = {
    p: [[0, 224, 172, 150, 252, 196, 156, 255, 220, 172], [.06, 222, 177, 156, 249, 200, 162, 255, 229, 184], [.14, 221, 180, 155, 250, 205, 168, 255, 236, 199], [.22, 220, 187, 163, 248, 212, 181, 255, 239, 207], [.32, 210, 191, 179, 240, 214, 193, 255, 240, 214], [.42, 200, 192, 190, 228, 212, 201, 254, 235, 217], [.52, 188, 188, 196, 214, 205, 205, 243, 226, 218], [.62, 172, 181, 200, 199, 199, 206, 227, 217, 218], [.72, 157, 173, 200, 186, 191, 207, 212, 208, 216], [.84, 143, 163, 197, 168, 177, 204, 190, 194, 213], [1, 127, 152, 192, 148, 163, 199, 164, 177, 205], [1.2, 116, 142, 186, 136, 152, 194, 150, 165, 200]],
    l: [[0, 214, 158, 138, 252, 190, 152, 255, 216, 172], [.08, 208, 160, 144, 254, 201, 162, 255, 236, 196], [.16, 200, 161, 148, 255, 207, 168, 255, 242, 208], [.24, 192, 163, 151, 253, 213, 180, 255, 243, 214], [.34, 182, 167, 160, 247, 218, 197, 255, 243, 222], [.44, 172, 168, 169, 237, 217, 205, 255, 243, 227], [.55, 159, 165, 178, 222, 211, 207, 252, 240, 228], [.66, 147, 161, 184, 206, 203, 209, 243, 235, 229], [.78, 134, 154, 185, 184, 189, 207, 229, 226, 229], [.90, 124, 149, 188, 166, 176, 204, 214, 214, 226], [1, 116, 143, 186, 154, 168, 201, 205, 206, 223], [1.2, 106, 134, 181, 142, 157, 196, 192, 196, 218]]
  }, SEA = [[0, 226, 176, 156, 255, 230, 196], [.05, 216, 170, 158, 255, 227, 194], [.12, 190, 154, 160, 254, 217, 190], [.2, 158, 138, 164, 243, 203, 190], [.3, 122, 116, 158, 216, 187, 196], [.4, 92, 97, 146, 176, 167, 200], [.52, 66, 76, 126, 134, 140, 188], [.66, 50, 60, 108, 104, 116, 168], [.82, 40, 49, 93, 82, 95, 148], [1, 32, 40, 80, 66, 79, 130], [1.4, 32, 36, 76, 72, 78, 132], [2.2, 30, 33, 72, 74, 78, 134]];
  function table(rows, top) {   // 插成一条平滑的半精度贴图：没有色带，也没有折线的亮痕
    var N = 256, M = (rows[0].length - 1) / 3, d = new Float32Array(N * M * 4);
    for (var i = 0; i < N; i++) for (var s = 0; s < M; s++) for (var c = 0; c < 3; c++) {
      var h = i / (N - 1) * top, j = 0; while (j < rows.length - 2 && h > rows[j + 1][0]) j++;
      var P = function (k) { return rows[Math.max(0, Math.min(rows.length - 1, k))]; }, k = 1 + s * 3 + c, a = P(j), b = P(j + 1), z = P(j - 1), y = P(j + 2), w = b[0] - a[0], u = Math.min(1, (h - a[0]) / w), m0 = (b[k] - z[k]) / (b[0] - z[0]) * w, m1 = (y[k] - a[k]) / (y[0] - a[0]) * w;
      d[(i * M + s) * 4 + c] = ((2 * u * u * u - 3 * u * u + 1) * a[k] + (u * u * u - 2 * u * u + u) * m0 + (3 * u * u - 2 * u * u * u) * b[k] + (u * u * u - u * u) * m1) / 255;
    }
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, M, N, 0, gl.RGBA, gl.FLOAT, d);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]); }); return t;
  }
  var skyT = { p: table(SKY.p, 1.2), l: table(SKY.l, 1.2) }, seaT = table(SEA, 2.2);

  // —— 着色器共用 ——
  var VIEW = X.noise + `
uniform vec3 uR;         // 宽、高（CSS 像素），每个 CSS 像素几个点
uniform vec4 uT;         // 时间，滚动 0～1，开场亮到哪 0～1，横屏 1
uniform vec4 uQ;         // 画面正中 x、地平线 y（跟着页面走）、焦距、云顶图最近处的 1/距离
uniform vec4 uGd;        // 没滚动时的天高、地平线以下多高，页面滚过几屏，手机 1
uniform vec4 uLv;        // 云面平均多高，起伏多大，一阵风的前沿（u），风力
uniform vec2 uXr;        // 云顶图左右盖到哪（屏宽的几倍）
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
vec2 at(vec4 f){return vec2(f.x,-f.y)/uR.z+vec2(0,uR.y);}
// 太阳漏过来的光：一片片暖光从右往左慢慢扫过，云面和山坡问的是同一个函数。P 是水平面上的位置
float beam(vec2 P){float T=uT.x;vec2 q=vec2(P.x*.42+P.y*.10,P.y*.30)+vec2(T*.018,-T*.006);return smoothstep(.30,.72,noise(q).x*.68+noise(q*2.3+vec2(T*.020,3.)).y*.32);}
`;
  // —— 云顶：横着是屏幕的 x，竖着是 sqrt(1/距离)。写出 云顶高、软硬、浓淡 ——
  var top = G.program(VIEW + `
out vec4 o;uniform vec2 uMz;uniform vec4 uPool[6];   // uPool：水面上几处常高、常低的地方：u、1/距离、多宽（负数是低）……见 sizes
void main(){
  vec2 m=gl_FragCoord.xy/uMz;float px=mix(uXr.x,uXr.y,m.x)*uR.x,q=max(m.y*m.y,1e-5)*uQ.w,z=1./q,T=uT.x,u=(px-uQ.x)/uQ.z;vec2 P=vec2(u*z,z);
  float fp=max(z*z*2.*sqrt(q*uQ.w)/uMz.y,(uXr.y-uXr.x)*uR.x/uQ.z*z/uMz.x);                        // 一格盖多大，太细的起伏在远处收掉
  const vec2 e=vec2(-.86,-.51);vec2 A=vec2(dot(P,e),dot(P,vec2(.51,-.86)));                        // 顺着风、横着风。风从右后方吹向左前方
  vec2 w=(noise(A*vec2(.50,.8)+vec2(-T*.010,T*.004)).xy-.5)*1.1+(noise(A*vec2(1.3,2.1)+vec2(-T*.020,-T*.008)).zw-.5)*.34;
  vec2 B=A+w;
  float s1=noise(B*vec2(.42,.80)+vec2(-T*.007,0.)).x,s2=noise(B*vec2(1.05,2.0)+vec2(-T*.017,T*.003)+7.).y;
  float s3=noise(B*vec2(2.5,5.2)+vec2(-T*.044,T*.008)+3.).z,s4=noise((A+w*.7)*vec2(5.6,12.)+vec2(-T*.12,T*.02)).w;
  vec4 k=smoothstep(vec4(.75),vec4(.22),vec4(.8,2.,5.2,12.)*fp);
  float h=(s1-.5)*.42*k.x+(1.-abs(2.*s2-1.)-.5)*.13*k.y+(s3-.5)*.075*k.z+(s4-.5)*.026*k.w;
  h=h*uLv.y+uLv.x;
  for(int i=0;i<6;i++){vec2 d=(vec2(u,q)-uPool[i].xy)/vec2(abs(uPool[i].z),abs(uPool[i].z)*.55);h+=uPool[i].w*exp(-dot(d,d));}
  h+=uLv.w*.26*exp(-pow((u-uLv.z-(s2-.5)*.25)/.17,2.));                                             // 一阵风推着的一道浪
  o=vec4(h,mix(.05,.12,s1),s3,1.);
}`);
  // —— 受光：太阳低低地在右后方。朝太阳那边走几步，有更高的云挡着就在影子里 ——
  var light = G.program(VIEW + `
out vec4 o;uniform vec2 uMz;uniform sampler2D uTop;
float hh(vec2 P){float q=1./max(P.y,.05);vec2 m=vec2((P.x*q*uQ.z+uQ.x)/uR.x,sqrt(q/uQ.w));m.x=(m.x-uXr.x)/(uXr.y-uXr.x);return textureLod(uTop,clamp(m,.002,.998),0.).x;}
void main(){
  vec2 m=gl_FragCoord.xy/uMz;vec4 t=textureLod(uTop,m,0.);float px=mix(uXr.x,uXr.y,m.x)*uR.x,q=max(m.y*m.y,1e-5)*uQ.w,z=1./q;vec2 P=vec2((px-uQ.x)/uQ.z*z,z);
  const vec2 e=vec2(.90,.43);float oc=0.,st=.05*max(1.,z*.35),d=st;
  for(int i=0;i<7;i++){oc=max(oc,(hh(P+e*d)-t.x-d*.20)*min(1.,d*7.));d*=1.62;}
  float sl=(t.x-hh(P+e*st*1.2))/(st*1.2),sun=exp(-oc*16.);                                           // 迎光的坡、有没有被挡
  float bk=textureLod(uTop,m,3.).x,up=clamp((t.x-bk)*5.+.5,0.,1.);                                     // 高出周围的顶上亮，凹处暗
  float l=(.30+.70*clamp(.5+sl*1.5,0.,1.))*mix(.45,1.,sun)*mix(.72,1.14,up);
  o=vec4(t.x,l*mix(.55,1.12,beam(P)),t.y,t.z);
}`);
  // —— 走一遍云：每座山前面还剩多少光透过来（uA），云有多亮（uB）；第三张是远山和天边 ——
  var march = G.program(VIEW + `
layout(location=0) out vec4 oT;layout(location=1) out vec4 oS;layout(location=2) out vec4 oF;
uniform vec2 uMz;uniform sampler2D uTop;uniform vec3 uPl[5];
void main(){
  vec2 p=vec2(gl_FragCoord.x/uMz.x*1.06-.03,(1.-gl_FragCoord.y/uMz.y)*1.04-.02)*uR.xy;float s=(p.y-uQ.y)/uQ.z,u=(p.x-uQ.x)/uQ.z;
  if(s<.0015){oT=vec4(1);oS=vec4(0);oF=vec4(1,0,1,0);return;}
  vec4 zi=1./max(vec4(uPl[1].x,uPl[2].x,uPl[3].x,uPl[4].x)+s*vec4(uPl[1].y,uPl[2].y,uPl[3].y,uPl[4].y)+u*vec4(uPl[1].z,uPl[2].z,uPl[3].z,uPl[4].z),.004);float zf=1./max(uPl[0].x+s*uPl[0].y,.004);
  float yt=min(uLv.x+.46*max(uLv.y,.4)+uLv.w*.2,.97),yb=uLv.x-.42,dy=(yt-yb)/26.,L=sqrt(1.+s*s+u*u),dz=dy/s,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec4 T=vec4(1),S=vec4(0);vec2 T2=vec2(1),S2=vec2(0);float mx=(p.x/uR.x-uXr.x)/(uXr.y-uXr.x);
  for(int i=0;i<26;i++){
    float y=yt-(float(i)+j)*dy,z=(1.-y)/s;vec4 m=textureLod(uTop,vec2(mx,min(sqrt(1./(z*uQ.w)),.998)),0.);
    float in_=(m.x-y)/(m.z*1.5);if(in_<-.5)continue;
    float r=smoothstep(-.5,1.3,in_);r*=r;float a=1.-exp(-r*16.*min(dy/s*L,.6)),l=m.y*mix(.80,1.,exp(-max(m.x-y,0.)*7.))+.16*(1.-smoothstep(0.,1.,in_));    // 薄边透光，深处暗
    vec4 f=clamp((zi-z)/dz+.5,0.,1.)*a;S+=T*f*l;T*=1.-f;vec2 g=vec2(clamp((zf-z)/dz+.5,0.,1.),1.)*a;S2+=T2*g*l;T2*=1.-g;
    if(T2.y<.01&&max(max(T.x,T.y),max(T.z,T.w))<.01)break;
  }
  oT=T;oS=S;oF=vec4(T2.x,S2.x,T2.y,S2.y);
}`);

  // —— 整幅 ——
  var main = G.program(VIEW + `
out vec4 o;
uniform sampler2D uNear,uRest,uFa,uFb,uFc,uSk,uSea,uTop;
uniform vec4 uNr,uRs;    // 两张山图在屏上的 左、上、宽、高
uniform vec4 uMn;        // 残月 x y（CSS 像素）、半径、斜多少
uniform vec4 uTx[2];     // 字块的位置，见 gl.js 的 G.text()
uniform vec3 uPl[5];
vec3 cap(vec3 c,float top,float m){float l=dot(c*c,vec3(.2126,.7152,.0722))+1e-4,k=l*pow(1.+pow(l/top,4.),-.25);return c*mix(1.,sqrt(k/l),m);}   // 亮处柔和封顶，暗处不动
vec3 dome(float h,float x){float v=(clamp(h,0.,1.2)/1.2*255.+.5)/256.;vec3 a=textureLod(uSk,vec2(1./6.,v),0.).rgb,b=textureLod(uSk,vec2(.5,v),0.).rgb,c=textureLod(uSk,vec2(5./6.,v),0.).rgb;x=clamp(x,0.,1.);return mix(mix(a,b,smoothstep(0.,.62,x)),c,smoothstep(.38,1.,x));}
vec3 seaC(float f,float l){float v=(clamp(f,0.,2.2)/2.2*255.+.5)/256.;return mix(textureLod(uSea,vec2(.25,v),0.).rgb,textureLod(uSea,vec2(.75,v),0.).rgb,l);}
vec3 sky(vec2 p){
  float h=(uQ.y-p.y)/uGd.x,x=p.x/uR.x;vec3 c=dome(h,x);
  vec2 d=(p-uMn.xy)/uMn.z;float r=length(d);if(r<1.1){                                               // 残月：右边亮，往左化进天里，隐约几块暗斑
    float cs=cos(uMn.w),sn=sin(uMn.w);vec2 e=mat2(cs,-sn,sn,cs)*d;float z=sqrt(max(1.-dot(e,e),0.)),li=smoothstep(-.02,.75,e.x*.86-z*.42+.05),ma=noise(e*2.1+4.).x*.6+noise(e*4.6).y*.4;c+=(vec3(1.,.985,.96)-c)*li*(.62-.42*smoothstep(.42,.72,ma))*smoothstep(1.,.955,r);}
  return c;
}
void main(){
  vec2 p=at(gl_FragCoord);float x=p.x/uR.x,s=(p.y-uQ.y)/uQ.z,u=(p.x-uQ.x)/uQ.z,f=(p.y-uQ.y)/uGd.y,T=uT.x,D=uT.z;
  vec3 c=sky(p),hz=dome(.03,x);
  // 云的细节：按水平面上的位置再揉一层细丝，低清晰度的云图放大以后才不糊
  vec2 fu=vec2((x+.03)/1.06,1.-(p.y/uR.y+.02)/1.04);float zz=1./max(s,.01);vec2 P=vec2(u*zz,zz);
  vec4 fa=textureLod(uFa,fu,0.),fb=textureLod(uFb,fu,0.),fc=textureLod(uFc,fu,0.);
  #define FOG(col,t,l) ((col)*(t)+seaC(f,clamp((l)/max(1.-(t),.02),0.,1.))*(1.-(t)))
  c=mix(FOG(c,fc.z,fc.w),c,step(s,0.));
  vec2 ur=(p-uRs.xy)/uRs.zw,un=(p-uNr.xy)/uNr.zw;
  if(ur.y>0.&&ur.y<1.){
    vec4 t=texture(uRest,ur);float cv=smoothstep(.04,.30,t.a);if(cv>0.){
      float dp=cv<.98?texture(uRest,ur+vec2(0.,.004)).a:t.a;vec3 w=vec3(1.-smoothstep(.40,.56,dp),0.,smoothstep(.74,.92,dp));w.y=1.-w.x-w.z;
      float L=beam(vec2(u,1.)/(dot(w,vec3(uPl[0].x,uPl[1].x,uPl[2].x))+s*.22));vec3 m=t.rgb;float g=lum(m);
      m=mix(m*vec3(.62,.60,.80),m*vec3(1.35,1.22,1.05)+vec3(.10,.055,.015)*g,L);m=mix(m,hz*vec3(.92,.82,.84),dot(w,vec3(.72,.30,.12)));
      float tr=dot(w,vec3(fc.x,fa.x,fa.y)),l=dot(w,vec3(fc.y,fb.x,fb.y));c=mix(c,FOG(m,tr,l),cv);}
  }
  if(un.y>0.&&un.y<1.){
    vec4 t=texture(uNear,un);float cv=smoothstep(.04,.46,t.a);if(cv>0.){
      float w=smoothstep(.62,.88,t.a),L=beam(vec2(u,1.)/(uPl[4].x+uPl[4].y*s+uPl[4].z*u));vec3 m=t.rgb;float g=lum(m);
      m=mix(m*vec3(.58,.58,.78),m*vec3(1.55,1.32,1.05)+vec3(.16,.08,.02)*g,L);
      c=mix(c,FOG(m,mix(fa.z,fa.w,w),mix(fb.z,fb.w,w)),cv);}
  }
  o=vec4(dither(clamp(c,0.,1.),gl_FragCoord.xy,fract(T)),1.);
}`);

  // —— 图：只下当前这套 ——
  var sets = {}, set = null, L = {};
  function load(k) {
    if (sets[k]) return sets[k];
    var u = k === 'p' ? ['scenes/red-hills/near-p.avif', 'scenes/red-hills/rest-p.avif'] : ['scenes/red-hills/near-l.avif', 'scenes/red-hills/rest-l.avif'], o = sets[k] = { near: G.image(u[0], { alpha: true, mip: true, aniso: true }), rest: G.image(u[1], { alpha: true, mip: true, aniso: true }) };
    o.ready = Promise.all([o.near.ready, o.rest.ready]).then(function () { o.ok = true; }); return o;
  }
  var tw = G.phone ? 512 : 768, th = G.phone ? 384 : 640, A = G.target(tw, th, { mip: true }), B = G.target(tw, th), fog = null;

  // —— 取景 ——
  G.onresize = function () {
    var W = G.W, H = G.H, k = W < H ? 'p' : 'l', d = sizes[k]; L.k = k; L.d = d;
    L.s = W * 1.02 / d.w; L.F = d.F * L.s; L.yH = d.hz * L.s;
    var fw = k === 'p' ? 540 : 960, fh = Math.round(fw * H / W); fw = Math.min(fw, 960); fh = Math.min(fh, 1100); if (fog) fog.free(); fog = G.target(fw, fh, { n: 3 });
    if (set && load(k) !== set) load(k).ready.then(function () { set = load(L.k); });   // 转屏：另一套下好再换
  };
  var ease = function (x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

  // —— 每一帧 ——
  var T0 = 60, born = -1, pool = new Float32Array(24), com = {}, pl = new Float32Array(15);
  G.frame = function () {
    if (!set || !set.ok || set !== sets[L.k]) return;
    var W = G.W, H = G.H, t = G.t + T0, d = L.d, s = L.s, v = G.v, page = v + G.more, it = opt.intro ? (born < 0 ? 0 : G.t - born) : 99, D = ease((it - .2) / 5);
    var yH = L.yH - page * H - G.my * 3, cx = W / 2 - G.mx * 4, px = function (x) { return cx + (x - d.w / 2) * s; }, py = function (y) { return yH + (y - d.hz) * s; }, far = (H - yH) / L.F;
    d.plane.forEach(function (q, i) { pl.set(q, i * 3); });
    com.uR = [W, H, G.K]; com.uT = [t, v, D, L.k === 'l' ? 1 : 0]; com.uQ = [cx, yH, L.F, far * 1.7]; com.uGd = [L.yH, H - L.yH, page, G.phone ? 1 : 0]; com.uLv = [.0, 1, -2, 0]; com.uXr = [-.15, 1.45]; com.uNoise = G.noise; com.uPool = pool; com.uPl = pl; com.uTx = G.text();
    com.uNr = [px(d.near[0]), py(d.near[1]), d.near[2] * s, d.near[3] * s]; com.uRs = [px(d.rest[0]), py(d.rest[1]), d.rest[2] * s, d.rest[3] * s]; com.uMn = [px(d.moon[0]), yH - d.moon[1] * L.yH, d.moon[2] * s, .52];
    gl.disable(gl.BLEND); A.bind(); top.use(com); top.use({ uMz: [tw, th] }); G.fill(); A.mips();
    B.bind(); light.use(com); light.use({ uMz: [tw, th], uTop: A.tex[0] }); G.fill();
    fog.bind(); march.use(com); march.use({ uMz: [fog.w, fog.h], uTop: B.tex[0] }); G.fill();
    G.screen(); main.use(com); main.use({ uNear: set.near.tex, uRest: set.rest.tex, uFa: fog.tex[0], uFb: fog.tex[1], uFc: fog.tex[2], uSk: skyT[L.k], uSea: seaT, uTop: B.tex[0] }); G.fill();
  };

  G.width(); set = load(L.k);
  return {
    ready: Promise.all([G.compiled(), set.ready]).then(function () { G.first(); }).catch(function (e) { console.error(e); G.stop(); box.classList.add('no-gl'); G.canvas.remove(); return e; }),
    start: function () { if (born < 0) born = G.t; G.start(); }, stop: G.stop, destroy: G.destroy, view: G,
    gust: function () {}
  };
};
// 花饰页码：银杏叶
homeScenes['red-hills'].bud = '<g><path class="lf" d="M0 3.4C-3.4 2.6-7.8.6-9.8-3.2-9-6.6-5.6-9-1-8.8L0-5.2 1-8.8C5.6-9 9-6.6 9.8-3.2 7.8.6 3.4 2.6 0 3.4Z"/><path class="st" d="M0 3.2C.2 6 .8 8.4 2.2 10.6"/></g>';
homeScenes['red-hills'].fleuron = homeScenes['red-hills'].bud;
