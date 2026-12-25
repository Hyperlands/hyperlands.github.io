// 场景「雨后青山」（夏季清晨）：云天 / 山 / 山间的雾 / 近岸树 / 静水
// 山和树是实拍（国王湖雨后，署名见 scenes/CREDITS.md），一动不动，像素原样上屏；天、光、雾、水是算的。透明通道存前后（0 天，越大越近），雾按它夹在山与山之间；云带慢慢移，云缝里漏多少光算进一条 256 点的小图，光柱、山坡、雾、云边都从那儿读，所以永远同步
homeScenes['rain-hills'].mount = function (box, opt) {
  'use strict';
  box.classList.add('s-hills');
  var G = SceneGL.create(box);
  if (!G) { box.classList.add('no-gl'); return { ready: Promise.resolve(), start: function () {}, stop: function () {}, destroy: function () {} }; }  // 静态图见 scene.css
  var gl = G.gl, X = SceneGL.glsl, sizes = {
    // 单位自定（横屏整幅宽 2720、竖屏 1530）。w 宽，hz 水边；hill 山图的 左 上 宽 高；sky 云带的 一圈宽、高；sun 太阳（在云后）；cx 屏幕中心对着底图哪儿；
    // haze 山图在原照片上从哪儿开始、占多宽；lit 常亮的几处 [x y 横半径 纵半径]
    // mist 每一缕雾：[第几层，x，y，宽，不透明度，每秒往右、往上走多少，几秒一轮，起点（0～1），贴图]。层：0 远山前、左山后，1 左山前、右坡后，2 同 1，3 右坡前、近树后
    p: { w: 1530, hz: 1400, cx: 765, hill: [0, 297.4, 1530, 1241.7], haze: [2230 / 5746, 2760 / 5746], sky: [2646, 600], sun: [1837, 230],
      lit: [[1010, 800, 330, 200], [560, 1180, 260, 220], [290, 1230, 230, 190]],
      mist: [[0, 330, 640, 620, .6, 3, .6, 71, .2, 0], [0, 620, 760, 460, .55, 3.4, 1, 64, .55, 2], [1, 700, 800, 400, .6, 5, 1.8, 41, .30, 1], [1, 170, 900, 560, .8, 5, 1.4, 52, .22, 1], [1, 520, 960, 480, .75, 5.6, 1.4, 47, .30, 0], [1, 60, 740, 420, .6, 5, 1.2, 43, .25, 3],
        [2, 470, 1290, 460, .8, 7, 1.2, 49, .25, 3], [2, 330, 1090, 420, .6, 7.6, 1.4, 45, .55, 1],
        [3, 960, 880, 500, .75, 8, 2.4, 51, .30, 1], [3, 900, 1210, 560, .6, 7, 1.6, 44, .7, 3], [3, 1300, 620, 400, .65, 6, 2.4, 46, .6, 1], [3, 700, 1360, 800, .38, 11, .6, 60, .5, 3]] },
    l: { w: 2720, hz: 1126, cx: 1430, hill: [0, 142.4, 2720, 1107.8], haze: [0, 5500 / 5746], sky: [2810, 430], sun: [2520, -170],
      lit: [[985, 960, 320, 200], [1340, 900, 330, 190], [1960, 690, 380, 230]],
      mist: [[0, 1050, 470, 620, .6, 3, .6, 71, .2, 0], [0, 1560, 610, 520, .6, 3.4, 1, 64, .55, 2],
        [1, 1730, 590, 420, .6, 5, 1.8, 41, .30, 1], [1, 230, 500, 620, .9, 5, 1.6, 52, .22, 1], [1, 520, 640, 560, .85, 5.6, 1.4, 47, .30, 0], [1, 860, 780, 520, .75, 5, 1.4, 43, .25, 3], [1, 1500, 860, 520, .75, 3, 1.4, 39, .4, 2],
        [2, 1280, 1040, 620, .75, 7, 1.2, 49, .25, 3],
        [3, 2010, 640, 520, .75, 8, 2.4, 51, .30, 1], [3, 1870, 960, 620, .6, 9, 1.8, 54, .30, 0], [3, 2300, 430, 420, .7, 6, 2.4, 46, .6, 1], [3, 1560, 1090, 900, .4, 11, .8, 60, .5, 3]] }
  };
  var url = {
    p: ['scenes/rain-hills/hills-p.avif', 'scenes/rain-hills/sky-p.avif', 'scenes/rain-hills/hills-p-4k.avif'],
    l: ['scenes/rain-hills/hills-l.avif', 'scenes/rain-hills/sky-l.avif', 'scenes/rain-hills/hills-l-4k.avif']
  }, sets = {}, wisp = G.image('scenes/rain-hills/mist.webp', { mip: true }), haze = G.image('scenes/rain-hills/haze.webp', {}), veil = G.image('scenes/rain-hills/veil.webp', { mip: true, repeat: true });
  function load(k) {
    if (sets[k]) return sets[k];
    var u = url[k], s = sets[k] = { hill: G.image(u[0], { mip: true, alpha: true, hd: u[2] }), sky: G.image(u[1], { mip: true, repeat: true }) };
    s.ready = Promise.all([s.hill, s.sky, wisp, haze, veil].map(function (x) { return x.ready; })).then(function () { s.ok = true; });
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
uniform sampler2D uHill,uFog,uRay;uniform float uHv,uHr;   // uHv：换成大图后 mip 要多退几层；uHr：山图一个像素合屏上几个点的倒数再取对数（0 是一比一）
uniform vec4 uHl;        // 山图在屏上的 左、上、宽、高
uniform sampler2D uHaze;uniform vec2 uHz;   // 照片自带的雾有多浓（全图宽），这张山图从哪儿开始、占多宽
uniform vec2 uFg;        // 雾图盖住的 上、高
uniform vec4 uLt[3];     // 常亮的几处 x y、横纵半径
uniform vec4 uTp;        // 顶栏那一角：左缘 x、下缘 y（CSS 像素）、云至少多亮、页面滚了多远
uniform float uFall;     // 光往外衰减得多快
vec2 beam(vec2 d){return textureLod(uRay,vec2((atan(-d.x,d.y)+.35)/2.5,.5),0.).xy;}   // 从太阳往这个方向漏下来多少光：x 有细丝，y 是一整片
vec3 heaven(vec2 p){
  float D=uSt.z;vec3 c=texture(uSky,skyUV(p)).rgb;vec2 d=p-uSu.xy;float r=length(d)/uSu.z*uFall;vec2 R=beam(d);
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
// 照片一比一上屏：图比屏幕细时照常缩，差不多一样大时用 Catmull-Rom 取样，挪动零点几个像素叶子也不发虚
vec4 photo(vec2 u){
  if(uHr>.35)return texture(uHill,u,-.5);
  vec2 n=vec2(textureSize(uHill,0)),q=u*n,c=floor(q-.5)+.5,f=q-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,m=(c+w2/w)/n,a=(c-1.)/n,b=(c+2.)/n;
  vec4 s=textureLod(uHill,m,0.)*w.x*w.y+textureLod(uHill,vec2(m.x,a.y),0.)*w.x*w0.y+textureLod(uHill,vec2(a.x,m.y),0.)*w0.x*w.y+textureLod(uHill,vec2(b.x,m.y),0.)*w3.x*w.y+textureLod(uHill,vec2(m.x,b.y),0.)*w.x*w3.y;
  return clamp(s/(w.x*w.y+w.x*w0.y+w0.x*w.y+w3.x*w.y+w.x*w3.y),0.,1.);
}
// 一点的山：颜色、前后（0 天～1 近岸树）、照到多少光
vec3 land(vec2 p,out float dep,out float L){
  float T=uSt.x,D=uSt.z;vec2 u=(p-uHl.xy)/uHl.zw,h=p/uSu.z,d=p-uSu.xy;
  vec4 a=photo(u);vec3 c=a.rgb;if(p.y<uSu.w&&p.y>uSu.w-4./uR.z)a.a=min(a.a,textureLod(uHill,vec2(u.x,(uSu.w-7./uR.z-uHl.y)/uHl.w),0.).a);   // 紧挨水平线的几行别沾上水面以下那条岸脚
  dep=a.a*step(0.,u.y)*step(u.y,1.);
  // 近树的边上，透明通道是「背后的山」和「树」掺出来的：往四角看一眼，把两样分开，雾和空气才能从树梢后面过，不镶黑边
  vec2 e=1.5*max(1./(uHl.zw*uR.z),1./vec2(textureSize(uHill,0)));vec4 q4=vec4(texture(uHill,u+e).a,texture(uHill,u-e).a,texture(uHill,u+vec2(e.x,-e.y)).a,texture(uHill,u+vec2(-e.x,e.y)).a);
  float edge=step(.75,max(dep,max(max(q4.x,q4.y),max(q4.z,q4.w))));backD=mix(dep,min(dep,min(min(q4.x,q4.y),min(q4.z,q4.w))),edge);nearK=edge*clamp((dep-backD)/max(1.-backD,.01),0.,1.);if(backD>.75)nearK=1.;
  // 光：云缝漏下来的一片，走过山坡；每座山错开一点，看得出前后
  float near=mix(clamp(backD,.30,.46),.46,nearK)*2.;                                                                                   // 每座山错开一点，边界照抠图走；近树和右坡一起亮一起暗，抠图的边才看不出来
  vec2 R=beam(d),q=h*vec2(1.7,2.3)+near*vec2(2.4,1.3);
  float n=noise(q+vec2(-T*.040,T*.010)).x*.65+noise(q*2.7+vec2(-T*.065,T*.02)).y*.35,s=0.;for(int i=0;i<3;i++){vec2 e=(p-uLt[i].xy)/uLt[i].zw;s+=exp(-dot(e,e))*(i==2?1.6:1.);}
  L=smoothstep(.40,.84,n*.66+R.y*.34+min(s,1.6)*.27)*(1.-.88*shade(p));
  L*=smoothstep(0.,.45,D*1.7-.45-clamp(1.-u.x,0.,1.)*.45);                                              // 开场：光从右边山头往左扫过来
  float fr=smoothstep(.46,.32,max(backD,.28))*(1.-nearK)*smoothstep(.72,.45,min(c.r,min(c.g,c.b)));c=mix(c,c*c*(3.-2.*c),.45+.45*fr)*mix(vec3(1.),vec3(1.03,1.07,.94),fr);float l=dot(c,vec3(.3,.59,.11));                                                    // 照片是阴天，整体加一点反差；远山罩着蓝灰的空气，多加一点、往绿里偏，照片里的薄雾和白石头不偏
  vec3 shade=c*mix(vec3(.30,.37,.42),vec3(.58,.69,.70),D),lit=c*mix(vec3(1.04,1.02,.97),vec3(1.25,1.18,.94),smoothstep(.02,.16,c.g-c.b))+vec3(.15,.13,.05)*l*l;
  c=mix(shade,lit,L);
  float r=length(d)/uSu.z*uFall,in_=dep<.285?textureLod(uHill,u+vec2(0.,9./uHl.w),2.+uHv).a:backD,far=pow(clamp((.47-max(in_,.30))/.17,0.,1.),1.4)*(1.-nearK);   // 挨着天的边按里面那座山算，不然会镶一道亮边
  c=mix(c,mix(vec3(.50,.585,.635),vec3(.97,.91,.79),clamp(exp(-r*1.5)*(.45+.8*R.y)*D*1.5,0.,1.))*mix(.58,1.,D),far*(.17+.30*exp(-r*1.7)*D));   // 远处的空气
  return c;
}
// 四层雾在这一点各露多少：只露在挡住它的那座山后面。a 山的前后，k 近树盖住多少，dp 虚一些的前后，让雾漫过山脊一点点，不是齐着树梢切断
vec4 open4(float a,float k,float dp){vec4 e0=vec4(.32,.405,.405,.50),e1=vec4(.355,.435,.435,.95);return max(1.-smoothstep(e0,e1,vec4(a)),.42*(1.-smoothstep(e0-.02,e1+.03,vec4(dp))))*(1.-k);}
// 雾：四层的浓淡存在 uFog 四个通道，o 是各露多少。p 是这一点，g 是到哪儿去取雾（水面上取的是岸线以上对称的那一点）
vec3 mist(vec3 c,vec2 p,vec2 g,float L,float cov,vec4 o){
  vec2 f=vec2(g.x/uR.x,1.-(g.y-uFg.x)/uFg.y),u=(g-uHl.xy)/uHl.zw;if(f.y<=0.||f.y>=1.)return c;
  float t=dot(texture(uFog,f),o),t2=dot(texture(uFog,f+vec2(.016,.012*uR.x/uFg.y)),o);
  // 照片里原来就有的雾：大致还在那儿，边上不停地卷，身上一丝丝往上走，一处散、一处聚；最浓的地方照片里没有山，只许动、不许变薄
  float T=uSt.x;vec2 q=g/uSu.z,w=(noise(q*4.2+vec2(T*.050,-T*.032)).xy-.5)*.036+(noise(q*11.+vec2(T*.09,T*.10)+7.).zw-.5)*.018+(noise(q*31.+vec2(-T*.18,T*.26)).xy-.5)*.007,k=vec2(uHz.y,1.)*uSu.z/uHl.zw,v=vec2(uHz.x+u.x*uHz.y,u.y)+w*k;
  float h=min(max(textureLod(uHaze,v,0.).r,textureLod(uHaze,v-w*k,0.).r*.88),.97);if(h>.004){
    float n=texture(uVeil,q*vec2(1.7,2.6)+w*2.4+vec2(-T*.0045,T*.0075)).r*.62+noise(q*vec2(6.,8.)+w*9.+vec2(-T*.07,T*.11)).x*.38,h2=min(textureLod(uHaze,v+vec2(.018,-.018)*k,0.).r,.97);
    float a=-log(1.-h)*.59*o.y,b=a*mix(mix(.40,.82,smoothstep(.35,.75,h)),1.45,smoothstep(.25,.75,n));t+=b;t2+=b+clamp((-log(1.-h2)*.59*o.y-a)*.14,-.16,.12)+b*.22*(texture(uVeil,q*vec2(1.7,2.6)+w*2.4+vec2(.02-T*.0045,T*.0075-.03)).r-.5);}
  vec2 d=p-uSu.xy;float r=length(d)/uSu.z*uFall,rel=clamp((t-t2)*1.1,-.45,.9);                       // 朝太阳那边比一下厚薄，迎光的一面亮
  vec3 m=mix(vec3(.49,.565,.61),vec3(1.,.975,.93),clamp(.40+.34*L+rel*.75+.45*exp(-r*2.)*beam(d).y*(1.-.8*shade(p)),0.,1.))*mix(.55,1.,uSt.z);
  return mix(c,m,(1.-exp(-t*1.7))*mix(.6,1.,cov));
}
vec3 world(vec2 p){
  float dep,L,D=uSt.z;vec3 g=land(p,dep,L),c=g;float cov=clamp(dep/.28,0.,1.);if(cov<1.)c=mix(heaven(p),g,cov);
  vec2 d=p-uSu.xy;float r=length(d)/uSu.z*uFall;vec2 R=beam(d);
  R*=1.-.8*shade(p);
  // 光柱：在云下面开始，落在山谷里；近处的树前面几乎没有
  c+=vec3(1.,.89,.66)*(R.x*exp(-r*1.15)*smoothstep(.10,.42,r)*mix(1.,.10,nearK)*mix(.35,1.,cov)*D*.68)*(1.-c*.62);
  c=mist(c,p,p,L,cov,open4(backD,nearK,textureLod(uHill,(p-uHl.xy)/uHl.zw,5.+uHv).a));
  // 手机横放：右边的山头伸到顶栏后面，让天上的云漫下来罩住它，深色的字才看得清
  if(uR.x>760.&&uR.y<501.){vec2 q=vec2(p.x,p.y+uTp.w);float n=noise(q*vec2(.012,.024)+vec2(-uSt.x*.02,uSt.x*.01)).x*.65+noise(q*vec2(.034,.06)+vec2(-uSt.x*.04,uSt.x*.02)).y*.35-.5;
    float v=smoothstep(uR.x-250.,uR.x-130.,q.x+n*70.)*(1.-smoothstep(50.,118.,q.y+n*110.));c=mix(c,max(c,vec3(.76,.79,.80)+n*.34),v*.92);}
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
  m*=smoothstep(hz,hz+uR.y*(uR.y>500.?.05:.015),p.y);float l=dot(c*c,vec3(.2126,.7152,.0722))+1e-4,k=l*pow(1.+pow(l/.150,4.),-.25);return c*mix(1.,sqrt(k/l),m);
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,-gl_FragCoord.y)/uR.z+vec2(0,uR.y);float hz=uMirR.w,D=uSt.z,T=uSt.x;vec3 c;
  if(p.y<hz)c=world(p);
  else{
    float dy=max(p.y-hz,.3),z=uLk.y/dy;vec2 w=vec2((p.x-uLk.x)/uLk.y*z,z+uLk.z),d=vec2(0);
    for(int i=0;i<8;i++)if(uDp[i].w>0.){                                                                         // 一滴水荡开的圈：波纹往外走，越走越淡
      vec2 e=(w-uDp[i].xy)*tame(uDp[i].y,40.);float r=length(e)+1e-4,t=uDp[i].z,f=r-t*.46,k=exp(-f*f/(.018+.030*t))*uDp[i].w*exp(-t*.62)*smoothstep(0.,.12,t);d+=e/r*k*sin(f*mix(30.,17.,min(t*.4,1.)))*smoothstep(.0,.05,r);}
    float el=dy/uLk.y;{mat2 m=mat2(.8,.6,-.6,.8);vec2 e=vec2(.55,1.)/uLs.y,k=vec2(z/uLk.y,z/dy)/uR.z;                       // 越近越看得见的细纹：gl.js 的两层波到脚下就太大、太软
      vec2 s=textureGrad(uW0,m*(w*e*3.1)+.2,m*(vec2(k.x,0.)*e*3.1),m*(vec2(w.x/z,1.)*k.y*e*3.1)).zw*m+textureGrad(uW0,(w*e*6.7)*m,(vec2(k.x,0.)*e*6.7)*m,(vec2(w.x/z,1.)*k.y*e*6.7)*m).zw*.7;
      d+=s*uLk.w*smoothstep(.22,1.,el)*(.45+.9*noise(w*2.3+vec2(T*.05,-T*.04)).y);}
    float hy=dy/uR.y,deep=smoothstep(.0,.17,hy);
    // 水波在这么平的视线下只把倒影上下拉长，左右几乎不动，亮块两侧就成了竖直的刀口。这里按一道道横波把取样点左右错开，越近错得越多
    float sh=(noise(vec2(w.x*.9,log2(z)*34.)+vec2(T*.10,T*.5)).x-.5)*.9+(noise(vec2(w.x*2.3,log2(z)*90.)+vec2(-T*.16,T*.9)).y-.5)*.7+(noise(vec2(w.x*.35,log2(z)*9.)+vec2(T*.06,T*.12)).z-.5)*.8;
    vec2 wv;c=lake(p+vec2(sh*uR.y*mix(.004,.075,smoothstep(0.,.22,hy)),0.),d,wv);
    // 紧贴岸脚是一面清楚的镜子，岸上多亮水里就多亮；离开岸才被波纹上下拉长
    {vec2 q=vec2(p.x+sh*uR.y*.004,dy*1.05+sh*uR.y*.0016*smoothstep(0.,.01,hy));c=mix((mirror(q,0.)+mirror(q+vec2(0.,uR.y*.004+dy*.35),1.)+mirror(vec2(q.x,q.y*.6),1.))/3.,c,smoothstep(.0,.07,hy));}
    // 贴着岸是镜子，亮度和颜色跟岸上一样；越近看进水里越多，沉成墨绿
    float l=dot(c,vec3(.3,.59,.11));
    c=mix(c*vec3(.90,.93,.89),mix(c,l*vec3(.62,1.02,.86),.42)*mix(vec3(.50,.60,.50),vec3(.30,.41,.37),smoothstep(.02,.50,el)),deep);
    c=mix(c,vec3(.016,.082,.070)*mix(.5,1.,D),mix(.03,mix(.06,.34,smoothstep(.10,.80,el)),deep));
    c*=1.+clamp((wv.y+d.y*1.2)*20.,-.38,.75)*(1.-smoothstep(.3,1.1,el)*.35)*mix(.35,1.,deep);
    // 岸：近树和右坡的岸脚比远岸低，都是照片里的像素，画在水前面；树根处窄窄一点暗，断断续续
    float dep,L;vec3 g=land(p,dep,L);if(dy<2./uR.z)dep=max(dep,textureLod(uHill,(p+vec2(0.,3./uR.z)-uHl.xy)/uHl.zw,0.).a);float on=smoothstep(.55,.95,dep);
    float root=smoothstep(.35,.95,textureLod(uHill,(p-vec2(0.,uR.y*.0022)-uHl.xy)/uHl.zw,1.5+uHv).a)*step(p.y,uHl.y+uHl.w);c*=1.-.34*root*smoothstep(.30,.75,noise(vec2(p.x/uR.y*38.,3.)).x);
    c=mix(c,g,on);
    // 雾贴着水面漫出来，往下淡掉。露不露得出来看正上方的岸是谁
    float fd=exp(-hy/.020)*smoothstep(.10,.06,hy);if(fd>.003){vec2 q=vec2(p.x,hz-1.-dy*.55);vec4 o=vec4(0);
      for(int i=-3;i<4;i++){vec2 e=(vec2(p.x+float(i)*(uR.y*.0016+dy*.2),hz-uR.y*.004)-uHl.xy)/uHl.zw;float a=textureLod(uHill,e,1.+uHv).a;o+=open4(min(a,.46),smoothstep(.50,.80,a),textureLod(uHill,e,5.+uHv).a)/7.;}
      c=mix(c,mist(c,p,q,L,1.,o),fd);}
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
    var W = G.W, H = G.H, a = W / H, tall = a < 1, low = tall ? 0 : Math.max(0, Math.min(1, (520 - H) / 60)); L.tall = tall;   // low：手机横放，目录整块要落在水上，岸线抬高、山再收一点，山才不顶到顶栏
    // 水边：竖屏照概念图在 62% 高，字块叠放居中占得多，窗口矮就抬高，商标不压到岸线（工具/字与岸线.py 逐个尺寸量过）；横屏在 75%
    L.yH = H * (!tall && (W > 760 || H < 501) ? .751 + .049 * ease((a - 1.80) / .24) - .045 * ease((1.6 - a) / .35) - .275 * low : W < 761 ? Math.min(.575, 1 - (H > 700 ? 446 : 340) / H) : a < .62 ? .625 : Math.min(.585, 1 - (W < 1000 ? 440 : 294 + W * .2) / H));   // 接近方形的竖窗口：字贴着底边排，岸线往上让，商标落在水上
    var k = tall ? 'p' : 'l', d = sizes[k]; L.k = k;
    L.s = Math.max(W * 1.02 / d.w, L.yH / d.hz * (k === 'p' ? .96 : 1.0));  // 底图一个像素在屏上多大
    L.sy = L.s * Math.max(.84 - .09 * low, Math.min(1, L.yH / d.hz / L.s));                 // 很扁的窗口：山在纵向收一点，天才露得出来，右边的树也不顶到顶栏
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
      uHill: set.hill.tex, uHv: Math.log2(set.hill.up), uHr: Math.log2(set.hill.w / (d.hill[2] * s * G.K)), uFog: fog.tex[0], uHaze: haze.tex, uHz: d.haze, uRay: ray.tex[0], uHl: [px(d.hill[0]), py(d.hill[1]) - off, d.hill[2] * s, d.hill[3] * sy], uFg: [fogTop - off, fogH], uFall: L.k === 'p' ? 1 : .62, uTp: [W < 761 ? 0 : W - 440, 74, .31, off], uLt: lt,
      uMirR: [-W * .12, W * 1.24, L.yH, yH] };
    water.step(t);
    gl.disable(gl.BLEND); ray.bind(); rayP.use(com); rayP.use({ uPh: L.k === 'p' ? 0 : 14 }); G.fill();
    var c = mists(t, px, py); fog.bind(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(mvao); gl.bindBuffer(gl.ARRAY_BUFFER, mvbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, mb, 0, c * 12); fogP.use({ uNoise: G.noise, uWisp: wisp.tex, uSt: com.uSt, uBx: [W, fogTop, fogH, 0] }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, c); gl.bindVertexArray(null); gl.disable(gl.BLEND);
    mir.bind(); mirP.use(com); mirP.use({ uMz: [ms, ms], uHr: 9 }); G.fill(); mir.mips();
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
    gust: function () {   // 换项目时一阵风从湖面扫过，带下几片叶子和几滴水
      gust = 0; if (G.v > .6) return; for (var i = 0; i < 4; i++) drop(rnd(.5, 2.4));
      for (i = 0; i < 3; i++) leaves.push({ x: G.W * rnd(.12, .72), y: L.yH - rnd(.03, .17) * G.H, d: rnd(.12, .5) * (G.H - L.yH), t: -rnd(.4, 1.6), q: rnd(0, 6), s: Math.random(), r: rnd(6, 8.5) });
    }
  };
};
// 花饰页码：小绿叶。当前那片展开、亮，其余是小嫩叶
homeScenes['rain-hills'].bud = '<g class="full"><path class="lf" d="M-5.6 10.6C-9.6 2.4-6.2-7.4 6.8-10.4 9.6 1.4 4.6 9.6-4.2 7.6Z"/><path class="vn" d="M-6.8 12.2C-4 5.6-.4-.6 4.6-7.4M-2.6 4.2-5 .2M-2.6 4.2 2.6 4.2M.2-.8-1.6-4.6M.2-.8 4.8-1.2"/></g><g class="shut"><path class="lf" d="M-2.8 5.2C-4.6 1-2.8-4 3.4-5.4 4.6 .6 2.2 4.8-2 3.8Z"/><path class="vn" d="M-3.6 6.2C-2 2.8-.2-.2 2.2-3.6"/></g>';
homeScenes['rain-hills'].fleuron = homeScenes['rain-hills'].bud;
