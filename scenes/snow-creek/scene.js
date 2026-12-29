// 场景「雪溪森林」（冬季白天）：天空薄云 / 雪山和远林 / 左右雪松 / 雪地和溪水 / 雪。一块画布，近处的树是贴片，其余在一个着色器里
// 照片只给静止的树、山和雪地；天空、云、雾、水、雪都是算出来的。地面按透视当成一块平地，镜头往前走时近处溜得快、远处慢
homeScenes['snow-creek'].mount = function (box, opt) {
  'use strict';
  box.classList.add('s-snow');
  var G = SceneGL.create(box);
  if (!G) { box.classList.add('no-gl'); return { ready: Promise.resolve(), start: function () {}, stop: function () {}, destroy: function () {} }; }  // 静态图见 scene.css
  var gl = G.gl, X = SceneGL.glsl;
  // 尺寸都是照片像素。w h：照片大小；cx yH：灭点；F：焦距；foot：远林脚下离地平线多远；top：plate 从照片哪一行开始；flow：流向图的 ln(u) 范围
  // trees：贴片在照片里的 左、上、宽、高，树脚离地平线多远，走到第二屏时放大几倍，摇动幅度；drop：能落雪的枝头
  var sizes = {
    p: { w: 1530, h: 2720, cx: 765, yH: 1254, F: 1500, foot: 140, top: 640, flow: [156, 1766], mist: 160,
      trees: [[0, 581, 769, 892, 180, 1.6, 1], [752, 339, 778, 1209, 170, 1.6, 1], [0, 152, 449, 1343, 190, 2.5, 1.5], [1318, 229, 212, 1319, 190, 2.5, 1.5]],
      drop: [[232, 690, 2], [250, 880, 2], [330, 1010, 2], [140, 740, 2], [300, 1130, 2], [505, 960, 0], [540, 1130, 0], [1290, 900, 1], [1330, 1080, 1], [1450, 760, 3], [1480, 1000, 3]] },
    l: { w: 2720, h: 1530, cx: 1360, yH: 755, F: 1200, foot: 85, top: 60, flow: [101, 1075], mist: 100,
      trees: [[0, 93, 1272, 824, 110, 1.55, 1], [1370, 77, 1350, 894, 105, 1.55, 1], [0, 0, 765, 975, 150, 2.3, 1.5], [1884, 0, 836, 1083, 150, 2.3, 1.5]],
      drop: [[450, 230, 2], [520, 330, 2], [400, 510, 2], [620, 600, 2], [960, 420, 0], [1000, 540, 0], [1180, 640, 0], [2060, 340, 3], [2200, 420, 3], [2110, 590, 3], [2560, 500, 3]] }
  };
  var url = {
    p: ['scenes/snow-creek/plate-p.avif', 'scenes/snow-creek/sky-p.png', 'scenes/snow-creek/flow-p.png', 'scenes/snow-creek/ml-p.avif', 'scenes/snow-creek/mr-p.avif', 'scenes/snow-creek/nl-p.avif', 'scenes/snow-creek/nr-p.avif'],
    l: ['scenes/snow-creek/plate-l.avif', 'scenes/snow-creek/sky-l.png', 'scenes/snow-creek/flow-l.png', 'scenes/snow-creek/ml-l.avif', 'scenes/snow-creek/mr-l.avif', 'scenes/snow-creek/nl-l.avif', 'scenes/snow-creek/nr-l.avif']
  }, hdurl = {
    p: ['scenes/snow-creek/plate-p-4k.avif', 'scenes/snow-creek/ml-p-4k.avif', 'scenes/snow-creek/mr-p-4k.avif', 'scenes/snow-creek/nl-p-4k.avif', 'scenes/snow-creek/nr-p-4k.avif'],
    l: ['scenes/snow-creek/plate-l-4k.avif', 'scenes/snow-creek/ml-l-4k.avif', 'scenes/snow-creek/mr-l-4k.avif', 'scenes/snow-creek/nl-l-4k.avif', 'scenes/snow-creek/nr-l-4k.avif']
  }, sets = {}, cloud = null;
  function load(k) {
    if (sets[k]) return sets[k];
    var u = url[k], h = hdurl[k], s = sets[k] = { plate: G.image(u[0], { mip: true, alpha: true, aniso: true, hd: h[0] }), sky: G.image(u[1]), flow: G.image(u[2]), trees: u.slice(3).map(function (x, i) { return G.image(x, { mip: true, alpha: true, hd: h[i + 1] }); }) };
    cloud = cloud || G.image('scenes/snow-creek/cloud.webp', { mip: true, repeat: true });
    s.ready = Promise.all([s.plate, s.sky, s.flow, cloud].concat(s.trees).map(function (x) { return x.ready; })).then(function () { s.ok = true; });
    return s;
  }

  // —— 着色器共用：屏幕点 ↔ 照片点，入夜的调色 ——
  var VIEW = `
uniform vec3 uR;         // 宽、高（CSS 像素），每个 CSS 像素几个点
uniform vec4 uV;         // 灭点在屏上的 x y，一个照片像素等于几个 CSS 像素（已含往前走的放大），焦距
uniform vec4 uP;         // 照片宽，灭点在照片里的 x y，远林脚下离地平线多远
uniform vec4 uT;         // 时间，霞光 0～1，入夜 0～1，一阵风 0～1
uniform vec4 uGr;        // 暮色：到哪一行压暗、从它上面多远开始（CSS 像素），空，往前走了多远（地面，1/照片像素）
uniform vec4 uTx[2];     // 字块的位置，见 gl.js 的 G.text()
vec2 at(vec4 f){return vec2(f.x,-f.y)/uR.z+vec2(0,uR.y);}
vec3 hush(vec3 c,vec2 p){                                                  // 字背后的雪柔和封顶，白字对比度够；本来就暗的地方一点不动，看不出边
  float m=0.;for(int i=0;i<2;i++){vec2 d=max(abs(p-uTx[i].xy)-uTx[i].zw,0.);m=max(m,1.-smoothstep(0.,1.,length(d/vec2(1.6,1.))/(uR.y*.17)));}
  float l=dot(c*c,vec3(.2126,.7152,.0722))+1e-4,k=l*pow(1.+pow(l/.166,4.),-.25);return c*mix(1.,sqrt(k/l),m);
}
vec3 grade(vec3 c,vec2 p){
  float b=smoothstep(uGr.x-uGr.y,uGr.x+uGr.y*.12,p.y)*.84+smoothstep(uGr.x,uR.y,p.y)*.16;
  vec3 n=mix(vec3(1),vec3(.31,.37,.54),uT.z);
  c*=min(n,mix(vec3(1),vec3(.45,.475,.62),b));                              // 近处沉在暮色里，字落在这儿；                                  // 往前走进蓝色雪夜
  return c;
}
`;
  // —— 整幅：天空、雪山远林、雪地、溪水 ——
  var main = G.program(VIEW + X.noise + `
out vec4 o;
uniform sampler2D uPl,uSk,uFl,uCl,uRp,uEnv;uniform float uHvP;   // uHvP：换成大图后 mip 要多退几层
uniform vec4 uPs;        // plate：在照片里从哪一行开始、多高；流向图 ln(u) 的下限、跨度
uniform vec4 uEn;        // 倒影图盖住的照片范围：宽、高、镜面往下挪多少；1 = 正在画倒影图自己
uniform vec2 uWi;        // 云被风吹了多远；溪水流了多远

vec3 sky(vec2 q,vec2 p){                                                    // q：离灭点多远（照片像素，往下为正）
  vec2 uv=vec2((q.x+uP.y)/uP.x,1.+q.y/uP.z);
  vec3 c=texture(uSk,uv).rgb;float up=max(-q.y,0.);
  float hz=exp(-up/(uP.z*.42)),g=uT.y;
  c=mix(c,c*vec3(1.05,.985,.98)+vec3(.030,.0,.0)*hz,g)*mix(vec3(.93,.965,1.03),vec3(1),g);      // 蓝紫 ↔ 霞光
  // 薄云：头顶一层平的云，按透视铺到天边，近处走得快
  float e=up+uP.z*.10;vec2 w=vec2(q.x,uV.w)/e;
  vec2 a=w*vec2(.30,.30)+vec2(uWi.x,uWi.x*.18);
  vec2 wb=(noise(w*1.7+uWi.x*3.).xy-.5)*.030;
  float d1=texture(uCl,a+wb).r,d2=texture(uCl,a*mat2(.55,-.18,.18,.55)+vec2(-uWi.x*.35,.37)+wb).r;
  float d=smoothstep(.04,.95,d1*(.45+1.1*d2)+d2*.22)*smoothstep(0.,uP.z*.10,up+uP.z*.02);
  float low=exp(-up/(uP.z*.30)),sd=exp(-pow((q.x-uP.x*.10)/(uP.x*.42),2.));                       // 霞光从右边山后照上来：低处、靠右的云底最红
  vec3 lit=mix(mix(c*1.12+.05,vec3(.70,.68,.84),.60),vec3(1.,.71,.68),clamp(low*(.35+.65*sd)*(.55+.6*g)+.10*g,0.,1.));
  c=mix(c,lit,d*mix(.62,.80,low));
  return c;
}
float mistN(vec2 q){float t=uT.x;return fbm(q*vec2(.0036,.0105)*1530./uP.x*vec2(1.,1.)+vec2(-t*.016,t*.004))*.62+fbm(q*vec2(.0075,.020)*1530./uP.x+vec2(-t*.034,-t*.006)+5.)*.38;}

vec3 rip(vec2 w,vec2 gx,vec2 gy){return textureGrad(uRp,w,gx,gy).xyz;}
vec2 flow(vec2 f){                                                          // 流向图：RG 是高低字节，自己做双线性
  vec2 g=vec2((f.x+uP.y+300.)/(uP.x+300.)*135.,(log(max(f.y,1.))-uPs.z)/uPs.w*175.);g=clamp(g,vec2(0),vec2(134.99,174.99));ivec2 i=ivec2(g);vec2 t=g-vec2(i);vec2 r=vec2(0);
  for(int k=0;k<4;k++){ivec2 d=ivec2(k&1,k>>1);vec2 a=texelFetch(uFl,i+d,0).rg,b=texelFetch(uFl,i+d+ivec2(136,0),0).rg;float m=(d.x==1?t.x:1.-t.x)*(d.y==1?t.y:1.-t.y);r+=m*vec2(dot(a,vec2(65280.,255.))/65535.*32.,dot(b,vec2(65280.,255.))/65535.*4.-2.);}
  return r;
}
// 溪水。f：照片里的点（离灭点）；q：屏上的点（照片像素，离灭点）
vec3 creek(vec2 f,vec2 q,vec2 uv,vec3 ph){
  vec2 w=flow(f),wx=flow(f+vec2(2.,0.))-w,wy=flow(f+vec2(0.,2.))-w;wx*=.5;wy*=.5;
  float px=1./(uV.z*uR.z),mg=f.y/max(q.y,1.);vec2 gx=wx*px*mg,gy=wy*px*mg*mg;                       // 每个屏幕点在水面上跨多大
  vec2 m=vec2(w.x-uWi.y,w.y);float near=smoothstep(200.,900.,q.y);
  vec2 bend=(noise(vec2(w.x*2.2-uWi.y*.9,w.y*5.)).xy-.5)*.10;                                        // 水里大大小小的缓涡，让波纹别排队走
  vec3 a=rip((m+bend)*vec2(.62,.95),gx*vec2(.62,.95),gy*vec2(.62,.95));
  vec3 b=rip((vec2(w.x-uWi.y*1.32,w.y)-bend)*vec2(1.5,2.3)+.37,gx*vec2(1.5,2.3),gy*vec2(1.5,2.3));
  vec3 c=rip((vec2(w.x-uWi.y*.62,w.y)+bend*1.5)*vec2(.27,.33)+.71,gx*vec2(.27,.33),gy*vec2(.27,.33));
  float rough=.55+.9*noise(vec2(w.x*1.1-uWi.y*.35,w.y*3.5)).z;
  vec3 h=rip((vec2(w.x-uWi.y*1.12,w.y)+bend*.6)*vec2(3.7,5.9)+.13,gx*vec2(3.7,5.9),gy*vec2(3.7,5.9));
  vec2 s=a.xy*.055+b.xy*.070*rough+h.xy*.075*rough*rough+c.xy*.040;                  // 沿河、横河两个方向的坡度
  // 换到屏幕方向，再到地面方向
  vec2 sg=vec2(dot(s,wx),dot(s,wy));float gX=sg.x*f.y,gZ=-sg.y*f.y*f.y/uV.w;
  vec3 v=normalize(vec3(q.x/uV.w,-q.y/uV.w,1.)),n=normalize(vec3(-gX,1.,-gZ)*1.);
  vec3 rf=reflect(v,n);rf.y=abs(rf.y)+.01;rf.z=max(rf.z,.2);
  vec2 e=vec2(rf.x,-rf.y)/rf.z*uV.w,D=clamp(vec2(e.x-q.x,-e.y-q.y)*.42,-90.,90.);e.y+=uEn.z;
  vec2 euv=vec2((e.x+uEn.x*.5)/uEn.x,1.-(e.y+uP.z)/uEn.y);
  vec3 env=textureLod(uEnv,clamp(euv,.005,.995),mix(.3,1.0,near)).rgb;
  float ct=clamp(-dot(v,n),0.,1.),fr=.17+.90*pow(1.-ct,1.8);
  vec3 body=mix(vec3(.105,.120,.170),vec3(.040,.055,.092),near);
  vec3 col=mix(body,env*vec3(.84,.88,.96),fr);
  // 照片里的水本来就映着霞光和两岸的树影：取它虚化后的颜色，跟着波纹晃；晃到岸上去的就近收回来
  vec4 s1=textureLod(uPl,uv+D/vec2(uP.x,uPs.y),1.6+uHvP),s2=textureLod(uPl,uv+D*.35/vec2(uP.x,uPs.y),2.2+uHvP);
  vec3 still=mix(ph,s2.rgb,smoothstep(.5,.1,s2.a));still=mix(still,s1.rgb,smoothstep(.45,.05,s1.a));
  still*=mix(vec3(.92,.95,1.03),vec3(1.08,1.02,1.01),uT.y);
  col=mix(still*1.06,col,.36);
  // 顺流拉长的水纹：看得出水在往前走
  float l1=noise(vec2((w.x-uWi.y*1.05)*1.6,w.y*19.)+bend*30.).x,l2=noise(vec2((w.x-uWi.y*1.25)*3.4,w.y*34.)+bend*40.+9.).y;
  float ln=smoothstep(.60,.95,l1)*.6+smoothstep(.62,.95,l2)*.5;
  col+=env*ln*.20*(.4+rough*.6);
  col+=vec3(.75,.80,.95)*pow(max(b.z*.5+a.z*.35,0.),4.)*.05*rough;
  return col;
}
void main(){
  vec2 p=at(gl_FragCoord),q=(p-uV.xy)/uV.z,f=q;float ground=0.;
  if(q.y>uP.w){f.y=1./(1./q.y+uGr.w);f.x=q.x*f.y/q.y;float j=1./(1./uP.w+uGr.w);f+=vec2(0,uP.w-j)*exp(-(q.y-uP.w)/uP.w*1.5);ground=1.;}   // 地面：照透视往前走
  vec3 c;float t=uT.x;
  vec2 uv=vec2((f.x+uP.y)/uP.x,(f.y+uP.z-uPs.x)/uPs.y);
  vec4 l=uv.y>0.?texture(uPl,uv):vec4(0);
  if(ground<.5){
    float cov=smoothstep(0.,.5,l.a),wood=smoothstep(.55,.95,l.a);
    c=cov<1.?sky(q,p):vec3(0);
    if(cov>0.){
      vec3 m=l.rgb;float k=smoothstep(.98,1.25,m.r/max(m.b,.01))*(1.-wood),g=uT.y;                    // 山上照着霞光的一面跟着天色明暗
      m*=mix(vec3(1),mix(vec3(.80,.80,.90),vec3(1.20,1.02,.98),g),k);
      m*=1.+(noise(q*vec2(.004,.007)+vec2(-t*.03,t*.008)).x-.5)*.16*(1.-wood);                         // 云影扫过山
      c=mix(c,m,cov);
    }
    // 林间的雾：远山和远林之间最厚，慢慢流
    float y=-q.y,n=mistN(q);
    float band=exp(-pow((y-uP.w*.55)/(uP.w*.85),2.));
    c=mix(c,mix(vec3(.52,.55,.72),vec3(.66,.60,.74),uT.y*.7),clamp(band*(n-.30)*1.35,0.,.62)*smoothstep(-uP.w*1.0,uP.w*.1,y+uP.w*.4));
  }else{
    vec3 ph=l.rgb;c=ph;
    float wt=1.-l.a;
    float nz=noise(vec2(f.x/f.y*uV.w*.10,uV.w/f.y*30.)).x-.5;c*=1.+nz*.02;                                // 雪面细小的起伏
    if(wt>.01&&uEn.w<.5)c=mix(c,creek(f,q,uv,ph),smoothstep(.02,.9,wt));
    // 贴着地面跑的雪粉
    vec2 gd=vec2(f.x,uV.w)/f.y;float dr=fbm(vec2(gd.x*1.6-t*.55-uT.w*2.,gd.y*5.+gd.x*.8+t*.05));
    c=mix(c,vec3(.80,.85,.97),smoothstep(.52,.86,dr)*(.05+.55*uT.w)*(1.-smoothstep(.1,.9,wt)*.7));
    float n=mistN(q),far=exp(-(q.y-uP.w)/(uP.w*.8));c=mix(c,vec3(.58,.58,.74),clamp(far*(n-.32)*.9,0.,.5));
  }
  c=grade(c,p);
  if(uEn.w<.5)c=hush(c,p);
  o=vec4(uEn.w<.5?dither(clamp(c,0.,1.),gl_FragCoord.xy,fract(uT.x)):c,1.);
}`);
  // —— 雪松贴片：整棵轻轻晃，枝梢各晃各的，落雪的枝头弹一下 ——
  var tree = G.program(VIEW + X.noise + `
in vec2 q;out vec4 o;
uniform sampler2D uI;uniform vec4 uBox,uTr,uKick;uniform vec2 uCa;   // uBox：贴片在照片里的位置；uTr：树脚、摇动幅度、种子、雾
void main(){
  vec2 p=at(gl_FragCoord),uv=q;float t=uT.x,h=clamp(1.-uv.y,0.,1.);vec2 ph=uBox.xy+uv*uBox.zw;
  float sw=noise(vec2(ph.x*.004+uTr.z,t*.16)).x-.5+.6*(noise(vec2(ph.x*.006+uTr.z*3.,t*.37)).y-.5);
  vec2 d=vec2(sw*h*h*7.,0.);
  vec2 br=noise(ph*.011+vec2(t*.20,t*.13)+uTr.z).xy-.5+.6*(noise(ph*.026+vec2(-t*.34,t*.41)).zw-.5);d+=br*vec2(1.5,3.2)*smoothstep(.02,.3,h);
  d*=uTr.y*(1.+2.2*uT.w);
  vec2 k=(ph-uKick.xy)/vec2(60.,46.);d.y+=uKick.z*exp(-dot(k,k));
  uv+=d/uBox.zw;
  vec4 c=texture(uI,uv);vec2 e=step(vec2(0),uv)*step(uv,vec2(1));if(uBox.x<1.||uBox.x+uBox.z>uP.x-1.)e.x=1.;c.a*=e.x*e.y;if(c.a<.004)discard;
  vec3 m=c.rgb;m*=1.+(uT.y-.5)*.07;
  float lo=smoothstep(.35,.0,h),n=noise(ph*vec2(.004,.009)+vec2(-t*.03,0.)).x;m=mix(m,vec3(.50,.54,.70),lo*n*uTr.w);
  m=grade(m,p);if(uCa.x>.5)m=hush(m,p);
  o=vec4(clamp(m,0.,1.),1.)*c.a;
}`, `
out vec2 q;uniform vec3 uR;uniform vec4 uV,uP,uBox;uniform vec2 uCa;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);q=c;vec2 p=uV.xy+(uBox.xy+c*uBox.zw-uP.yz)*uV.z*uCa.y;gl_Position=vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0,1);}`);

  // —— 雪：真正散在镜头前的一块空间里，近的大而虚、远的小而实；镜头往前走时从两边掠过 ——
  var FL = G.phone ? 480 : 1300, flakes = gl.createVertexArray(), fb = gl.createBuffer();
  var snow = G.program(X.noise + `
in vec2 q;in vec4 k;out vec4 o;
void main(){float r=length(q+(noise(q*1.6+k.z*50.).xy-.5)*mix(.55,.5,k.y));float a=mix(smoothstep(1.,.05,r),smoothstep(1.05,.0,r)*smoothstep(1.2,.3,r),k.y);if(a<.003)discard;
  o=vec4(mix(vec3(.90,.93,1.),vec3(.74,.79,.96),k.y)*k.w,1.)*a*k.x;}`, `
layout(location=0) in vec4 a;out vec2 q;out vec4 k;uniform vec3 uR;uniform vec4 uSn,uW;uniform vec4 uTx[2],uHd[2];   // uHd：第二屏两个小标题的位置；uSn：时间，疏密，走了多远，整体上移（像素）；uW：风吹了多远 x y，焦距（CSS 像素），入夜
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=c;float t=uSn.x,s=fract(a.w*77.7);
  float z=.42+5.6*fract(a.z*a.z*.35+a.z*.65-uSn.z);
  float hw=uR.x/uW.z*.5*z+.3,hh=uR.y/uW.z*.5*z+.3;                             // 这一层深度上，画面有多宽多高
  float vf=.17+.12*s;vec2 w=vec2(a.x*9.+uW.x*(.75+.5*s)+.09*sin(t*(.5+s)+a.w*40.)+.05*sin(t*(1.1+s*1.3)+a.w*90.),a.y*9.+t*vf+.03*sin(t*.9+a.w*60.)+uW.y);
  w=fract(w/(2.*vec2(hw,hh)))*2.*vec2(hw,hh)-vec2(hw,hh);
  vec2 p=vec2(uR.x*.5,uR.y*.5)+w/z*uW.z;p.y=mod(p.y-uSn.w*.9/z+60.,uR.y+120.)-60.;
  float blur=smoothstep(1.35,.55,z),r=(.0030+.0062*s*s*s)*uW.z/z*mix(1.,1.5,blur)*(z<.9&&s<.5?.0:1.);
  float vis=smoothstep(uSn.y+.12,uSn.y-.12,fract(a.w*13.3))*smoothstep(.42,.60,z)*smoothstep(6.,4.6,z);
  float m=0.;for(int i=0;i<2;i++){vec2 d=max(abs(p-uTx[i].xy)-uTx[i].zw,0.);m=max(m,smoothstep(1.,0.,length(d)/(30.+r)));}   // 飘过字背后的淡掉
  float h=0.;for(int i=0;i<2;i++){vec2 d=max(abs(p-uHd[i].xy)-uHd[i].zw,0.);h=max(h,smoothstep(1.,0.,length(d)/(30.+r)));}   // 小标题字小，一片雪花就能盖亮一截，淡得更多
  k=vec4(mix(.92,.46,blur)*vis*mix(.75,1.,s)*(1.-m*mix(.55,.92,blur))*(1.-h*.85),blur,a.w,mix(1.,.62,uW.w));
  r=max(r,.75);p+=c*r;gl_Position=k.x<.004?vec4(2,2,2,1):vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0,1);
}`);
  var hd = new Float32Array(8), span = document.createRange();
  function heads() {  // 小标题跟着页面滚，每帧量；没有第二屏时放到画面外
    var e = document.querySelectorAll('.more .rule'), i, b;
    for (i = 0; i < 2; i++) { if (e[i]) span.selectNodeContents(e[i]); b = e[i] && span.getBoundingClientRect(); hd.set(b && b.width ? [b.x + b.width / 2, b.y + b.height / 2, b.width / 2, b.height / 2] : [-1e4, -1e4, 0, 0], i * 4); }
    return hd;
  }
  (function () {
    var d = new Float32Array(FL * 4), s = 12345; for (var i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 2147483647; }
    gl.bindVertexArray(flakes); gl.bindBuffer(gl.ARRAY_BUFFER, fb); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 1); gl.bindVertexArray(null);
  })();

  // —— 开场的雪幕：满屏吹起的雪粉，从溪面中间向两边散开。第一帧和幕布同色，接得上 ——
  var veil = opt.intro && G.program(VIEW + X.noise + `
out vec4 o;uniform vec2 uE;   // 散到哪了 0～1，时间
void main(){vec2 p=at(gl_FragCoord),q=(p-uR.xy*vec2(.5,.56))/uR.y;float t=uE.y;
  vec2 w=q*vec2(1.5,3.1)+vec2(-t*.85,t*.10+q.x*.35);w+=(noise(w*1.4+t*.3).xy-.5)*.7;
  float n=fbm(w*1.35)*.62+fbm(w*vec2(3.1,4.4)+vec2(-t*1.3,0.))*.38;
  float a=smoothstep(-.20,.24,n*.95+length(q*vec2(.85,.62))*.55-uE.x*1.72+.18);
  a=mix(1.,a,smoothstep(0.,.08,uE.x))*smoothstep(1.,.82,uE.x);
  vec3 c=mix(vec3(.663,.714,.839),vec3(.60,.66,.82)+(n-.5)*.42,smoothstep(0.,.18,uE.x));
  o=vec4(dither(c,gl_FragCoord.xy,fract(t)),1.)*a;}`);

  // —— 枝上滑落的雪团和扬起的雪粉：一批小方片 ——
  var MAX = 260, buf = new Float32Array(MAX * 8), vbo = gl.createBuffer(), vao = gl.createVertexArray(), n = 0;
  var dust = G.program(X.noise + `
in vec4 k;in vec2 q;out vec4 o;uniform vec4 uD;   // k：种类，不透明度，种子，转角
void main(){float r=length(q),a;vec3 c=vec3(.80,.86,.98);
  if(k.x<.5){float e=r+(noise(q*2.6+k.z*31.).x-.5)*.75;a=smoothstep(.95,.35,e);c*=.86+.22*smoothstep(.5,-.6,q.y);}          // 雪团、雪粒：边上不圆
  else{float n=noise(q*1.6+k.z*17.).x*.6+noise(q*3.7+k.z*9.).y*.4;a=smoothstep(1.,.1,r)*smoothstep(.22,.78,n+.18*(1.-r));}   // 雪粉：一团散开的雾
  o=vec4(c*uD.x,1.)*a*k.y;}`, `
layout(location=0) in vec4 a;layout(location=1) in vec4 b;out vec4 k;out vec2 q;uniform vec3 uR;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=c;k=b;float s=sin(b.w),e=cos(b.w);vec2 p=a.xy+mat2(e,s,-s,e)*(c*a.zw);gl_Position=vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0,1);}`);
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
  [0, 1].forEach(function (i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null);

  // —— 水纹：几十道方向随机的小波叠成一张能无缝平铺的坡度图，只画一次 ——
  var RW = []; (function () { var s = 71, r = function () { return (s = (s * 16807) % 2147483647) / 2147483647; }; for (var i = 0; i < 48; i++) { var k = 3 * Math.pow(9, (i + r()) / 48), a = (r() + r() - 1) * 1.35, x = Math.round(Math.cos(a) * k), y = Math.round(Math.sin(a) * k); RW.push(x || 1, y, Math.pow(k, -1.25), r() * 6.2832); } })();
  var rippleP = G.program(`out vec4 o;uniform vec4 uA[48];void main(){vec2 u=gl_FragCoord.xy/512.;vec3 s=vec3(0);vec2 w=u;for(int i=0;i<48;i++){vec4 a=uA[i];float p=dot(a.xy,w)*6.2831853+a.w;s+=a.z*vec3(a.xy*6.2831853*cos(p),sin(p));}o=vec4(s*vec3(.060,.060,.42),1);}`);
  var ripple = G.target(512, 512, { mip: true, repeat: true, aniso: true }), rippled = false, env = null;

  // —— 取景 ——
  var L = {}, set = null, art = null;
  G.onresize = function () {
    var W = G.W, H = G.H, a = W / H, k = a < 1 ? 'p' : 'l', d = sizes[k]; L.key = k;
    if (k === 'p') { L.k = Math.max(W / d.w * 1.012, H / d.h * .94); L.y = H * (W < 761 ? .425 : .461 - Math.max(0, Math.min(1, (a - .5625) / .1875)) * .05); }
    else { L.k = Math.max(W / d.w * 1.012, H / d.h); L.y = H * .493; }
    if (opt.members) { L.y = H * .40; L.k = Math.max(L.k, (H - L.y) / (d.h - d.yH) * 1.01); }   // 成员目录：字在画面中间，雪山抬到标题上面，雪地和溪水铺到底
    L.d = d; L.f = d.F * L.k; L.u = Math.min(1.6, (k === 'p' ? W : W * .6) / 1440 * .7 + .42);
    if (art && load(k) !== set) load(k).ready.then(function () { set = load(L.key); });   // 转屏：另一套下好再换
  };

  var rnd = function (a, b) { return a + Math.random() * (b - a); }, grains = [], puffs = [], kick = [0, 0, 0, 0], kickT = 9, kickTree = -1, calmKick = [0, 0, 0, 0], nextDrop = 3.5;
  function push(x, y, w, h, kind, a, sd, rot) { if (n >= MAX || !(a > .004)) return; buf.set([x, y, w, h, kind, a, sd, rot], n++ * 8); }
  // 屏上的位置：照片点 (x,y) 在第 i 棵树上
  function spot(x, y, i) { var z = i < 0 ? 1 : 1 + (L.d.trees[i][5] - 1) * cam.z; return [cam.x + (x - L.d.cx) * L.k * cam.far * z, cam.y + (y - L.d.yH) * L.k * cam.far * z]; }
  function drop(d) {
    var s = L.k * 1.6, near = d[2] > 1 ? 1 : .62; kick = [d[0], d[1], 0, 0]; kickT = 0; kickTree = d[2];
    for (var i = 0; i < 26; i++) grains.push({ x: d[0] + rnd(-26, 26) * near, y: d[1] + rnd(-6, 10), vx: rnd(-10, 10), vy: rnd(0, 26), r: (Math.random() < .25 ? rnd(5, 9) : rnd(1.4, 4)) * near, t: -rnd(0, .5), i: d[2], s: Math.random(), f: d[1] + rnd(150, 420) * near });
    for (i = 0; i < 9; i++) puffs.push({ x: d[0] + rnd(-20, 20) * near, y: d[1] + rnd(0, 50), vx: rnd(4, 20), vy: rnd(24, 80) * near, r: rnd(18, 34) * near, g: rnd(20, 44) * near, t: -rnd(.05, .9), l: rnd(2.2, 4), i: d[2], s: Math.random(), a: rnd(.20, .36), q: rnd(0, 6) });
  }
  function particles(dt, wind) {
    var i, g, o, z; n = 0;
    nextDrop -= dt; if (nextDrop < 0 && G.v < .5) { nextDrop = rnd(6, 13); var ds = L.d.drop, d = ds[Math.floor(Math.random() * ds.length)], q = spot(d[0], d[1], d[2]); if (q[0] > 10 && q[0] < G.W - 10 && q[1] > 0) drop(d); else nextDrop = .2; }
    kickT += dt; kick[2] = kickT < 4 ? (kickT < .25 ? -6 * kickT / .25 : 9 * Math.exp(-(kickT - .25) * 1.5) * Math.sin((kickT - .25) * 7 - .7)) : 0;
    for (i = puffs.length - 1; i >= 0; i--) {
      g = puffs[i]; g.t += dt; if (g.t < 0) continue; if (g.t > g.l) { puffs.splice(i, 1); continue; }
      g.vy *= Math.exp(-dt * .9); g.vx += (wind * 60 - g.vx) * dt * .6; g.x += g.vx * dt; g.y += g.vy * dt; g.r += g.g * dt / (1 + g.t);
      o = spot(g.x, g.y, g.i); z = L.k * (g.w || 1); push(o[0], o[1], g.r * z, g.r * z * (g.e || .8), 1, g.a * Math.min(1, g.t * 4) * Math.pow(1 - g.t / g.l, 1.4), g.s, g.q + (g.e ? 0 : g.t * .15));
    }
    for (i = grains.length - 1; i >= 0; i--) {
      g = grains[i]; g.t += dt; if (g.t < 0) continue; g.vy += (g.r > 4 ? 300 : 190) * dt; g.vy *= Math.exp(-dt * (g.r > 4 ? .5 : 1.4)); g.x += (g.vx + wind * 12) * dt; g.y += g.vy * dt;
      if (g.y > g.f || g.t > 4) { if (g.r > 4) for (o = 0; o < 2; o++) puffs.push({ x: g.x, y: g.f, vx: rnd(-10, 22), vy: rnd(-8, 20), r: rnd(9, 16), g: rnd(16, 34), t: 0, l: rnd(1.2, 2.4), i: g.i, s: Math.random(), a: rnd(.16, .3), q: rnd(0, 6) }); grains.splice(i, 1); continue; }
      o = spot(g.x, g.y, g.i); push(o[0], o[1], g.r * L.k, g.r * L.k * (1 + Math.min(.8, g.vy * .0022)), 0, .95 * Math.min(1, g.t * 9), g.s, g.s * 6);
    }
  }

  // —— 每一帧 ——
  var born = -1, cam = { x: 0, y: 0, z: 0, far: 1 }, gust = 0, gustT = 0, wx = 0, T0 = 20, wind = 0, cl = .3, run = 0;
  function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function scene(com, big) {   // 天地一张，树从远到近
    var d = L.d;
    main.use(com); main.use({ uTx: G.text(), uNoise: G.noise, uPl: set.plate.tex, uHvP: Math.log2(set.plate.up), uSk: set.sky.tex, uFl: set.flow.tex, uCl: cloud.tex, uRp: ripple.tex[0], uEnv: big ? env.tex[0] : ripple.tex[0], uPs: [d.top, d.h - d.top, Math.log(d.flow[0]), Math.log(d.flow[1] / d.flow[0])], uEn: [d.w, L.eh, d.mist * .8, big ? 0 : 1], uWi: [cl, run] });
    G.fill();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); tree.use(com);
    d.trees.forEach(function (b, i) { tree.use({ uTx: G.text(), uNoise: G.noise, uI: set.trees[i].tex, uBox: b.slice(0, 4), uTr: [b[4], b[6], i < 2 ? 1.3 : i * 3.7, i < 2 ? .34 : .12], uKick: kickTree === i ? kick : calmKick, uCa: [big ? 1 : 0, big ? 1 + (b[5] - 1) * cam.z : 1] }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); });
    gl.disable(gl.BLEND);
  }
  G.frame = function () {
    if (!set || !set.ok) return;
    var W = G.W, H = G.H, t = G.t + T0, d = L.d, dt = G.dt;
    if (set !== sets[L.key]) return;
    if (!rippled) { rippled = true; ripple.bind(); rippleP.use({ uA: new Float32Array(RW) }); G.fill(); ripple.mips(); }
    if (!env || L.eh !== d.yH + 60) { if (env) env.free(); L.eh = d.yH + 60; L.ew = 192; env = G.target(L.ew, Math.round(L.ew * L.eh / d.w), { mip: true }); }
    // 入场：镜头从溪面抬起头，往回退到第一屏的位置
    var it = opt.intro ? (born < 0 ? 0 : G.t - born) : 99, off = it < 3.6 ? Math.pow(1 - ease(it / 3.6), 1.6) : 0;
    var v = Math.min(1, G.v + off * .62 * (1 - G.v)), s = ease(v) * .35 + v * .65;
    gustT += dt; gust = Math.exp(-Math.pow((gustT - 1.1) / .8, 2));
    var breeze = .55 + .45 * Math.sin(t * .13) * Math.sin(t * .071 + 1) + .2 * Math.sin(t * .37); wind = .10 + .10 * breeze + gust * .55; wx += wind * dt * .55; cl += dt * (L.key === 'p' ? .0036 : .0028) * (1 + .2 * breeze); run += dt * .16;
    var g = .5 + .5 * Math.sin(t * .055 + .4) * .85 + .07 * Math.sin(t * .21);
    cam.z = s; cam.far = 1 + .40 * s; cam.x = W * .5 + (d.cx - d.w / 2) * L.k - G.mx * 5; cam.y = L.y - s * H * (L.key === 'p' ? .57 : .62) - G.more * H * .10 - G.my * 4;
    var walk = (.50 * s + .25 * Math.min(1.5, G.more)) / (d.h - d.yH), night = ease(v * 1.05) , f = L.f * cam.far;
    var com = { uR: [W, H, G.K], uV: [cam.x, cam.y, L.k * cam.far, d.F], uP: [d.w, d.cx, d.yH, d.foot], uT: [t, g, night, gust], uGr: [G.text()[1] - G.text()[3] - H * .01, H * (L.key === 'p' ? .20 : .34), 0, walk] };
    env.bind(); scene({ uR: [d.w, L.eh, L.ew / d.w], uV: [d.cx, d.yH, 1, d.F], uP: com.uP, uT: com.uT, uGr: [1e5, 1, 0, 0] }, false); env.mips();
    G.screen(); scene(com, true);
    particles(dt, wind);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf, 0, n * 8); dust.use({ uR: com.uR, uNoise: G.noise, uD: [1 - .6 * night, 0, 0, 0] }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    gl.bindVertexArray(flakes); snow.use({ uR: com.uR, uNoise: G.noise, uTx: G.text(), uHd: heads(), uSn: [t, .34 + .20 * breeze + .35 * gust, s * .32 + G.more * .1, s * H * .5], uW: [wx, 0, Math.max(W, H) * .62, night] }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, FL);
    gl.bindVertexArray(null);
    if (veil && it < 2.9) { veil.use({ uR: com.uR, uNoise: G.noise, uE: [Math.pow(it / 2.9, .78), it] }); G.fill(); }
    gl.disable(gl.BLEND);
  };

  G.width(); set = art = load(L.key);
  return {
    ready: Promise.all([G.compiled(), set.ready]).then(function () { G.first(); }).catch(function (e) { console.error(e); G.stop(); box.classList.add('no-gl'); G.canvas.remove(); return e; }),
    start: function () { if (born < 0) born = G.t; G.start(); }, stop: G.stop, destroy: G.destroy, view: G,
    gust: function () {   // 换项目时一阵风：枝头扬起雪粉，贴着雪地卷过去
      gustT = 0; if (G.v > .6) return;
      L.d.drop.forEach(function (d) { for (var i = 0; i < 3; i++) puffs.push({ x: d[0] + rnd(-40, 40), y: d[1] + rnd(-50, 30), vx: rnd(20, 60), vy: rnd(-26, 6), r: rnd(16, 30), g: rnd(40, 80), t: -rnd(0, 1.1), l: rnd(1.8, 3.2), i: d[2], s: Math.random(), a: rnd(.20, .36), q: rnd(0, 6) }); });
      for (var i = 0; i < 12; i++) puffs.push({ x: rnd(-.1, .8) * L.d.w, y: L.d.yH + (L.d.h - L.d.yH) * rnd(.16, .5), vx: rnd(60, 120), vy: rnd(-14, 4), r: rnd(40, 80), g: rnd(60, 110), e: .34, t: -rnd(0, .9), l: rnd(1.8, 3), i: -1, s: Math.random(), a: rnd(.18, .32), q: rnd(-.1, .1) });
    }
  };
};
// 花饰页码：雪松。当前的大而亮，其余是小树苗（样式见 scene.css .b-snow-creek）
homeScenes['snow-creek'].bud = '<g><path class="tr" d="M0-10.5 3.9-4.7H2.1L5.9.9H3.4L8 7H1.1v3.5h-2.2V7H-8l4.6-6.1h-2.5l3.8-5.6h-1.8Z"/></g>';
homeScenes['snow-creek'].fleuron = homeScenes['snow-creek'].bud;
