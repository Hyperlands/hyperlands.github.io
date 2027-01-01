// 场景共用的 WebGL2 底子：画布与清晰度、鼠标和滚动的平滑值、着色器和贴图、会变形的云、水波和焦散。只给 scenes/<名>/scene.js 用
// 用法见 scenes/README.md；成品例子是 scenes/sea/scene.js
window.SceneGL = (function () {
  'use strict';
  // 图片路径都从站点根目录写起；成员目录在下一层，按这个脚本自己的地址补上前面那段。打包成单文件时没有地址，照原样
  var ROOT = ((document.currentScript || {}).src || '').replace(/scenes\/gl\.js.*$/, '');
  var VS = '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}';
  var HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n';

  // box：场景那层 .stage。没有 WebGL2 或不能往半精度贴图里画时返回 null，场景改放静态图
  function create(box) {
    var canvas = document.createElement('canvas');
    // 别设 alpha:false / desynchronized：浏览器可能把画布单独交给显卡叠加，樱花场景的黑影就是这么来的
    var gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' });
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;
    gl.getExtension('OES_texture_float_linear');
    var aniso = gl.getExtension('EXT_texture_filter_anisotropic'), par = gl.getExtension('KHR_parallel_shader_compile');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    box.appendChild(canvas);
    var off = new AbortController(), on = { signal: off.signal }, progs = [], from = api.from || 0, words = api.text;  // from：这个场景从页面第几屏开始（mount 以前设），滚到那里以前当作没滚
    var phone = matchMedia('(max-width: 760px)').matches || matchMedia('(pointer: coarse)').matches;
    // W H 是 CSS 像素，K 是每个 CSS 像素画几个点；v 是滚到第二屏的进度（0～1），more 是再往下滚的屏数；mx my 是鼠标（-1～1，慢慢跟上）
    var G = { gl: gl, canvas: canvas, phone: phone, W: 0, H: 0, K: 1, t: 0, dt: 0, v: 0, more: 0, mx: 0, my: 0, onresize: null, frame: null };

    // —— 着色器 ——
    G.program = function (fs, vs) {
      var p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, vs ? HEAD + vs : VS], [gl.FRAGMENT_SHADER, HEAD + fs]].map(function (d) { var s = gl.createShader(d[0]); gl.shaderSource(s, d[1]); gl.compileShader(s); gl.attachShader(p, s); return s; });
      gl.linkProgram(p);
      var P = { p: p, u: null };
      P.done = function () { return !par || gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR); };
      P.link = function () {
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('着色器：' + (gl.getShaderInfoLog(sh[0]) || '') + (gl.getShaderInfoLog(sh[1]) || '') + gl.getProgramInfoLog(p));
        P.u = {}; var unit = 0;
        for (var i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) (function (a) {
          var loc = gl.getUniformLocation(p, a.name), k = a.type;
          P.u[a.name.replace('[0]', '')] = k === gl.SAMPLER_2D ? (function (slot) { gl.useProgram(p); gl.uniform1i(loc, slot); return function (t) { gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, t); }; })(unit++)
            : k === gl.FLOAT ? function (v) { v.length ? gl.uniform1fv(loc, v) : gl.uniform1f(loc, v); }
            : k === gl.FLOAT_VEC2 ? function (v) { gl.uniform2fv(loc, v); } : k === gl.FLOAT_VEC3 ? function (v) { gl.uniform3fv(loc, v); } : function (v) { gl.uniform4fv(loc, v); };
        })(gl.getActiveUniform(p, i));
      };
      // 用这个着色器，顺带填参数；着色器里没用到的名字跳过
      P.use = function (o) { gl.useProgram(p); for (var k in o) if (P.u[k]) P.u[k](o[k]); };
      progs.push(P); return P;
    };
    // 全部编译好再用：显卡驱动在后台编，不卡住页面
    G.compiled = function () {
      return new Promise(function (ok, no) {
        (function poll() {
          if (off.signal.aborted) return;
          if (!progs.every(function (P) { return P.done(); })) return setTimeout(poll, 16);
          try { progs.forEach(function (P) { P.link(); }); ok(); } catch (e) { no(e); }
        })();
      });
    };
    G.fill = function () { gl.drawArrays(gl.TRIANGLES, 0, 3); };  // 铺满当前画布

    // —— 贴图 ——
    function filter(o) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      var w = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
      if (o.aniso && aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    }
    // 图片贴图：先给一张透明的占位，下好、解码好再填。返回 { tex, w, h, ready }。o.hd 是同一幅的大图，桌面大屏上小图画出来以后再换（着色器里写死的 textureLod 层数要加 log2(T.up)，T.up 是大图比小图宽几倍）
    G.image = function (url, o) {
      o = o || {}; var T = { tex: gl.createTexture(), w: 1, h: 1, up: 1, ok: false };
      gl.bindTexture(gl.TEXTURE_2D, T.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); filter({});
      function pull(u, opt) { return fetch(ROOT + u, opt).then(function (r) { if (!r.ok) throw new Error(u); return r.blob(); }).then(function (b) { return createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }); }
      T.ready = pull(url).then(function (im) {
        if (off.signal.aborted) return;
        T.w = im.width; T.h = im.height; gl.bindTexture(gl.TEXTURE_2D, T.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, o.alpha ? gl.RGBA : gl.RGB, o.alpha ? gl.RGBA : gl.RGB, gl.UNSIGNED_BYTE, im);
        if (o.mip) gl.generateMipmap(gl.TEXTURE_2D); filter(o); im.close(); T.ok = true;
        if (o.hd && !phone) { sharper.push(function () { pull(o.hd, { signal: off.signal }).then(function (im) { if (off.signal.aborted) return im.close(); swap(im); }).catch(function (e) { if (!off.signal.aborted) console.warn(e); }); }); sharpen(); }
      });
      // 大图：一帧传一条，全到了才换上，不卡也不闪。大图和小图必须是同一幅、同样的比例
      function swap(im) {
        var t = gl.createTexture(), F = o.alpha ? gl.RGBA : gl.RGB, y = 0, S = 256;
        gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, o.mip ? Math.floor(Math.log2(Math.max(im.width, im.height))) + 1 : 1, o.alpha ? gl.RGBA8 : gl.RGB8, im.width, im.height); filter(o);
        (function strip() {
          if (off.signal.aborted) return im.close();
          gl.bindTexture(gl.TEXTURE_2D, t);
          if (y < im.height) {
            gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, im.width, Math.min(S, im.height - y), F, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
            y += S; return requestAnimationFrame(strip);
          }
          if (o.mip) gl.generateMipmap(gl.TEXTURE_2D);
          gl.deleteTexture(T.tex); T.tex = t; T.up = im.width / T.w; T.w = im.width; T.h = im.height; im.close(); if (!raf && G.t) draw();
        })();
      }
      return T;
    };
    // 画布外的贴图（半精度）：n 张一起画
    G.target = function (w, h, o) {
      o = o || {}; var T = { w: w, h: h, tex: [], fb: gl.createFramebuffer() }, n = o.n || 1, buf = [];
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb);
      for (var i = 0; i < n; i++) {
        var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, o.mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, gl.RGBA16F, w, h); filter(o);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); T.tex.push(t); buf.push(gl.COLOR_ATTACHMENT0 + i);
      }
      gl.drawBuffers(buf); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      T.bind = function () { gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.viewport(0, 0, w, h); };
      T.mips = function () { T.tex.forEach(function (t) { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); }); };
      T.free = function () { T.tex.forEach(function (t) { gl.deleteTexture(t); }); gl.deleteFramebuffer(T.fb); };
      return T;
    };
    G.screen = function () { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); };
    // 四个通道各自独立的随机点，着色器里的 noise() 取它；固定种子，每次打开都一样
    G.noise = (function () {
      var n = 256, d = new Uint8Array(n * n * 4), s = 7; for (var i = 0; i < d.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = s >>> 24; }
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); filter({ repeat: true, mip: true }); return t;
    })();

    // —— 尺寸：桌面按屏幕的原生像素画，总数封顶在 3840×2160；手机最多 1.25 倍。带不动时逐级降 ——
    var quality = 1, slow = 0, count = 0, bad = 0, sharper = [];
    function sharpen() { if (canvas.width * canvas.height > 25e5) sharper.splice(0).forEach(function (f) { f(); }); }   // 画布超过 250 万点（2K 以上）才下大图
    function resize() {
      G.W = innerWidth; G.H = innerHeight; G.K = Math.min(devicePixelRatio || 1, phone ? 1.25 : 9, Math.sqrt(8294400 / (G.W * G.H))) * quality;
      canvas.width = Math.round(G.W * G.K); canvas.height = Math.round(G.H * G.K);
      if (G.onresize) G.onresize(); sharpen();
    }
    addEventListener('resize', function () { if (innerWidth !== G.W || innerHeight !== G.H) { resize(); if (!raf && G.t) draw(); } }, on);
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) addEventListener('pointermove', function (e) { tx = e.clientX / G.W * 2 - 1; ty = e.clientY / G.H * 2 - 1; }, { passive: true, signal: off.signal });

    // —— 一帧接一帧 ——
    var raf = 0, last = 0, tx = 0, ty = 0;
    function read(k) {  // k：这一帧跟上多少
      var s = Math.max(0, scrollY / G.H - from), a = Math.min(1, s), b = Math.max(0, s - 1);
      G.v += (a - G.v) * k; if (Math.abs(a - G.v) < 1e-4) G.v = a;
      G.more += (b - G.more) * k; if (Math.abs(b - G.more) < 1e-4) G.more = b;
    }
    // 字块在页面上的位置（名字加题词一块、目录一块），给着色器的 calm() 用；每半秒量一次，滚动时只减 scrollY。换场景的途中不量：字正从旧位置滑过来，旧画面也还照着旧排版压暗
    var spots = [], tick2 = 0, begun = false, live = new Float32Array(8);
    function measure() {
      spots = words.map(function (g) {
        var r = g.map(function (q) { var a = document.createRange(); a.selectNodeContents(document.querySelector(q)); return a.getBoundingClientRect(); });
        var l = Math.min.apply(0, r.map(function (b) { return b.left; })), t = Math.min.apply(0, r.map(function (b) { return b.top; })), x = Math.max.apply(0, r.map(function (b) { return b.right; })), y = Math.max.apply(0, r.map(function (b) { return b.bottom; }));
        return [(l + x) / 2, (t + y) / 2 + scrollY, (x - l) / 2, (y - t) / 2];
      });
    }
    G.turning = function () { return document.documentElement.classList.contains('is-turning'); };
    G.text = function () { if (tick2-- <= 0 && !G.turning()) { tick2 = 30; measure(); } spots.forEach(function (s, i) { live.set(s, i * 4); live[i * 4 + 1] -= scrollY; }); return live; };
    function draw() { G.frame(G); }
    function tick(now) {
      raf = requestAnimationFrame(tick);
      var real = (now - last) / 1000; last = now; G.dt = Math.min(.05, Math.max(0, real)); G.t += G.dt;
      var e = 1 - Math.exp(-G.dt / .7); G.mx += (tx - G.mx) * e; G.my += (ty - G.my) * e;
      read(1 - Math.exp(-G.dt / .05));  // 滚轮一格一格的跳动抹平，仍然跟手
      if (G.t > 4 && real < .25) {  // 平均每帧超过 21 毫秒，手机连着 90 帧、桌面连着三个 90 帧（一时的卡顿不算）：少画一些点，最多降两级
        slow += real; if (++count === 90) { bad = slow / count > .021 ? bad + 1 : 0; if (bad >= (phone ? 1 : 3) && quality > .6) { quality *= .78; bad = 0; resize(); } slow = count = 0; }
      }
      draw();
    }
    G.start = function () { if (!begun) { begun = true; measure(); } if (raf || document.hidden || off.signal.aborted) return; last = performance.now(); raf = requestAnimationFrame(tick); };
    G.stop = function () { cancelAnimationFrame(raf); raf = 0; };
    G.first = function () { resize(); read(1); draw(); };   // 画一帧但不走时间（入场前、截图用）
    G.destroy = function () { G.stop(); off.abort(); var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); };
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (!off.signal.aborted) { G.stop(); box.classList.add('no-gl'); canvas.remove(); } }, on);
    G.width = resize; return G;
  }

  // ================= 着色器片段，拼在场景自己的着色器前面 =================
  var glsl = {
    noise: `
uniform sampler2D uNoise;
vec4 noise(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);return textureLod(uNoise,(i+f+.5)/256.,0.);}   // 平滑噪声，四个通道互不相关，0～1
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*noise(p)[i];p=mat2(1.6,1.2,-1.2,1.6)*p+3.7;a*=.5;}return s;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 dither(vec3 c,vec2 p,float t){return c+(hash(p+t*61.)+hash(p+t*37.+9.)-1.)/255.;}   // 打散大片渐变的色带
`,
    // 字背后的亮处柔和地封顶，白字对比度始终在 4.5 以上；暗处和字以外的地方不变。uTx 传 G.text()
    calm: `
uniform vec4 uTx[2];
vec3 calm(vec3 c,vec2 p){float m=0.;for(int i=0;i<2;i++){vec2 d=max(abs(p-uTx[i].xy)-uTx[i].zw-6.,0.);m=max(m,smoothstep(1.,0.,length(d)/(36.+uTx[i].z*.22)));}
  float l=dot(c*c,vec3(.2126,.7152,.0722))+1e-4,k=.155*(1.-exp(-l/.155*1.05));return c*mix(1.,sqrt(min(k/l,1.)),m);}
`,
    // 会变形的天空：同一片天的几个时刻首尾相接，这一程从 uSkyA 走到 uSkyB。每张天空带一张自己的「往哪鼓、有多厚」，uSkyS 是没有云的蓝天（素材由 工具/cloud.py 生成）
    sky: `
uniform sampler2D uSkyA,uSkyB,uSkyAm,uSkyBm,uSkyS;
uniform vec4 uSky;     // 天空图在屏上的 左、宽、高（CSS 像素），海平线 y
uniform vec4 uSkyMo;   // 挪动的最大值（uv），这一程走到哪 0～1，一程里高处的风吹过多远（uv）
uniform float uSkyT;   // 云的时间
uniform vec3 uSun;     // 日光强弱，其余留给场景
vec2 skyUV(vec2 p){return vec2((p.x-uSky.x)/uSky.y,1.-(uSky.w-p.y)/uSky.z);}
// 每张天空的小图：上半（lo=0）是往哪鼓 xy、有多厚 z；下半（lo=.5）是先后 x、要化开的云瓣 y、从上面多远借画面 z
vec3 skyM(sampler2D m,vec2 uv,float lo){float h=.5/float(textureSize(m,0).y);return textureLod(m,vec2(uv.x,clamp(uv.y*.5,h,.5-h)+lo),0.).xyz;}
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
vec3 sky(vec2 p){
  vec2 uv=skyUV(p);float up=1.-uv.y,asp=uSky.y/uSky.z,t=uSkyMo.z;
  vec2 q=vec2(uv.x*asp,uv.y);
  vec2 w=(noise(q*6.+vec2(-.05,.10)*uSkyT).xy-.5)*.012+(noise(q*17.+vec2(-.06,.34)*uSkyT+7.).zw-.5)*.0060;   // 小云团不停翻卷，往上冒
  uv+=vec2(w.x/asp,w.y)*smoothstep(.0,.16,up);
  // 每张天空匀速经过自己的那一刻：前一程从后面赶来，后一程接着往前走，所以没有停住的时候。高处风快，贴着海平线的远云慢
  vec2 wind=vec2(uSkyMo.w*mix(.35,1.,smoothstep(0.,.75,up)),0.);
  vec2 ua=uv-((skyM(uSkyAm,uv,0.).xy*2.-1.)*uSkyMo.xy+wind)*t,ub=uv+((skyM(uSkyBm,uv,0.).xy*2.-1.)*uSkyMo.xy+wind)*(1.-t);
  vec3 a=texture(uSkyA,ua).rgb,b=texture(uSkyB,ub).rgb,s0=textureLod(uSkyS,uv,0.).rgb;
  float ta=skyM(uSkyAm,ua,0.).z,tb=skyM(uSkyBm,ub,0.).z,n=noise(q*38.).x-.5;
  // 新云从厚的地方冒出来、盖在前面；旧云从薄边往里散，露出蓝天。边界跟着云瓣的明暗走，所以是云的轮廓，不是一片白雾
  float ea=ta+((lum(a)-lum(textureLod(uSkyA,ua,5.).rgb))*.9+n*.08)*smoothstep(.22,.5,ta),eb=tb+((lum(b)-lum(textureLod(uSkyB,ub,5.).rgb))*.9+n*.08)*smoothstep(.22,.5,tb);
  // 先后以小图为准（cloud.py 算好的，不会有孤零零的小碎块），明暗只在边上添细节
  vec3 oa=skyM(uSkyAm,ua,.5);float ob=skyM(uSkyBm,ub,.5).x*1.6;ea=clamp(ea,oa.x*1.6-.12,oa.x*1.6+.04);eb=clamp(eb,ob-.04,ob+.01);
  a=mix(a,textureLod(uSkyA,ua-vec2(0.,oa.z*.25),2.).rgb,oa.y*smoothstep(.08,.30,t));   // 会被新云切得只剩一小块的亮云瓣，先化成后面那片云
  float x=smoothstep(0.,1.,t),g=smoothstep(.10,.26,up),wa=mix(1.-x,smoothstep(-.12,.12,ea-(t-.34)/.66*1.42+.12),smoothstep(0.,.12,ta)*g),wb=mix(x,smoothstep(-.05,.05,eb-(1.-t/.74)*1.4+.05),smoothstep(0.,.12,tb)*g);   // 贴着海平线的云底只慢慢过渡
  float al=max(clamp((b.r-s0.r)/max((.9-s0.r)*.72,.05),0.,1.),smoothstep(.2,.4,tb));
  vec3 c=s0+(a-s0)*wa,mx=max(c,b);c=min(c+wb*(b-s0+al*(s0-c)),mx);
  float cl=smoothstep(.45,.85,c.r/max(c.b,.01));
  c*=1.+cl*(noise(q*2.2+vec2(-.09,.02)*uSkyT).z-.5)*.17;                               // 云影在云身上慢慢移
  c*=1.+(noise(vec2(q.x*.7,q.y*1.3)+vec2(-.045,.012)*uSkyT+3.).w-.5)*.10*(1.-cl);      // 天光一片片明暗
  float h=fbm(vec2(q.x*1.1-q.y*.8,q.y*4.6)+vec2(-.060,.010)*uSkyT),h2=fbm(vec2(q.x*2.1+q.y*.5,q.y*7.)+vec2(-.13,.0)*uSkyT+11.);
  c+=(vec3(.93,.96,1.)-c)*(smoothstep(.48,.82,h)*.26+smoothstep(.52,.85,h2)*.14)*smoothstep(.22,.6,up)*(1.-cl);   // 高空薄云，两层速度
  return c*(1.+(uSun.x-.5)*.09);
}
vec3 skySoft(vec2 p,float lod){                                                          // 给水面倒影用：虚的，不算细节
  vec2 uv=skyUV(p);float t=uSkyMo.z,d=uSkyMo.w*.7;
  return mix(textureLod(uSkyA,uv-vec2(d*t,0.),lod).rgb,textureLod(uSkyB,uv+vec2(d*(1.-t),0.),lod).rgb,t)*(1.+(uSun.x-.5)*.09);
}
`,
    // 软云：朝霞、晚霞里没有硬边的云。几张同机位的天空首尾相接，共用一张没有云的底色 uSkyS；云有多不透明按「和底色差多少」现算，散和聚都很软。素材由 工具/dusk.py 生成
    drift: `
uniform sampler2D uSkyA,uSkyB,uSkyS;
uniform vec4 uSky;     // 天空图在屏上的 左、宽、高（CSS 像素），图底的 y
uniform vec4 uDrift;   // 一程里高处的云挪多远（uv），这一程走到哪 0～1，云的时间。前四成只有一张清楚的云，后面才换形
uniform float uGlow;   // 云底霞光的强弱，1 是素材原样
float cloudy(vec3 c,vec3 s){return clamp((max((c.r-c.g)-(s.r-s.g),dot(s-c,vec3(.3,.59,.11)))-.012)*6.7,0.,1.);}
vec3 drift(vec2 p){
  vec2 uv=vec2((p.x-uSky.x)/uSky.y,1.-(uSky.w-p.y)/uSky.z);float up=clamp(1.-uv.y,0.,1.),t=uDrift.z,T=uDrift.w;
  vec2 q=vec2(uv.x*uSky.y/uSky.z,uv.y),w=(noise(q*4.+vec2(-.05,.03)*T).xy-.5)*.020+(noise(q*11.+vec2(-.10,.07)*T+7.).zw-.5)*.0075;   // 云身慢慢翻卷
  w+=(noise(q*52.+vec2(-.30,.16)*T).xy-.5)*.0034+(noise(q*125.+vec2(-.5,.3)*T).zw-.5)*.0016;                         // 云边的细絮，放大到 4K 也不糊
  w=vec2(w.x*uSky.z/uSky.y,w.y)*smoothstep(.0,.3,up);
  vec2 v=uDrift.xy*mix(.35,1.,smoothstep(.2,1.,up)),ua=uv-v*t+w,ub=uv+v*(1.-t)+w;                 // 顺着云带走，越高离得越近、走得越快
  vec3 s=texture(uSkyS,uv).rgb,sa=texture(uSkyS,ua).rgb,sb=texture(uSkyS,ub).rgb,a=texture(uSkyA,ua).rgb,b=texture(uSkyB,ub).rgb;
  float na=(noise(q*2.6+vec2(-.03,.02)*T).x-.5)*.22+uv.x*.62+.1,ta=cloudy(textureLod(uSkyA,ua,5.6).rgb,sa)*.28+na,tb=cloudy(textureLod(uSkyB,ub,5.6).rgb,sb)*.28+.82-na;   // 顺着风从左往右换：旧云不会剩一块孤零零地夹在新云中间
  float n=clamp((t-.42)/.56,0.,1.),wa=smoothstep(-.26,.26,ta-mix(-.26,1.26,clamp(n*1.22-.22,0.,1.))),wb=smoothstep(-.26,.26,tb-mix(1.26,-.26,clamp(n*1.22,0.,1.)));   // 旧云从薄处散，新云从厚处聚；新的先来，中间不空
  float Aa=cloudy(a,sa)*wa,A=cloudy(b,sb)*wb;vec3 c=s*(1.-Aa)+wa*a-(wa-Aa)*sa;c=c*(1.-A)+wb*b-(wb-A)*sb;   // 两张用同一个式子，换程那一帧才接得上
  float k=clamp(((c.r-c.b)-(s.r-s.b))*2.4,0.,1.);                                                  // 被霞光照着的地方
  float g=(uGlow-1.)*.5+(noise(q*1.7+vec2(-.07,.04)*T+3.).z-.5)*.50+.08;                                // 云底的霞光一片亮一片暗，慢慢换：暗下去是退回淡紫灰，亮起来是更暖
  c=mix(c,mix(s,vec3(.60,.54,.64),.55),k*clamp(-g,0.,1.)*.45)*(1.+k*max(g,0.)*vec3(.24,.15,.08));
  return c;
}
`,
    // 静水：把地平线以上先画进一张小图（G.target 带 mip），湖面从它取倒影，所以云、雪峰、雾和天上的永远同步。水波用 SceneGL.water()，波幅取海面的五分之一
    lake: `
uniform sampler2D uMir,uW0;
uniform vec4 uMirR;    // 小图盖住的 左、宽、高（CSS 像素），地平线 y；小图最下一行就是地平线
uniform vec4 uLk;      // 中心 x，焦距，镜头往前走了多远（相机离水面的高度 = 1），水波倍数
uniform vec4 uLs;      // 大波、小波贴图盖多大，一阵风的前沿（屏宽 0～1），风力
vec3 mirror(vec2 r,float lod){vec2 u=vec2((r.x-uMirR.x)/uMirR.y,max(r.y,0.)/uMirR.z);return textureLod(uMir,vec2(clamp(u.x,.004,.996),min(u.y,.992)),lod).rgb;}
// 涟漪的收小倍数，乘在离圈心的距离上：手机窄而高，画面下沿是陡着往脚边看，照实画圈会有半屏宽、线有十几点粗。z：圈心，m：离得比「1 单位宽 m 点」还近的，都按 m 点画，并且压扁
vec2 tame(float z,float m){if(uR.x>760.&&uR.y>500.)return vec2(1);float dy=uLk.y/max(z-uLk.z,.05);m=min(dy,m);return max(vec2(1),vec2(dy/m,dy*dy/uLk.y/(.38*m)));}
// p：水面上一点；d：额外的坡度（石头边的细纹）。返回倒影颜色，wave 返回这一点的坡度
vec3 lake(vec2 p,vec2 d,out vec2 wave){
  float dy=max(p.y-uMirR.w,.3),z=uLk.y/dy,px=1./uR.z;vec2 k=vec2((p.x-uLk.x)/uLk.y,1.),w=k*z+vec2(0.,uLk.z),gx=vec2(z/uLk.y*px,0.),gy=k*z/dy*px;
  mat2 m=mat2(.8,.6,-.6,.8);vec4 s0=textureGrad(uW0,w/uLs.x,gx/uLs.x,gy/uLs.x),s1,s2;vec2 e=vec2(.42,1.)/uLs.y,e2=e/2.7;   // 细纹横着拉长
  s1=textureGrad(uW0,m*(w*e),m*(gx*e),m*(gy*e));s2=textureGrad(uW0,(w*e2)*m+.4,(gx*e2)*m,(gy*e2)*m);
  vec2 lp=vec2(k.x*5.,log2(z)*2.2);float calm=noise(lp+vec2(uSt.x*.03,-uSt.x*.02)).x*.6+noise(lp*2.7-vec2(uSt.x*.05,uSt.x*.03)).y*.4;   // 一片平一片皱，远近看着一样大
  float g=exp(-pow((p.x/uR.x-uLs.z)/.26,2.))*uLs.w,amp=uLk.w*(.35+1.5*calm*calm+g*3.);
  wave=(s0.xy*.45+(s1.zw*m)*(.75+g*.6)+(m*s2.zw)*.75)*amp+d;
  float far=smoothstep(.02,.9,length(gy)),blur=(.0016+.010*far)*amp/uLk.w+.0008;                    // 远处一个像素里有许多道波：不闪，化成竖着的一抹
  vec3 v=normalize(vec3(k.x,-dy/uLk.y,1.)),n=normalize(vec3(-wave.x,1.,-wave.y-.011*far)),r=reflect(v,n);r.y=sqrt(r.y*r.y+1e-5);
  vec2 q=vec2(uLk.x+uLk.y*r.x/max(r.z,.2),uLk.y*r.y/max(r.z,.2));float sp=uLk.y*blur*2.2,lod=log2(max(1.,sp*.8*float(textureSize(uMir,0).y)/uMirR.z));
  return mirror(q,lod)*.34+(mirror(q+vec2(0.,sp),lod)+mirror(q-vec2(0.,sp),lod))*.22+(mirror(q+vec2(0.,sp*2.1),lod+.5)+mirror(q-vec2(0.,sp*2.1),lod+.5))*.11;
}
`
  };

  // ================= 水波：按真实的频散关系（ω²=gk）叠几十个波，画进一张能无缝平铺的贴图 =================
  // tex[0] = 大波坡度 xy、小波坡度 xy；tex[1].x = 大波高度。sizeA、sizeB 是两张各盖多大一块水面，g 是重力（决定快慢），dir 是浪往哪走
  function water(G, o) {
    var gl = G.gl, N = o.waves || 28, size = G.phone ? 256 : 512, rnd = (function (s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; })(o.seed || 11);
    function set(L, lo, hi, slope) {
      var a = [];
      for (var i = 0; i < N; i++) {
        var k = lo * Math.pow(hi / lo, (i + rnd()) / N), an = Math.atan2(o.dir[1], o.dir[0]) + (rnd() + rnd() - 1) * 1.15 * (1 + i / N), x = Math.round(Math.cos(an) * k), y = Math.round(Math.sin(an) * k);
        if (!x && !y) y = -1; var kk = Math.hypot(x, y), w = kk * 6.2832 / L;
        a.push({ x: x, y: y, a: slope * Math.sqrt(2 / N) / w * Math.pow(lo / kk, .18), w: Math.sqrt(o.g * w), p: rnd() * 6.2832 });
      }
      return a;
    }
    var A = set(o.sizeA, 1.5, 15, o.slopeA), B = set(o.sizeB, 2, 26, o.slopeB), bufA = new Float32Array(N * 4), bufB = new Float32Array(N * 4);
    var P = G.program('#define N ' + N + `
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;uniform vec4 uA[N],uB[N];uniform vec3 uSz;
void main(){vec2 u=gl_FragCoord.xy/uSz.z*6.2831853;vec3 a=vec3(0),b=vec3(0);
for(int i=0;i<N;i++){float p=dot(uA[i].xy,u)+uA[i].w,s=sin(p),c=cos(p);a+=uA[i].z*vec3(uA[i].xy*(6.2831853/uSz.x)*c*(1.+.5*s),s-.25*cos(2.*p)*.5);
p=dot(uB[i].xy,u)+uB[i].w;b.xy+=uB[i].z*uB[i].xy*(6.2831853/uSz.y)*cos(p);}
o0=vec4(a.xy,b.xy);o1=vec4(a.z,0,0,1);}`);
    var T = G.target(size, size, { n: 2, mip: true, repeat: true, aniso: true });
    function fill(S, b, t) { S.forEach(function (w, i) { b[i * 4] = w.x; b[i * 4 + 1] = w.y; b[i * 4 + 2] = w.a; b[i * 4 + 3] = (w.p - w.w * t) % 6.2831853; }); return b; }
    // 焦散：把一张细网格按坡度折射下去，挤在一起的地方亮——和游泳池底的光纹是同一回事
    var M = G.phone ? 120 : 256, C = G.target(size, size, { mip: true, repeat: true });
    var Q = G.program('in vec2 q;out vec4 o;void main(){vec2 a=dFdx(q),b=dFdy(q);float i=abs(a.x*b.y-a.y*b.x)*float(' + size * size + ');o=vec4(min(i,9.)*.25);}',
      'out vec2 q;uniform sampler2D uW;uniform float uD;const int M=' + M + ';void main(){int c=gl_VertexID/6,k=gl_VertexID%6;ivec2 g=ivec2(c%M,c/M)+ivec2(k==1||k==2||k==4,k==2||k==4||k==5);vec2 u=(vec2(g)/float(M))*1.4-.2;vec2 s=textureLod(uW,u,2.).xy;q=u;gl_Position=vec4((u-s*uD)*2.-1.,0,1);}');
    return {
      size: [o.sizeA, o.sizeB], tex: T.tex, caustic: C.tex[0],
      step: function (t) {
        gl.disable(gl.BLEND);
        T.bind(); P.use({ uA: fill(A, bufA, t), uB: fill(B, bufB, t), uSz: [o.sizeA, o.sizeB, size] }); G.fill(); T.mips();
        if (!o.depth) return;  // 湖面不用焦散
        C.bind(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        Q.use({ uW: T.tex[0], uD: o.depth }); gl.drawArrays(gl.TRIANGLES, 0, M * M * 6); gl.disable(gl.BLEND); C.mips();
      }
    };
  }
  // text：哪两块字要避让、压暗；别的页面用场景时在 mount 以前换成自己的
  var api = { create: create, glsl: glsl, water: water, text: [['.name', '.motto'], ['.hero .projects']] };
  return api;
})();
