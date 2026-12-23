// 场景「月下雪梅」（冬季夜晚）：夜空和月亮、薄云 / 虚化的远山和谷里的雾 / 一枝雪梅 / 枝前枝后两层雪。一块画布
// 照片只给花枝、山、月面和云的纹理；云聚散、受光、雾、星、雪都是算出来的。月亮被云遮多少（M）只算一次，花枝、山、雪都跟着它明暗
homeScenes['moon-plum'].mount = function (box, opt) {
  'use strict';
  box.classList.add('s-plum');
  var G = SceneGL.create(box);
  if (!G) { box.classList.add('no-gl'); return { ready: Promise.resolve(), start: function () {}, stop: function () {}, destroy: function () {} }; }  // 静态图见 scene.css
  var gl = G.gl, X = SceneGL.glsl;
  // 花枝的尺寸都是照片像素：w h 照片大小；end：定住不动的一端（0 两端都定住，1 只定右端）
  // twig：每簇花 [挂在枝上的点 x y，花心 x y，多大，摆多少]；line：枝条的走向，雪粉从这上面抖落
  var branch = {
    p: { w: 2720, h: 1435, end: 0,
      twig: [[170, 230, 70, 420, 330, 1], [550, 490, 420, 620, 300, 1], [860, 650, 830, 740, 210, .9], [1250, 860, 1110, 1000, 300, 1.1], [1610, 960, 1560, 1020, 190, .9], [1880, 1120, 1790, 1310, 330, 1.2],
        [390, 300, 355, 170, 260, .3], [800, 450, 800, 270, 330, .35], [1220, 760, 1200, 640, 200, .3], [1450, 830, 1440, 720, 200, .3], [1800, 960, 1800, 800, 330, .35], [2060, 1050, 2030, 950, 230, .3]],
      line: [[0, 110], [330, 300], [600, 470], [860, 600], [1250, 780], [1610, 910], [1880, 1040], [2250, 1150], [2720, 1230]] },
    l: { w: 2720, h: 1212, end: 1,
      twig: [[608, 418, 593, 598, 320, 1.1], [1118, 558, 1123, 738, 330, 1.1], [1433, 628, 1443, 698, 190, .9], [1708, 708, 1713, 858, 320, 1.1], [2028, 798, 2033, 998, 330, 1.2], [2408, 908, 2383, 1008, 240, 1],
        [560, 330, 553, 238, 230, .3], [800, 400, 808, 218, 330, .35], [1060, 480, 1068, 368, 230, .3], [1260, 530, 1263, 418, 200, .3], [1650, 630, 1663, 438, 330, .35], [1960, 710, 1968, 608, 230, .3], [2340, 800, 2343, 648, 270, .35]],
      line: [[60, 80], [250, 230], [560, 340], [1060, 470], [1433, 580], [1708, 650], [2028, 740], [2408, 850], [2720, 900]] }
  };
  var url = { p: ['scenes/moon-plum/valley-p.avif', 'scenes/moon-plum/branch-p.avif'], l: ['scenes/moon-plum/valley-l.avif', 'scenes/moon-plum/branch-l.avif'] }, sets = {};
  var alto = G.image('scenes/moon-plum/alto.webp', { mip: true, repeat: true }), veil = G.image('scenes/moon-plum/veil.webp', { mip: true, repeat: true }), disc = G.image('scenes/moon-plum/moon.webp', { mip: true });
  function load(k) {
    if (sets[k]) return sets[k];
    var s = sets[k] = { land: G.image(url[k][0], { alpha: true }), twig: G.image(url[k][1], { alpha: true, mip: true, aniso: true }) };
    s.ready = Promise.all([s.land, s.twig, alto, veil, disc].map(function (x) { return x.ready; })).then(function () { s.ok = true; });
    return s;
  }

  // —— 着色器共用 ——
  var VIEW = `
uniform vec3 uR;         // 宽、高（CSS 像素），每个 CSS 像素几个点
uniform vec4 uMn;        // 月心 x y、半径（没滚动时），天整体升走了多少（CSS 像素）
uniform vec4 uCl;        // 两层云各飘了多远（屏宽），时间，开场的云还遮着多少 1～0
uniform vec4 uSk;        // 一屏宽是几张云图，天边 y，竖屏 1 横屏 0，一阵风 0～1
uniform sampler2D uA,uB; // 碎云、薄云带：越亮越厚
vec2 at(vec4 f){return vec2(f.x,-f.y)/uR.z+vec2(0,uR.y);}
// 云有多厚 0～1。照片只当纹理，哪里有云由慢慢变的一张大图定，云总是顺着自己的纹理边生、边散
float cloud(vec2 p,float lod){
  float h=clamp(p.y/uSk.y,-.2,1.2),e=h*h;vec2 q=(p-uMn.xy)/uR.x,k=vec2(q.x*(1.+.22*e),q.y*(1.+.42*e)),r=vec2(1.,1.7778)*uSk.x;   // 越近天边越扁
  vec2 wa=k-vec2(uCl.x,0.),wb=k-vec2(uCl.y,0.);float t=uCl.z;
  vec2 w=(noise(wa*7.+vec2(t*.05,-t*.04)).xy-.5)*.018;                                               // 云身慢慢翻卷
  float a=textureLod(uA,(wa+w)*r+vec2(.31,.40),lod).r,b=textureLod(uB,(wb+w*.6)*r*vec2(.55,.62)+vec2(.10,.12),lod*.8).r,g=textureLod(uA,(wa*1.02+w)*r*3.3+.17,lod+1.2).r;
  vec4 n=noise(wa*vec2(2.1,2.9)+vec2(0.,t*.013)+4.);
  float c=.53+(n.x-.5)*.62+(n.y-.5)*.25;
  // 半分多钟一次，一带云从左边横着漫过月亮；其余时候月亮周围让开。开场时那带云正盖在上面
  float cy=fract(t*.0294+.70),mid=exp(-pow((cy-.5)/.17,2.));vec2 z=q+(n.zw-.5)*vec2(.16,.10),y=vec2(z.x-(cy-.5)*.9,z.y+.02)/mix(vec2(.17,.055),vec2(.30,.10),uSk.z),y0=z/mix(vec2(.10,.075),vec2(.20,.15),uSk.z);
  c+=exp(-dot(y,y))*mid*.62-exp(-dot(y0,y0))*.25*(1.-mid)*(1.-uCl.w)+uCl.w*(.18+.50*exp(-dot(z,z)*mix(9.,4.,uSk.z)));
  c+=mix(smoothstep(.1,-.42,q.x)*exp(-pow((h-.34)/.36,2.))*.16,exp(-pow((h-.80)/.20,2.))*.15,uSk.z);  // 字和花枝之间的空处多给一点
  float d=a*.56+b*.50+(g-.5)*.13*smoothstep(.1,.5,a+b)-(1.06-c*.98);
  return smoothstep(.0,.74,d)*smoothstep(1.12,.72,h);
}
`;
  // 月亮透过云还剩多少：月面上取几点平均。画进 1×1 的小图，别的着色器都从这儿读
  var probe = G.program(X.noise + VIEW + `out vec4 o;void main(){float s=0.,w=0.;for(int i=0;i<21;i++){float r=sqrt(float(i)/21.)*1.5,a=float(i)*2.4;s+=cloud(uMn.xy+vec2(cos(a),sin(a))*r*uMn.z,4.);w+=1.;}s/=w;o=vec4(exp(-1.55*s),s,0,1);}`);
  var veiled = G.target(1, 1);

  // —— 天、月、云、远山、谷里的雾 ——
  var main = G.program(X.noise + VIEW + `
out vec4 o;
uniform sampler2D uMo,uM1,uLa;   // 月面；M；山谷（透明通道：0 是天，.3～1 是雾该有多浓）
uniform vec4 uL;         // 山谷图在屏上的 左、上、宽、高
uniform vec4 uG;         // 滚动 0～1，再往下滚的屏数，远处的雾流了多远，空
uniform vec4 uTx[2];     // 字块的位置，见 gl.js 的 G.text()
vec3 cap(vec3 c,float top,float m){float l=dot(c*c,vec3(.2126,.7152,.0722))+1e-4,k=l*pow(1.+pow(l/top,4.),-.25);float f=mix(1.,sqrt(k/l),m);return mix(c*f,vec3(sqrt(l))*f*vec3(.84,1.,1.16),1.-f);}   // 亮处柔和封顶，暗处不动；压下去的往冷色收，暖的月晕才不会发棕
vec3 hush(vec3 c,vec2 p){                                                  // 字背后的亮云封顶，白字对比度够
  float m=0.;for(int i=0;i<2;i++){vec2 d=max(abs(p-uTx[i].xy)-uTx[i].zw,0.);m=max(m,1.-smoothstep(0.,1.,length(d)/(uR.y*.17)));}
  return cap(cap(c,.190,m*m),.125,(1.-smoothstep(.065,.14,p.y/uR.y))*(1.-smoothstep(.02,.12,uG.x)));   // 顶栏那一条整幅封顶，往下滚就撤掉
}
vec3 bare(float h){return mix(vec3(.030,.105,.185),vec3(.165,.250,.345),smoothstep(-.12,1.05,h));}
vec3 heaven(vec2 p,vec2 s,vec2 M){
  float h=p.y/uSk.y,r=length(p-uMn.xy)/uMn.z,U=uR.x;vec3 c=bare(h);
  c*=1.-.16*smoothstep(.25,.75,abs(s.x/uR.x-.5)*1.3);
  float lit=mix(.42,1.,M.x),wide=1.+.75*M.y;                                                         // 薄云漫过来，月晕变大、变柔
  float d=cloud(p,0.),d2=cloud(p+normalize(uMn.xy-p+.01)*U*.011,1.);
  // 星：一格最多一颗，云一遮就没了
  vec2 g=p/(U*mix(.050,.074,uSk.z)),id=floor(g);float s1=hash(id+3.);vec2 sp=vec2(hash(id+17.),hash(id+31.))*.7+.15;
  float sr=length((g-id-sp))*U*mix(.050,.074,uSk.z),sz=U*mix(.00042,.0008,uSk.z)*(1.+.8*hash(id+5.));
  float star=step(.66,s1)*exp(-sr*sr/(sz*sz))*(.35+.65*pow(hash(id+9.),2.))*(.8+.2*sin(uCl.z*(.7+s1*2.)+s1*60.))*pow(1.-d,5.)*smoothstep(1.,.45,h)*smoothstep(3.,8.,r);
  c+=vec3(.80,.88,1.)*star*.85;
  // 月晕
  vec3 hal=vec3(.745,.710,.640)*exp(-r/(1.85*wide))*mix(.62,1.,M.x)+vec3(.10,.125,.140)*exp(-r/7.5)*lit;
  c+=hal*(1.-c*.6);
  // 月亮：云一遮，边化开、暗下去，但始终看得见一团
  float soft=.030+.30*d,md=smoothstep(1.+soft*.6,1.-soft,r);vec2 mu=(p-uMn.xy)/uMn.z*.485+.5;
  vec3 mo=textureLod(uMo,mu,max(0.,log2(320./(uMn.z*2.*uR.z)))+d*2.2).rgb;mo=mix(mo,vec3(dot(mo,vec3(.33))),.55);mo=pow(mo,vec3(.72))*vec3(.965,.985,1.)*1.02+.06;   // 照片的月面偏黄，收成银白
  c=mix(c,mo,md);
  // 云：贴着月亮的薄边最亮，厚处透不过来；远处融进夜色
  float tau=d*2.6,glow=tau*exp(1.-tau),rel=clamp((d-d2)*2.6,-.6,1.)*smoothstep(1.2,6.5,r);
  float ph=.60*exp(-r/2.9)+.30*exp(-r/8.5)+.105;ph*=mix(.62,1.,M.x)*mix(mix(.74,1.,smoothstep(-.20,.03,(p.x-uMn.x)/U)),1.,uSk.z);   // 横屏字在左边：云越往左越收着亮
  vec3 tint=mix(vec3(.60,.70,.84),vec3(1.03,1.,.95),exp(-r/8.));
  vec3 body=bare(h)*(.92+.30*clamp(rel,0.,1.))+vec3(.012,.018,.026);
  float al=1.-exp(-tau*1.25);
  c=mix(c,body+hal*.40,al*mix(.66,.97,smoothstep(.95,3.,r)));
  c+=tint*ph*glow*(.62+.80*rel)*1.05*(1.-c*.75);
  return c;
}
void main(){
  vec2 s=at(gl_FragCoord),p=s+vec2(0.,uMn.w);vec2 M=texelFetch(uM1,ivec2(0),0).xy;float t=uCl.z,T=uG.x;
  vec2 uv=(s-uL.xy)/uL.zw;vec3 c=vec3(0);float cov=0.;vec4 l=vec4(0);
  if(uv.y>0.){l=texture(uLa,min(uv,vec2(1.,.996)));cov=smoothstep(.03,.27,l.a);}
  if(cov<1.)c=hush(heaven(p,s,M),s);
  if(cov>0.){
    vec3 m=l.rgb;float lum=dot(m,vec3(.3,.59,.11)),y=uv.y;
    m=mix(m,vec3(lum)*vec3(.80,1.06,1.34),.45)*1.08+vec3(.013,.024,.040)*(1.-lum);
    m=mix(m,bare(1.)*vec3(.66,.76,.84),.86*exp(-y*mix(7.5,15.,uSk.z)));   // 最远的山融进天边
    m*=mix(.80,1.06,M.x)*(1.+smoothstep(.12,.34,lum)*mix(-.12,.34,M.x));                                // 积雪跟着月光起伏最明显
    float sh=noise(vec2(uv.x*2.2-uCl.x*2.2,y*3.)).x;m*=.88+.26*sh;                                      // 云影慢慢扫过山
    // 雾：夹在一道道山脊之间，慢慢往一边流
    float w=clamp((l.a-.31)/.69,0.,1.);vec2 q=vec2(uv.x,y*uL.w/uL.z)*vec2(3.2,8.5);
    float f=fbm(q*vec2(.8,1.)+vec2(-uG.z,uG.z*.12))*.62+fbm(q*vec2(1.9,2.1)+vec2(-uG.z*1.7,-uG.z*.2)+5.)*.38;
    float hz=exp(-max(y,0.)*5.5),fg=smoothstep(.24,.80,f)*w*(.56+.34*hz)+hz*.05;
    m=mix(m,mix(vec3(.105,.170,.255),vec3(.225,.315,.425),hz*.10+.30*f)*mix(.80,1.10,M.x),clamp(fg,0.,.8));
    m=mix(m,vec3(.030,.062,.115),smoothstep(.90,1.12,y));                                               // 图底再往下，融进墨蓝
    if(uSk.z<.5){                                                                                         // 横屏最远那道山：不许比背后的天亮，上沿略暗，山脚化进雾里
      vec3 far=bare(min(p.y/uSk.y,1.))*(1.-.16*smoothstep(.25,.75,abs(s.x/uR.x-.5)*1.3))*mix(.86,1.,smoothstep(.0,.8,w));
      m=mix(m,far*min(dot(m,vec3(.3,.59,.11))/dot(far,vec3(.3,.59,.11)),1.),smoothstep(.20,.11,y));
    }
    m=cap(m,mix(.150,.098,smoothstep(0.,.35,T)),1.);                                                     // 往下滚时整片雪地一起收暗，字落在哪儿都看得清
    c=mix(c,m,cov);
  }
  c*=mix(vec3(1),vec3(.80,.88,1.02),T*smoothstep(.0,.35,s.y/uR.y));                                    // 第二屏沉成墨蓝
  o=vec4(dither(clamp(c,0.,1.),gl_FragCoord.xy,fract(t)),1.);
}`);

  // —— 花枝：一张细网格。整枝轻轻起伏，每簇花绕着自己挂的那一点摆 ——
  var twig = G.program(X.noise + VIEW + `
in vec2 q;out vec4 o;uniform sampler2D uI,uM1;uniform vec4 uG;
void main(){vec4 c=texture(uI,q);if(q.y<0.||q.y>1.)c.a=0.;if(c.a<.004)discard;vec2 s=at(gl_FragCoord),M=texelFetch(uM1,ivec2(0),0).xy;
  float l=dot(c.rgb,vec3(.3,.59,.11)),r=length(s+vec2(0.,uMn.w)-uMn.xy)/uR.x;
  vec3 dim=vec3(.40,.47,.62),full=vec3(1.03,1.02,1.);float near=exp(-r*1.9);                          // 离月亮近的一段更亮
  vec3 m=c.rgb*mix(dim,full,clamp(M.x*1.08-.02+near*.10,0.,1.))*mix(.86,1.05,near)+vec3(.010,.018,.032)*(1.-l);
  o=vec4(m,1.)*c.a;}`, `
#define N 14
uniform vec3 uR;uniform vec4 uBr,uSz,uC[N],uQ[N];   // uBr：花枝图在屏上的 左、上、一个照片像素几个 CSS 像素、整枝起伏；uSz：照片宽高、哪端定住、有几簇；uQ：半径、转角
out vec2 q;
void main(){int c=gl_VertexID/6,k=gl_VertexID%6;ivec2 g=ivec2(c%96,c/96)+ivec2(k==1||k==2||k==4,k==2||k==4||k==5);q=vec2(g)/vec2(96.,54.);
  vec2 p=q*uSz.xy,d=vec2(0);float x=q.x,A=uSz.z<.5?pow(sin(3.14159*clamp(x,0.,1.)),1.3):pow(1.-x,1.6);
  for(int i=0;i<int(uSz.w);i++){vec2 v=p-uC[i].xy,e=p-uC[i].zw,l=uC[i].zw-uC[i].xy;float w=(1.-smoothstep(uQ[i].x*.42,uQ[i].x*.86,length(e)))*smoothstep(.12,.75,dot(v,l)/dot(l,l)),a=uQ[i].y*w;d+=vec2(-v.y*a-v.x*a*a*.5,v.x*a-v.y*a*a*.5);}
  p+=d;p.y+=uBr.w*A;p.x+=uBr.w*A*.22;
  vec2 s=uBr.xy+p*uBr.z;gl_Position=vec4(s.x/uR.x*2.-1.,1.-s.y/uR.y*2.,0,1);}`);

  // —— 雪：散在镜头前的一块空间里，近的大而虚、远的小而实；一份随机点分两次画，花枝夹在中间 ——
  var FL = G.phone ? 420 : 950, flakes = gl.createVertexArray(), fb = gl.createBuffer();
  var snow = G.program(X.noise + `
in vec2 q;in vec4 k;out vec4 o;
void main(){float r=length(q+(noise(q*1.6+k.z*50.).xy-.5)*mix(.55,.5,k.y)),a=mix(smoothstep(1.,.05,r),smoothstep(1.05,.0,r)*smoothstep(1.2,.3,r),k.y);if(a<.003)discard;
  o=vec4(mix(vec3(.80,.87,.98),vec3(.60,.69,.86),k.y)*k.w,1.)*a*k.x;}`, `
layout(location=0) in vec4 a;out vec2 q;out vec4 k;uniform vec3 uR;uniform vec4 uSn,uW,uZ,uMn;uniform vec4 uTx[2];uniform sampler2D uM1;   // uSn：时间，疏密，走了多远，整体上移；uW：风吹了多远，空，焦距，暗多少；uZ：这一次画哪一段深度
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=c;float t=uSn.x,s=fract(a.w*77.7),z=.42+5.6*fract(a.z*a.z*.35+a.z*.65-uSn.z);
  if(z<uZ.x||z>=uZ.y){k=vec4(0);gl_Position=vec4(2,2,2,1);return;}
  float hw=uR.x/uW.z*.5*z+.3,hh=uR.y/uW.z*.5*z+.3,vf=.125+.095*s;
  vec2 w=vec2(a.x*9.+uW.x*(.75+.5*s)+.09*sin(t*(.4+s*.8)+a.w*40.)+.04*sin(t*(.9+s)+a.w*90.),a.y*9.+t*vf+.03*sin(t*.8+a.w*60.));
  w=fract(w/(2.*vec2(hw,hh)))*2.*vec2(hw,hh)-vec2(hw,hh);
  vec2 p=uR.xy*.5+w/z*uW.z;p.y=mod(p.y-uSn.w*.9/z+60.,uR.y+120.)-60.;
  float blur=smoothstep(1.45,.55,z),r=(.0028+.0060*s*s*s)*uW.z/z*mix(1.,1.6,blur)*(z<.9&&s<.5?.0:1.);
  float vis=smoothstep(uSn.y+.12,uSn.y-.12,fract(a.w*13.3))*smoothstep(.42,.60,z)*smoothstep(6.,4.6,z);
  float m=0.;for(int i=0;i<2;i++){vec2 d=max(abs(p-uTx[i].xy)-uTx[i].zw,0.);m=max(m,smoothstep(1.,0.,length(d)/(30.+r)));}   // 飘过字背后的淡掉
  float M=texelFetch(uM1,ivec2(0),0).x,nr=exp(-length(p+vec2(0.,uMn.w)-uMn.xy)/(max(uR.x,uR.y)*.22));                          // 离月亮近的雪被照亮
  k=vec4(mix(.86,.36,blur)*vis*mix(.6,1.,s)*(1.-m*mix(.6,.94,blur)),blur,a.w,mix(.66,1.06,clamp(nr*M*1.3+.18*M,0.,1.))*uW.w);
  r=max(r,.7);p+=c*r;gl_Position=k.x<.004?vec4(2,2,2,1):vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0,1);
}`);
  (function () {
    var d = new Float32Array(FL * 4), s = 12345; for (var i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 2147483647; }
    gl.bindVertexArray(flakes); gl.bindBuffer(gl.ARRAY_BUFFER, fb); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 1); gl.bindVertexArray(null);
  })();

  // —— 枝上抖落的雪粒、雪粉，和偶尔一片白瓣：一批小方片 ——
  var MAX = 220, buf = new Float32Array(MAX * 8), vbo = gl.createBuffer(), vao = gl.createVertexArray(), n = 0;
  var dust = G.program(X.noise + `
in vec4 k;in vec2 q;out vec4 o;uniform sampler2D uM1;   // k：种类，不透明度，种子，转角
void main(){float r=length(q),a;vec3 c=vec3(.80,.87,.98);
  if(k.x<.5){float e=r+(noise(q*2.6+k.z*31.).x-.5)*.75;a=smoothstep(.95,.35,e);c*=.86+.22*smoothstep(.5,-.6,q.y);}
  else if(k.x<1.5){float n=noise(q*1.6+k.z*17.).x*.6+noise(q*3.7+k.z*9.).y*.4;a=smoothstep(1.,.1,r)*smoothstep(.22,.78,n+.18*(1.-r));}
  else{vec2 e=vec2(q.x*(1.18-.30*q.y),q.y);float R=length(e)+.10*smoothstep(.22,.0,abs(q.x))*smoothstep(.4,1.,-q.y);a=smoothstep(1.,.88,R);c=mix(vec3(.93,.94,.97),vec3(.86,.70,.76),smoothstep(.35,1.,q.y))*(.80+.22*q.x+.10*sin(q.x*9.));}   // 白瓣：瓣尖一点缺口，根上带粉
  o=vec4(c*mix(.55,1.,texelFetch(uM1,ivec2(0),0).x),1.)*a*k.y;}`, `
layout(location=0) in vec4 a;layout(location=1) in vec4 b;out vec4 k;out vec2 q;uniform vec3 uR;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=c;k=b;float s=sin(b.w),e=cos(b.w);vec2 p=a.xy+mat2(e,s,-s,e)*(c*a.zw);gl_Position=vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0,1);}`);
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
  [0, 1].forEach(function (i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null);

  // —— 取景 ——
  var L = {}, set = null, art = null, bough = { y: 0, v: 0 }, sway = [];
  G.onresize = function () {
    var W = G.W, H = G.H, k = W < H ? 'p' : 'l', b = branch[k], tall = k === 'p' ? Math.max(0, Math.min(1, (.5625 - W / H) / .1)) : 0, wide = k === 'p' ? Math.max(0, Math.min(1, (W / H - .5625) / .19)) : 0;
    L.key = k; L.b = b;
    if (k === 'p') {
      L.moon = [W * .648, H * .148, W * (.042 + .010 * tall - .006 * wide)]; L.edge = H * .60;
      L.bk = W * (1.02 + .12 * tall - .06 * wide * 0) / b.w; L.bx = -W * (.01 + .06 * tall); L.by = H * (.150 + .012 * tall - .055 * wide);
      L.lw = Math.max(W * 1.02, H / 1.7768 * 1.0); L.lh = L.lw * 1.7768; L.ly = H * .60 - L.lh * .114; L.pan = .47; L.tile = .56;
    } else {
      L.moon = [W * .5, H * .202, H * .0361]; L.edge = H * .64;
      L.bk = W * .556 / b.w; L.bx = W * .456; L.by = H * .272;
      L.lw = Math.max(W * 1.02, H * 1.0 / .5625); L.lh = L.lw * .5625; L.ly = H * .635 - L.lh * .078; L.pan = .50; L.tile = .66;
    }
    L.lx = (W - L.lw) / 2; sway = b.twig.map(function (c, i) { return sway[i] || { a: 0, v: 0 }; });
    if (art && load(k) !== set) load(k).ready.then(function () { set = load(L.key); });   // 转屏：另一套下好再换
  };

  var rnd = function (a, b) { return a + Math.random() * (b - a); }, grains = [], puffs = [], petals = [], nextBreath = 9, nextPetal = 4;
  function push(x, y, w, h, kind, a, sd, rot) { if (n >= MAX || !(a > .004)) return; buf.set([x, y, w, h, kind, a, sd, rot], n++ * 8); }
  function shake(m) {   // 抖落雪粉：沿着枝条随机几处。m：多大的风
    var l = L.b.line, u = 2720 / 1500, i, j;
    for (j = 0; j < 4 + m * 9; j++) {
      var f = Math.random() * (l.length - 1), a = l[f | 0], b = l[(f | 0) + 1], x = a[0] + (b[0] - a[0]) * (f % 1), y = a[1] + (b[1] - a[1]) * (f % 1), d = rnd(0, .9);
      puffs.push({ x: x, y: y + rnd(0, 30), vx: rnd(10, 60) * u * m, vy: rnd(10, 34) * u, r: rnd(8, 18) * u, g: rnd(14, 34) * u, t: -d, l: rnd(1.8, 3.6), s: Math.random(), a: rnd(.22, .42) * (.5 + .5 * m), q: rnd(0, 6) });
      for (i = 0; i < 2 + m * 7; i++) grains.push({ x: x + rnd(-22, 22) * u, y: y + rnd(-4, 10) * u, vx: rnd(-6, 22) * u, vy: rnd(0, 18) * u, r: rnd(1, 2.9) * u, t: -d - rnd(0, .4), l: rnd(1.6, 3.4), s: Math.random() });
    }
  }
  function particles(dt, wind, top) {
    var i, g, k = L.bk, X0 = L.bx, Y0 = top; n = 0;
    for (i = puffs.length - 1; i >= 0; i--) {
      g = puffs[i]; g.t += dt; if (g.t < 0) continue; if (g.t > g.l) { puffs.splice(i, 1); continue; }
      g.vy *= Math.exp(-dt * .5); g.vx += (wind * 150 - g.vx) * dt * .7; g.x += g.vx * dt; g.y += g.vy * dt; g.r += g.g * dt / (1 + g.t);
      push(X0 + g.x * k, Y0 + g.y * k, g.r * k, g.r * k * .85, 1, g.a * Math.min(1, g.t * 4) * Math.pow(1 - g.t / g.l, 1.4), g.s, g.q + g.t * .15);
    }
    for (i = grains.length - 1; i >= 0; i--) {
      g = grains[i]; g.t += dt; if (g.t < 0) continue; if (g.t > g.l) { grains.splice(i, 1); continue; }
      g.vy += 260 * dt; g.vy *= Math.exp(-dt * 1.5); g.vx += (wind * 170 - g.vx) * dt * 1.1; g.x += g.vx * dt; g.y += g.vy * dt;
      push(X0 + g.x * k, Y0 + g.y * k, g.r * k, g.r * k * 1.15, 0, .9 * Math.min(1, g.t * 9) * Math.min(1, (g.l - g.t) * 2), g.s, g.s * 6);
    }
    nextPetal -= dt; if (nextPetal < 0) { nextPetal = rnd(6, 12); var c = L.b.twig[Math.floor(Math.random() * L.b.twig.length)]; petals.push({ x: X0 + c[2] * k, y: Y0 + c[3] * k, t: 0, s: Math.random(), vx: 0, q: rnd(0, 6), r: rnd(12, 15) * k * 2 }); }
    for (i = petals.length - 1; i >= 0; i--) {   // 白瓣左右荡着落；画在屏上，不跟花枝走
      g = petals[i]; g.t += dt; var u = G.H * .001, sw = Math.sin(g.t * 1.9 + g.q); g.x += (sw * 34 + 22 + wind * 60) * u * dt * 1.3; g.y += (40 + 16 * Math.cos(g.t * 3.8 + g.q * 2)) * u * dt * Math.min(1, .2 + g.t);
      if (g.y > G.H + 30 || g.t > 22) { petals.splice(i, 1); continue; }
      push(g.x, g.y - G.v * G.H * .5, g.r * (.35 + .65 * Math.abs(Math.cos(g.t * 1.25 + g.q))), g.r * (.62 + .38 * Math.abs(Math.sin(g.t * .9 + g.s * 6))), 2, .95 * Math.min(1, g.t * 3) * Math.min(1, (22 - g.t)), g.s, sw * .8 + g.q);
    }
  }

  // —— 每一帧 ——
  var born = -1, gust = 0, gustT = 99, gustM = 0, wx = 0, T0 = 0, ca = .0, cb = .0, fog = 0, C = new Float32Array(56), Q = new Float32Array(56);
  function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  G.frame = function () {
    if (!set || !set.ok || set !== sets[L.key]) return;
    var W = G.W, H = G.H, t = G.t + T0, dt = G.dt, b = L.b, i;
    var it = opt.intro ? (born < 0 ? 0 : G.t - born) : 99, open = it < 3 ? Math.pow(1 - ease(it / 3), 1.25) : 0;   // 开场：云从月亮前面让开
    var v = G.v, s = ease(v) * .4 + v * .6, bottom = (L.ly + L.lh - H) / H, pan = Math.min(L.pan, bottom + .02);
    gustT += dt; gust = gustM * Math.exp(-Math.pow((gustT - .75) / .62, 2));
    nextBreath -= dt; if (nextBreath < 0) { nextBreath = rnd(11, 17); gustT = 0; gustM = .38; if (v < .5) shake(.25); }   // 隔十几秒自己来一阵小风
    var wind = .09 + .07 * Math.sin(t * .23) * Math.sin(t * .11 + 1) + gust * .6; wx += wind * dt * .5; ca += dt * (.0013 + open * .03); cb += dt * (.0021 + open * .045); fog += dt * .030;
    // 花枝当成弹簧：风推一下，自己慢慢停
    var e = Math.min(dt, .034), px = b.w / 1500, f = (.5 * Math.sin(t * .61) + .35 * Math.sin(t * 1.07 + 2) + .25 * Math.sin(t * 1.63 + 4)) * (b.end ? 5.5 : 3.4) * px + gust * (b.end ? 20 : 11) * px;
    bough.v += ((f - bough.y) * 9 - bough.v * 1.5) * e; bough.y += bough.v * e;
    b.twig.forEach(function (c, j) {
      var o = sway[j], w = (3.1 + (j * 7 % 5) * .22) * (c[5] > .6 ? 1 : 1.5), fo = (.020 * Math.sin(t * (.83 + j % 4 * .13) + j * 1.7) + .013 * Math.sin(t * (1.37 + j % 3 * .17) + j * 2.9) - gust * .15 * (1 + .3 * Math.sin(t * 7 + j))) * c[5];
      o.v += ((fo - o.a) * w * w - o.v * .9 - bough.v * .0006 * c[5] * w) * e; o.a += o.v * e;
      C.set([c[0], c[1], c[2], c[3]], j * 4); Q[j * 4] = c[4]; Q[j * 4 + 1] = o.a;
    });
    var rise = s * H * .36, up = s * H * (L.key === 'p' ? .98 : 1.02) + G.my * 5, top = L.by - up, ly = L.ly - s * H * pan - G.more * H * .06 - G.my * 2.5;
    var com = { uR: [W, H, G.K], uMn: [L.moon[0] - G.mx * 2, L.moon[1] - G.my * 1.5, L.moon[2], rise], uCl: [ca, cb, t, open], uSk: [L.tile, L.edge, L.key === 'p' ? 1 : 0, gust], uA: alto.tex, uB: veil.tex, uNoise: G.noise, uM1: veiled.tex[0] };
    gl.disable(gl.BLEND);
    veiled.bind(); probe.use(com); G.fill(); G.screen();
    main.use(com); main.use({ uMo: disc.tex, uLa: set.land.tex, uL: [L.lx - G.mx * 4, ly, L.lw, L.lh], uG: [s, G.more, fog, 0], uTx: G.text() }); G.fill();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    function fall(a, z) { gl.bindVertexArray(flakes); snow.use(com); snow.use({ uTx: G.text(), uZ: [a, z, 0, 0], uSn: [t, .36 + .25 * gust, G.more * .1, s * H * .5], uW: [wx, 0, Math.max(W, H) * .62, 1 - .12 * s] }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, FL); gl.bindVertexArray(null); }
    fall(1.7, 9);
    if (top + b.h * L.bk > -20) { twig.use(com); twig.use({ uI: set.twig.tex, uBr: [L.bx - G.mx * 7, top, L.bk, bough.y], uSz: [b.w, b.h, b.end, b.twig.length], uC: C, uQ: Q, uG: [s, 0, 0, 0] }); gl.drawArrays(gl.TRIANGLES, 0, 96 * 54 * 6); }
    particles(dt, wind, top);
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf, 0, n * 8); dust.use({ uR: com.uR, uNoise: G.noise, uM1: com.uM1 }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.bindVertexArray(null);
    fall(0, 1.7);
    gl.disable(gl.BLEND);
  };

  G.width(); set = art = load(L.key);
  return {
    ready: Promise.all([G.compiled(), set.ready]).then(function () { G.first(); }).catch(function (e) { console.error(e); G.stop(); box.classList.add('no-gl'); G.canvas.remove(); return e; }),
    start: function () { if (born < 0) born = G.t; G.start(); }, stop: G.stop, destroy: G.destroy, view: G,
    gust: function () { gustT = 0; gustM = 1; nextBreath = Math.max(nextBreath, 7); if (G.v < .6) shake(1); }   // 换项目时一阵风：花枝一颤，抖落雪粉
  };
};
// 花饰页码：当前的是一朵白梅，其余是小花苞（样式见 scene.css .b-moon-plum）
homeScenes['moon-plum'].bud = '<g class="full"><path d="M0-1.2C-4.4-3.4-4.6-9.6 0-10.4 4.6-9.6 4.4-3.4 0-1.2Z"/><path transform="rotate(72)" d="M0-1.2C-4.4-3.4-4.6-9.6 0-10.4 4.6-9.6 4.4-3.4 0-1.2Z"/><path transform="rotate(144)" d="M0-1.2C-4.4-3.4-4.6-9.6 0-10.4 4.6-9.6 4.4-3.4 0-1.2Z"/><path transform="rotate(216)" d="M0-1.2C-4.4-3.4-4.6-9.6 0-10.4 4.6-9.6 4.4-3.4 0-1.2Z"/><path transform="rotate(288)" d="M0-1.2C-4.4-3.4-4.6-9.6 0-10.4 4.6-9.6 4.4-3.4 0-1.2Z"/><path class="st" d="M0 0V-4.4M0 0 4.2-1.4M0 0 2.6 3.6M0 0-2.6 3.6M0 0-4.2-1.4"/><circle class="ey" r="1.7"/></g><g class="shut"><circle r="4.6"/><path class="ca" d="M-4.5 1C-2.4 2.4 2.4 2.4 4.5 1A4.6 4.6 0 0 1-4.5 1Z"/></g>';
homeScenes['moon-plum'].fleuron = homeScenes['moon-plum'].bud;
