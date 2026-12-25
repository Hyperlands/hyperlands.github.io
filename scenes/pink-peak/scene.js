// 场景「粉云雪峰」（冬季清晨）：天空和粉云 / 雪峰与岸林 / 山腰的雾 / 静水 / 近岸的雪和石头 / 细雪
// 地平线以上先画进一张小图，湖面从它取倒影，所以云、霞光、雾和入场的晨光在水里同步；往下滚是镜头越过近岸、低头看湖面
homeScenes['pink-peak'].mount = function (box, opt) {
  'use strict';
  box.classList.add('s-peak');
  var G = SceneGL.create(box);
  if (!G) { box.classList.add('no-gl'); return { ready: Promise.resolve(), start: function () {}, stop: function () {}, destroy: function () {} }; }  // 静态图见 scene.css
  var gl = G.gl, X = SceneGL.glsl, tall = null, sizes = {
    // 都按底图的像素记：宽，地平线 y，山顶 y；land、shore：岸林和近岸在底图里的 左、上、宽、高；sky：天空图的宽高比、图底 y；span：云一程多少秒
    p: { w: 1530, hz: 1544, top: 983, land: [0, 920, 1530, 656], shore: [0, 2380, 1240, 340], bottom: 2720, sky: [1, 1530], span: 18, mist: [.555, .125, .10, .45] },
    l: { w: 2720, hz: 876, top: 561, land: [0, 420, 2720, 540], shore: [600, 1090, 2120, 440], bottom: 1530, sky: [2720 / 1164, 1164], span: 15, mist: [.54, .13, .62, .36] }
  };
  var url = {
    p: ['scenes/pink-peak/sky-p-a.webp', 'scenes/pink-peak/sky-p-b.webp', 'scenes/pink-peak/sky-p-c.webp', 'scenes/pink-peak/sky-p-s.png', 'scenes/pink-peak/land-p.webp', 'scenes/pink-peak/shore-p.webp', 'scenes/pink-peak/near-p.webp'],
    l: ['scenes/pink-peak/sky-l-a.webp', 'scenes/pink-peak/sky-l-b.webp', 'scenes/pink-peak/sky-l-c.webp', 'scenes/pink-peak/sky-l-s.png', 'scenes/pink-peak/land-l.webp', 'scenes/pink-peak/shore-l.webp', 'scenes/pink-peak/near-l.webp']
  }, hd = {
    p: { sky: ['scenes/pink-peak/sky-p-a-4k.avif', 'scenes/pink-peak/sky-p-b-4k.avif', 'scenes/pink-peak/sky-p-c-4k.avif'], land: 'scenes/pink-peak/land-p-4k.avif', shore: 'scenes/pink-peak/shore-p-4k.avif' },
    l: { sky: ['scenes/pink-peak/sky-l-a-4k.avif', 'scenes/pink-peak/sky-l-b-4k.avif', 'scenes/pink-peak/sky-l-c-4k.avif'], land: 'scenes/pink-peak/land-l-4k.avif', shore: 'scenes/pink-peak/shore-l-4k.avif' }
  }, sets = {}, mist = G.image('scenes/pink-peak/mist.webp', { mip: true, repeat: true });
  function load(k) {
    if (sets[k]) return sets[k];
    var u = url[k], h = hd[k], s = sets[k] = { sky: [G.image(u[0], { mip: true, hd: h.sky[0] })], blue: G.image(u[3]), land: G.image(u[4], { mip: true, alpha: true, aniso: true, hd: h.land }), shore: G.image(u[5], { mip: true, alpha: true, hd: h.shore }), near: G.image(u[6]) };
    s.ready = Promise.all([s.sky[0], s.blue, s.land, s.shore, s.near, mist].map(function (x) { return x.ready; }));   // 第一张天空就能画第一屏，另两张随后到
    s.ready.then(function () { s.sky[1] = G.image(u[1], { mip: true, hd: h.sky[1] }); s.sky[1].ready.then(function () { s.sky[2] = G.image(u[2], { mip: true, hd: h.sky[2] }); }); });
    return s;
  }

  var HEAD = `
uniform vec3 uR;         // 宽、高（CSS 像素），每个 CSS 像素几个点
uniform vec4 uSt;        // 时间，滚动进度，晨光亮开了多少 0～1，已滚过几屏
`;
  // 软云里按 5.6 级取云厚薄的两次取样，换成大图后 mip 要多退 log2(up) 层（照 rain-hills 的 uHv）
  var drift = X.drift.replace('uniform vec4 uSky;', 'uniform vec4 uSky;uniform float uSkyHvA,uSkyHvB;').replace('textureLod(uSkyA,ua,5.6)', 'textureLod(uSkyA,ua,5.6+uSkyHvA)').replace('textureLod(uSkyB,ub,5.6)', 'textureLod(uSkyB,ub,5.6+uSkyHvB)');
  // —— 地平线以上：天空、雪峰、雾 ——
  var WORLD = HEAD + X.noise + drift + `
uniform sampler2D uLand,uMist,uNear;   // uNear：近处的山林，雾从它后面过
uniform vec4 uLandR;     // 岸林和雪峰：左、上、宽、高（CSS 像素）
uniform vec4 uPk;        // 雾从屏宽几分之几起变薄，山顶 y，地平线 y，霞光被云影遮掉多少
uniform vec2 uAir;       // 天顶往下变深的程度（手机和平板的顶栏压在云上，靠它读得清），没滚动时地平线以上有多高
uniform float uMelt;     // 竖屏第三张云换回第一张时，中间夹着的一团灰云化掉多少
uniform vec4 uMs;        // 雾：中心离地平线多高、半高（都按山高），左边比中间高多少，浓淡
vec3 night(vec3 c){float l=dot(c,vec3(.3,.59,.11));return vec3(.055,.085,.17)+l*vec3(.29,.36,.50);}          // 日出前的蓝
vec3 world(vec2 p){
  float hill=uPk.z-uPk.y,h=(uPk.z-p.y)/hill,x=p.x/uR.x,T=uSt.x,D=uSt.z;                                     // h：按山高算的高度，地平线 0、山顶 1
  vec3 c=drift(p);
  if(uMelt>0.){                                                                                            // 借正上方的霞云盖过来，软边，跟着一起动
    float m=uMelt*smoothstep(1.,.3,length((vec2((p.x-uSky.x)/uSky.y,1.-(uSky.w-p.y)/uSky.z)-vec2(.385,.442))/vec2(.17,.078)));
    if(m>0.)c=mix(c,drift(p-vec2(0.,uSky.z*.085)),m);
  }
  c=mix(c,vec3(.19,.27,.49),uAir.x*D*smoothstep(.40,1.,(uPk.z-p.y)/uAir.y));                                // 清晨的天顶，整条往上深下去
  if(D<1.)c=mix(night(c),c,smoothstep(0.,1.,D*1.95-.14-x*.42-clamp(h*.14,0.,.38)));                         // 天从左边先亮
  vec2 u=(p-uLandR.xy)/uLandR.zw;vec4 l=texture(uLand,clamp(u,0.,1.));l.a*=step(0.,u.y)*step(u.y,1.);
  if(l.a>.002){
    // 雪坡上的霞光：云影慢慢移过，亮一阵淡一阵；淡的时候雪回到清晨的冷蓝
    float warm=clamp((l.r-l.b)*3.2+.12,0.,1.)*smoothstep(.36,.60,h),sh=noise(vec2(x*2.2-T*.045,h*1.1+T*.018)).x*.65+noise(vec2(x*5.+T*.03,h*2.3-T*.02)).y*.35;
    float lum=dot(l.rgb,vec3(.3,.59,.11));vec3 cool=lum*vec3(.86,.95,1.20);
    l.rgb=mix(l.rgb,cool,warm*uPk.w*smoothstep(.35,.75,sh));l.rgb*=1.+warm*.10*(smoothstep(.55,.2,sh)-.3);
    if(D<1.)l.rgb=mix(night(l.rgb)*vec3(.9,.95,1.05),l.rgb*(1.+.25*warm*(1.-D)),smoothstep(0.,.42,D*1.75-.22-(1.-clamp(h,0.,1.))*.95));   // 晨光从山顶往下亮开
    c=mix(c,l.rgb,l.a);
  }
  // 山腰的雾：同一条真雾的贴图叠两层，快慢、大小不同，永远不重样；左边浓右边淡，贴着山腰
  float my=uMs.x+max(.5-x,(.5-x)*.15)*uMs.z+(noise(vec2(x*1.6-T*.02,T*.03)).x-.5)*.07+(1.-D)*.22,mh=uMs.y*(1.+(1.-D)*1.5),vv=.5-(h-my)/(mh*2.6);
  if(vv>-.02&&vv<1.02&&uMs.w>0.){
    float s=hill*mh*2.6*4.57;                                                                               // 贴图宽高比 4.57
    float a=texture(uMist,vec2((p.x-T*uR.x*.020)/s,vv)).r,b=texture(uMist,vec2((p.x-T*uR.x*.0115)/(s*1.63)+.37,vv*.86+.04)).r;
    float k=noise(vec2(x*2.4-T*.035,T*.045)).y,env=mix(1.,.10,smoothstep(uPk.x,uPk.x+.45,x+(k-.5)*.35))*(.75+.6*k);
    float f=1.-exp(-max(a*1.0+b*.85-.10,0.)*env*uMs.w*(1.+(1.-D)*.8)*2.7);
    vec3 mc=mix(vec3(.565,.565,.665),vec3(.90,.76,.75),smoothstep(-.2,1.3,(h-my)/mh)*(.80-.40*x));            // 上沿挨着霞光，下面是冷灰
    mc=mix(night(mc)*1.25,mc,smoothstep(0.,1.,D*1.6-.45));
    c=mix(c,mc,min(f*.92,.94)*(1.-.94*texture(uNear,clamp(u,0.,1.)).r*l.a));
  }
  return c;
}
`;
  var mirP = G.program(WORLD + `
uniform vec4 uMirR;out vec4 o;uniform vec2 uMz;
void main(){vec2 u=gl_FragCoord.xy/uMz;o=vec4(world(vec2(uMirR.x+u.x*uMirR.y,uMirR.w-u.y*uMirR.z)),1);}`);
  // —— 整幅 ——
  var main = G.program(WORLD + X.lake + X.calm + `
out vec4 o;
uniform sampler2D uShore;uniform float uShv;   // uShv：换成大图后 mip 要多退几层
uniform float uWv;      // 水纹看得见的程度
uniform vec4 uShR;       // 近岸：左、上、宽、高（CSS 像素，没滚动时）
uniform vec4 uHz;        // 没滚动时的地平线 y，压暗的椭圆中心 x、y（屏宽、屏高），椭圆的浓度
uniform vec4 uVe;        // 椭圆半宽、半高（屏宽、屏高），右上角压暗的宽、高
uniform float uGr;       // 横屏：从左往右的渐暗有多深，0 是不用
uniform float uWarm;     // 竖屏：水里粉云的暖色留多少
const vec3 DIM=vec3(.078,.125,.259),CORNER=vec3(.157,.212,.408),DEEP=vec3(.055,.080,.140);
// 横屏：水面从左往右横贯整幅慢慢亮起来，跟着第一屏的字一起滚走，看不出哪一块是为字压的
vec3 grade(vec3 c,vec2 p,float hz){
  float a=(1.-smoothstep(-.10,1.,p.x/uR.x))*smoothstep(0.,.16,(p.y-hz)/uR.y)*(1.-smoothstep(.95,1.5,p.y/uR.y+uSt.w));
  return c*mix(vec3(1),vec3(.73,.74,.78),a*uGr*(1.-.55*smoothstep(.0,.12,c.r-c.g)));      // 粉云的倒影少压一点
}
vec3 hush(vec3 c,vec2 p,float hz){                                                  // 兜底：字背后只压超过上限的亮处，本来就暗的水不变
  float m=0.;for(int i=0;i<2;i++){vec2 d=max(abs(p-uTx[i].xy)-uTx[i].zw,0.);m=max(m,1.-smoothstep(0.,1.,length(d/vec2(1.6,1.))/(uR.y*.17)));}
  m*=smoothstep(hz,hz+uR.y*.06,p.y);                                       // 山和天空不压
  float l=dot(c*c,vec3(.2126,.7152,.0722))+1e-4,k=l*pow(1.+pow(l/.166,4.),-.25);return c*mix(1.,sqrt(k/l),m);
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,-gl_FragCoord.y)/uR.z+vec2(0,uR.y);float hz=uMirR.w,D=uSt.z,T=uSt.x;vec3 c,warm=vec3(0);
  vec2 u=(p-uLandR.xy)/uLandR.zw;float bank=p.y>=hz&&u.y<1.?texture(uLand,clamp(u,0.,1.)).a:0.;
  if(p.y<hz)c=world(p);
  else{
    float dy=max(p.y-hz,.3),z=uLk.y/dy;
    // 近岸贴在水面上：镜头往前走，它就从脚下退出去
    float dy0=uLk.y/(z+uLk.z),k=dy0/dy;vec2 s0=vec2(uLk.x+(p.x-uLk.x)*k,uHz.x+dy0),su=(s0-uShR.xy)/uShR.zw;vec4 sh=vec4(0);vec2 d=vec2(0);float wet=0.;
    if(su.y>0.&&su.x>-.2&&su.x<1.2){
      vec2 dx=vec2(k/uR.z/uShR.z,0.),ddy=vec2(0.,k*k/uR.z/uShR.w);vec2 cu=clamp(su,vec2(.001),vec2(.999));
      float in_=step(0.,su.y)*step(su.x,1.)*step(0.,su.x);sh=textureGrad(uShore,cu,dx,ddy)*vec4(1,1,1,in_);
      float near=textureLod(uShore,cu,5.2+uShv).a*smoothstep(0.,.08,su.y)*smoothstep(1.15,.98,su.x);                                  // 离岸多近
      d=vec2(.4,1.)*sin(near*30.-T*1.5+noise(vec2(p.x*.02,T*.2)).x*5.)*.0042*smoothstep(.03,.14,near)*smoothstep(.8,.25,near)*smoothstep(.35,.65,noise(vec2(p.x*.013,p.y*.03-T*.1)).z);   // 石头边的细水纹
      wet=textureLod(uShore,clamp(su-vec2(0.,.035),0.,1.),3.+uShv).a*in_;                                                              // 挨着石头的水暗一点
    }
    vec2 wv;c=lake(p,d,wv);
    warm=vec3(.105,.040,.022)*smoothstep(.05,.30,c.r-c.g)*uWarm;      // 粉云倒影的暖色先记下，压暗以后再还回去；添得很轻，字照样读得清
    float el=dy/uLk.y,fr=mix(.96,.52,smoothstep(.10,.80,el));                              // 越往脚下看，倒影越淡、水色越深
    float l=dot(c,vec3(.3,.59,.11));c=mix(c,l*vec3(.88,.97,1.16),.30);c*=mix(vec3(.90,.89,.88),vec3(.60,.59,.60),smoothstep(.10,.60,el));
    c=mix(DEEP*mix(.45,1.,D),c,fr);c*=1.+clamp(wv.y*uWv*(1.+1.2*smoothstep(.75,1.4,el)),-.30,.45)*(1.-smoothstep(.1,.8,el)*.35);   // 水纹迎光的一面微微亮
    {float x=dot(c,vec3(.3,.59,.11));c*=1.-step(.01,uWarm)*.65*max(x-.28,0.)/max(x,.01);}           // 商标两侧天光的倒影收一点，别抢眼
    float bd=exp(-dy/(uR.y*.011))*(.75+.5*noise(vec2(p.x/uR.x*5.+T*.03,dy/uR.y*160.)).z);       // 远岸脚下风吹皱的一线，映着天光，右边亮
    c=mix(c,mix(vec3(.10,.13,.22),vec3(.62,.60,.65),D),bd*(.10+.55*smoothstep(.30,.95,p.x/uR.x)));
    c*=1.-.42*wet;
    if(D<1.)sh.rgb=mix(night(sh.rgb)*.9,sh.rgb,smoothstep(.45,1.,D));
    warm*=1.-sh.a;c=mix(c,sh.rgb,sh.a*smoothstep(uSt.y*1.6,uSt.y*1.6+.0001,1.));
    if(uGr>0.)c=grade(c,p,hz);
    if(bank>0.){vec4 l2=texture(uLand,clamp(u,0.,1.));if(D<1.)l2.rgb=mix(night(l2.rgb),l2.rgb,smoothstep(.55,1.,D));c=mix(c,l2.rgb,l2.a);}
  }
  // 压暗：跟着页面走，字在哪儿就暗到哪儿；往下滚整片水沉下来
  float py=p.y+uSt.w*uR.y,e=length((vec2(p.x,py)/uR.xy-uHz.yz)/uVe.xy),a=uHz.w*(e<.45?mix(1.,.62,e/.45):max(0.,.62*(1.-(e-.45)/.55)));
  c=mix(c,DIM,a);c=mix(c,DIM,min(.42*max(py/uR.y-.58,0.)/.42,.42)+.02*smoothstep(1.,1.5,py/uR.y));
  c+=warm*(1.-.5*uSt.y);
  float cr=length(vec2(uR.x-p.x,py)/uR.xy/uVe.zw);c=mix(c,CORNER,.62*(cr<.28?mix(1.,.8,cr/.28):cr<.58?mix(.8,.45,(cr-.28)/.30):cr<.82?mix(.45,.14,(cr-.58)/.24):max(0.,.14*(1.-(cr-.82)/.18))));
  if(uGr>0.){float l=dot(c*c,vec3(.2126,.7152,.0722))+1e-4;c*=mix(1.,pow(1.+pow(l/.200,4.),-.125),smoothstep(.95,.45,cr)*smoothstep(1900.,1400.,uR.x));}   // 小一些的横屏：顶栏背后的亮云再收住
  c=uGr>0.?hush(clamp(c,0.,1.),p,hz):calm(clamp(c,0.,1.),p);
  o=vec4(dither(c,gl_FragCoord.xy,fract(T)),1.);
}`);
  // —— 细雪：一批小方片，近的大而虚、远的小而实 ——
  var MAX = 200, buf = new Float32Array(MAX * 8), vbo = gl.createBuffer(), vao = gl.createVertexArray(), n = 0;
  var dots = G.program('in vec2 q;in vec4 k;out vec4 o;void main(){float r=length(q),a=mix(smoothstep(1.,.35,r),exp(-r*r*3.2),k.y)*k.x;if(a<.004)discard;o=vec4(vec3(.93,.95,1.)*k.z,1.)*a;}',
    `layout(location=0) in vec4 a;layout(location=1) in vec4 b;out vec4 k;out vec2 q;uniform vec3 uR;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=c;k=b;float s=sin(b.w),e=cos(b.w);vec2 p=a.xy+mat2(e,s,-s,e)*(c*a.zw);gl_Position=vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0,1);}`);
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
  [0, 1].forEach(function (i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null);

  var water = SceneGL.water(G, { sizeA: 1.7, sizeB: .36, slopeA: .016, slopeB: .020, g: .10, dir: [-.25, -1], waves: 28, seed: 23 });
  var ms = G.phone ? 512 : 1024, mir = G.target(ms, ms, { mip: true });

  // —— 尺寸和取景 ——
  var L = {}, set, art;
  G.onresize = function () {
    var W = G.W, H = G.H, a = W / H, k = a < 1 ? 'p' : 'l', d = sizes[k]; tall = a < 1; L.k = k;
    // 地平线：照概念图在 57% 高；手机上字块占得多，抬高一点，矮手机再抬
    L.yH = H * (!tall ? .573 - .155 * Math.max(0, Math.min(1, (520 - H) / 60)) : W < 761 ? Math.min(.555, 1 - (H > 700 ? 444 : 352) / H) : .572 - Math.max(0, a - .5625) * .42);   // 手机：字块高度固定，商标要整个落在水面上；手机横放时水岸抬高，名字落在山影里，不压浅色的天
    L.s = Math.max(W * 1.03 / d.w, L.yH / d.sky[1] / 1.04);   // 底图一个像素在屏上多大；天空必须盖到顶
    L.sq = tall && W < 1000 ? .86 : 1;        // 手机和平板：天空压扁一点，粉云放低，让出顶栏
    L.ss = W * 1.03 / d.w; L.F = d.w * L.s * (tall ? .98 : .62);
    if (art && set && load(k) !== set) load(k).ready.then(function () { set = load(L.k); });   // 转屏：另一套下好再换
  };
  var ramp = function (a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  var rnd = function (a, b) { return a + Math.random() * (b - a); }, snow = [];
  function seed() { for (var i = 0; i < (G.phone ? 46 : 120); i++) { var z = Math.pow(Math.random(), 1.8); snow.push({ x: Math.random(), y: Math.random(), z: z, p: rnd(0, 99), w: rnd(.5, 1.5), a: rnd(.35, .95) }); } }
  function flakes(dt, t, dive, wind, D) {
    var W = G.W, H = G.H, u = Math.min(1.35, .55 + (tall ? W : W * .6) / 1440 * .7); n = 0;
    snow.forEach(function (f) {
      var s = .35 + .65 * f.z; f.y += dt * (.022 + .050 * f.z) - dive * (.25 + .6 * f.z); f.x += dt * ((.010 + .012 * Math.sin(t * .11)) * s + .0075 * Math.sin(t * .7 * f.w + f.p) * s + wind * .20 * s);
      if (f.y > 1.05) f.y -= 1.1; else if (f.y < -.05) f.y += 1.1; if (f.x > 1.05) f.x -= 1.1; else if (f.x < -.05) f.x += 1.1;
      var away = tall || W >= 1900 ? 1 : Math.max(0, Math.min(1, Math.max(W - 420 - f.x * W, f.y * H - 60 + G.v * H) / 40));   // 小一些的横屏：雪片飘到顶栏的字后面就淡掉
      var r = (.95 + 1.35 * f.z + (f.z > .8 ? (f.z - .8) * 11 : 0)) * u, blur = f.z > .8 ? 1 : .25, a = away * f.a * (.5 + .5 * f.z) * (f.z > .8 ? .42 : .85) * (.35 + .65 * D);
      buf.set([f.x * W - G.mx * 24 * f.z, f.y * H - G.my * 10 * f.z, r * (1 + wind * 1.2 * s), r, a, blur, .55 + .45 * D, wind * .3], n++ * 8);
    });
  }

  // —— 每一帧 ——
  var born = -1, sky = 0, T0 = 20, lastV = 0, gust = 9;
  G.frame = function () {
    if (!set || !set.shore.ok || !mist.ok) return;
    var W = G.W, H = G.H, t = G.t + T0, v = G.v, k = set === sets.p ? 'p' : 'l', d = sizes[k], s = L.s, page = v + G.more;
    var it = opt.intro ? (born >= 0 ? G.t - born : 0) : 99, D = Math.max(0, Math.min(1, (it - .25) / 3.6)); D = D * D * (3 - 2 * D);
    var yH = L.yH - v * H * .97 - G.more * H * .22 - G.my * 4,   // 远景跟着页面走，字始终落在水上
      cx = W * .5 - G.mx * 5;
    var hill = (d.hz - d.top) * s, lx = cx - d.w * s / 2, ly = function (y) { return yH + (y - d.hz) * s; };
    var ss = L.ss, shT = H - (d.bottom - d.shore[1]) * ss, zs = L.F / Math.max(20, shT - L.yH), fwd = Math.max(0, L.F / (H - L.yH) - L.F / (H - yH)) + zs * 1.15 * Math.pow(Math.min(1, v / .46), 2.1) + Math.max(0, v - .46) * 1.2 + G.more * .5;   // 前一项让画面底边始终不低于近岸图的底边，不会露出拉伸；滚到四成多近岸全退出去
    gust += G.dt; var gx = -.35 + gust / 2.6 * 1.8, wind = gust < 3.2 ? Math.sin(Math.min(1, gust / 3.2) * Math.PI) : 0;
    // 云：三张天空首尾相接，匀速走；下一张没到就在这一程末尾等
    var leg = Math.floor(sky) % 3, has = function (i) { var x = set.sky[i % 3]; return x && x.ok; }; sky += G.dt / d.span; if (!has(leg + 1)) sky = leg; else if (Math.floor(sky) % 3 !== leg && !has(leg + 2)) sky = leg + .9999;
    leg = Math.floor(sky) % 3; var A = set.sky[leg], B = has(leg + 1) ? set.sky[(leg + 1) % 3] : A;
    var up = tall ? 1 : Math.max(1, (L.yH + 8) / (d.hz * s * 1.08));   // 接近方形的横窗口：天空单独放大到盖住顶，不然图的上沿会拉成竖条
    var sw = d.w * s * 1.08 * up, sh = sw / d.sky[0] * L.sq, base = yH + (d.sky[1] - d.hz) * s * 1.08 * up, mw = W * 1.24, mhh = Math.min(sh * .98, Math.max(L.yH, hill * 2.2));
    var com = { uR: [W, H, G.K], uSt: [t, v, D, page], uNoise: G.noise, uSkyA: A.tex, uSkyB: B.tex, uSkyHvA: Math.log2(A.up), uSkyHvB: Math.log2(B.up), uSkyS: set.blue.tex, uSky: [cx - sw / 2 + G.mx * 2, sw, sh, base], uDrift: tall ? [d.span * .0018, d.span * .00076, sky % 1, t] : [d.span * .0013, d.span * .00094, sky % 1, t], uGlow: 1.1 + .20 * Math.cos((t - T0 - 7) * .21), uAir: [tall && W < 1000 ? .82 : 0, L.yH],
      uLand: set.land.tex, uLandR: [lx + d.land[0] * s, ly(d.land[1]), d.land[2] * s, d.land[3] * s], uMist: mist.tex, uNear: set.near.tex, uPk: [d.mist[3], ly(d.top), yH, .62 + .20 * Math.sin(t * .19)], uMs: [d.mist[0], d.mist[1], d.mist[2], 1], uMelt: tall && leg === 2 ? ramp(.49, .60, sky % 1) * (1 - ramp(.76, .90, sky % 1)) : 0, uMirR: [W / 2 - mw / 2, mw, mhh, yH] };
    water.step(t);
    gl.disable(gl.BLEND); mir.bind(); mirP.use(com); mirP.use({ uMz: [ms, ms] }); G.fill(); mir.mips();
    G.screen(); main.use(com);
    main.use({ uTx: G.text(), uMir: mir.tex[0], uW0: water.tex[0], uWv: 9 / (1 + 1.4 * wind), uLk: [cx, L.F, fwd, .60], uLs: [water.size[0], water.size[1], gx, wind], uShore: set.shore.tex, uShv: Math.log2(set.shore.up), uShR: [cx - d.w * ss / 2 + d.shore[0] * ss - G.mx * 8, shT, d.shore[2] * ss, d.shore[3] * ss],
      uGr: !tall && W > 760 ? 1 : 0, uWarm: tall ? .72 : 0, uHz: tall ? [L.yH, .5, .78, .6] : [L.yH, .18, .82, .7], uVe: tall ? [.86, .22, .95, .13] : [.50, .46, Math.min(.90, .50 * Math.max(1, Math.pow(1920 / W, 1.5))), Math.max(.28, 190 / H)] });   // 顶栏的字是定长，窗口小了占得多，角上的压暗跟着放宽
    G.fill();
    flakes(G.dt, t, v - lastV, wind, D); lastV = v;
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf, 0, n * 8);
    dots.use({ uR: com.uR }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  };

  G.width(); seed(); set = art = load(L.k);
  return {
    ready: Promise.all([G.compiled(), set.ready]).then(function () { G.first(); }).catch(function (e) { console.error(e); G.stop(); box.classList.add('no-gl'); G.canvas.remove(); return e; }),
    start: function () { if (born < 0) born = G.t; G.start(); }, stop: G.stop, destroy: G.destroy, view: G,
    gust: function () { gust = 0; }  // 换项目时一阵轻风掠过湖面
  };
};
// 花饰页码：雪花。当前的六出全开，其余收成一颗小星
(function () {
  var arm = function (d) { return [0, 60, 120, 180, 240, 300].map(function (a) { return '<path transform="rotate(' + a + ')" d="' + d + '"/>'; }).join(''); };
  homeScenes['pink-peak'].bud = '<g><g class="full">' + arm('M0 0V-10.4M-2.7-9.2 0-6.6 2.7-9.2M-2.3-5.8 0-3.6 2.3-5.8') + '</g><g class="star">' + arm('M0 0V-4.4') + '</g></g>';
  homeScenes['pink-peak'].fleuron = '<g><g class="full">' + arm('M0 0V-10.4M-2.7-9.2 0-6.6 2.7-9.2M-2.3-5.8 0-3.6 2.3-5.8') + '</g></g>';
})();
