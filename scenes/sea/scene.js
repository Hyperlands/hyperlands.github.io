// 场景「海面之下」（夏季白天）：天空和云 / 远海与海岬 / 水线与近浪 / 水下。一块画布，全部由着色器画
// 天空和陆地取自照片（云在两个时刻之间真的变形），海面、水线、光柱、焦散、气泡都是算出来的，所以没有循环接缝，放多大都不糊
homeScenes.sea.mount = function (box, opt) {
  'use strict';
  box.classList.add('s-sea');
  var G = SceneGL.create(box);
  if (!G) { box.classList.add('no-gl'); return { ready: Promise.resolve(), start: function () {}, stop: function () {}, destroy: function () {} }; }  // 静态图见 scene.css
  var gl = G.gl, X = SceneGL.glsl, tall = null, art = null, sizes = {
    // 天空图宽高比，挪动的最大值（工具/cloud.py 打印的），陆地条在天空图里的左上角和大小（按图宽、图高）；span：云一程多少秒
    p: { asp: 1.5139, flow: [0.05009, 0.07583], land: [0, 1457 / 1543, 1491 / 2336, 86 / 1543], deep: .8627, span: 18 },
    l: { asp: 4.2324, flow: [0.02255, 0.09544], land: [0, 843 / 964, 2270 / 4080, 121 / 964], deep: .2004, span: 14 }
  };
  var url = {
    p: ['scenes/sea/sky-p-a.webp', 'scenes/sea/sky-p-am.webp', 'scenes/sea/sky-p-b.webp', 'scenes/sea/sky-p-bm.webp', 'scenes/sea/sky-p-c.webp', 'scenes/sea/sky-p-cm.webp', 'scenes/sea/sky-p-s.png', 'scenes/sea/land-p.webp', 'scenes/sea/deep-p.png'],
    l: ['scenes/sea/sky-l-a.webp', 'scenes/sea/sky-l-am.webp', 'scenes/sea/sky-l-b.webp', 'scenes/sea/sky-l-bm.webp', 'scenes/sea/sky-l-c.webp', 'scenes/sea/sky-l-cm.webp', 'scenes/sea/sky-l-s.png', 'scenes/sea/land-l.webp', 'scenes/sea/deep-l.png']
  }, sets = {};
  function load(k) {
    if (sets[k]) return sets[k];
    var u = url[k], sky = function (i) { return { a: G.image(u[i], { mip: true }), m: G.image(u[i + 1]) }; }, s = sets[k] = { sky: [sky(0), sky(2)], blue: G.image(u[6]), land: G.image(u[7], { mip: true, alpha: true }), deep: G.image(u[8]) };
    s.ready = Promise.all([s.sky[0].a, s.sky[0].m, s.sky[1].a, s.sky[1].m, s.blue, s.land, s.deep].map(function (x) { return x.ready; }));   // 先画第一程，第三张天空随后到
    s.ready.then(function () { s.sky[2] = sky(4); });
    return s;
  }

  // —— 着色器共用：水线 ——
  var LINE = `
#define WN 6
uniform vec3 uR;         // 宽、高（CSS 像素），每个 CSS 像素几个点
uniform vec4 uL;         // 海平线 y，水线均值 y，静置时海面占的高度，水线处的距离（相机离水面的高度 = 1）
uniform vec3 uWv[WN];    // 水线的几道波：振幅、波数、相位
uniform vec2 uTilt;      // 水线两头的高差；往右振幅收多少
uniform vec4 uCam;       // 中心 x，焦距，鼠标 x y
float line(float x){float y=uL.y+uTilt.x*(x/uR.x-.5),d=1.-uTilt.y*x/uR.x;for(int i=0;i<WN;i++)y+=uWv[i].x*(i==0?d:1.)*cos(uWv[i].y*x+uWv[i].z);return y;}
`;
  // —— 整幅画 ——
  var main = G.program(LINE + X.noise + X.calm + X.sky + `
out vec4 o;
uniform sampler2D uLand,uDeep,uW0,uW1,uCa;
uniform vec4 uSunP;      // 水下看去，光柱从哪一点散开；抬头看水面，最亮处的横坐标和宽度（避开字）
uniform vec4 uLandR;     // 陆地条：左、上、宽、高（CSS 像素）
uniform vec4 uSea;       // 大波、小波贴图盖多大；水下底色的深度范围；水面下沿那条带子的高度
uniform vec4 uSt;        // 时间，滚动进度，水线离静置位置升了多少（屏高），刚出水时镜头上的水膜
uniform vec4 uGl;        // 太阳在屏上的 x y，亮斑横向宽度，压暗下缘
const vec3 TEAL=vec3(.035,.205,.27),DEEP=vec3(.004,.078,.180);
vec4 land(vec2 p,float lod){vec2 u=(p-uLandR.xy)/uLandR.zw;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return vec4(0);vec4 c=lod<0.?texture(uLand,u):textureLod(uLand,u,lod);return c;}

vec3 sea(vec2 p,float yl){
  float dy=max(p.y-uL.x,.35),q=dy/max(uL.y-uL.x,uL.z*.12),z0=uL.w/q;                         // z0：平静水面上这一点有多远
  vec2 k=vec2((p.x-uCam.x)/uCam.y,1.);
  vec2 gx=vec2(z0/uCam.y,0.)/uR.z,gy=k*z0/dy/uR.z;
  // 大波有高度：沿视线一步步找第一个浪面，近处的浪才会前后遮挡
  float z=z0,am=.30;
  if(z0<26.){float a=z0*(1.-am),b=z0*(1.+am),pz=a,ph=1.;for(int i=0;i<16;i++){float zz=mix(a,b,float(i)/15.),h=1.-zz/z0-textureGrad(uW1,k*zz/uSea.x,gx/uSea.x,gy/uSea.x).x;if(h<0.){z=mix(pz,zz,ph/(ph-h));break;}pz=zz;ph=h;z=zz;}z=mix(z,z0,smoothstep(14.,26.,z0));}
  vec2 w=k*z;
  vec4 s0=textureGrad(uW0,w/uSea.x,gx/uSea.x,gy/uSea.x);
  mat2 r=mat2(.8,.6,-.6,.8);vec2 wb=r*w/uSea.y;vec4 s1=textureGrad(uW0,wb,r*gx/uSea.y,r*gy/uSea.y);
  float gust=noise(w*.11+vec2(.03,-.05)*uSt.x).x*.6+noise(w*.31-vec2(.05,.09)*uSt.x).y*.4;   // 一片片风纹：有的地方平滑，有的地方起皱
  vec2 s=s0.xy*(.75+.5*gust)+(s1.zw*r)*(.32+1.4*gust*gust);
  float far=smoothstep(5.,60.,z0),rough=mix(.13,.20,far);
  s.y+=far*.05+.012;                                                                   // 远处只看得见朝自己的那半面浪
  vec3 v=normalize(vec3(k.x,-dy/uCam.y,1.)),n=normalize(vec3(-s.x,1.,-s.y)),rf;float vn=dot(v,n),c=.5*(.03-vn+sqrt((vn+.03)*(vn+.03)+.006));n=normalize(n-v*(vn+c));   // 背对镜头的浪面本来看不见，扳到刚好看得见，不留一块块平色
  rf=reflect(v,n);rf.y=sqrt(rf.y*rf.y+.0008);
  float fr=.03+.93*pow(1.-c,mix(3.1,3.5,far))*mix(1.,.72,far);
  vec2 rp=vec2(uCam.x+uCam.y*rf.x/max(rf.z,.25),uL.x-uCam.y*rf.y/max(rf.z,.25));
  rp.y=max(rp.y,uL.x-uSky.z*.985);
  vec3 sk=skySoft(rp,mix(6.9,6.,smoothstep(4.,16.,z0)));sk=(sk*sk*(3.-2.*sk)*.35+sk*.65)*1.06+.02;
  vec4 l=land(vec2(rp.x,uL.x-(uL.x-rp.y)*.8),3.);sk=mix(sk,l.rgb,l.a*.35*far);
  float h=textureGrad(uW1,w/uSea.x,gx/uSea.x,gy/uSea.x).x;
  vec3 body=mix(TEAL,vec3(.05,.33,.39),clamp(h*3.2+.35-s.y*1.4,0.,1.)*(1.-far));      // 浪尖薄，透一点光
  body=mix(body,vec3(.11,.29,.42),far);
  vec3 col=mix(body,sk,fr);
  // 碎光：太阳那一侧，浪面正好把日光折进镜头的一瞬间
  vec3 S=normalize(vec3((uGl.x-uCam.x)/uCam.y,.62,1.));float sp=max(dot(rf,S),0.);
  col+=vec3(1.,.97,.9)*(min(pow(sp,700.)*2.,1.)*.30+pow(sp,40.)*.07)*uSun.x;
  float ax=exp(-pow((p.x-uGl.x)/uGl.z,2.));
  for(int j=0;j<3;j++){float fj=float(j),lo=fj*.14-.10,wq=smoothstep(lo,lo+.10,q)*smoothstep(lo+.42,lo+.20,q);if(wq<=0.)continue;   // 近处的光点大而疏，远处细而密
    vec2 cl=p/(vec2(2.4,1.25)*(1.+fj*.9))+fj*17.3,ci=floor(cl),cf=cl-ci-.5;float rn=hash(ci+fj*91.),ph=uSt.x*(1.1+2.3*fract(rn*57.))+rn*40.;
    float tw=pow(max(sin(ph),0.),24.)*step(1.-(.03+.42*ax*ax)/(1.+fj*1.6),fract(rn*13.7+floor(ph/6.2832)*.618));col+=vec3(1.,.98,.93)*tw*wq*(.35+1.1*fract(rn*7.1))*exp(-dot(cf,cf)*mix(16.,5.,fract(rn*31.)))*(ax*1.15+.05)*uSun.x;}
  col=mix(col,vec3(.52,.68,.80),.42*exp(-dy/(uL.z*.07)));                               // 贴着海平线一点空气感
  return col;
}

// 水面以下：底色按离水面多深取，光柱、焦散、水面背面叠上去
vec3 under(vec2 p,float yl){
  float dp=(p.y-uL.y)/uR.x,dv=dp/uSea.z,rise=uSt.z;
  vec3 c=texture(uDeep,vec2(clamp(p.x/uR.x,.02,.98),clamp(dv,.016,.984))).rgb;
  c=mix(c,DEEP,1.-exp(-max(dv-.75,0.)*mix(.85,.30,step(uSea.z,.5))));
  // 水面的背面：水线高过这条带子的地方露出来；下潜、入场时水面在头顶，带子越拉越宽
  float yU=uL.y+uSea.w+rise*.46*uR.y+(noise(vec2(p.x*.0021+uSt.x*.05,uSt.x*.11)).x-.5)*uSea.w*.5,t=yU-p.y,FF=uR.x*.30+uR.y*.06,sw=uSea.w*(1.+3.2*smoothstep(.25,.9,rise));
  if(t>-sw*.6){float tt=max(t,1.5);vec2 g=vec2((p.x-uCam.x)*.9/tt,FF*.9/tt);vec2 gx=vec2(.9/tt,0.)/uR.z,gy=g/tt/uR.z;
    vec4 s=textureGrad(uW0,g/uSea.x*.5,gx/uSea.x*.5,gy/uSea.x*.5);float up=smoothstep(.02,.5,rise);
    float sun=exp(-pow((p.x-uSunP.z)/uSunP.w,2.));
    float lit=smoothstep(-.10,.42,s.y*1.7+s.x*.5+up*.30*sun-.02),line2=pow(clamp(1.-abs(s.y*2.+s.x)*3.2,0.,1.),3.);
    vec3 dk=mix(vec3(.012,.17,.235),c*.55,.35),b=mix(dk,mix(vec3(.06,.42,.50),vec3(.50,.84,.90),up*sun*sun),lit*(.38+.42*up));b+=vec3(.25,.55,.55)*line2*.18;
    c=mix(c,b,smoothstep(-sw*.6,sw*.35,t)*mix(.72,.9,up)*(1.-.6*uSt.y*uSt.y));}
  // 焦散：贴着水面下方的一片光网，越近越大
  float ct=p.y-yU+uSea.w*.35;
  if(ct>0.){float rr=uR.x*mix(.075,.048,step(uSea.z,.5)),h=.62;vec2 g=vec2((p.x-uCam.x)*h/ct,FF*h*.42/ct);vec2 gx=vec2(h/ct,0.)/uR.z,gy=g/ct/uR.z;
    vec2 wob=(noise(g*1.3+uSt.x*.12).xy-.5)*.18;
    float a=textureLod(uCa,(g+wob)/uSea.x*1.5,max(2.1,log2(max(length(gx),length(gy))/uSea.x*768.))).r*4.;
    float m=smoothstep(0.,rr*.45,ct)*exp(-pow(ct/rr*.62,2.))*(.35+.9*noise(vec2(p.x/uR.x*3.2+uSt.x*.02,uSt.x*.06)).y)*exp(-pow((p.x/uR.x-.62)/.42,2.));
    c+=vec3(.50,.84,.76)*max(a-.9,0.)*mix(.24,.34,step(uSea.z,.5))*m*(1.-rise*.75)*uSun.x;}
  // 光柱：从太阳那一点散开的一道道光，几层宽窄不同、各走各的，亮处顺着光往下淌
  vec2 r=p-uSunP.xy;float a=r.x/max(r.y,uR.y*.05),T=uSt.x,dq=dp/uSea.z*mix(1.,.62,step(uSea.z,.5));
  float s1=noise(vec2(a*6.5+T*.045,T*.085)).x,s2=noise(vec2(a*15.-T*.085,T*.15+5.)).y,s3=noise(vec2(a*34.+T*.13,T*.24+9.)).z;
  float sh=smoothstep(.40,.92,s1*.50+s2*.36+s3*.22)*(.62+.76*noise(vec2(a*11.,length(r)/uR.x*2.6-T*.16)).w);
  float env=exp(-pow((p.x/uR.x-mix(.70,.66,step(uSea.z,.5)))/.40,2.))*exp(-pow(max(dq,0.)*1.25,1.5))*smoothstep(-.01,.16,dq);
  c+=vec3(.25,.36,.34)*sh*env*uSun.x*(1.-.62*smoothstep(.0,.45,uSt.y));
  c+=vec3(.05,.24,.30)*exp(-length((p-vec2(uGl.x,uL.y-uR.y*.05))/vec2(uR.x*.75,uR.y*.33))*1.6)*(.25+.5*rise);
  c+=vec3(.03,.21,.29)*uSt.y*uSt.y*exp(-length((p-vec2(uR.x*.60,-uR.y*.04))/vec2(uR.x*.62,uR.y*.27))*1.9);   // 潜下去以后，抬头还有一片天光
  return c;
}

void main(){
  vec2 p=vec2(gl_FragCoord.x,-gl_FragCoord.y)/uR.z+vec2(0,uR.y);
  float yl=line(p.x),sl=(line(p.x+2.)-line(p.x-2.))*.25,u=(uR.x*.001+.35)*mix(1.,.78,step(uSea.z,.5));   // u：细节尺度，1440 宽时约 1.8
  float dt=noise(vec2(p.x/(26.*u)+uSt.x*.5,uSt.x*.35)).x+.5*noise(vec2(p.x/(9.*u)-uSt.x*.8,uSt.x*.6)).y-.75;
  yl+=dt*.9*u;float d=(p.y-yl)/sqrt(1.+sl*sl);                                          // d：离水线多远，上负下正
  vec4 lv=noise(vec2(p.x/(150.*u)-uSt.x*.12,uSt.x*.09));float px=1./uR.z,wd=max(u*(.75+.65*lv.z),px*.8);   // 水线这一段的半宽；再细也不小于一个多像素点，高分屏和手机上不断线
  float lw=smoothstep(.2,.8,noise(vec2(p.x/(70.*u)+uSt.x*.25,uSt.x*.2)).w);                // 沿着水线有浓有淡
  vec3 c=vec3(0),b=c,lc=mix(vec3(.60,.80,.86),vec3(.96,.99,1.),lw);
  if(d<px){
    vec2 q=p;
    // 刚出水：镜头上一层水往下淌，画面跟着化开又收拢
    if(uSt.w>.003){vec2 f=noise(vec2(p.x/(120.*u),p.y/(420.*u)-uSt.x*.8)).xy-.5+(noise(vec2(p.x/(48.*u),p.y/(210.*u)-uSt.x*1.3)).zw-.5)*.35;
      float hz=p.y-uL.x;q+=f*vec2(34.,46.)*u*uSt.w*smoothstep(-uR.y*.16,0.,d)*(hz>0.?smoothstep(0.,uR.y*.05,hz):smoothstep(uR.y*.05,uR.y*.13,-hz));}   // 只扭水线上方正在流走的一小片，海平线和陆地始终是直的
    if(q.y<uL.x){c=sky(q);vec4 l=land(q,-1.);c=mix(c,l.rgb,l.a);}else c=sea(q,yl);
    c=mix(c,lc,.13*exp(min(d,0.)/(u*2.6)));                                              // 往水线微微亮起来
  }
  if(d>-px)b=under(p,yl)+vec3(.16,.36,.36)*exp(-max(d,0.)/(u*6.))*(.16+.26*lv.w);        // 光从水线折进水里，往下慢慢收
  c=mix(c,b,smoothstep(-px,px,d));                                                       // 水上水下在一个多像素里接上：水线是透的，接缝会露出来
  c=mix(c,lc,mix(.35,.70,lw)*exp(-pow(d/(d<0.?wd:wd*1.25),2.)));                         // 水线：薄薄一层水，透得出后面
  float dn=smoothstep(.56,1.,p.y/uR.y);c=mix(c,vec3(.008,.115,.235),dn*uGl.w*(1.-uSt.y));
  c=clamp(c,0.,1.);c=mix(c,calm(c,p),uR.x>760.&&uR.y<501.?smoothstep(-px,px,d):1.);   // 手机横放时目录贴着水线：只压水下，边正好落在水线上；水上的海面一压就是一道竖缝
  o=vec4(dither(c,gl_FragCoord.xy,fract(uSt.x)),1.);
}`);
  // —— 气泡、微粒、破开的水圈：一批小方片 ——
  var MAX = 220, buf = new Float32Array(MAX * 8), vbo = gl.createBuffer(), vao = gl.createVertexArray();
  var dots = G.program(LINE + `
in vec4 k;in vec2 q;out vec4 o;   // k：种类，不透明度，种子，时间
void main(){
  vec2 p=vec2(gl_FragCoord.x,-gl_FragCoord.y)/uR.z+vec2(0,uR.y);float r=length(q),a=0.;vec3 c=vec3(1);
  if(k.x<.5){a=exp(-r*r*4.5);c=vec3(.62,.90,.92);}                                         // 微粒
  else if(k.x<1.5){if(r>1.)discard;                                                        // 气泡：边上一圈亮、里面透，左上一点高光，右下一弯反光
    float rim=smoothstep(.62,.93,r)*smoothstep(1.,.93,r),dk=smoothstep(.3,.80,r)*smoothstep(1.,.86,r);
    float hi=exp(-dot(q-vec2(-.36,-.42),q-vec2(-.36,-.42))*22.),lo=smoothstep(.5,.8,r)*smoothstep(.96,.8,r)*smoothstep(.2,.9,dot(normalize(q+1e-4),vec2(.6,.75)));
    float up=smoothstep(.2,-1.,q.y);
    c=mix(vec3(.02,.20,.28),vec3(.80,.97,1.),clamp(rim*(.55+.6*up)+hi*1.6+lo*.8,0.,1.));a=clamp(dk*.42+rim*.75+hi+lo*.6+.05,0.,1.)*smoothstep(1.,.95,r);}
  else if(k.x<2.5){a=exp(-pow((r-.35-.6*k.w)/.09,2.))*(1.-k.w)*.8;}                         // 破开的圈
  else{if(r>1.)discard;float g=exp(-dot(q-vec2(-.3,-.25),q-vec2(-.3,-.25))*7.)+.8*exp(-dot(q-vec2(.45,.1),q-vec2(.45,.1))*16.),rim=smoothstep(.7,.95,r);   // 挂在水线上的水泡
    c=mix(vec3(.07,.30,.36),vec3(1),clamp(g*1.3+rim*.5,0.,1.));a=clamp(g*1.2+rim*.55+.22,0.,1.)*smoothstep(1.,.9,r);}
  if(k.x<1.5)a*=smoothstep(0.,6.,p.y-line(p.x));
  o=vec4(c,1.)*a*k.y;
}`, `layout(location=0) in vec4 a;layout(location=1) in vec4 b;out vec4 k;out vec2 q;uniform vec3 uR;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=c;k=b;vec2 p=a.xy+c*a.zw;gl_Position=vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0,1);}`);
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
  [0, 1].forEach(function (i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null);

  var water = SceneGL.water(G, { sizeA: 7, sizeB: 1.9, slopeA: .105, slopeB: .10, g: .8, dir: [-.35, -1], depth: .30, waves: 28 });

  // —— 尺寸和排版：竖屏、横屏各一套取景 ——
  var L = {}, set;
  G.onresize = function () {
    var W = G.W, H = G.H, a = W / H, k = a < 1 ? 'p' : 'l', d = sizes[k];
    tall = a < 1; L.k = k;
    L.skyW = tall ? W * 1.06 : Math.max(W * 1.06, H * .42 * 4.2324 * .8);
    L.F = L.skyW * (tall ? .85 : .387);
    // 海平线：近方形的竖屏放低一点，云塔不顶到头；手机上字块占得多，抬高一点，横放时也是
    L.yH = H * (!tall ? .42 - .09 * Math.max(0, Math.min(1, (520 - H) / 100)) : W < 761 ? Math.max(.288, Math.min(.35, .35 - (a - .46) * .5)) : .3715 + Math.max(0, Math.min(1, (a - .5625) / .1875)) * .05);
    L.skyH = tall ? Math.min(L.skyW / d.asp, L.yH * (W < 761 && H <= 700 ? .98 : 1.08)) : L.skyW / d.asp;   // 矮手机上云塔压低一点，不伸到顶栏后面
    L.D = tall ? Math.min(W * .214, H * .118) : H * .172; L.yw = L.yH + L.D;
    var top = H - (W < 761 ? 380 : 350 + W * .226);   // 矮手机、接近方形的大竖窗口：字块贴着屏底，水线停在商标上沿以上
    if (tall && (W < 761 ? H <= 700 : W >= 1000) && L.yw > top) { L.yw = top; L.yH = Math.min(L.yH, L.yw - H * .085); L.D = L.yw - L.yH; }
    if (opt.members) { L.yH = H * (tall ? .30 : H <= 500 ? .11 : .31); L.D = H * (tall ? .09 : H <= 500 ? .045 : .105); L.skyH = Math.min(L.skyH, L.yH * 1.14); L.yw = L.yH + L.D; }   // 成员目录：字在画面中间，海平线抬高、云压扁一点，头像整排落在水下
    L.unit = tall ? W : W * .62;   // 起伏的尺度
    if (art && set && load(k) !== set) load(k).ready.then(function () { set = load(L.k); });   // 转屏：另一套下好再换
  };
  // 水线：静置时的形状（长波，相位来回游）+ 几道往前走的涌
  var wv = new Float32Array(18), tilt = [0, 0];
  function shape(t) {
    var W = G.W, u = L.unit, s = tall ? [[74 / 1440 * W * (1 + .14 * Math.sin(t * .37)), 6.2832 / 1.28 / W, -6.2832 * .14 / 1.28 + .18 * Math.sin(t * .23)]] : [[46 / 1920 * W * (1 + .16 * Math.sin(t * .37)), 6.2832 / .56 / W, -6.2832 * .34 / .56 + .24 * Math.sin(t * .23)]];
    s.push([u * .0105, 6.2832 / (u * .92), t * .95 + 1], [u * .0050, 6.2832 / (u * .53), -t * 1.25 + 2], [u * .0022, 6.2832 / (u * .29), t * 1.7], [u * .0010, 6.2832 / (u * .163), -t * 2.3 + 4], [u * .0004, 6.2832 / (u * .083), t * 3.2 + 2]);
    s.forEach(function (w, i) { w[2] += w[1] * G.mx * 16; wv.set(w, i * 3); });  // 鼠标带着近处的水线走得多，远处的天走得少
    tilt[0] = tall ? 0 : -78 / 1920 * W; tilt[1] = tall ? 0 : .62;
  }
  function lineAt(x) { var y = yw + tilt[0] * (x / G.W - .5), d = 1 - tilt[1] * x / G.W; for (var i = 0; i < 6; i++) y += wv[i * 3] * (i ? 1 : d) * Math.cos(wv[i * 3 + 1] * x + wv[i * 3 + 2]); return y; }

  // —— 气泡 ——
  var rnd = function (a, b) { return a + Math.random() * (b - a); }, bub = [], mote = [], ring = [], hang = [], jets = [], nextJet = 1.2, yw = 0, lastDive = 0, n = 0;
  function sc() { return Math.min(1.5, .62 + L.unit / 1440 * .5); }
  function seed() {
    for (var i = 0; i < (G.phone ? 34 : 84); i++) mote.push({ x: Math.random(), y: rnd(0, 1.05), z: rnd(.35, 1), s: Math.random() < .12 ? rnd(3, 6.5) : rnd(.8, 1.9), a: rnd(.12, .5), p: rnd(0, 99) });
    for (i = 0; i < 6; i++) hang.push({ x: Math.random(), t: rnd(0, 6), l: rnd(5, 10), s: rnd(2.2, 5.5), v: rnd(-.004, .004) });
  }
  function push(x, y, w, h, kind, a, sd, t) { if (n >= MAX || !(a > .004)) return; buf.set([x, y, w, h, kind, a, sd, t], n++ * 8); }
  function particles(dt, t, dive) {
    var W = G.W, H = G.H, s = sc(), i, b; n = 0;
    mote.forEach(function (m) {
      m.y -= dive * (.35 + .65 * m.z) + dt * .0022 * m.z; m.x += dt * .0035 * Math.sin(t * .13 + m.p) * m.z;
      if (m.y < -.06) m.y += 1.12; else if (m.y > 1.06) m.y -= 1.12;
      push((m.x + .006 * Math.sin(t * .31 + m.p)) * W - G.mx * 26 * m.z, m.y * H - G.my * 12 * m.z + Math.sin(t * .4 + m.p) * 5, m.s * s * 1.6, m.s * s * 1.6, 0, m.a * (m.s > 2.5 ? .34 : 1) * (.65 + .35 * Math.sin(t * .7 + m.p * 3)), m.p, 0);
    });
    // 隔一阵冒一串：大的先走、小的跟着，越往上越快
    nextJet -= dt;
    if (nextJet < 0) {
      nextJet = rnd(4.2, 8.5);
      jets.push({ x: (tall ? rnd(.08, .92) : Math.random() < .6 ? rnd(.3, .62) : rnd(.05, .95)) * W, y: Math.min(H * 1.04, yw + H * rnd(.32, .62)), k: Math.round(rnd(7, G.phone ? 12 : 20)), w: 0, big: Math.random() < .55 });
    }
    for (i = jets.length - 1; i >= 0; i--) {
      var j = jets[i]; j.w -= dt; j.y -= dive * H;
      if (j.w < 0) { j.w = rnd(.03, .24); j.k--; var r = j.big && Math.random() < .22 ? rnd(4, 7.5) : rnd(.9, 3); bub.push({ x: j.x + rnd(-14, 14) * s, y: j.y, r: r * s, v: 0, p: rnd(0, 99), h: 0 }); if (j.k <= 0) jets.splice(i, 1); }
    }
    for (i = bub.length - 1; i >= 0; i--) {
      b = bub[i]; b.h += dt; var go = (36 + 17 * Math.sqrt(b.r / s)) * s * (1 + b.h * .42); b.v += (go - b.v) * Math.min(1, dt * 2.2);
      b.y -= b.v * dt + dive * H; b.x += Math.sin(t * (5.2 - b.r / s * .22) + b.p) * dt * (7 + b.r * 1.6);
      var top = lineAt(b.x), wob = b.r > 4 * s ? 1 + .13 * Math.sin(t * 9 + b.p) : 1, flat = b.r > 4 * s ? .80 : .95;
      if (b.y < top + b.r * .5) { ring.push({ x: b.x, r: b.r, t: 0 }); bub.splice(i, 1); continue; }
      if (b.y < -40 || b.h > 26) { bub.splice(i, 1); continue; }
      push(b.x, b.y, b.r * wob, b.r * flat / wob, 1, Math.min(1, b.h * 3) * .85, b.p, 0);
    }
    for (i = ring.length - 1; i >= 0; i--) { b = ring[i]; b.t += dt / .55; if (b.t >= 1) { ring.splice(i, 1); continue; } push(b.x, lineAt(b.x), b.r * 3.4, b.r * 1.05, 2, .55, 0, b.t); }
    hang.forEach(function (h) {
      h.t += dt; h.x += h.v * dt; if (h.t > h.l) { h.t = 0; h.l = rnd(5, 11); h.x = rnd(.02, .98); h.s = rnd(2.2, 6); h.v = rnd(-.005, .005); }
      var x = h.x * W, a = Math.min(1, h.t * 2.5, (h.l - h.t) * 4), e = 1 + .05 * Math.sin(t * 3 + h.l * 9);
      push(x, lineAt(x) + .5 * s, h.s * s * 1.25 * e, h.s * s * .66 / e, 3, a * .6, 0, 0);
      if (h.s > 4) push(x + h.s * s * 2.1, lineAt(x + h.s * s * 2.1) + .6 * s, h.s * s * .55, h.s * s * .36, 3, a * .5, 0, 0);
    });
  }

  // —— 每一帧 ——
  var born = -1, puff = 0, sky = 0, T0 = 37;  // T0：起手的时刻，水线正好是概念图的样子
  G.frame = function () {
    if (!set || !set.deep.ok) return;
    var W = G.W, H = G.H, t = G.t + T0, v = G.v, d = sizes[set === sets.p ? 'p' : 'l'];
    // 入场：镜头在水下，浮起来越过水线，晃两下停住
    var it = opt.intro && born >= 0 ? G.t - born : 99, off = opt.intro ? (it < 9 ? Math.exp(-1.25 * Math.max(0, it - .25)) * (Math.cos(1.55 * Math.max(0, it - .25)) + .81 * Math.sin(1.55 * Math.max(0, it - .25))) : 0) : 0;
    if (opt.intro && born < 0) off = 1;
    var heave = L.unit * (.0052 * Math.sin(t * .83) + .0030 * Math.sin(t * .51 + 1.3)), rest = L.yw + heave;
    shape(t);
    yw = rest - off * (L.yw + H * .22) - v * (L.yw + H * .36) - G.more * H * .25 - G.my * 9;
    var rise = Math.max(0, (rest - yw) / H), yH = L.yH - v * H * .20 - G.my * 3, dive = rise - lastDive; lastDive = rise; if (Math.abs(dive) > .4) dive = 0;
    var wet = opt.intro ? Math.max(0, Math.min(1, (3.2 - it) / 1.7)) : 0; wet *= wet;
    var sun = .82 + .13 * Math.sin(t * .11 + 1) + .09 * Math.sin(t * .29);   // 日光极慢地明暗，云影、碎光、光柱一起跟着
    var gx = W * (tall ? .93 : .80) - G.mx * 4, cx = W * .5;
    // 云：三个时刻首尾相接，A→B→C→A，一程 d.span 秒（竖屏云大，走慢一点），匀速走；下一程的图还没到就在这一程末尾等
    var leg = Math.floor(sky) % 3; sky += G.dt / d.span; if (Math.floor(sky) % 3 !== leg && !(set.sky[2] && set.sky[2].a.ok && set.sky[2].m.ok)) sky = leg + .9999;
    leg = Math.floor(sky) % 3; var from = set.sky[leg], to = set.sky[(leg + 1) % 3];
    var skyX = -(L.skyW - W) / 2 - G.mx * 5, com = { uR: [W, H, G.K], uL: [yH, yw, L.D, L.F / L.D], uWv: wv, uTilt: tilt, uCam: [cx - G.mx * 14, L.F, G.mx, G.my] };
    water.step(t * 1.0);
    // 整幅
    G.screen(); main.use(com);
    main.use({ uTx: G.text(), uNoise: G.noise, uSkyA: from.a.tex, uSkyB: to.a.tex, uSkyAm: from.m.tex, uSkyBm: to.m.tex, uSkyS: set.blue.tex, uSky: [skyX, L.skyW, L.skyH, yH], uSkyMo: [d.flow[0], d.flow[1], sky % 1, d.span * .0014], uSkyT: t * .8, uSun: [sun, 0, 0],
      uLand: set.land.tex, uLandR: [skyX + d.land[0] * L.skyW, yH - L.skyH + d.land[1] * L.skyH, d.land[2] * L.skyW, d.land[3] * L.skyH], uDeep: set.deep.tex, uW0: water.tex[0], uW1: water.tex[1], uCa: water.caustic, uSunP: [W * (tall ? .92 : .73) - G.mx * 10, yw - H * (tall ? .24 : .30), W * (tall ? .97 : .51), W * (tall ? .20 : .13)],
      uSea: [water.size[0], water.size[1], d.deep, L.unit * (tall ? .040 : .030)], uSt: [t, v, rise, wet], uGl: [gx, yH, W * (tall ? .30 : .17), tall ? .30 : .55] });
    G.fill();
    if (opt.intro && it < 1.6 && it > .2 && (puff -= G.dt) < 0) { puff = .05; for (var i = 0; i < 2; i++) bub.push({ x: rnd(.05, .95) * W, y: H * rnd(.75, 1.05), r: (Math.random() < .2 ? rnd(4, 9) : rnd(1.2, 3.2)) * sc(), v: 190, p: rnd(0, 99), h: 1.5 }); }   // 浮起来时带上一阵气泡
    particles(G.dt, t, dive);
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf, 0, n * 8);
    dots.use(com); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  };

  G.width(); seed(); set = art = load(L.k);
  return {
    ready: Promise.all([G.compiled(), set.ready]).then(function () { G.first(); }).catch(function (e) { console.error(e); G.stop(); box.classList.add('no-gl'); G.canvas.remove(); return e; }),
    start: function () { if (born < 0) born = G.t; G.start(); }, stop: G.stop, destroy: G.destroy, view: G,
    gust: function () { nextJet = Math.min(nextJet, .15); }  // 换项目时带起一串气泡
  };
};
// 花饰页码：气泡。当前的大而亮，其余是小气泡（样式见 scene.css .b-sea）
homeScenes.sea.bud = '<g><circle class="o" r="8.6"/><path class="hl" d="M-5-2.6A5.8 5.8 0 0 1-1.4-5.6"/><circle class="dt" cx="3.4" cy="3.6" r="1"/></g>';
homeScenes.sea.fleuron = homeScenes.sea.bud;
