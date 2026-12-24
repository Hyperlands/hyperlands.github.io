// 场景「雨后青山」（夏季清晨）：云天 / 山谷和瀑布 / 山间的雾 / 近岸树 / 静水
// 山是一张照片，透明通道存前后（0 天，越大越近），雾按它夹在山与山之间；云带慢慢移，云缝里漏多少光算进一条 256 点的小图，光柱、山坡、雾、云边都从那儿读，所以永远同步
homeScenes['rain-hills'].mount = function (box, opt) {
  'use strict';
  box.classList.add('s-hills');
  var G = SceneGL.create(box);
  if (!G) { box.classList.add('no-gl'); return { ready: Promise.resolve(), start: function () {}, stop: function () {}, destroy: function () {} }; }  // 静态图见 scene.css
  var gl = G.gl, X = SceneGL.glsl, sizes = {
    // 都按底图的像素记。w 宽，hz 水边；hill 山图的 左 上 宽 高；sky 云带的 一圈宽、高；sun 太阳（在云后）；fall 瀑布的 中线 x、顶、底、半宽；cx 屏幕中心对着底图哪儿
    // lit 常亮的几处 [x y 横半径 纵半径]
    // mist 每一缕雾：[第几层，x，y，宽，不透明度，每秒往右、往上走多少，几秒一轮，起点（0～1），贴图]。层：0 远山后，1 瀑布前、前坡后，2 左山前、中坡后，3 中坡前、近坡后
    p: { w: 1530, hz: 1700, cx: 765, hill: [0, 366.8, 1530, 1431.4], sky: [2646, 600], sun: [1837, 300], fall: [988, 716, 888, 15],
      lit: [[830, 850, 330, 190], [1330, 1130, 260, 260], [610, 1330, 260, 230]],
      mist: [[0, 980, 560, 760, .5, 3, .6, 71, .2, 0], [0, 330, 420, 520, .55, 3.4, 1, 64, .55, 2], [1, 250, 560, 460, .95, 5, 2.4, 52, .22, 1], [1, 470, 660, 420, .8, 5.6, 1.8, 47, .30, 0], [1, 760, 790, 360, .8, 5, 1.6, 43, .25, 3], [1, 1030, 880, 330, .55, 3, 1.6, 39, .4, 2],
        [2, 110, 700, 520, .85, 7, 1.6, 49, .25, 3], [2, 300, 790, 460, .75, 7.6, 2.2, 45, .55, 1],
        [3, 270, 1010, 760, 1.05, 9, 1.8, 54, .30, 0], [3, 480, 1110, 520, .75, 10, 1.4, 48, .42, 2], [3, 430, 845, 240, .5, 8, 2, 37, .35, 2], [3, 1330, 850, 560, 1., 8, 2.6, 51, .30, 1], [3, 1290, 980, 480, .5, 7, 2.4, 44, .7, 3], [3, 830, 1190, 900, .42, 11, 1.2, 60, .5, 3]] },
    l: { w: 2720, hz: 1146, cx: 1430, hill: [0, 0, 2720, 1236], sky: [2810, 430], sun: [2520, -170], fall: [1529, 484, 604, 12],
      lit: [[1370, 620, 300, 150], [2010, 620, 430, 300], [1180, 900, 380, 170]],
      mist: [[0, 1560, 375, 640, .5, 3, .6, 71, .2, 0], [0, 900, 280, 480, .5, 3.4, 1, 64, .5, 2], [1, 1090, 400, 440, .95, 5, 2.4, 52, .22, 1], [1, 1000, 340, 330, .7, 5, 2.4, 47, .5, 2], [1, 1360, 530, 330, .8, 5, 1.6, 43, .25, 3], [1, 1570, 590, 300, .5, 3, 1.4, 39, .4, 2],
        [2, 520, 370, 560, .75, 7, 1.6, 49, .25, 3], [2, 720, 400, 420, .7, 7.6, 2.4, 45, .5, 1], [2, 930, 470, 420, .85, 7, 1.8, 47, .3, 0],
        [3, 1050, 650, 640, 1.05, 9, 2, 54, .30, 0], [3, 1200, 740, 460, .7, 10, 1.4, 48, .42, 2], [3, 1170, 570, 220, .45, 8, 2, 37, .35, 2], [3, 1800, 550, 520, 1., 8, 2.6, 51, .30, 1], [3, 2170, 300, 420, .75, 6, 2.6, 46, .6, 1], [3, 1480, 800, 800, .4, 11, 1.2, 60, .5, 3]] }
  };
  var url = {
    p: ['scenes/rain-hills/hills-p.avif', 'scenes/rain-hills/back-p.webp', 'scenes/rain-hills/sky-p.avif'],
    l: ['scenes/rain-hills/hills-l.avif', 'scenes/rain-hills/back-l.webp', 'scenes/rain-hills/sky-l.avif']
  }, sets = {}, wisp = G.image('scenes/rain-hills/mist.webp', { mip: true }), veil = G.image('scenes/rain-hills/veil.webp', { mip: true, repeat: true });
  function load(k) {
    if (sets[k]) return sets[k];
    var u = url[k], s = sets[k] = { hill: G.image(u[0], { mip: true, alpha: true, aniso: true, hd: k === 'p' ? 'scenes/rain-hills/hills-p-4k.avif' : 'scenes/rain-hills/hills-l-4k.avif' }), back: G.image(u[1], { alpha: true, hd: k === 'p' ? 'scenes/rain-hills/back-p-4k.avif' : 'scenes/rain-hills/back-l-4k.avif' }), sky: G.image(u[2], { mip: true, repeat: true }) };
    s.ready = Promise.all([s.hill, s.back, s.sky, wisp, veil].map(function (x) { return x.ready; })).then(function () { s.ok = true; });
    return s;
  }

  var BASE = X.noise + `
uniform vec3 uR;         // 宽、高（CSS 像素），每个 CSS 像素几个点
uniform vec4 uSt;        // 时间，滚动进度，云开了多少 0～1，已滚过几屏
uniform vec4 uSk;        // 云带：左（含已飘过的），一圈多宽，上，高（CSS 像素）
uniform vec4 uSu;        // 太阳 x y，底图一千像素在屏上多长，地平线 y
uniform sampler2D uSky,uVeil;
// 云带上一点。大的涡固定在天上，云飘过去就被揉一下，所以越飘形状越不一样；小的跟着云走，云边一直在翻
vec2 skyUV(vec2 p){
  float T=uSt.x;vec2 q=(p-uSk.xz)/uSk.w,e=vec2(p.x,p.y-uSk.z)/uSk.w;
  vec2 w=(noise(e*1.5+vec2(T*.012,-T*.008)).xy-.5)*.10+(noise(q*4.6+vec2(T*.022,T*.030)).zw-.5)*.026+(noise(q*14.+vec2(-T*.05,T*.09)).xy-.5)*.0085+(noise(q*46.+vec2(-T*.12,T*.21)).zw-.5)*.0026;
  return vec2((p.x-uSk.x)/uSk.y+w.x*uSk.w/uSk.y,clamp(q.y+w.y,.004,.996));
}
// 一团厚云从左往右飘过去：天上它在哪儿，下面那片山就在它的影子里。约 50 秒一趟，入场刚停下的十来秒正好不在画面里
float shade(vec2 p){
  float x=p.x/uR.x+(p.y-uSk.z)/uR.x*.16+(noise(vec2(p.y/uSu.z*2.2,uSt.x*.03)).x-.5)*.22,c=fract(uSt.x/50.+.62)*2.3-.65;return exp(-pow((x-c)/.27,2.))*uSt.z;
}
// 压着的雨云 0～1：开场盖满，之后只剩几缕薄的，时聚时散
float rain(vec2 p){
  float T=uSt.x;vec2 e=vec2(p.x,p.y-uSk.z)/uSk.w;
  float a=texture(uVeil,e*vec2(.42,.62)+vec2(-T*.0011,.07)).r*.62+texture(uVeil,e*vec2(1.05,1.5)+vec2(-T*.0019,.31)).r*.38,th=mix(-.35,.64-.16*noise(e*.8+vec2(-T*.012,T*.01)).z,uSt.z)-.26*shade(p);
  return smoothstep(th,th+.42,a)*mix(1.,.75,uSt.z);
}
`, WORLD = BASE + `
uniform sampler2D uHill,uBack,uFog,uRay;uniform float uHv;   // uHv：换成大图后 mip 要多退几层
uniform vec4 uHl;        // 山图在屏上的 左、上、宽、高
uniform vec4 uFg;        // 雾图盖住的 上、高；瀑布中线 x、半宽
uniform vec4 uWf;        // 瀑布顶 y、底 y；风：平时多大，这一阵多大
uniform vec4 uLt[3];     // 常亮的几处 x y、横纵半径
uniform vec4 uTp;        // 顶栏那一角：左缘 x、下缘 y（CSS 像素）、云至少多亮、页面滚了多远
uniform vec2 uGx;        // 这阵风吹到哪（屏宽 0～1）；光往外衰减得多快
vec2 beam(vec2 d){return textureLod(uRay,vec2((atan(-d.x,d.y)+.35)/2.5,.5),0.).xy;}   // 从太阳往这个方向漏下来多少光：x 有细丝，y 是一整片
vec3 heaven(vec2 p){
  float D=uSt.z;vec3 c=texture(uSky,skyUV(p)).rgb;vec2 d=p-uSu.xy;float r=length(d)/uSu.z*uGx.y;vec2 R=beam(d);
  float cl=smoothstep(.55,.92,c.r/max(c.b,.01));
  c*=1.+(R.y-.45)*.42*exp(-r*1.1)*cl;                                                                       // 漏光的那一片云跟着亮，堵上就跟着暗
  c+=vec3(.080,.062,.034)*exp(-r*1.8)*(.35+R.y)*D*(1.-c*.6);
  float k=rain(p),t=texture(uVeil,vec2(p.x,p.y)/uSk.w*vec2(.9,1.3)+vec2(-uSt.x*.0016,.5)).r;
  c=mix(c,mix(vec3(.27,.315,.36),vec3(.50,.54,.575),t*.8+.25*R.y*D),k*mix(.96,.42+.22*shade(p),D));
  c*=mix(.80,1.,D);
  // 顶栏用深字：角上太暗的云抬到够读，本来就亮的云和蓝天不动，云的样子还在
  float m=smoothstep(uTp.x-uR.x*.45,uTp.x,p.x)*smoothstep(uTp.y*4.5,uTp.y*.8,p.y+uTp.w),l=dot(c*c,vec3(.2126,.7152,.0722))+1e-4;return c*mix(1.,sqrt(pow(pow(l,5.)+pow(uTp.z,5.),.2)/l),m);
}
float nearK,backD;       // 近树盖住这一点多少；树背后那座山的前后
// 一点的山：颜色、前后（0 天～1 近岸树）、照到多少光
vec3 land(vec2 p,out float dep,out float L){
  float T=uSt.x,D=uSt.z;vec2 u=(p-uHl.xy)/uHl.zw,h=p/uSu.z,d=p-uSu.xy;float up=clamp((uSu.w-p.y)/uSu.z,0.,1.),g=uWf.w*exp(-pow((p.x/uR.x-uGx.x)/.24,2.));
  // 近岸树：整棵慢慢晃，一簇簇叶子各晃各的，越高晃得越多；背后露出来的一圈从 uBack 补
  float a1=noise(vec2(h.x*3.3,T*.34)).x-.5,a2=noise(h*13.+vec2(-T*.5,T*.23)).y-.5,a3=noise(h*34.+vec2(-T*1.1,T*.7)).z-.5;
  vec2 w=vec2((a1*2.6+a2*1.5)*uWf.z+(10.+(a2+a3)*13.+a1*7.)*g,(a2*1.2+a3*.8)*(uWf.z+g*4.))*smoothstep(.0,.30,up)*uSu.z*.001;
  vec4 a=texture(uHill,u),b=texture(uHill,u-w/uHl.zw);vec4 k=texture(uBack,u);float ko=1.001-k.a,na=smoothstep(.03,.20,(a.a-k.a)/ko),nb=smoothstep(.12,.88,(b.a-k.a)/ko);   // 树在这一点盖住多少：uBack 的透明通道是树背后那座山的前后，离树远的地方是 .95
 
  vec3 c=mix(mix(a.rgb,k.rgb,na),b.rgb,nb);backD=min(a.a,k.a+.02);nearK=nb;dep=mix(backD,1.,nb)*step(0.,u.y)*step(u.y,1.);
  // 光：云缝漏下来的一片，走过山坡；每座山错开一点，看得出前后
  float near=max(textureLod(uHill,u,3.2+uHv).a,textureLod(uHill,u+vec2(0.,10./uHl.w),3.2+uHv).a);   // 这一点大约在哪座山上，过渡放软，交界处才不会镶一道亮边
  vec2 R=beam(d),q=h*vec2(1.7,2.3)+near*vec2(2.4,1.3);
  float n=noise(q+vec2(-T*.040,T*.010)).x*.65+noise(q*2.7+vec2(-T*.065,T*.02)).y*.35,s=0.;for(int i=0;i<3;i++){vec2 e=(p-uLt[i].xy)/uLt[i].zw;s+=exp(-dot(e,e))*(i==2?1.6:1.);}
  L=smoothstep(.40,.84,n*.66+R.y*.34+min(s,1.6)*.27)*(1.-.88*shade(p));
  L*=smoothstep(0.,.45,D*1.7-.45-up*.0-clamp(1.-u.x,0.,1.)*.45);                                              // 开场：光从右边山头往左扫过来
  float l=dot(c,vec3(.3,.59,.11));
  vec3 shade=c*mix(vec3(.34,.41,.47),vec3(.68,.78,.81),D),lit=c*vec3(1.40,1.35,1.02)+vec3(.20,.17,.06)*l*l;
  c=mix(shade,lit,L);
  // 瀑布：一整片白水帘，里面只有很柔的明暗竖纹往下走，越往下越快；两侧化开，落底散进水雾
  float fy=(p.y-uWf.x)/(uWf.y-uWf.x),fx=(p.x-uFg.z)/(uFg.w*(.66+.34*clamp(fy,0.,1.)));
  if(fy>-.05&&fy<1.5&&abs(fx)<9.){
    float m=1.-smoothstep(.43,.48,dep),v=sqrt(max(fy,0.)+.02),e=fx+(noise(vec2(v*2.2-T*.5,3.)).x-.5)*.45;
    float th=noise(vec2(fx*.9,v*2.6-T*.9)).x*.55+noise(vec2(fx*2.1+9.,v*4.2-T*1.7)).y*.45;th=mix(.55,th,smoothstep(.0,.35,fy));   // 出水口那一截是匀的，不忽宽忽窄
    float bd=smoothstep(1.45,.15,abs(e))*smoothstep(-.012,.030,fy+(noise(vec2(fx*.8,7.)).x-.5)*.03)*smoothstep(1.08,.70,fy);
    c=mix(c,vec3(.80,.86,.885)*mix(.80,1.06,L)*mix(.6,1.,D)*(.86+.24*smoothstep(.25,.75,th)),bd*m*(.74+.24*smoothstep(.2,.7,th)));
    vec2 z=vec2(fx/3.6,(fy-.98)*(uWf.y-uWf.x)/uFg.w/4.4);float pf=noise(vec2(z.x*1.7,z.y*1.7+T*.42)).x*.6+noise(vec2(z.x*4.+3.,z.y*4.+T*.8)).y*.4;   // 水脚的水汽，往上翻
    c=mix(c,vec3(.78,.84,.87)*mix(.80,1.05,L)*mix(.6,1.,D),m*smoothstep(1.,.1,length(z*vec2(1.,z.y>0.?1.6:.62)))*smoothstep(.16,.70,pf)*.74);
  }
  float r=length(d)/uSu.z*uGx.y,cv=smoothstep(.04,.24,dep),far=pow(clamp((.84-mix(max(dep,texture(uHill,u+vec2(0.,4./uHl.w)).a),dep,cv))/.59,0.,1.),1.6);   // 挨着天的边按里面那座山算，不然会镶一道亮边
  c=mix(c,mix(vec3(.50,.585,.635),vec3(.97,.91,.79),clamp(exp(-r*1.5)*(.45+.8*R.y)*D*1.5,0.,1.))*mix(.58,1.,D),far*(.34+.42*exp(-r*1.7)*D));   // 远处的空气
  return c;
}
vec3 world(vec2 p){
  float dep,L,D=uSt.z;vec3 g=land(p,dep,L),c=g;float cov=smoothstep(.04,.22,dep);if(cov<1.)c=mix(heaven(p),g,cov);
  vec2 d=p-uSu.xy;float r=length(d)/uSu.z*uGx.y;vec2 R=beam(d);
  R*=1.-.8*shade(p);
  // 光柱：在云下面开始，落在山谷里；近处的树前面几乎没有
  c+=vec3(1.,.89,.66)*(R.x*exp(-r*1.15)*smoothstep(.10,.42,r)*mix(1.,.10,smoothstep(.62,1.,dep))*mix(.35,1.,cov)*D*.68)*(1.-c*.62);
  // 雾：四层的浓淡存在 uFog 四个通道，每层只露在挡住它的那座山后面
  vec2 f=vec2(p.x/uR.x,1.-(p.y-uFg.x)/uFg.y);if(f.y>0.&&f.y<1.){
    vec4 e0=vec4(.32,.46,.575,.69),e1=vec4(.395,.515,.617,.757),o=(1.-smoothstep(e0,e1,vec4(backD)))*(1.-nearK);
    if(f.y<.98){float dp=textureLod(uHill,(p-uHl.xy)/uHl.zw,5.+uHv).a;o=max(o,.42*(1.-smoothstep(e0-.02,e1+.06,vec4(dp)))*(1.-nearK));}   // 雾漫过山脊一点点，不是齐着树梢切断
    float t=dot(texture(uFog,f),o),t2=dot(texture(uFog,f+vec2(.016,.012*uR.x/uFg.y)),o),rel=clamp((t-t2)*1.1,-.45,.9);                       // 朝太阳那边比一下厚薄，迎光的一面亮
    vec3 m=mix(vec3(.49,.565,.61),vec3(1.,.975,.93),clamp(.40+.34*L+rel*.75+.45*exp(-r*2.)*R.y,0.,1.))*mix(.55,1.,D);
    c=mix(c,m,(1.-exp(-t*1.7))*mix(.6,1.,cov));
  }
  return c;
}
`;
  // 云缝漏下来的光：从太阳往每个方向，看云带上那一线有多亮、多厚
  var rayP = G.program(BASE + `
out vec4 o;uniform float uPh;void main(){
  float a=gl_FragCoord.x/256.*2.5-.35,T=uSt.x,s=0.,k=0.;vec2 e=vec2(-sin(a),cos(a)),n=e*uSu.z*.001;
  for(int i=0;i<8;i++){vec2 p=uSu.xy+n*(70.+70.*float(i));p.y=min(p.y,uSk.z+uSk.w*.92);vec3 c=textureLod(uSky,skyUV(p),4.).rgb;s+=dot(c,vec3(.3,.59,.11));k+=rain(p);}
  s/=8.;k/=8.;
  float g=smoothstep(.62,.90,s)*(1.-.8*k*uSt.z),U=T+uPh,b=noise(vec2(a*3.4-U*.030,U*.045)).x*.6+noise(vec2(a*8.+U*.045,U*.06)).y*.4,f=noise(vec2(a*19.-T*.10,T*.10)).z*.55+noise(vec2(a*43.+T*.12,T*.15)).w*.45;
  float y=clamp(g*.55+smoothstep(.32,.68,b)*.66,0.,1.)*smoothstep(.35,.75,a);
  o=vec4(y*smoothstep(.24,.70,f)*1.2,y,0,1);
}`), ray = G.target(256, 1);

  // —— 雾：一缕缕真雾的贴图，各走各的、有生有散，按层记进四个通道 ——
  var FW = G.phone ? 640 : 1280, FH = G.phone ? 720 : 1280, fog = G.target(FW, FH), MIST = 64, mb = new Float32Array(MIST * 12), mvbo = gl.createBuffer(), mvao = gl.createVertexArray();
  var fogP = G.program(X.noise + `
in vec2 q;in vec4 k,m;out vec4 o;uniform sampler2D uWisp;uniform vec4 uSt;   // k：第几层、浓淡、长到哪 0～1、随机数；m：贴图格 x y、左右翻
void main(){
  float T=uSt.x;vec2 s=vec2(k.w*37.,k.w*91.);
  vec2 w=(noise(q*1.5+s+vec2(-T*.05,T*.035)).xy-.5)*(.16+.22*k.z)+(noise(q*3.9+s+vec2(T*.09,-T*.10)).zw-.5)*(.055+.05*k.z)+(noise(q*10.+s+vec2(-T*.16,T*.2)).xy-.5)*.018;   // 自己慢慢卷，越老扯得越开
  vec2 u=q+w;u.x*=m.z;vec2 v=u*.5+.5;if(v.x<=0.||v.x>=1.||v.y<=0.||v.y>=1.)discard;
  float a=texture(uWisp,(m.xy+v)*.5).r*.62+textureLod(uWisp,(m.xy+clamp(v,.06,.94))*.5,3.2).r*.45,b=noise(q*2.3+s*1.7+vec2(-T*.04,T*.05)).z,life=smoothstep(0.,.30,k.z)*smoothstep(1.,.58,k.z);
  a=smoothstep(0.,1.,(a-(1.-life)*(.35+.55*b))/(.92));                                                            // 从浓处长出来，从薄处散掉
  a*=k.y*smoothstep(0.,.12,life)*(.72+.56*b);o=vec4(equal(vec4(k.x),vec4(0,1,2,3)))*a;
}`, `
layout(location=0) in vec4 a;layout(location=1) in vec4 b;layout(location=2) in vec4 c;out vec2 q;out vec4 k,m;uniform vec4 uBx;   // a：中心 x y、半宽、半高（CSS 像素，没滚动时）
void main(){vec2 e=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=e;k=b;m=c;vec2 p=a.xy+e*a.zw;gl_Position=vec4(p.x/uBx.x*2.-1.,1.-(p.y-uBx.y)/uBx.z*2.,0,1);}`);
  gl.bindVertexArray(mvao); gl.bindBuffer(gl.ARRAY_BUFFER, mvbo); gl.bufferData(gl.ARRAY_BUFFER, mb.byteLength, gl.DYNAMIC_DRAW);
  [0, 1, 2].forEach(function (i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null);

  var mirP = G.program(WORLD + `
uniform vec4 uMirR;out vec4 o;uniform vec2 uMz;
void main(){vec2 u=gl_FragCoord.xy/uMz;o=vec4(world(vec2(uMirR.x+u.x*uMirR.y,uMirR.w-u.y*uMirR.z)),1);}`);
  // —— 整幅 ——
  var main = G.program(WORLD + X.lake + `
out vec4 o;
uniform vec4 uTx[2];     // 字块的位置，见 gl.js 的 G.text()
uniform vec4 uDp[8];     // 水滴落点：水面上的 x z、过了几秒、多大
vec3 hush(vec3 c,vec2 p,float hz){                                                  // 兜底：字背后只压超过上限的亮处，本来就暗的水不变
  float m=0.;for(int i=0;i<2;i++){vec2 d=max(abs(p-uTx[i].xy)-uTx[i].zw,0.);m=max(m,1.-smoothstep(0.,1.,length(d/vec2(1.6,1.))/(uR.y*.17)));}
  m*=smoothstep(hz,hz+uR.y*.05,p.y);float l=dot(c*c,vec3(.2126,.7152,.0722))+1e-4,k=l*pow(1.+pow(l/.150,4.),-.25);return c*mix(1.,sqrt(k/l),m);
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,-gl_FragCoord.y)/uR.z+vec2(0,uR.y);float hz=uMirR.w,D=uSt.z,T=uSt.x;vec3 c;
  if(p.y<hz)c=world(p);
  else{
    float dy=max(p.y-hz,.3),z=uLk.y/dy;vec2 w=vec2((p.x-uLk.x)/uLk.y*z,z+uLk.z),d=vec2(0);
    for(int i=0;i<8;i++)if(uDp[i].w>0.){                                                                         // 一滴水荡开的圈：波纹往外走，越走越淡
      vec2 e=w-uDp[i].xy;float r=length(e)+1e-4,t=uDp[i].z,f=r-t*.46,k=exp(-f*f/(.018+.030*t))*uDp[i].w*exp(-t*.62)*smoothstep(0.,.12,t);d+=e/r*k*sin(f*mix(30.,17.,min(t*.4,1.)))*smoothstep(.0,.05,r);}
    float el=dy/uLk.y;{mat2 m=mat2(.8,.6,-.6,.8);vec2 e=vec2(.55,1.)/uLs.y,k=vec2(z/uLk.y,z/dy)/uR.z;                       // 越近越看得见的细纹：gl.js 的两层波到脚下就太大、太软
      vec2 s=textureGrad(uW0,m*(w*e*3.1)+.2,m*(vec2(k.x,0.)*e*3.1),m*(vec2(w.x/z,1.)*k.y*e*3.1)).zw*m+textureGrad(uW0,(w*e*6.7)*m,(vec2(k.x,0.)*e*6.7)*m,(vec2(w.x/z,1.)*k.y*e*6.7)*m).zw*.7;
      d+=s*uLk.w*smoothstep(.22,1.,el)*(.45+.9*noise(w*2.3+vec2(T*.05,-T*.04)).y);}
    vec2 wv;c=lake(p,d,wv);
    float l=dot(c,vec3(.3,.59,.11));                                                                  // 湖水是墨绿的，倒影沉在里面；越往脚下看水色越深
    c=mix(c,l*vec3(.62,1.02,.86),.42)*mix(vec3(.74,.86,.74),vec3(.36,.48,.45),smoothstep(.02,.50,el));
    c=mix(vec3(.016,.082,.070)*mix(.5,1.,D),c,mix(.94,.66,smoothstep(.10,.80,el)));
    c*=1.+clamp((wv.y+d.y*1.2)*20.,-.38,.75)*(1.-smoothstep(.3,1.1,el)*.35);
    c+=vec3(.010,.038,.029)*mix(.4,1.,D)*exp(-el*5.)*smoothstep(0.,.05,el);
    vec2 uh=(p-vec2(0.,uR.y*.010)-uHl.xy)/uHl.zw;c*=1.-.62*max(exp(-dy/(uR.y*.007)),textureLod(uHill,uh,4.6+uHv).a*smoothstep(1.02,.94,uh.y));                 // 岸脚下的水最暗，岸和水化在一起
    float bd=exp(-pow((dy-uR.y*.005)/(uR.y*.0022),2.))*.5;c=mix(c,vec3(.10,.17,.155)*mix(.5,1.,D),.55*bd*smoothstep(.5,.85,noise(vec2(p.x/uR.x*5.+T*.03,dy/uR.y*160.)).z));   // 断断续续   // 岸脚一线亮水
    float dep,L;vec3 g=land(p,dep,L);c=mix(c,g*mix(.25,1.,smoothstep(.80,1.,dep)),smoothstep(.5,.9,dep));   // 横图两头的岸伸到水面前面
  }
  float py=p.y+uSt.w*uR.y;
  c=mix(c,vec3(.020,.070,.062),smoothstep(.62,1.25,py/uR.y)*.46);                                                  // 往下越来越沉，整幅一起，跟着页面走
  c=hush(clamp(c,0.,1.),p,hz);
  o=vec4(dither(c,gl_FragCoord.xy,fract(T)),1.);
}`);

  // —— 水滴、落叶：一批小方片 ——
  var MAX = 48, buf = new Float32Array(MAX * 8), vbo = gl.createBuffer(), vao = gl.createVertexArray(), n = 0;
  var bits = G.program(`
in vec2 q;in vec4 k;out vec4 o;   // k：种类（0 水滴，1 叶），不透明度，种子，转角
void main(){float a;vec3 c;
  if(k.x<.5){a=smoothstep(1.,.2,length(q*vec2(1.,1.)))*.75;c=mix(vec3(.62,.72,.72),vec3(1.),smoothstep(.3,-.7,q.y));}
  else{float w=.50*pow(max(1.-q.y*q.y,0.),.8)*(1.+.25*q.y);a=smoothstep(w,w-.09,abs(q.x));c=mix(vec3(.42,.56,.10),vec3(.80,.80,.22),k.z)*(.72+.4*step(0.,q.x)+.15*q.y)-.10*smoothstep(.07,.0,abs(q.x));}
  a*=k.y;if(a<.004)discard;o=vec4(c,1.)*a;}`, `
layout(location=0) in vec4 a;layout(location=1) in vec4 b;out vec4 k;out vec2 q;uniform vec3 uR;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=c;k=b;float s=sin(b.w),e=cos(b.w);vec2 p=a.xy+mat2(e,s,-s,e)*(c*a.zw);gl_Position=vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0,1);}`);
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
  [0, 1].forEach(function (i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null);

  var water = SceneGL.water(G, { sizeA: 1.7, sizeB: .36, slopeA: .018, slopeB: .022, g: .10, dir: [-.25, -1], waves: 28, seed: 31 });
  var ms = 512, mir = G.target(ms, ms, { mip: true });

  // —— 取景 ——
  var L = {}, set = null, art = null;
  G.onresize = function () {
    var W = G.W, H = G.H, a = W / H, tall = a < 1; L.tall = tall;
    // 水边：竖屏照概念图在 62% 高，手机字块占得多，抬高一点；横屏在 75%
    L.yH = H * (!tall ? .751 + .049 * ease((a - 1.80) / .24) - .045 * ease((1.6 - a) / .35) : W < 761 ? Math.min(.575, 1 - (H > 700 ? 420 : 340) / H) : a < .62 ? .625 : .585);
    var k = L.yH / W > .95 ? 'p' : 'l', d = sizes[k]; L.k = k;      // 山谷够高用竖图，不然用横图取中间一段
    L.s = Math.max(W * 1.02 / d.w, L.yH / d.hz * (k === 'p' ? .96 : 1.0));  // 底图一个像素在屏上多大
    L.sy = L.s * Math.max(.84, Math.min(1, L.yH / d.hz / L.s));                 // 很扁的窗口：山在纵向收一点，天才露得出来，右边的树也不顶到顶栏
    L.F = (k === 'p' ? 1530 : 1690) * L.s;
    if (art && set && load(k) !== set) load(k).ready.then(function () { set = load(L.k); });   // 转屏：另一套下好再换
  };
  var rnd = function (a, b) { return a + Math.random() * (b - a); }, ease = function (x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, hash = function (n) { n = Math.sin(n * 127.1) * 43758.5453; return n - Math.floor(n); };

  // 雾：每一缕两代交替，后一代换一张贴图，永远不重样
  function mists(t, x, y) {
    var c = 0, d = sizes[L.k], s = L.s;
    d.mist.forEach(function (m, i) {
      for (var g = 0; g < 2; g++) {
        var u = t / m[7] + m[8] + g * .5, no = Math.floor(u), a = u - no, h = hash(i * 7 + g * 3 + no * 13), h2 = hash(i * 5 + g + no * 31), w = m[3] * (.86 + .3 * h) * (.86 + .34 * a), first = !no && !g;
        var tex = first ? m[9] : Math.floor(h * 4), px = m[1] + m[5] * (a - .45) * m[7] + (first ? 0 : (h2 - .5) * m[3] * .35), py = m[2] - m[6] * (a - .45) * m[7] + (first ? 0 : (h - .5) * m[3] * .16);
        mb.set([x(px), y(py), w * s * .5, w * L.sy * .5 * .5625, m[0], m[4] * (g ? .72 : 1), a, h, tex % 2, tex >> 1, !first && h2 > .5 ? -1 : 1, 0], c++ * 12);
      }
    });
    return c;
  }

  // 水滴和叶子：从近岸树上落进湖里，碰到水面荡开一圈
  var drops = [], leaves = [], rings = new Float32Array(32), slot = 0, nextDrop = 2.2;
  function ring(wx, wz, a) { rings.set([wx, wz, 0, a], slot * 4); slot = (slot + 1) % 8; }
  function drop(delay) { var f = rnd(0, 1); drops.push({ x: G.W * rnd(.10, .90), d: (.10 + .75 * f * f) * (G.H - L.yH) * (L.tall ? .55 : .7), h: rnd(.05, .12) * G.H, t: -(delay || 0), a: rnd(.6, 1) }); }
  function push(x, y, w, h, kind, a, sd, rot) { if (n < MAX && a > .004) buf.set([x, y, w, h, kind, a, sd, rot], n++ * 8); }
  function bitsStep(dt, yH, cx, fwd, wind) {
    var i, g, F = L.F, u = Math.max(.75, Math.min(1.6, G.W / 1440 * (L.tall ? 1 : .8))); n = 0;
    nextDrop -= dt; if (nextDrop < 0) { nextDrop = rnd(2.6, 5.4); if (G.v < .9) drop(); }
    for (i = drops.length - 1; i >= 0; i--) {
      g = drops[i]; g.t += dt; if (g.t < 0) continue; var y = yH + g.d, fall = 520 * u * g.t * g.t;
      if (fall >= g.h) { ring((g.x - cx) / g.d, F / g.d + fwd, .076 * g.a); drops.splice(i, 1); continue; }
      push(g.x, y - g.h + fall, 1.1 * u, (2 + g.t * 9) * u, 0, .8 * Math.min(1, g.t * 8), 0, 0);
    }
    for (i = leaves.length - 1; i >= 0; i--) {
      g = leaves[i]; g.t += dt; if (g.t < 0) continue; var sw = Math.sin(g.t * 2.1 + g.q), gy = yH + g.d;
      if (!g.on) { g.x += (sw * 46 + 60 * wind + 14) * u * dt; g.y += (46 + 20 * Math.cos(g.t * 4.2 + g.q)) * u * dt; if (g.y >= gy) { g.on = 1; g.y0 = g.t; ring((g.x - cx) / g.d, F / g.d + fwd, .034); } }
      var f = g.on ? g.t - g.y0 : 0; if (f > 7) { leaves.splice(i, 1); continue; }
      if (g.on) g.x += 5 * u * dt;
      push(g.x, g.on ? gy : g.y - G.v * G.H, g.r * u * (g.on ? .9 : .35 + .65 * Math.abs(Math.cos(g.t * 1.7 + g.q))), g.r * u * (g.on ? .34 : .75 + .25 * Math.abs(Math.sin(g.t * 1.1 + g.q))), 1, Math.min(1, g.t * 3) * Math.min(1, (7 - f) / 2) * (g.on ? .8 : 1), g.s, g.on ? 0 : sw * .9 + g.q);
    }
    for (i = 0; i < 8; i++) if (rings[i * 4 + 3] > 0 && (rings[i * 4 + 2] += dt) > 7) rings[i * 4 + 3] = 0;
  }

  // —— 每一帧 ——
  var born = -1, T0 = 0, gust = 9, lt = new Float32Array(12);
  G.frame = function () {
    if (!set || !set.ok || set !== sets[L.k]) return;
    var W = G.W, H = G.H, t = G.t + T0, v = G.v, d = sizes[L.k], s = L.s, page = v + G.more, i;
    var it = opt.intro ? (born >= 0 ? G.t - born : 0) : 99, D = ease((it - .2) / 4.4);
    var off = v * H * .97 + G.more * H * .22, yH = L.yH - off - G.my * 3, y0 = L.yH - G.my * 3, cx = W * .5 - G.mx * 5;   // 山和页面同速升走，字一直落在水上
    var px = function (x) { return cx + (x - d.cx) * s; }, sy = L.sy, py = function (y) { return y0 + (y - d.hz) * sy; }, lean = Math.max(px(0), 0) + Math.min(px(d.w) - W, 0); cx -= lean;   // 两头不露边
    var fwd = Math.max(0, L.F / (H - L.yH) - L.F / (H - yH)) + v * 1.4 + G.more * .5;
    gust += G.dt; var gx = -.3 + gust / 2.8 * 1.7, wind = gust < 3.6 ? Math.sin(Math.min(1, gust / 3.6) * Math.PI) : 0;
    var top = Math.min(0, py(0)), sh = (py(d.sky[1]) - top), sw = d.sky[0] * s * Math.max(1, sh / (d.sky[1] * sy) * .92);
    var fogTop = Math.max(0, py(d.hill[1])), fogH = y0 - fogTop;
    for (i = 0; i < 3; i++) lt.set([px(d.lit[i][0]), py(d.lit[i][1]) - off, d.lit[i][2] * s, d.lit[i][3] * sy], i * 4);
    var com = { uR: [W, H, G.K], uSt: [t, v, D, page], uNoise: G.noise, uSky: set.sky.tex, uVeil: veil.tex, uSk: [px(0) + t * .00125 * W, sw, top - off, sh], uSu: [px(d.sun[0]), py(d.sun[1]) - off, 1000 * s, yH],
      uHill: set.hill.tex, uHv: Math.log2(set.hill.up), uBack: set.back.tex, uFog: fog.tex[0], uRay: ray.tex[0], uHl: [px(d.hill[0]), py(d.hill[1]) - off, d.hill[2] * s, d.hill[3] * sy], uFg: [fogTop - off, fogH, px(d.fall[0]), d.fall[3] * s], uWf: [py(d.fall[1]) - off, py(d.fall[2]) - off, 1 + .5 * Math.sin(t * .21) * Math.sin(t * .13 + 1), wind], uGx: [gx, L.k === 'p' ? 1 : .62], uTp: [W < 761 ? 0 : W - 440, 74, .31, off], uLt: lt,
      uMirR: [-W * .12, W * 1.24, L.yH, yH] };
    water.step(t);
    gl.disable(gl.BLEND); ray.bind(); rayP.use(com); rayP.use({ uPh: L.k === 'p' ? 0 : 14 }); G.fill();
    var c = mists(t, px, py); fog.bind(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(mvao); gl.bindBuffer(gl.ARRAY_BUFFER, mvbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, mb, 0, c * 12); fogP.use({ uNoise: G.noise, uWisp: wisp.tex, uSt: com.uSt, uBx: [W, fogTop, fogH, 0] }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, c); gl.bindVertexArray(null); gl.disable(gl.BLEND);
    mir.bind(); mirP.use(com); mirP.use({ uMz: [ms, ms] }); G.fill(); mir.mips();
    bitsStep(G.dt, yH, cx, fwd, wind);
    G.screen(); main.use(com);
    main.use({ uTx: G.text(), uDp: rings, uMir: mir.tex[0], uW0: water.tex[0], uLk: [cx, L.F, fwd, .44 - .24 * ease(v * 1.2)], uLs: [water.size[0], water.size[1], gx, wind],
      uMirR: [-W * .12, W * 1.24, L.yH * (1 + 1.7 * ease(v * 1.1) + G.more * .3), yH] });   // 往下沉时倒影拉长，第二屏映着的一直是树，不是天
    G.fill();
    if (n) { gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf, 0, n * 8); bits.use({ uR: com.uR }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disable(gl.BLEND); gl.bindVertexArray(null); }
  };

  G.width(); set = art = load(L.k);
  return {
    ready: Promise.all([G.compiled(), set.ready]).then(function () { G.first(); }).catch(function (e) { console.error(e); G.stop(); box.classList.add('no-gl'); G.canvas.remove(); return e; }),
    start: function () { if (born < 0) born = G.t; G.start(); }, stop: G.stop, destroy: G.destroy, view: G,
    gust: function () {   // 换项目时一阵风从湖面扫过：树一晃，带下几片叶子和几滴水
      gust = 0; if (G.v > .6) return; for (var i = 0; i < 4; i++) drop(rnd(.5, 2.4));
      for (i = 0; i < 3; i++) leaves.push({ x: G.W * rnd(.12, .72), y: L.yH - rnd(.03, .17) * G.H, d: rnd(.12, .5) * (G.H - L.yH), t: -rnd(.4, 1.6), q: rnd(0, 6), s: Math.random(), r: rnd(6, 8.5) });
    }
  };
};
// 花饰页码：小绿叶。当前那片展开、亮，其余是小嫩叶
homeScenes['rain-hills'].bud = '<g class="full"><path class="lf" d="M-5.6 10.6C-9.6 2.4-6.2-7.4 6.8-10.4 9.6 1.4 4.6 9.6-4.2 7.6Z"/><path class="vn" d="M-6.8 12.2C-4 5.6-.4-.6 4.6-7.4M-2.6 4.2-5 .2M-2.6 4.2 2.6 4.2M.2-.8-1.6-4.6M.2-.8 4.8-1.2"/></g><g class="shut"><path class="lf" d="M-2.8 5.2C-4.6 1-2.8-4 3.4-5.4 4.6 .6 2.2 4.8-2 3.8Z"/><path class="vn" d="M-3.6 6.2C-2 2.8-.2-.2 2.2-3.6"/></g>';
homeScenes['rain-hills'].fleuron = homeScenes['rain-hills'].bud;
