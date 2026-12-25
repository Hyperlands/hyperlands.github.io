// 场景「梯田晨光」（春季清晨）：朝霞 / 远山和谷里的雾 / 一层层水田 / 脚下的静水。一块画布
// 照片只给山、田埂、秧苗和云的样子，水面原来映的天光已经除掉（plate.py），每帧乘上现在的天：天先画进一张小图，所有的田都从它取倒影，所以云怎么飘、光怎么亮，水里都一样
homeScenes.terraces.mount = function (box, opt) {
  'use strict';
  box.classList.add('s-terraces');
  var G = SceneGL.create(box);
  if (!G) { box.classList.add('no-gl'); return { ready: Promise.resolve(), start: function () {}, stop: function () {}, destroy: function () {} }; }  // 静态图见 scene.css
  var gl = G.gl, X = SceneGL.glsl, CH = .6687;   // 云的长卷：高是宽的几倍
  // 都按照片宽度记（照片左上角是 0,0）。h 照片高；eye 视平线；sun 日出的地方 x；bank 主田埂在字块上方那一段最低到哪
  // mist 每一缕雾：[第几层，x，y，宽，浓淡，每秒往右、往上走多少（万分之一），几秒一轮，起点（0～1），贴图]。层：0 远山前，1 蓝山前，2 两边林坡前，3 近林前、梯田后
  var sizes = {
    p: { h: .91797, eye: .250, sun: .535, bank: .845, fly: .30, bed: [.800, .385, .190, .070], mist: [
      [0, .80, .212, .50, .85, 21, 2, 71, .2, 0], [0, .62, .222, .40, .6, 24, 3, 64, .55, 2],
      [1, .72, .272, .44, 1., 34, 12, 52, .22, 1], [1, .58, .262, .34, .6, 38, 9, 47, .30, 0], [1, .90, .250, .32, .8, 34, 8, 43, .25, 3],
      [2, .76, .340, .46, 1., 46, 8, 49, .25, 3], [2, .64, .322, .34, .8, 52, 12, 45, .55, 1], [2, .90, .325, .36, .8, 40, 10, 51, .4, 0], [2, .33, .265, .32, .3, 36, 8, 57, .3, 2],
      [3, .78, .410, .40, .9, 48, 14, 54, .30, 0], [3, .92, .395, .34, .6, 40, 16, 48, .42, 2], [3, .64, .390, .34, .6, 52, 12, 41, .35, 2], [3, .44, .350, .34, .4, 40, 16, 44, .7, 3]] },
    l: { h: .46899, eye: .150, sun: .365, bank: .389, fly: .06, bed: [.470, .205, .090, .036], mist: [
      [0, .470, .150, .30, .85, 14, 1, 71, .2, 0], [0, .580, .128, .26, .6, 16, 2, 64, .55, 2],
      [1, .500, .165, .30, 1., 22, 7, 52, .22, 1], [1, .430, .172, .20, .6, 24, 6, 47, .30, 0], [1, .620, .140, .24, .6, 22, 5, 43, .25, 3],
      [2, .460, .200, .28, 1., 29, 5, 49, .25, 3], [2, .520, .190, .24, .8, 33, 7, 45, .55, 1], [2, .600, .168, .22, .6, 26, 7, 51, .4, 0], [2, .250, .135, .24, .3, 24, 5, 57, .3, 2],
      [3, .470, .222, .26, .9, 31, 9, 54, .30, 0], [3, .560, .205, .24, .5, 26, 10, 48, .42, 2], [3, .330, .178, .22, .45, 33, 8, 41, .35, 2]] }
  };
  // 天色：离视平线多高（第一列，0～1 是倒影够得着的整片天）处的颜色：前三个是离日出处远的地方，后三个是日出正上方
  var SKY = [[0, 232, 176, 178, 255, 214, 172], [.05, 230, 176, 186, 255, 208, 178], [.12, 216, 172, 198, 248, 198, 190], [.20, 196, 164, 206, 230, 184, 202], [.30, 170, 154, 206, 200, 170, 208], [.42, 140, 138, 200, 162, 150, 204], [.56, 112, 122, 188, 124, 130, 192], [.75, 82, 100, 172, 88, 105, 174], [1, 56, 76, 148, 60, 80, 150]];
  var skyT = (function () {   // 插成一条平滑的半精度贴图：没有色带
    var N = 128, d = new Float32Array(N * 2 * 4);
    for (var i = 0; i < N; i++) for (var s = 0; s < 2; s++) for (var c = 0; c < 3; c++) {
      var h = i / (N - 1), j = 0; while (j < SKY.length - 2 && h > SKY[j + 1][0]) j++;
      var P = function (k) { return SKY[Math.max(0, Math.min(SKY.length - 1, k))]; }, k = 1 + s * 3 + c, a = P(j), b = P(j + 1), z = P(j - 1), y = P(j + 2), w = b[0] - a[0], u = (h - a[0]) / w, m0 = (b[k] - z[k]) / (b[0] - z[0]) * w, m1 = (y[k] - a[k]) / (y[0] - a[0]) * w;
      d[(i * 2 + s) * 4 + c] = ((2 * u * u * u - 3 * u * u + 1) * a[k] + (u * u * u - 2 * u * u + u) * m0 + (3 * u * u - 2 * u * u * u) * b[k] + (u * u * u - u * u) * m1) / 255;
    }
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 2, N, 0, gl.RGBA, gl.FLOAT, d);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]); }); return t;
  })();

  var SKYF = X.noise + `
uniform vec3 uR;         // 宽、高（CSS 像素），每个 CSS 像素几个点
uniform vec4 uT;         // 时间，滚动 0～1，云飘了多远（屏宽），开场亮到哪 0～1
uniform vec4 uQ;         // 日出处 x，视平线 y，天空坐标里 1 有多高（CSS 像素），画面正中 x
uniform vec4 uCl;        // 云图：一张盖多宽、多高（CSS 像素），图底离视平线多高，横着一个单位（云的疏密用）
uniform vec3 uMood;      // 慢慢换：偏暖多少、云底霞光多强、日出处的光多强
uniform sampler2D uSk,uCd;
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
float wake(float r){return smoothstep(0.,1.,uT.w*2.9-r*1.25-.12);}   // 开场：光从日出处往外漫，r 是离它多远
vec3 dome(float h,float x){   // 没有云的天。h：离视平线多高；x：离日出处多远（按天空坐标）
  float s=exp(-x*x*2.6);vec3 c=textureLod(uSk,vec2(mix(.25,.75,s),(clamp(h,0.,1.)*127.+.5)/128.),0.).rgb;
  c*=mix(vec3(.965,.985,1.035),vec3(1.035,.995,.955),uMood.x);
  c+=vec3(.045,.050,.020)*exp(-x*x*9.-h*h*110.)*uMood.z;
  if(uT.w<1.){float r=length(vec2(x*.55,h*1.5));vec3 n=mix(vec3(.215,.165,.330),vec3(.085,.095,.225),smoothstep(0.,.55,h))+vec3(.30,.13,.06)*exp(-x*x*7.-h*h*160.)*smoothstep(0.,.25,uT.w);c=mix(n,c,wake(r));}
  return c;
}
// 朝霞：一条头尾相接的长卷往右飘，被慢慢变的涡揉着换形；哪里浓、哪里散另由一张大噪声定
vec3 sky(vec2 p,float lod){
  float h=(uQ.y-p.y)/uQ.z,sx=(p.x-uQ.x)/uQ.z;vec3 c=dome(h,sx);if(h<.012)return c;
  vec2 a=vec2(p.x-uQ.w,uQ.y-p.y)/uCl.w,w=(noise(a*3.1+vec2(-uT.x*.020,uT.x*.012)).xy-.5)*.040+(noise(a*8.3+vec2(uT.x*.03,-uT.x*.022)+5.).zw-.5)*.014+(noise(a*24.+vec2(-uT.x*.05,uT.x*.04)).xy-.5)*.0022;
  // 贴着山的云看过去是扁的，越高越舒展；两排之外再接一轮，换个位置
  float y=(uQ.y-p.y-uCl.z)/uCl.y+w.y*uCl.w/uCl.y*.6;y=y<=0.?0.:pow(y,.80);float row=floor(y);y-=row;if(y<.004||y>.996)return c;
  vec2 u=vec2((p.x-uQ.w)/uCl.x-uT.z*uR.x/uCl.x*(1.+row*.35)+row*.37+w.x*uCl.w/uCl.x,1.-y);
  vec4 t=textureLod(uCd,u,lod);float g=noise(vec2(a.x*1.35+h*3.2-uT.z*uR.x/uCl.w*1.3,h*6.5-a.x*.9+uT.x*.007)+3.).x;
  // 透明度从薄边往里收、往外长：g 小的地方云散掉，大的地方完整
  float th=mix(.80,-.20,smoothstep(.20,.66,g)),al=t.a*smoothstep(th,th+.46,t.g*.60+t.a*.30+.05+(noise(a*vec2(4.2,9.)+vec2(-uT.x*.02,uT.x*.015)+4.).y-.5)*.16+(noise(a*vec2(14.,22.)+vec2(-uT.x*.05,uT.x*.04)).z-.5)*.05);
  al*=smoothstep(.05,.15,t.g)*smoothstep(.02,.07,h)*smoothstep(.004,.04,y)*smoothstep(.996,.96,y);if(al<.003)return c;
  // 云底朝着山后的光：背光的厚处淡紫灰，往亮处玫瑰、杏粉，最亮的底边淡金；离日出处越远越偏粉紫
  float s=clamp((t.r-.36)/.46+(t.b-.5)*.55,0.,1.),near=exp(-sx*sx*3.2),go=clamp(near*.75+.25-h*1.1+(uMood.y-.6)*.7,0.,1.);
  vec3 q=mix(vec3(.560,.495,.690),vec3(.835,.610,.725),smoothstep(0.,.5,s));q=mix(q,mix(vec3(.990,.770,.810),vec3(1.,.860,.760),go),smoothstep(.36,.95,s));
  float lc=lum(c);q*=mix(1.,clamp(lc*mix(.90,1.22,s)/lum(q),.5,1.25),smoothstep(.22,.55,h));   // 高处的天深下去，云跟着深，不会浮着
  q=mix(q,q*vec3(1.05,.98,.93),uMood.y*s);
  if(uT.w<1.){float r=length(vec2(sx*.55,h*1.5));q=mix(lum(q)*vec3(.30,.25,.46)+vec3(.34,.12,.06)*near*s*s*smoothstep(.05,.35,uT.w)*exp(-h*7.),q,wake(r*.92));}
  return mix(c,q,al*.93);
}
`;
  var mirP = G.program(SKYF + `
uniform vec4 uMirR;out vec4 o;uniform vec2 uMz;
void main(){vec2 u=gl_FragCoord.xy/uMz;o=vec4(sky(vec2(uMirR.x+u.x*uMirR.y,uMirR.w-u.y*uQ.z),1.),1);}`);

  // —— 雾：一缕缕真雾的贴图，各走各的、有生有散，按层记进四个通道（做法同雨后青山） ——
  var FS = G.phone ? 512 : 1024, fog = G.target(FS, FS), MIST = 32, mb = new Float32Array(MIST * 12), mvbo = gl.createBuffer(), mvao = gl.createVertexArray(), wisp = G.image('scenes/terraces/mist.webp', { mip: true });
  var fogP = G.program(X.noise + `
in vec2 q;in vec4 k,m;out vec4 o;uniform sampler2D uWisp;uniform vec4 uT;   // k：第几层、浓淡、长到哪 0～1、随机数；m：贴图格 x y、左右翻
void main(){
  float T=uT.x;vec2 s=vec2(k.w*37.,k.w*91.);
  vec2 w=(noise(q*1.5+s+vec2(-T*.05,T*.035)).xy-.5)*(.16+.22*k.z)+(noise(q*3.9+s+vec2(T*.09,-T*.10)).zw-.5)*(.055+.05*k.z)+(noise(q*10.+s+vec2(-T*.16,T*.2)).xy-.5)*.018;
  vec2 u=q+w;u.x*=m.z;vec2 v=u*.5+.5;if(v.x<=0.||v.x>=1.||v.y<=0.||v.y>=1.)discard;
  float a=texture(uWisp,(m.xy+v)*.5).r*.62+textureLod(uWisp,(m.xy+clamp(v,.06,.94))*.5,3.2).r*.45,b=noise(q*2.3+s*1.7+vec2(-T*.04,T*.05)).z,life=smoothstep(0.,.30,k.z)*smoothstep(1.,.58,k.z);
  a=smoothstep(0.,1.,(a-(1.-life)*(.35+.55*b))/.92);a*=k.y*smoothstep(0.,.12,life)*(.72+.56*b);o=vec4(equal(vec4(k.x),vec4(0,1,2,3)))*a;
}`, `
layout(location=0) in vec4 a;layout(location=1) in vec4 b;layout(location=2) in vec4 c;out vec2 q;out vec4 k,m;   // a：中心 x y、半宽、半高（雾图里 0～1）
void main(){vec2 e=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=e;k=b;m=c;vec2 p=a.xy+e*a.zw;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1);}`);
  gl.bindVertexArray(mvao); gl.bindBuffer(gl.ARRAY_BUFFER, mvbo); gl.bufferData(gl.ARRAY_BUFFER, mb.byteLength, gl.DYNAMIC_DRAW);
  [0, 1, 2].forEach(function (i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null);
  var hash = function (n) { n = Math.sin(n * 127.1) * 43758.5453; return n - Math.floor(n); };
  function mists(t, d, sq, top) {   // 每一缕两代交替，后一代换一张贴图、换位置，永远不重样
    var c = 0;
    d.mist.forEach(function (m, i) {
      for (var g = 0; g < 2; g++) {
        var u = t / m[7] + m[8] + g * .5, no = Math.floor(u), a = u - no, h = hash(i * 7 + g * 3 + no * 13), h2 = hash(i * 5 + g + no * 31), w = m[3] * (.86 + .3 * h) * (.86 + .34 * a), first = !no && !g;
        var tex = first ? m[9] : Math.floor(h * 4), x = m[1] + m[5] * 1e-4 * (a - .45) * m[7] + (first ? 0 : (h2 - .5) * m[3] * .35), y = m[2] - m[6] * 1e-4 * (a - .45) * m[7] + (first ? 0 : (h - .5) * m[3] * .16);
        mb.set([x, y / FT, w * .56, w * .56 * .36 / FT, m[0], m[4] * (g ? .72 : 1), a, h, tex % 2, tex >> 1, !first && h2 > .5 ? -1 : 1, 0], c++ * 12);
      }
    });
    return c;
  }
  var FT = .5;   // 雾图盖住照片顶上多高（按照片宽）

  // —— 整幅 ——
  var main = G.program(SKYF + X.lake.replace(/uSt/g, 'uT') + `
out vec4 o;
uniform sampler2D uLand,uMap,uFog;
uniform vec4 uLa;        // 照片在屏上的 左、上、宽、高
uniform vec4 uPu;        // 一阶阶传下去的光：前沿到哪（0 最远，1 脚下）、多强；一阵风：前沿、多大
uniform vec4 uGd;        // 静水从哪开始变深（没滚动时的 y）、到哪最深；页面滚过几屏；雾图高是照片高的几分之几
uniform vec4 uBed;       // 谷底常在的一层晨雾：中心 x、y，半宽，半高（都按照片宽）
uniform float uUp;       // 取绿通道很糊的那一级：小图第 5 级，大图顺延
uniform vec4 uTx[2];     // 字块的位置，见 gl.js 的 G.text()
vec3 cap(vec3 c,float top,float m){float l=dot(c*c,vec3(.2126,.7152,.0722))+1e-4,k=l*pow(1.+pow(l/top,4.),-.25);return c*mix(1.,sqrt(k/l),m);}   // 亮处柔和封顶，暗处不动
float near(vec2 p,vec2 r){float m=0.;for(int i=0;i<2;i++){vec2 d=max(abs(p-uTx[i].xy)-uTx[i].zw,0.);m=max(m,1.-smoothstep(0.,1.,length(d/r)));}return m;}   // 离字块多近
float band(float a,float f,float w,float tail){float d=f-a;return smoothstep(-w,w*.4,d)*exp(-max(d,0.)/tail);}                                  // 前沿清楚，后面慢慢停
void main(){
  vec2 p=vec2(gl_FragCoord.x,-gl_FragCoord.y)/uR.z+vec2(0,uR.y),u=(p-uLa.xy)/uLa.zw;float D=uT.w,T=uT.x;vec3 c;
  bool up=u.y<.0,dn=u.y>.995;vec4 l=up?vec4(0):dn?vec4(.76,.68,.70,1.):texture(uLand,clamp(u,vec2(.0008),vec2(.9992)));
  vec3 mp=up?vec3(.25,0,0):dn?vec3(1.):texture(uMap,clamp(u,vec2(.001),vec2(.999))).rgb;
  float cov=smoothstep(.0,.5,l.a),wet=clamp(l.a*2.008-1.008,0.,1.),dep=mp.r,arr=dn?1.:mp.g,own=mp.b,sx=(p.x-uQ.x)/uQ.z;
  if(cov<1.)c=sky(p,0.);
  if(cov>0.){
    float on=mix(1.,smoothstep(0.,1.,(D*1.80-.34-arr)/.24),step(D,.999)),flash=D<.999?exp(-pow((D*1.80-.42-arr)/.18,2.))*D:0.;                 // 开场：这一阶亮了没有；刚亮那一下多一点
    float pu=band(arr,uPu.x,.05,.13)*uPu.y,gu=band(arr,uPu.z,.05,.22)*uPu.w;
    float ar=dn?1.:textureLod(uMap,clamp(u,vec2(.001),vec2(.999)),uUp).g;                                          // 田埂上的光不分阶，平滑地往下走
    // 山和田埂
    vec3 g=l.rgb;float L=lum(g),gr=clamp((g.g-max(g.r,g.b))*7.,0.,1.),sh=noise(vec2(u.x*2.6-T*.018,u.y*3.4+T*.010)).x,sun=exp(-sx*sx*1.6);
    float lit=smoothstep(.30,.72,sh*.7+sun*.38)*mix(.55,1.,uMood.z);
    vec3 e=g*mix(vec3(.88,.92,1.06),vec3(1.24,1.10,.92),lit)+gr*vec3(.018,.036,-.002)*(.45+lit);
    float far=smoothstep(.80,.25,dep);vec3 hz=dome(.05,sx);
    e=mix(e,mix(vec3(.500,.500,.700),hz*vec3(.74,.70,.88),.30+.30*sun)*mix(.35,1.,D),far*far*.60);                                                                 // 隔着清晨的空气
    e+=hz*vec3(.14,.07,.04)*sun*far*exp(-pow((uQ.y-p.y)/uLa.z*9.,2.));
    e+=e*(band(ar,uPu.x,.10,.16)*uPu.y*.34)*smoothstep(.8,.95,dep);
    vec3 nt=mix(L*vec3(.26,.26,.50)+vec3(.010,.010,.030),vec3(.120,.115,.250)+L*.10,far*.75);if(D<1.)e=mix(nt,e,mix(smoothstep(0.,1.,(D*1.9-.30-ar*.9)/.34),wake(length(vec2(sx*.55,.10+.30*dep))),smoothstep(.95,.70,dep)));
    c=mix(c,e,cov);
    // 水
    if(wet>0.){
      float dy=max(p.y-uMirR.w,1.),z=uLk.y/dy,q0=(noise(vec2(arr*26.,2.)).x-.5)*(1.-own);vec2 pr=p+vec2(q0*uR.x*.16,0.),wv,d=vec2(0),w=vec2((p.x-uLk.x)/uLk.y*z,z+uLk.z);
      float ru=clamp(gu*1.1+pu*.45,0.,1.4)+.10*noise(vec2(arr*31.,T*.12)).y*(1.-own);
      {vec2 ee=vec2(.55,1.)/uLs.y,k=vec2(z/uLk.y,z/dy)/uR.z;mat2 m=mat2(.8,.6,-.6,.8);                        // 风皱起来的细纹：越近越看得见
        vec2 s=textureGrad(uW0,m*(w*ee*3.1)+.2,m*(vec2(k.x,0.)*ee*3.1),m*(vec2(w.x/z,1.)*k.y*ee*3.1)).zw*m+textureGrad(uW0,(w*ee*6.7)*m,(vec2(k.x,0.)*ee*6.7)*m,(vec2(w.x/z,1.)*k.y*ee*6.7)*m).zw*.7;
        float fl=noise(vec2(p.x/uR.y*5.-T*.22,dy/uR.y*13.-T*.10)).z;d=s*(ru*mix(1.5,.35+1.0*smoothstep(.35,.75,fl),own)+.12*own*smoothstep(.3,1.2,dy/uLk.y));}   // 静水上的风是一片一片的
      vec3 r=lake(pr,d,wv);
      float py=p.y+uGd.z*uR.y,e0=(py-uGd.x)/(uGd.y-uGd.x);                                                 // 跟着页面走：静水多深
      float k=mix(.98,.95,arr);k=mix(k,.86,own*smoothstep(-.7,.0,e0));k=mix(k,.50,own*smoothstep(-.10,.42,e0));k=mix(k,.34,own*smoothstep(.35,1.,e0));k=mix(k,.40,own*smoothstep(1.1,1.8,e0));
      float dk=own*smoothstep(-.35,.55,e0);r=mix(r,lum(r)*mix(vec3(.80,.90,1.42),mix(vec3(.99,.84,1.34),vec3(.80,.84,1.40),smoothstep(.3,1.1,e0)),smoothstep(-.24,.16,r.r-r.b)),mix(.70,.86,smoothstep(.5,1.2,e0))*dk);r=r*k+vec3(.030,.034,.085)*dk*mix(.5,1.,D);
      float fr=smoothstep(.06,.55,dy/uLk.y);r*=1.+clamp(mix((wv.y*fr+d.y*(.2+.4*fr))*9.,(wv.y+d.y*.6)*7.,own),-.22,.40);                                        // 远处的田里细波挤成一道道横线，收掉
      // 日出处的光落在水上：正对着的几块田最亮，一阶阶往下传的时候带一层碎金
      float gw=exp(-pow(sx/.30,2.))*(1.-own*.85),sp=smoothstep(.0,.05,wv.y+d.y)*.5+.5;
      r+=vec3(.15,.085,.020)*gw*uMood.z*(1.-arr*.6)*on;
      r+=vec3(.34,.21,.09)*pu*sp*(1.-own*.72)+vec3(.12,.085,.065)*gu*sp*(1.-own*.6)+vec3(.42,.26,.14)*flash*(1.-own*.95);
      if(D<1.){vec3 rn=mix(vec3(.285,.235,.420),vec3(.088,.092,.215),smoothstep(-.2,.95,mix(arr*.55,.45+.55*clamp(e0,0.,1.),own)))*(1.+.35*(noise(vec2(p.x/uR.x*2.2-T*.02,py/uR.y*9.)).x-.5));r=mix(rn,r,on);}   // 还没亮的田映着蓝紫的夜空
      vec3 rat=l.rgb/vec3(.76,.68,.70);c=mix(c,rat*r,wet);
    }
    // 雾：四层的浓淡在 uFog 四个通道，每层只露在挡住它的那座山后面
    float fv=u.y/uGd.w;if(fv>0.&&fv<1.&&dep<.97){
      vec4 o4=1.-smoothstep(vec4(.29,.45,.65,.80),vec4(.36,.52,.71,.94),vec4(dep));vec2 f=vec2(u.x,1.-fv);
      vec2 bq=(vec2(u.x,u.y*.5/uGd.w)-uBed.xy)/uBed.zw;bq+=(noise(bq*1.3+vec2(-T*.035,T*.02)).xy-.5)*.9;
      float bed=exp(-dot(bq,bq))*(1.-smoothstep(.66,.78,dep))*1.9,t=dot(texture(uFog,f),o4),t2=dot(texture(uFog,f+vec2((uQ.x-p.x)/uLa.z*.05,.030)),o4),rel=clamp((t-t2)*1.1,-.4,.8)*exp(-bed);t+=bed;
      vec3 mc=mix(vec3(.64,.62,.79),vec3(1.,.86,.80),clamp(.30+rel*.8+.45*sun*uMood.z+.12*lit,0.,1.));mc=mix(vec3(.165,.155,.320),mc,wake(length(vec2(sx*.55,.10+.30*dep))));
      c=mix(c,mc,(1.-exp(-t*1.55))*cov*mix(.45,1.,D));
    }
  }
  float py=p.y/uR.y+uGd.z;
  float w1=own*wet,m=near(p,vec2(uR.x*.5,uR.y*(uR.x>uR.y?.20:.10)))*w1;c=cap(c,uR.x>uR.y?.168:.150,m*m);c=cap(c,.110,w1*smoothstep(.95,1.25,py));   // 字背后只收亮处；第二屏整幅一起收
  if(uR.x>uR.y){m=near(p,uR.xy*mix(vec2(.05,.08),vec2(.14,.18),smoothstep(430.,520.,uR.y)));m*=m*(1.-w1)*smoothstep(700.,560.,uR.y);c=cap(mix(c,lum(c)*vec3(1.02,.93,1.24),.6*m*smoothstep(.10,.45,lum(c))),.158,m);}                                              // 矮窗口：品牌落在田上；手机横放时字大半在水上，只贴着字收，田和雾的亮处也收；雾压暗会发灰褐，补成蓝紫
  o=vec4(dither(clamp(c,0.,1.),gl_FragCoord.xy,fract(T)),1.);
}`);

  // —— 秧苗：第二屏两侧几行刚插下的，一丛三到七片叶子，全在顶点着色器里弯；倒过来再画一遍是倒影。颜色照天刚亮时的水来：叶身偏蓝灰、比水只亮一点，叶尖沾一点霞光 ——
  var BL = 7, SG = 12, MAXR = 220, rb = new Float32Array(MAXR * 4), rn = 0, rfor = '', rvbo = gl.createBuffer(), rvao = gl.createVertexArray();
  var rice = G.program(X.noise + `
in vec4 k;in vec2 e;out vec4 o;uniform vec4 uT;uniform float uFl;   // k：离叶片中线几个点，从根到尖 0～1，亮暗，种子；e：半宽几个点，离得多远 0～1
void main(){
  float w=max(e.x,.55),x=k.x/w,a=clamp(w+.5-abs(k.x),0.,1.)*clamp(e.x/.55,.0,1.);
  vec3 c=mix(vec3(.070,.095,.145),mix(vec3(.175,.255,.290),vec3(.300,.400,.365),k.z),smoothstep(.0,.60,k.y));x=clamp(x,-1.,1.);c*=1.+.20*x-.14*smoothstep(.28,.0,abs(x))*smoothstep(.8,2.,w);
  c+=vec3(.330,.190,.130)*smoothstep(.50,1.,k.y)*(.35+.65*k.z);c=mix(c,vec3(.200,.210,.350),e.y*.35);
  c*=mix(.35,1.,uT.w);if(uFl>.5){c=mix(c*.8,vec3(.105,.110,.205),.45);a*=.46*smoothstep(.85,.05,k.y)*smoothstep(.22,.62,noise(vec2(k.w*31.,gl_FragCoord.y*.16+uT.x*.8)).x+.30*(1.-k.y));}   // 倒影被细波切成一截一截的
  else a*=smoothstep(-.02,.10,k.y)*(1.-.25*e.y);
  if(a<.004)discard;o=vec4(c,1.)*a;}`, X.noise + `
layout(location=0) in vec4 a;uniform vec3 uR;uniform vec4 uT,uRw;uniform float uFl;out vec4 k;out vec2 e;   // a：根在页面上的 x、y，多高，种子；uRw：页面滚了多少像素，横着偏多少，这阵风的前沿（屏高）和大小
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
void main(){
  int b=gl_VertexID/${6 * SG},v=gl_VertexID%${6 * SG},g=v/6,m=v%6;float s=(m==1||m==2||m==4)?1.:-1.,t=(float(g)+((m==2||m==4||m==5)?1.:0.))/${SG}.;
  float q=float(b)+a.w*61.,L=a.z*(.50+.58*h1(q))*(b>1&&h1(q+17.)<.34?0.:1.),lean=(h1(a.w*97.+2.)-.5)*.46,an=(float(b)/${BL - 1}.-.5)*mix(.45,.95,h1(a.w*53.+4.))+(h1(q+3.)-.5)*.30+lean,bend=an*.70+(h1(q+5.)-.5)*.75;   // 每丛的片数、散开多少、往哪边歪都不一样
  float f=(a.y-uRw.x)/uR.y,gu=uRw.w*exp(-pow((f-uRw.z)/.35,2.)),w=(noise(vec2(a.x/uR.y*2.-uT.x*.32,a.y/uR.y*2.+uT.x*.1)).x-.5)*.34+sin(uT.x*(1.3+h1(q+7.)*.7)+q)*.030+gu*(.55+.16*sin(uT.x*5.+q));
  float th=an*.55+(bend+w)*t*t*.9,W2=a.z*.017*(1.-pow(t,2.2))*(.55+.75*smoothstep(0.,.25,t)),hw=(max(W2*uR.z,.55)+1.)/uR.z;vec2 d=vec2(sin(th),-cos(th)),P=vec2(a.x+uRw.y,a.y-uRw.x)+vec2((h1(q+9.)-.5)*a.z*.07,(h1(q+11.)-.5)*a.z*.03)+d*L*t+vec2(-d.y,d.x)*s*hw;
  if(uFl>.5){float y0=a.y-uRw.x+(h1(q+11.)-.5)*a.z*.03;P.y=2.*y0-P.y-.6/uR.z;P.y=y0+(P.y-y0)*.82;P.x+=(noise(vec2(P.y*.09,uT.x*.7+a.w*9.)).x-.5)*a.z*.16*t;}
  k=vec4(s*hw*uR.z,t,h1(q+13.),a.w+float(b)*.7);e=vec2(W2*uR.z,clamp(2.-a.y/uR.y,0.,1.));gl_Position=vec4(P.x/uR.x*2.-1.,1.-P.y/uR.y*2.,0,1);
}`);
  gl.bindVertexArray(rvao); gl.bindBuffer(gl.ARRAY_BUFFER, rvbo); gl.bufferData(gl.ARRAY_BUFFER, rb.byteLength, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0); gl.vertexAttribDivisor(0, 1); gl.bindVertexArray(null);
  function plant() {   // 一行行往远处收拢；避开字，行头疏、越往下越齐
    var W = G.W, H = G.H, end = document.documentElement.scrollHeight, box = document.querySelector('.more .all'), half = (box && box.offsetWidth ? Math.min(W, box.offsetWidth) : W * .8) / 2 + 46, key = [W, H, end, half].join(); if (key === rfor) return; rfor = key; rn = 0; if (W < 761) return;   // 手机两边没有地方
    var F = L.F, P = L.k === 'p', step = P ? .036 : .062, dz = step * 1.10, i = 0;
    for (var z = F / (end + 120 - L.eye); z < F / (H * .98 - L.eye); z += dz) for (var c = -30; c <= 30; c++) {
      var n = Math.round(z / dz), h = hash(c * 17 + n * 5.3), h2 = hash(c * 7 + n * 11.7), dy = F / (z + (h - .5) * dz * .20), x = (c + .5 + (h2 - .5) * .20) * step * dy, y = L.eye + dy, sz = clamp(step * dy * (P ? 1.05 : .86), 26, 100) * (.62 + .66 * hash(c * 3.3 + n * 23.1));
      var out = clamp((Math.abs(x) - half - sz * .3) / Math.max(1, (W / 2 - half) * .85), -1, 1);   // 离字越近越疏
      if (out < 0 || Math.abs(x) > W / 2 + sz * .5 || rn >= MAXR || hash(i++ * 3.1) > (P ? .34 + .56 * out : .14 + .70 * out) * ease((y - H * 1.02) / (H * .34))) continue;
      rb.set([W / 2 + x, y, sz * (.72 + .28 * out), h], rn++ * 4);
    }
    var o = []; for (i = 0; i < rn; i++) o.push(Array.from(rb.subarray(i * 4, i * 4 + 4))); o.sort(function (a, b) { return a[1] - b[1]; }).forEach(function (r, i) { rb.set(r, i * 4); });   // 从远到近画
    gl.bindBuffer(gl.ARRAY_BUFFER, rvbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, rb);
  }

  // —— 图：只下当前这套 ——
  var cd = G.image('scenes/terraces/cloud.avif', { alpha: true, mip: true, repeat: true }), sets = {};
  function load(k) {
    if (sets[k]) return sets[k];
    var o = sets[k] = { ok: false, land: G.image(k === 'p' ? 'scenes/terraces/land-p.avif' : 'scenes/terraces/land-l.avif', { alpha: true, mip: true, aniso: true, hd: k === 'p' ? 'scenes/terraces/land-p-4k.avif' : 'scenes/terraces/land-l-4k.avif' }), map: G.image(k === 'p' ? 'scenes/terraces/map-p.avif' : 'scenes/terraces/map-l.avif', { mip: true, hd: k === 'p' ? 'scenes/terraces/map-p-4k.avif' : 'scenes/terraces/map-l-4k.avif' }) };
    o.ready = Promise.all([cd, wisp, o.land, o.map].map(function (x) { return x.ready; })).then(function () { o.ok = true; }); return o;
  }
  var water = SceneGL.water(G, { sizeA: 1.7, sizeB: .36, slopeA: .013, slopeB: .017, g: .10, dir: [.25, -1], waves: 24, seed: 53 });
  var ms = G.phone ? 512 : 1024, mir = G.target(ms, ms, { mip: true });

  // —— 取景：照片铺满宽，竖着收一点，让主田埂正好在字块上面 ——
  var L = {}, set = null, clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); }, ease = function (x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, rnd = function (a, b) { return a + Math.random() * (b - a); };
  G.onresize = function () {
    var W = G.W, H = G.H, k = W < H ? 'p' : 'l', d = sizes[k]; L.k = k; L.d = d; L.w = W * 1.02;
    var bar = k === 'l' ? .705 * H : W < 761 ? H - (H > 700 ? 452 : 360) : W < 1000 ? H - 462 : Math.min(H * .640, H - 302 - W * .2);   // 主田埂最低到这儿，下面放字
    L.sq = clamp((bar - (k === 'l' ? .045 : W < 761 ? .085 : .15) * H) / (d.bank * L.w), .72, 1); L.h = L.w * d.h * L.sq; L.top = bar - d.bank * L.w * L.sq; L.bar = bar;
    L.eye = L.top + d.eye * L.w * L.sq; L.S = k === 'p' ? Math.max(W * 1.15, H * .62) : H * 1.02; L.F = k === 'p' ? W : W * .62;
    if (set && load(k) !== set) load(k).ready.then(function () { set = load(L.k); });   // 转屏：另一套下好再换
  };

  // —— 每一帧 ——
  var T0 = 40, born = -1, drift = 0, pulse = [-9, 0], gust = [-99, 0], next = 13, cam = {};
  G.frame = function () {
    if (!set || !set.ok || set !== sets[L.k]) return;
    var W = G.W, H = G.H, t = G.t + T0, dt = G.dt, d = L.d, v = G.v, it = opt.intro ? (born < 0 ? 0 : G.t - born) : 99, P = L.k === 'p', D = it > 20 ? 1 : ease((it - .3) / 6.2) * .45 + clamp((it - .3) / 6.2, 0, 1) * .55, page = v + G.more;
    var off = page * H + G.my * 3, cx = W / 2 - G.mx * 3, eye = L.eye - off, left = cx - L.w / 2; if (!drift) drift = d.fly; drift += dt * .00125;
    if (it > 1e3 || G.t > next + (opt.intro ? 0 : -8)) { next = G.t + rnd(15, 22); pulse = [G.t, rnd(.6, .9)]; }
    var q1 = (G.t - pulse[0]) / 7, q2 = (G.t - gust[0]) / 5.2, fr = function (q) { return q > 1.4 ? 9 : -.12 + 1.35 * Math.pow(Math.max(0, q), .85); }, fade = function (q) { return q < 0 || q > 1.4 ? 0 : 1 - ease((q - 1) / .4); };
    var cw = P ? Math.max(W * 1.30, L.S * .95) : W * 1.0, com = cam;
    com.uR = [W, H, G.K]; com.uT = [t, v, drift, D]; com.uQ = [left + d.sun * L.w, eye, L.S, cx]; com.uCl = [cw, cw * CH * (P ? .56 : .50), L.w * L.sq * .02, P ? W : W * .56];
    com.uMood = [.55 + .45 * Math.sin((t - T0 - 7) * .043 + 1.0), .64 + .36 * Math.cos((t - T0 - 9) * .061), .70 + .30 * Math.cos((t - T0 - 9) * .083)];
    com.uSk = skyT; com.uCd = cd.tex; com.uNoise = G.noise; com.uMirR = [W / 2 - W * .62, W * 1.24, L.S * 1.22 * (1 + .25 * ease(v)), eye];
    water.step(t); gl.disable(gl.BLEND);
    mir.bind(); mirP.use(com); mirP.use({ uMz: [ms, ms] }); G.fill(); mir.mips();
    var n = mists(t, d); fog.bind(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(mvao); gl.bindBuffer(gl.ARRAY_BUFFER, mvbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, mb, 0, n * 12); fogP.use({ uNoise: G.noise, uWisp: wisp.tex, uT: com.uT }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.bindVertexArray(null); gl.disable(gl.BLEND);
    G.screen(); main.use(com);
    main.use({ uLand: set.land.tex, uMap: set.map.tex, uFog: fog.tex[0], uLa: [left, L.top - off, L.w, L.h], uPu: [fr(q1), fade(q1) * pulse[1], fr(q2), fade(q2) * gust[1]], uGd: [P ? L.bar : H * .555, H, page, FT / d.h], uTx: G.text(), uBed: d.bed, uUp: 5 + Math.log2(set.map.up),
      uMir: mir.tex[0], uW0: water.tex[0], uLk: [cx, L.F, v * .5 + G.more * .3, .34], uLs: [water.size[0], water.size[1], 0, 0] });
    G.fill();
    if (page > .12) {
      plant(); if (rn) {
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(rvao); rice.use(com); rice.use({ uRw: [off, -G.mx * 3, fr(q2) * 1.5 - .3, fade(q2) * gust[1]] });
        [1, 0].forEach(function (f) { rice.use({ uFl: f }); gl.drawArraysInstanced(gl.TRIANGLES, 0, BL * SG * 6, rn); }); gl.bindVertexArray(null); gl.disable(gl.BLEND);
      }
    }
  };

  G.width(); set = load(L.k);
  return {
    ready: Promise.all([G.compiled(), set.ready]).then(function () { G.first(); }).catch(function (e) { console.error(e); G.stop(); box.classList.add('no-gl'); G.canvas.remove(); return e; }),
    start: function () { if (born < 0) born = G.t; G.start(); }, stop: G.stop, destroy: G.destroy, view: G,
    gust: function () { gust = [G.t, 1]; next = Math.max(next, G.t + 12); }   // 换项目时一阵风从高处吹下来，波纹一阶阶往下传
  };
};
// 花饰页码：刚插下的秧苗。当前那丛散开、嫩绿，其余是刚冒头的小苗
homeScenes.terraces.bud = '<g class="full"><path class="lf" d="M-.5 9C-1.2 2-3.4-3.4-8.6-6.8-3.6-5.4 .2-.6 .6 5.4 .5-1.4-.6-6.6-.2-11 1.6-6.4 1.9-1 1.4 4.6 2.6-1 5.2-4.8 9.2-6 5.4-2.6 2.8 2.6 1.6 9Z"/><path class="wt" d="M-6.4 9.6C-2.6 8.2 3.4 8.2 7.2 9.6"/></g><g class="shut"><path class="lf" d="M-.8 7C-1.1 2-2.6-2.2-6.4-5-2.7-3.9-.3-.8 .2 2.6 .2-2.2 0-5.6 1.1-9 2.2-5.3 2.2-1.1 1.6 2.6 2.5-.3 4-2.3 6.6-3.1 4-.6 2.3 2.8 1.4 7Z"/></g>';
homeScenes.terraces.fleuron = homeScenes.terraces.bud;
