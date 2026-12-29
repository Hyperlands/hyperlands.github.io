// 场景「枫下富士」（秋季白天）：天色、霞云 / 富士山、岸林和雾 / 静水倒影和涟漪 / 一簇簇各自摆动的枫枝 / 落叶和浮叶。一块画布
// 山和岸林是实拍照片的像素，一动不动，只调大片的明暗和颜色；云、枫枝和单片枫叶照片只给样子；天色、云的聚散、雾、水、枝条怎么弯、叶子怎么落都是算的。山、云、枫枝先画进一张小图，水里从那儿取倒影，所以永远同步
homeScenes['maple-fuji'].mount = function (box, opt) {
  'use strict';
  box.classList.add('s-fuji');
  var G = SceneGL.create(box);
  if (!G) { box.classList.add('no-gl'); return { ready: Promise.resolve(), start: function () {}, stop: function () {}, destroy: function () {} }; }  // 静态图见 scene.css
  var gl = G.gl, X = SceneGL.glsl;
  // 图集里每一片：左、上、宽、高、挂在哪一点（sprays.avif 的像素，由 leaves.py 打印）。0～5 垂下的小枝，6～9 成片的大枝
  var FR = [[14,1067,203,368,105],[231,1067,428,367,218.2],[673,1067,356,360,251.9],[1043,1067,337,326,113.6],[1685,1067,287,316,139.4],[1394,1067,277,322,153.2],[957,14,917,519,693.5],[14,14,929,529,628.7],[909,557,931,490,241.8],[14,557,881,496,599.9]], ATLAS = [2048, 1456];
  var CH = 0.5563;   // 云的长卷：高是宽的几倍
  var LF = [[188,412,153,175],[14,412,160,178],[735,215,165,180],[14,215,162,183],[570,14,167,184],[190,215,174,182],[382,14,174,186],[14,14,166,187],[378,215,163,182],[555,215,166,182],[751,14,172,184],[194,14,174,187]], LATLAS = [1024, 608];
  // 枫枝怎么挂，单位是概念图的像素（竖 1440 宽、横 1920 宽，画面顶是 0）：哪一片（负数左右翻）、挂点 x y、画多宽、转几度、第几层（0 后排暗，1 正中，2 前排小枝，3 贴着镜头虚的）、明暗
  // fly：打开时云飘到哪了（屏宽）；tip：落叶从哪些枝头松开；first：开场最后落到水上的那片 [从哪 x y，落到 x y]；still：一开始就浮着的 [x, y]
  var sizes = {
    p: { w: 1440, h: 2560, hz: 1395, fly: .1, land: [456 / 2176, 456 / 754, 492 / 754, 508 / 754], shore: [74, 75, 76, 73, 70, 70, 71, 69, 66, 65, 65, 66, 70, 69, 65, 64, 64, 63, 60, 58, 57, 54, 50, 48, 46, 42, 39, 36, 34, 32, 31, 30, 29, 26, 23, 22, 22, 20, 18, 16, 15, 14, 14, 13, 12, 10, 8, 6, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 7, 7, 6, 6, 6, 7, 8, 9, 10, 10, 11, 9, 7, 6, 4, 4, 5, 7, 6, 5, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 5, 6, 7, 7, 7, 7, 7, 7, 6, 5, 4, 3, 3, 3, 4, 5, 7, 7, 6, 6, 7, 8, 8, 8, 7, 5, 4, 4, 5, 7, 8, 7, 6, 6, 6, 6, 4, 4, 4, 4, 4, 4, 4, 5, 6, 7, 7, 7, 6, 6, 7, 6, 5, 5, 5, 6, 6, 7, 7, 6, 5, 5, 5, 5, 5, 5, 7, 7, 7, 7, 7, 7, 6, 7, 8, 8, 7, 6, 6, 8, 8, 7, 7, 7, 8, 9, 9, 9, 10, 11, 13, 14, 14, 14, 15, 15, 15, 16, 15, 15, 15, 15, 16, 17, 17, 18, 19, 20, 23, 26, 28, 28, 28, 28, 29, 30, 32, 31, 31, 31, 31, 33, 36, 39, 42, 45, 47, 47, 48, 50, 53, 55, 57, 59, 61, 64, 67, 68, 70, 73, 76, 79, 79, 78, 78, 78, 78, 80, 80, 78, 76, 76, 78, 79, 81, 83, 84, 85, 88, 88, 88, 88, 87, 85, 86, 90, 97, 101], boughs: [
      [-7, 420, -210, 900, 0, 0, .9], [7, 1290, -230, 900, -4, 0, .9], [8, 30, 120, 760, 34, 0, .9],
      [8, 90, -150, 940, 26, 1, 1], [-6, -90, 190, 860, 34, 1, .95], [7, 1010, -110, 940, -8, 1, 1], [6, 1420, -190, 760, 4, 1, 1], [-9, 560, 60, 720, 14, 1, 1.05],
      [0, 330, 470, 176, 5, 2, 1], [-2, 150, 420, 240, -6, 2, .92], [5, 640, 350, 236, 6, 2, 1], [1, 760, 330, 300, -4, 2, 1.05], [-5, 940, 270, 190, -4, 2, 1], [4, 30, 500, 200, 8, 2, .9], [0, 520, 330, 140, -4, 2, .9],
      [-3, 60, -330, 780, 4, 3, .9], [5, 1480, -330, 700, 10, 3, .85]],
      tip: [[380, 780], [600, 640], [800, 640], [1040, 470], [180, 740], [900, 540], [1280, 200]], first: [800, 640, 1190, 1735],
      still: [[52, 2196], [290, 2246], [322, 2268], [428, 2216], [276, 2316], [452, 2350], [486, 2398], [572, 2330], [652, 2352], [752, 2322], [556, 2412], [404, 2450], [676, 2440], [766, 2452], [578, 2496], [892, 2520], [1180, 2236], [1322, 2160], [1296, 2372], [1120, 2440], [118, 2010], [1350, 1930]] },
    l: { w: 1920, h: 1080, hz: 623, fly: .07, land: [502 / 4096, 502 / 840, 550 / 840, 566 / 840], shore: [71, 70, 70, 69, 68, 68, 69, 70, 69, 69, 69, 68, 66, 65, 63, 63, 63, 63, 63, 63, 62, 62, 61, 59, 58, 58, 58, 56, 53, 50, 49, 50, 50, 51, 49, 45, 42, 41, 40, 41, 42, 43, 42, 41, 38, 35, 33, 32, 30, 29, 27, 25, 22, 20, 19, 17, 16, 16, 15, 14, 13, 12, 11, 9, 9, 8, 6, 5, 5, 5, 6, 6, 5, 3, 3, 3, 3, 4, 4, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 2, 1, 1, 2, 3, 3, 3, 3, 2, 2, 2, 3, 3, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 2, 2, 3, 3, 2, 2, 2, 3, 3, 3, 3, 3, 2, 2, 2, 1, 2, 2, 3, 4, 4, 3, 3, 4, 5, 5, 6, 7, 8, 7, 6, 6, 6, 7, 7, 6, 6, 6, 6, 6, 6, 5, 4, 5, 6, 6, 5, 4, 4, 5, 6, 5, 5, 5, 5, 5, 5, 5, 6, 7, 7, 7, 8, 9, 10, 11, 13, 15, 15, 16, 17, 17, 18, 20, 22, 24, 25, 27, 29, 31, 34, 36, 39, 41, 42, 42, 42, 42, 42, 43, 44, 44, 45, 44, 44, 45, 46, 46, 47, 49, 52, 55, 58, 62, 67, 70, 71, 73, 74, 72, 72, 73, 76, 80, 82, 86, 87, 88, 88, 87, 88, 90, 91], boughs: [
      [7, 1500, -110, 900, -4, 0, .9], [9, 1980, -120, 860, 0, 0, .9], [6, 1800, -40, 760, -6, 0, .85],
      [6, 1420, -120, 900, -2, 1, 1], [7, 1880, -130, 960, -2, 1, 1], [9, 2010, 60, 800, -10, 1, 1.05], [7, 1690, 20, 760, -12, 1, 1.05],
      [2, 1035, 80, 170, 12, 2, .95], [5, 1190, 130, 150, 10, 2, 1], [2, 1390, 210, 200, 14, 2, 1.05], [1, 1560, 220, 210, 6, 2, 1.05], [0, 1700, 260, 104, 2, 2, 1], [4, 1880, 190, 170, 4, 2, 1],
      [5, 1900, -230, 560, 6, 3, .85], [2, 1250, -330, 560, 0, 3, .8]],
      tip: [[1110, 290], [980, 250], [1370, 420], [1540, 450], [1720, 400], [1850, 320], [880, 200]], first: [1370, 420, 1180, 850],
      still: [[250, 1012], [470, 1000], [505, 1024], [596, 1000], [690, 1056], [952, 1054], [1382, 958], [1420, 970], [1446, 950], [1452, 996], [1488, 988], [1552, 1000], [1706, 1034], [1630, 906], [1806, 944], [1180, 1010]] }
  };
  // land：山图水平线以上有多高（占图宽）、占整张图几成；颜色到哪为止（水平线往下那一条是比它低的近岸），前后图从哪开始。shore：从左到右 256 处，岸线比水平线低多少（占图宽的万分之几，由 分层.py 打印）
  // 天色：离地平线多高（第一列，地平线 0、竖屏画面顶 1）处的颜色，照概念图取样：竖屏的左边、右边，横屏的左边（自己就深、偏紫，字落在那儿）、右边
  var SKY = [[0, 232, 172, 146, 255, 220, 158, 200, 128, 156, 255, 220, 158], [0.06, 224, 168, 152, 255, 228, 180, 184, 118, 158, 255, 228, 180], [0.14, 198, 168, 174, 254, 234, 208, 150, 104, 160, 254, 234, 208], [0.2, 172, 160, 184, 252, 228, 216, 124, 92, 154, 252, 228, 216], [0.3, 130, 142, 188, 232, 208, 220, 94, 80, 144, 232, 208, 220], [0.4, 107, 130, 184, 204, 182, 212, 76, 72, 136, 204, 182, 212], [0.5, 94, 120, 180, 178, 163, 203, 64, 67, 130, 178, 163, 203], [0.6, 82, 110, 173, 152, 144, 192, 56, 63, 125, 152, 144, 192], [0.75, 68, 97, 160, 120, 124, 180, 49, 59, 119, 120, 124, 180], [0.9, 58, 84, 147, 97, 112, 170, 44, 54, 112, 97, 112, 170], [1.05, 50, 74, 136, 82, 100, 160, 40, 50, 105, 82, 100, 160]];
  var skyT = (function () {   // 插成一条平滑的半精度贴图：没有色带，也没有折线的亮痕
    var N = 128, d = new Float32Array(N * 4 * 4), lin = function (v) { return v / 255; };
    for (var i = 0; i < N; i++) for (var s = 0; s < 4; s++) for (var c = 0; c < 3; c++) {
      var h = i / (N - 1) * 1.05, j = 0; while (j < SKY.length - 2 && h > SKY[j + 1][0]) j++;
      var P = function (k) { return SKY[Math.max(0, Math.min(SKY.length - 1, k))]; }, k = 1 + s * 3 + c, a = P(j), b = P(j + 1), z = P(j - 1), y = P(j + 2), w = b[0] - a[0], u = Math.min(1, (h - a[0]) / w), m0 = (b[k] - z[k]) / (b[0] - z[0]) * w, m1 = (y[k] - a[k]) / (y[0] - a[0]) * w;
      d[(i * 4 + s) * 4 + c] = lin((2 * u * u * u - 3 * u * u + 1) * a[k] + (u * u * u - 2 * u * u + u) * m0 + (3 * u * u - 2 * u * u * u) * b[k] + (u * u * u - u * u) * m1);
    }
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 4, N, 0, gl.RGBA, gl.FLOAT, d);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]); }); return t;
  })();

  function line(a) {   // 一行 256 个数，半精度，能平滑插值
    var d = new Float32Array(a.length * 4), t = gl.createTexture(); a.forEach(function (v, i) { d[i * 4] = v / 1e4; }); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, a.length, 1, 0, gl.RGBA, gl.FLOAT, d);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]); }); return t;
  }

  // —— 着色器共用 ——
  var VIEW = X.noise + `
uniform vec3 uR;         // 宽、高（CSS 像素），每个 CSS 像素几个点
uniform vec4 uT;         // 时间，滚动 0～1，云飘了多远（屏宽），开场亮到哪 0～1
uniform vec4 uQ;         // 画面正中 x、地平线 y，天空坐标里 1 有多高（CSS 像素），横屏 1
uniform vec4 uLa;        // 山图：左、上、宽、高
uniform vec4 uMirR;      // 倒影小图盖住的 左、宽、高，地平线 y
uniform vec4 uCl;        // 云图：一张盖多宽、多高（CSS 像素），图底离地平线多高，山顶离地平线多高
uniform vec3 uMood;      // 天色慢慢换：偏暖多少、霞光多强、雪上的光多强
uniform vec3 uLb;         // 山图水平线以上占整张图几成，颜色到哪为止，前后图从哪开始（压成半高）
uniform sampler2D uSk,uCd,uLand,uShr;
vec2 at(vec4 f){return vec2(f.x,-f.y)/uR.z+vec2(0,uR.y);}
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
float low(float x){return textureLod(uShr,vec2((clamp((x-uLa.x)/uLa.z,0.,1.)*255.+.5)/256.,.5),0.).r*uLa.z;}   // 这一列的岸线比水平线低几个 CSS 像素
`;
  var WORLD = VIEW + `
// 天：没有云的底色。开场从深紫蓝亮起来，光从山后右侧漫开
vec3 dome(float h,float x){
  float xx=smoothstep(-.08,1.08,x+(noise(vec2(uT.x*.012,h*1.3)).x-.5)*.16);vec3 c=textureLod(uSk,vec2(mix(.125+.25*xx,.625+.25*pow(xx,mix(1.35,1.,h)),uQ.w),(clamp(h,0.,1.05)/1.05*127.+.5)/128.),0.).rgb;

  c*=mix(vec3(.96,.965,1.05),vec3(1.05,.985,.93),clamp(uMood.x+(x-.5)*.35-(h-.4)*.35,0.,1.));
  if(uQ.w>.5)c+=vec3(.045,-.030,.030)*sin(3.1416*xx)*smoothstep(.75,.1,h);                                                // 紫和奶黄之间过一道玫瑰，不经过灰
  float d=uT.w;if(d<1.){vec3 n=mix(vec3(.115,.100,.215),vec3(.052,.058,.150),smoothstep(0.,.8,h));float r=length(vec2((x-.80)*.95,h*1.15));
    c=mix(n,c,smoothstep(0.,1.,d*2.45-r*1.25-.20));}
  return c;
}
// 霞云：一条头尾相接的长卷往右飘，被慢慢变的涡揉着换形；哪里浓、哪里散另由一张大噪声定
vec4 cloud(vec2 p,float lod){
  float h=uQ.y-p.y,H=h/uQ.z,x=p.x/uR.x;vec2 a=vec2(p.x-uQ.x,h)/uQ.z,w=(noise(a*3.1+vec2(-uT.x*.020,uT.x*.012)).xy-.5)*.060+(noise(a*8.3+vec2(uT.x*.03,-uT.x*.022)+5.).zw-.5)*.016+(noise(a*24.+vec2(-uT.x*.05,uT.x*.04)).xy-.5)*.0045;
  vec2 u=vec2((p.x-uQ.x)/uCl.x-uT.z*uR.x/uCl.x+w.x*uQ.z/uCl.x,1.-(h-uCl.z)/uCl.y+w.y*uQ.z/uCl.y*.6);if(u.y>.995||u.y<.005)return vec4(0);
  // 透明度从薄边往里收、往外长：g 小的地方云散掉，大的地方完整
  vec4 t=textureLod(uCd,u,lod);float b=t.g,g=noise(vec2(x*uR.x/uR.y*2.6-uT.z*2.2,H*3.4+uT.x*.007)+3.).x;
  float th=mix(.80-.25*uQ.w,-.20,smoothstep(.24-.12*uQ.w,.66-.12*uQ.w,g)),al=t.a*smoothstep(th,th+.34,b*.60+t.a*.30+.05+(noise(a*vec2(4.2,13.)+vec2(-uT.x*.02,uT.x*.015)+4.).y-.5)*.20+(noise(a*vec2(14.,34.)+vec2(-uT.x*.05,uT.x*.04)).z-.5)*.10)*smoothstep(.10,.22,H)*smoothstep(.995,.95,u.y)*smoothstep(.005,.05,u.y);
  al*=1.-.93*exp(-pow((p.x-uQ.x)/uR.x/.17,2.)*mix(1.,2.2,uQ.w)-pow((h-uCl.w*1.02)/uCl.w/.42,2.));                        // 山顶前面让开
  // 云图三个通道是明暗、厚薄、朝右下（太阳那边）少挡了多少，见 cloud.py
  return vec4(clamp((t.r-.38)/.46+(t.b-.5)*.55,0.,1.),b,0.,al);
}
vec3 sky(vec2 p,float lod){
  float h=(uQ.y-p.y)/uQ.z,x=p.x/uR.x;vec3 c=dome(h,x);vec4 k=cloud(p,lod);
  // 背光的厚处是淡紫灰，往亮处先到玫瑰，最亮的朝光面带一点淡金；霞光弱下去时金色先退
  float s=k.r,go=clamp(.62+(x-.5)*.75-(h-.42)*.55+(uMood.y-.62)*.7,0.,1.);
  vec3 q=mix(vec3(.560,.510,.675),vec3(.865,.640,.710),smoothstep(0.,.55,s));q=mix(q,mix(vec3(.945,.755,.800),vec3(1.0,.835,.735),go),smoothstep(.42,1.,s));
  if(uQ.w>.5){float lf=smoothstep(.82,.38,x);q=mix(q,mix(vec3(.430,.395,.740),mix(vec3(.700,.545,.900),vec3(.905,.665,.930),smoothstep(.40,.95,s)),smoothstep(.05,.55,s)),lf);float lc=lum(c);q*=mix(max(1.,lc*mix(.82,1.10,s)/lum(q)),(lc+mix(-.005,.235,s*(.45+.55*s))*mix(1.,.70,smoothstep(.32,.44,lc)))/lum(q),lf);}                                      // 横屏左边：玫瑰紫，明暗都在「比背后的天亮一点」到封顶之间，起伏才不会被压平
  if(uT.w<1.){float r=length(vec2((x-.80)*.95,h*1.15)),e=smoothstep(0.,1.,uT.w*2.45-r*1.05-.18);q=mix(lum(q)*vec3(.20,.18,.36),q,e);}return mix(c,q,clamp(k.a*mix(.96,.84,uQ.w*smoothstep(.70,.22,x)),0.,.95));
}
float puff(vec2 q,float s){return fbm(q*vec2(1.,2.6)+vec2(-uT.x*s,uT.x*s*.12))*.62+fbm(q*vec2(2.3,5.2)+vec2(-uT.x*s*1.7,-uT.x*s*.2)+5.)*.38;}
// 照片用 Catmull-Rom 取：鼠标一动画面挪零点几个像素，普通取样树叶会发虚
vec4 photo(vec2 u){
  vec2 sz=vec2(textureSize(uLand,0)),s=u*sz;if(fwidth(s.x)>1.28)return vec4(texture(uLand,u,-.5).rgb,texture(uLand,u).a);   // 缩得多时颜色取锐一点，边不取锐，山脊才不起台阶
  vec2 b=floor(s-.5)+.5,f=s-b,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),g=w1+w2,o=w2/g;vec2 t0=(b-1.)/sz,t1=(b+o)/sz,t2=(b+2.)/sz;
  vec4 c=textureLod(uLand,vec2(t1.x,t0.y),0.)*g.x*w0.y+textureLod(uLand,vec2(t0.x,t1.y),0.)*w0.x*g.y+textureLod(uLand,t1,0.)*g.x*g.y+textureLod(uLand,vec2(t2.x,t1.y),0.)*w3.x*g.y+textureLod(uLand,vec2(t1.x,t2.y),0.)*g.x*w3.y;
  return clamp(c/(g.x*w0.y+w0.x*g.y+g.x*g.y+w3.x*g.y+g.x*w3.y),0.,1.);
}
// 山和岸：颜色，盖住多少。前后图：.30 近岸，.42 岬角，.50 对岸，1 富士
vec4 ground(vec2 p,float fine){
  vec2 u=(p-uLa.xy)/uLa.zw;if(u.y<0.)return vec4(0);u.y*=uLb.x;if(u.y>uLb.y)return vec4(0);u=clamp(u,vec2(.0005),vec2(.9995,uLb.y));
  float x=p.x/uR.x,D=uT.w,up=(uQ.y-p.y)/uLa.w;vec4 l=fine>.5?photo(u):texture(uLand,u);float cov=l.a;if(cov<=.004)return vec4(0);
  float dep=clamp((texture(uLand,vec2(u.x,uLb.z+u.y*(1.-uLb.z)/uLb.y)).r-.31)/.69,0.,1.),g=lum(l.rgb),snow=smoothstep(.34,.62,g)*smoothstep(.40,.55,up)*step(.6,dep);
  vec3 m=l.rgb;
  // 雪上的光：右坡的暖光一片亮一片淡，跟着飘过的云；左坡映着天光，也慢慢换颜色
  float sh=noise(vec2(x*3.2-uT.z*3.,up*1.2+uT.x*.013)).y,warm=clamp((m.r-m.b)*2.6,0.,1.)*smoothstep(.36,.55,up);
  m=mix(m,g*vec3(1.02,.94,1.06),warm*(1.-uMood.z)*.75);m*=1.+warm*(uMood.z*.42*smoothstep(.25,.65,sh));
  m*=mix(vec3(1),mix(vec3(.90,.94,1.10),vec3(1.14,1.00,.98),clamp(uMood.x*.7+sh*.5,0.,1.))*(1.10+.20*uQ.w*(1.-warm)),snow);
  vec3 hz=dome(.10,x);m=mix(m,hz*vec3(.62,.60,.82),dep*(.10+.20*smoothstep(.45,.0,up)));                                  // 远山隔着空气
  m*=mix(vec3(1),vec3(.60,.62,.80),uQ.w*(1.-dep)*smoothstep(.62,-.02,x)*.8);
  if(D<1.){float a=smoothstep(0.,1.,D*3.6-.12-(1.-clamp(up,0.,1.))*1.9+(x-.5)*.6);vec3 n=g*vec3(.30,.30,.58)+vec3(.018,.018,.050);m=mix(n,m*(1.+.45*snow*(1.-D)),a);}      // 开场：雪顶先亮，再往下亮开
  float f=smoothstep(.38,.80,puff(vec2(x*uR.x,p.y-uQ.y)/uLa.w*.85,.040))*smoothstep(.0,.5,dep)*exp(-max(up,0.)*5.5)*1.7;                                                       // 山脚、岸林背后的雾
  return vec4(mix(m,hz*vec3(.80,.76,.90),clamp(f,0.,.80)*mix(.25,1.,D)),cov);
}
vec3 world(vec2 p,float fine){vec4 g=ground(p,fine);if(g.a>=.996)return g.rgb;return mix(sky(p,0.),g.rgb,g.a);}
// 贴着湖面流的薄雾：岸线上下都有，跟着岸线高低走。岸线两边必须一样浓，再慢慢淡下去，不然水边就是一条台阶线
vec2 mist(vec2 p){
  float e=(uQ.y+low(p.x)-p.y)/uLa.w,x=p.x/uLa.w,n=puff(vec2(x*.80,e*1.5),.055),t=.085+.12*noise(vec2(x*.7-uT.x*.028,2.)).x;
  return vec2(smoothstep(.26,.72,n)*(e>0.?exp(-pow(e/t,2.)):exp(-pow(e/.050,2.))*mix(.72,1.,smoothstep(-.030,0.,e)))*mix(.2,1.,uT.w),n);
}
vec4 haze(vec2 p){vec2 m=mist(p);return vec4(dome(.13,p.x/uR.x)*(.66+.30*smoothstep(.4,.8,m.y)),m.x*.80);}
vec3 fog(vec3 c,vec2 p){vec4 h=haze(p);return mix(c,h.rgb,h.a);}
`;
  var mirP = G.program(WORLD + `
out vec4 o;uniform vec2 uMz;
void main(){vec2 u=gl_FragCoord.xy/uMz,p=vec2(uMirR.x+u.x*uMirR.y,uMirR.w-u.y*uMirR.z);o=vec4(fog(world(p,0.),p),1);}`);

  // —— 整幅：上面是景，下面是水 ——
  var RN = 7, main = G.program(WORLD + X.lake.replace('uniform vec4 uMirR;', 'float gUp;').replace('max(r.y,0.)', 'max(r.y-gUp,0.)').replace(/uSt/g, 'uT') + `
out vec4 o;
uniform vec4 uTx[2];         // 字块的位置，见 gl.js 的 G.text()
uniform vec4 uRp[${RN}];     // 涟漪：水面上的 x、z，过了几秒，多大
uniform vec4 uGd;            // 没滚动时的地平线 y、地平线以下多高，页面滚过几屏，手机 1
vec3 cap(vec3 c,float top,float m){float l=dot(c*c,vec3(.2126,.7152,.0722))+1e-4,k=l*pow(1.+pow(l/top,4.),-.25);return c*mix(1.,sqrt(k/l),m);}   // 亮处柔和封顶，暗处不动
float near(vec2 p,vec2 r){float m=0.;for(int i=0;i<2;i++){vec2 d=max(abs(p-uTx[i].xy)-uTx[i].zw,0.);m=max(m,1.-smoothstep(0.,1.,length(d/r)));}return m;}
void main(){
  vec2 p=at(gl_FragCoord);vec3 c;
  if(p.y<uQ.y){c=world(p,1.);if(p.y>uQ.y-.10*uR.y)c=fog(c,p);}
  else{
    float dy=max(p.y-uQ.y,.3),z=uLk.y/dy;vec2 w=vec2((p.x-uLk.x)/uLk.y*z,z+uLk.z),d=vec2(0),wv;float ring=0.,fine=smoothstep(.5,2.,.042*dy/z*uR.z);   // fine：远处一圈波挤进不到一个点里，会碎成一排点，淡掉
    for(int i=0;i<${RN};i++){vec4 q=uRp[i];if(q.w<=0.)continue;vec2 e=(w-q.xy)*tame(q.y,120.);float r=length(e),R=q.z*.145,s=.045+q.z*.030,a=exp(-pow((r-R*.80)/s,2.))*q.w*exp(-q.z*.50)*smoothstep(0.,.22,q.z)*smoothstep(R+.03,R,r)*fine;if(a<.004)continue;
      float f=sin((r-R)*(150./(1.+q.z*.35)));d+=e/max(r,.001)*f*a*.050;ring+=f*a;}
    // 近岸比水平线低 lo：倒影从它自己的水边翻下去，所以取样整体抬高两倍的 lo，越往近处越不用抬
    float lo=low(p.x),ds=max(dy-lo,0.),hs=ds/uR.y;gUp=2.*lo*smoothstep(.30,.02,hs);c=lake(p,d,wv);
    // 紧贴岸脚是一面清楚的镜子，亮度和颜色跟岸上一样；离开岸才被波纹上下拉长、沉下去
    float sw=(noise(vec2(w.x*.9,log2(z)*34.)+vec2(uT.x*.10,uT.x*.5)).x-.5)*.9+(noise(vec2(w.x*2.3,log2(z)*90.)+vec2(-uT.x*.16,uT.x*.9)).y-.5)*.7;
    vec2 q=vec2(p.x+sw*uR.y*.005*smoothstep(0.,.012,hs),dy*1.03+sw*uR.y*.0020*smoothstep(0.,.010,hs));c=mix((mirror(q,0.)+mirror(q+vec2(0.,uR.y*.003+ds*.30),1.)+mirror(q-vec2(0.,ds*.22),1.))/3.,c,smoothstep(.002,.060,hs));
    float el=dy/uR.y,x=p.x/uR.x,py=p.y/uR.y+uGd.z,e0=clamp((py*uR.y-uGd.x)/uGd.y,0.,1.6);                                   // e0：在第一屏里离地平线多深，跟着页面走
    // 越靠近脚下，倒影越淡、水越深，整幅横着一样，看不出是为字压的
    float k=mix(.94,.80,smoothstep(0.,.14,e0));k=mix(k,.40,smoothstep(.10,.38,e0));k=mix(k,.27,smoothstep(.36,.62,e0));k=mix(k,.20,smoothstep(.60,1.,e0));k=mix(k,.26,smoothstep(1.,1.5,e0));
    k*=mix(1.,mix(.66,1.18,smoothstep(.0,.95,x)),uQ.w*smoothstep(.05,.45,e0));
    vec3 tint=mix(vec3(1.),vec3(.95,.87,1.12),smoothstep(.06,.34,e0));c=mix(c,lum(c)*vec3(1.02,.90,1.16),.30*smoothstep(.06,.36,e0)*(1.-.7*uQ.w*smoothstep(.35,.95,x)));tint=mix(tint,vec3(1.03,.96,.98),.75*uQ.w*smoothstep(.35,.95,x));
    c=c*k*tint+vec3(.040,.036,.082)*smoothstep(.12,.6,e0)*mix(.4,1.,uT.w);
    c*=1.+clamp(wv.y*7.,-.20,.34)*mix(1.,.7,smoothstep(.2,.8,e0));c+=ring*vec3(.30,.24,.27)*(.35+k);
    float dp=smoothstep(.80,1.35,e0);c=mix(c,vec3(.094,.078,.182)*(.80+.40*noise(vec2(p.x/uR.y*1.6+uT.x*.02,py*2.2)).x+.10*lum(c)),dp*.74);                // 第二屏：水深下去，倒影只剩隐约几分
    // 岸：照片里的草滩和草沿，画在水前面；草沿底下窄窄一点暗，断断续续
    c*=1.-.40*exp(-ds/(uR.y*.0016))*smoothstep(.30,.72,noise(vec2(p.x/uR.y*34.,3.)).x)*mix(.5,1.,uT.w);
    // 离岸稍远，零零散散几道短而薄的亮纹映着天光：粗细跟着远近走（越远越细，细过一个点就淡掉），不连成片，也不贴着岸
    vec2 gp=vec2((p.x-uLk.x)/uR.y,log2(dy/uR.y));float gl=noise(vec2(gp.x*30.+uT.x*.10,gp.y*58.-uT.x*.30)).z*.62+noise(vec2(gp.x*71.-uT.x*.15,gp.y*83.+uT.x*.24)+7.).y*.38,gn=noise(vec2(gp.x*4.5-uT.x*.03,gp.y*3.+uT.x*.02)+3.).x;
    c=mix(c,dome(.09,x)*vec3(.80,.74,.84)*mix(1.,mix(.62,1.,smoothstep(-.1,.7,x)),uQ.w),.36*smoothstep(.64,.86,gl)*smoothstep(.42,.72,gn)*smoothstep(.6,1.5,dy*uR.z/84.)*smoothstep(.010,.030,hs)*smoothstep(.090,.030,hs));
    // 倒影里已经有雾，贴着岸的水面不能再叠满一层，不然水边比岸上亮出一道；离岸几个像素才慢慢加上
    if(dy<.06*uR.y){vec4 h=haze(p);c=mix(c,h.rgb,h.a*mix(.60,1.,smoothstep(0.,.009,hs)));if(dy<uLa.z*.0125){vec4 g=ground(p,1.);c=mix(c,mix(g.rgb,h.rgb,h.a),g.a);}}
  }
  if(p.y>uQ.y){float m=near(p,vec2(uR.x*.5,uR.y*.10));c=cap(c,.150,m*m);c=cap(c,.105,smoothstep(-.10,.16,p.y/uR.y-(1.-uGd.z)));}
  else if(uQ.w>.5){c=cap(c,.135,1.-smoothstep(50.,190.,p.y+uGd.z*uR.y));float q=smoothstep(.62,.36,p.x/uR.x);c=cap(c,.196,q*(1.-smoothstep(.0,.16,p.y/uR.y+uGd.z-.38)));float m=near(p,vec2(uR.x*.12,uR.y*.16));c=cap(c,.170,m*m);}   // 横屏：左半边的天横着收住；字背后的亮云、手机横放时压到的山再收一点
  o=vec4(dither(clamp(c,0.,1.),gl_FragCoord.xy,fract(uT.x)),1.);
}`);

  // —— 枫枝：每一枝一张细网格，绕着自己的挂点弯。弯多少 = 过去两秒的风 × 一根弹簧的回响；枝上每一小簇再各有自己的一根弹簧，叶子各自颤 ——
  var NX = 14, NY = 10, NF = FR.length;
  var PUT = `
uniform float uMi;   // 1 是画进倒影小图
vec4 put(vec2 p){return uMi>.5?vec4((p.x-uMirR.x)/uMirR.y*2.-1.,(uMirR.w-p.y)/uMirR.z*2.-1.,0,1):vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0,1);}
`;
  var maple = G.program(X.noise + `
in vec2 q,pp,lo;in vec4 k,e;out vec4 o;uniform sampler2D uI;uniform vec4 uT;uniform vec3 uR,uMood;uniform vec4 uQ,uTp;uniform float uMi;   // k：虚多少，明暗，此刻的风，种子；e：层，一片叶子多大（图集像素），离挂点多远，透光；uTp：顶上收暗到多深，页面滚了多少
void main(){
  vec2 px=q*vec2(${ATLAS}.),n=(noise(px/e.y+k.w*37.+vec2(uT.x*.55,-uT.x*.4)).xy-.5)*.030+(noise(px/e.y+k.w*53.+vec2(-uT.x*2.3,uT.x*1.7)).zw-.5)*.075*min(k.z,1.3);                                      // 一片片叶子大小的格子，各颤各的
  vec4 t=textureLod(uI,q+n*e.y/vec2(${ATLAS}.),k.x);
  if(e.x>2.5)t.a=smoothstep(.07,.62,t.a);float a=t.a*smoothstep(0.,e.y>40.?.17:.035,lo.y);if(a<.004)discard;
  vec2 gv=px/(e.y*1.25)+k.w*91.;float g=mix(noise(gv+vec2(-uT.x*.35,uT.x*.27)).z,noise(gv+vec2(-uT.x*1.7,uT.x*1.3)+8.).x,clamp(k.z*.6,0.,.7)),L=dot(t.rgb,vec3(.3,.59,.11)),x=pp.x/uR.x,h=(uQ.y-pp.y)/uQ.z;
  // 逆光：越靠右下、越靠外沿越透亮；叶子一翻，亮度就变
  float sun=e.w*(.62+.75*g)*mix(.80,1.22,smoothstep(1.1,.25,h))*mix(.86,1.10,smoothstep(-.1,1.,x));
  t.g*=e.z;vec3 c=t.rgb*k.y*mix(vec3(.62,.52,.74),vec3(1.04,.96,.86),clamp(sun*.75,0.,1.));
  c+=t.rgb*t.rgb*vec3(.52,.62,.20)*sun*(.60+.35*uMood.y)*smoothstep(.10,.42,t.r)*k.y;c.r-=.55*max(c.r-.80,0.);
  c*=mix(1.,uTp.x,smoothstep(uTp.y,uTp.y*.35,pp.y+uTp.z));                                                                       // 顶栏压着的那一条，枝叶自己背着光
  float D=uT.w,li=smoothstep(0.,1.,D*2.6-.80-(1.-x)*.42-h*.38);c=mix(L*vec3(.16,.13,.30)+t.rgb*vec3(.10,.05,.09)+vec3(.010,.008,.028),c,li);
  o=vec4(c*mix(1.,.78,uMi),1.)*a;}`, X.noise + PUT.replace('uniform float uMi;', 'uniform vec3 uR;uniform vec4 uMirR,uQ;uniform float uMi;') + `
layout(location=0) in vec4 a;layout(location=1) in vec4 b;   // a：挂点 x y（概念图像素），画多宽，哪一片（负数左右翻）；b：转多少，层，明暗，种子
uniform vec4 uT,uGu,uCm,uF[${NF + 1}];uniform vec2 uAx[${NF}];out vec2 q,pp,lo;out vec4 k,e;   // uCm：横着一个单位几个 CSS 像素，竖着几个，页面滚了多少，中线；uGu：两阵风各自的前沿和大小
float wind(float x,float y,float d){
  float t=uT.x-d,n=noise(vec2(x*1.7-t*.30,y*1.3+t*.05)).x,w=.05+.42*smoothstep(.34,.88,n);
  for(int i=0;i<2;i++){vec2 s=i==0?uGu.xy:uGu.zw;float u=s.x-d*.62-x-(noise(vec2(y*4.,x*3.)).y-.5)*.12;w+=s.y*1.75*smoothstep(0.,.20,u)*exp(-max(u,0.)*1.7);}return w;}
float spring(float x,float y,float om,float z){float B=0.;for(int i=0;i<9;i++){float d=.12+.27*float(i);B+=wind(x,y,d)*sin(om*d)*exp(-z*d);}return B*.27*(z*z+om*om)/om;}
mat2 rot(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
void main(){
  int g=gl_VertexID/6,m=gl_VertexID%6;ivec2 c=ivec2(g%${NX},g/${NX})+ivec2(m==1||m==2||m==4,m==2||m==4||m==5);lo=vec2(c)/vec2(${NX},${NY});
  int id=int(abs(a.w)+.5);vec4 r=uF[id];float f=sign(a.w+.5),ax=uAx[id].x,sc=sqrt(uCm.x*uCm.y),K=a.z*sc/r.z,big=step(5.5,float(id)),sd=b.w;
  float par=b.y<.5?.94:b.y<1.5?1.:b.y<2.5?1.05:1.22;vec2 A=vec2(uCm.w+a.x*uCm.x,a.y*uCm.y-uCm.z*par);                              // 近的滚得快一点
  vec2 l=vec2((lo.x*r.z-ax)*f,lo.y*r.w)*K;l=rot(b.x)*l;float R=length(l)/(r.w*K),S=r.w*K;
  float wx=A.x/uR.x,wy=(A.y+uCm.z)/uR.y,om=mix(2.5,1.35,big)*(.85+.4*sd),B=spring(wx,wy,om,mix(.95,.72,big))-.16;
  l=rot(-B*mix(.42,.27,big)*(.45+.55*min(R,1.6)))*l;vec2 P=A+l;
  // 枝上一小簇一小簇：位置决定哪根弹簧，快慢、方向都不同
  vec2 cell=l/(S*mix(.60,.46,big))+sd*31.;vec4 n=noise(cell),n2=noise(cell*1.9+9.);float om2=mix(3.1,5.4,n.x),B2=spring(mix(wx,P.x/uR.x,.45)+n.y*.05,wy+n.z*.6,om2,1.25)-.14,rr=smoothstep(.10,.75,R);
  P+=rr*S*mix(1.,.50,big)*(vec2(.090,.030)*(n.w*1.4-.1)*B2+vec2(.030,.090)*(n2.x-.5)*2.*B2+.0045*vec2(sin(uT.x*(1.1+n.x)+n.y*40.),cos(uT.x*(1.4+n2.y)+n.z*40.)));
  pp=P;q=(r.xy+lo*r.zw)/uF[${NF}].xy;float now=wind(P.x/uR.x,P.y/uR.y,.06);
  k=vec4(clamp(log2(r.w*uF[${NF}].z/max(S*(uMi>.5?.42:uR.z),1.))-.30+(b.y>2.5?3.1:b.y<.5?.7:0.)+uMi*.6,0.,5.),b.z*(b.y<.5?.60:b.y>2.5?.80:1.),now,sd);e=vec4(b.y,mix(46.,34.,big),mix(.86,1.,big),b.y<.5?.35:1.);
  gl_Position=put(P);
}`);

  // —— 单片的叶子：空中的、浮着的、倒影，同一种小网格，三根轴由 CPU 算好 ——
  var MAX = 120, LS = 6, leafB = new Float32Array(MAX * 16), lvbo = gl.createBuffer(), lvao = gl.createVertexArray(), ln = 0;
  var leaf = G.program(X.noise + `
in vec2 q,g;in vec4 k,e;flat in vec4 fr;out vec4 o;uniform sampler2D uI;uniform vec4 uT;   // k：亮，不透明，虚，倒影 1；e：透光，种子，浮着 1，弧度
void main(){
  vec2 u=q;if(k.w>.5)u.x+=(noise(vec2(gl_FragCoord.y*.07,uT.x*1.3+e.y*9.)).x-.5)*.010;
  // 叶子转到侧面，叶尖不到一个点粗：只取点中心会漏成一串碎点，所以在一个点里取八处平均，细的地方自然淡下去。正面的叶子八处收成一处，尖角不变
  vec2 dx=dFdx(q),dy=dFdy(q),sz=vec2(textureSize(uI,0));float ft=max(length(dx*sz),length(dy*sz)),w=smoothstep(1.4,2.4,ft/exp2(k.z))*.125;
  vec4 t=vec4(0);for(int i=0;i<8;i++){vec4 s=textureLod(uI,clamp(u+(dx*(float(i)-3.5)+dy*(float(i*5%8)-3.5))*w,fr.xy,fr.zw),k.z);t+=vec4(s.rgb*s.a,s.a);}t.rgb/=max(t.a,.001);t.a*=.125;
  if(e.z<.5){float n=max(length(dx),length(dy))/length(fr.zw-fr.xy);t.a*=mix(1.,smoothstep(0.,.7,t.a),smoothstep(.12,.30,n))*smoothstep(.55,.16,n);}   // n：一个点横跨叶子的几分之几，卷到不足几个点厚的那一段也淡掉
  float a=t.a*k.y;if(a<.004)discard;float r=dot(g,g),L=dot(t.rgb,vec3(.3,.59,.11));
  vec3 c=t.rgb*k.x*(1.+e.w*(r*2.-.35));c+=t.rgb*t.rgb*vec3(1.1,.9,.35)*e.x;
  if(e.z>.5)c=mix(c,L*vec3(.62,.50,.86)*k.x,.16)+vec3(.10,.07,.09)*smoothstep(.10,.30,r)*(noise(g*5.+e.y*9.).x)*k.x*.8;                     // 湿的叶面映一点天光
  if(k.w>.5)c=c*vec3(.50,.40,.56);
  c=mix(L*vec3(.14,.12,.28),c,smoothstep(.12,.85,uT.w));o=vec4(c,1.)*a;}`, `
layout(location=0) in vec4 a;layout(location=1) in vec4 b;layout(location=2) in vec4 c;layout(location=3) in vec4 d;   // a：中心、横轴；b：竖轴、翘起的轴；c：哪一片，亮，不透明，虚；d：翘多少，倒影，透光，种子（负的是浮着）
uniform vec3 uR;uniform vec4 uF[${12 + 1}];out vec2 q,g;out vec4 k,e;flat out vec4 fr;
void main(){int n=gl_VertexID/6,m=gl_VertexID%6;ivec2 i=ivec2(n%${LS},n/${LS})+ivec2(m==1||m==2||m==4,m==2||m==4||m==5);vec2 lo=vec2(i)/${LS}.;vec4 r=uF[int(c.x+.5)];
  g=(lo-vec2(.5,.45))*vec2(r.z/r.w,1.);float up=d.x*(dot(g,g)*3.2-.22+g.x*g.y*1.1);vec2 p=a.xy+a.zw*g.x-b.xy*g.y+b.zw*up;
  fr=vec4(r.xy,r.xy+r.zw)/uF[12].xyxy;q=(r.xy+lo*r.zw)/uF[12].xy;float th=abs(a.z*b.y-a.w*b.x)/max(length(a.zw),length(b.xy))*uR.z;k=vec4(c.y,c.z*(d.w<0.?1.:smoothstep(.4,2.,th)),clamp(log2(r.w/max(length(a.zw)*uR.z,1.))-.3+c.w,0.,5.),d.y);e=vec4(d.z,abs(d.w),step(d.w,0.),d.x);gl_Position=vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0,1);}`);
  gl.bindVertexArray(lvao); gl.bindBuffer(gl.ARRAY_BUFFER, lvbo); gl.bufferData(gl.ARRAY_BUFFER, leafB.byteLength, gl.DYNAMIC_DRAW);
  [0, 1, 2, 3].forEach(function (i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null);

  // —— 图：只下当前这套 ——
  var sp = G.image('scenes/maple-fuji/sprays.avif', { alpha: true, mip: true, aniso: true, hd: 'scenes/maple-fuji/sprays-4k.avif' }), lv = G.image('scenes/maple-fuji/leaves.avif', { alpha: true, mip: true }), cd = G.image('scenes/maple-fuji/cloud.avif', { alpha: true, mip: true, repeat: true });
  var both = Promise.all([sp.ready, lv.ready, cd.ready]), sets = {}, frames = new Float32Array((NF + 1) * 4), axes = new Float32Array(NF * 2), lframes = new Float32Array(13 * 4);
  FR.forEach(function (f, i) { frames.set(f.slice(0, 4), i * 4); axes[i * 2] = f[4]; }); frames.set(ATLAS, NF * 4); LF.forEach(function (f, i) { lframes.set(f.slice(0, 4), i * 4); }); lframes.set(LATLAS, 48);
  function load(k) {
    if (sets[k]) return sets[k];
    var d = sizes[k], o = sets[k] = { ok: false, land: G.image(k === 'p' ? 'scenes/maple-fuji/land-p.avif' : 'scenes/maple-fuji/land-l.avif', { alpha: true, mip: true, hd: k === 'l' && 'scenes/maple-fuji/land-l-4k.avif' }), shore: line(d.shore) };
    var rows = d.boughs.slice().sort(function (a, b) { return a[5] - b[5]; }), A = [];
    rows.forEach(function (b, i) { A.push(b[1] - d.w / 2, b[2], b[3], b[0], b[4] * Math.PI / 180, b[5], b[6], (i * .618 + .17) % 1); });
    o.n = rows.length; o.back = rows.filter(function (b) { return b[5] < 3; }).length; o.vao = gl.createVertexArray(); gl.bindVertexArray(o.vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(A), gl.STATIC_DRAW);
    [0, 1].forEach(function (i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null);
    o.ready = Promise.all([both, o.land.ready]).then(function () { o.ok = true; }); return o;
  }

  var water = SceneGL.water(G, { sizeA: 1.7, sizeB: .36, slopeA: .013, slopeB: .017, g: .10, dir: [.25, -1], waves: 24, seed: 41 });
  var ms = G.phone ? 512 : 1024, mir = G.target(ms, ms, { mip: true });

  // —— 取景 ——
  var L = {}, set = null;
  G.onresize = function () {
    var W = G.W, H = G.H, a = W / H, k = a < 1 ? 'p' : 'l', d = sizes[k]; L.key = k; L.d = d;
    L.yH = H * (k === 'l' ? (W < 761 && H > 560 ? Math.min(.577, 1 - 384 / H) : .577) : W < 761 ? Math.min(.545, 1 - (H > 700 ? 452 : 360) / H) : .545 - Math.max(0, a - .5625) * .32);   // 手机和窄的方窗口：字块高度固定，商标要整个落在水面上
    if (opt.members) L.yH = H * .42;   // 成员目录：字在画面中间，水面抬高，富士停在标题上面
    L.lw = k === 'p' ? Math.max(W * 1.03, H * .60) : Math.max(W * 1.03, H * 1.72); L.Q = k === 'p' ? L.yH : L.yH * 1.30; L.F = k === 'p' ? W : W * .62;
    L.ux = W / d.w; L.uy = Math.min(L.ux * 1.25, L.yH / d.hz * (k === 'p' && W < 761 ? .90 : 1)); L.u = Math.max(.42, Math.min(1.5, Math.sqrt(L.ux * L.uy)));
    if (set && load(k) !== set) load(k).ready.then(function () { set = load(L.key); });   // 转屏：另一套下好再换
  };
  var rnd = function (a, b) { return a + Math.random() * (b - a); }, ease = function (x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

  // —— 叶子 ——
  var air = [], lake = [], rings = new Float32Array(RN * 4), rip = [], SIZE = .092, side = [], when = 0;
  function free(x, y, m) {   // 第一屏里这一点离字够不够远（CSS 像素，没滚动时）
    for (var i = 0; i < 2; i++) { var s = L.box, k = i * 4; if (s && Math.abs(x - s[k]) < s[k + 2] + m && Math.abs(y - s[k + 1]) < s[k + 3] + m * .7) return false; } return Math.abs(x - G.W / 2) > 34 + m || y < G.H - 62 - m;
  }
  function pose(f, spin, tilt, bank, size) {   // 三根轴投到屏上：先在叶面里转，再前后仰、左右倾
    var cs = Math.cos(spin), ss = Math.sin(spin), ct = Math.cos(tilt), st = Math.sin(tilt), cb = Math.cos(bank), sb = Math.sin(bank);
    f.a = [size * (cs * cb), size * (-ss * ct - cs * sb * st)]; f.b = [size * (-ss * cb), size * (-cs * ct + ss * sb * st) * -1]; f.b = [size * ss * cb, size * (cs * ct - ss * sb * st)]; f.n = [size * sb, -size * st * cb]; f.face = ct * cb;
  }
  function push(x, y, f, id, br, al, blur, curl, ref, thru, seed) { if (ln < MAX && al > .004) { leafB.set([x, y, f.a[0], f.a[1], f.b[0], f.b[1], f.n[0], f.n[1], id, br, al, blur, curl, ref, thru, seed], ln * 16); ln++; } }
  function float(x, y, o) {   // 屏上的一点（没滚动时）换成水面上的位置
    var dy = Math.max(4, y - L.yH), z = L.F / dy; return Object.assign({ x: (x - G.W / 2) / L.F * z, z: z, id: Math.floor(rnd(0, 12)), s: rnd(.78, 1.18), spin: rnd(0, 6.28), vs: rnd(-.05, .05), p: rnd(0, 6.28), curl: rnd(.10, .26), a: 1, t: G.t, vx: rnd(.004, .009), vz: rnd(-.002, .002) }, o || {});
  }
  function begin() {
    lake = []; air = []; rip = []; var d = L.d, W = G.W, H = G.H, kx = W / d.w, bot = d.h - d.hz;
    d.still.forEach(function (s, i) { if (G.phone && i % 2) return; var x = W / 2 + (s[0] - d.w / 2) * kx, y = L.yH + (s[1] - d.hz) / bot * (H - L.yH); if (free(x, y, 26 * L.u + 10)) lake.push(float(x, y)); });
    if (lake.length < 5) [[.09, .965], [.86, .955], [.95, .985], [.93, .15], [.06, .24], [.90, .27]].forEach(function (s) { var x = s[0] * W, y = L.yH + s[1] * (H - L.yH); if (free(x, y, 12)) lake.push(float(x, y)); });   // 小屏：字占得多，放几片在四角
    side = []; for (var i = 0; i < (G.phone ? 6 : 9); i++) side.push({ s: i % 2 ? 1 : -1, y: ((i + rnd(-.3, .3)) / (G.phone ? 6 : 9) * 1.2 + (i % 2) * .08) % 1.2, w: rnd(0, 1), id: Math.floor(rnd(0, 12)), z: rnd(.7, 1.15), spin: rnd(0, 6.28), vs: rnd(-.04, .04), p: rnd(0, 6.28), curl: rnd(.12, .26) });
    when = G.t + (opt.intro ? 2.2 : .5);
  }
  function drop(o) {   // 从枝头松开一片：先定好落到水上哪一点
    var d = L.d, W = G.W, H = G.H, tip = o.tip || d.tip[Math.floor(rnd(0, d.tip.length))], x0 = W / 2 + (tip[0] - d.w / 2) * L.ux + rnd(-30, 30) * L.u, y0 = tip[1] * L.uy - 14 * L.u, x1, y1, i = 0;
    if (o.to) { x1 = W / 2 + (o.to[0] - d.w / 2) * L.ux; y1 = L.yH + (o.to[1] - d.hz) / (d.h - d.hz) * (H - L.yH); if (W < 761) { x1 = W * .86; y1 = L.yH + (H - L.yH) * .10; } }   // 手机上原来的位置有字：落到商标右上方的水面
    else do { x1 = Math.max(.03, Math.min(.97, x0 / W + rnd(-.16, .34))) * W; y1 = L.yH + (H - L.yH) * (Math.random() < .3 ? rnd(.07, .20) : rnd(.24, .96)); if (i > 5) x1 = (Math.random() < .5 ? rnd(.02, .20) : rnd(.80, .98)) * W; } while (!free(x1, y1, 34 * L.u + 14) && i++ < 14);
    var f = float(x1, y1, { s: rnd(.8, 1.15) }), near = !o.to && !o.many && Math.random() < .16; if (near) { x0 = (L.key === 'l' || Math.random() < .5 ? rnd(.80, .92) : rnd(.03, .12)) * W; x1 = x0 + rnd(-.03, .06) * W; }   // 贴着镜头的只从两边落，不经过字
    air.push(Object.assign(f, { x0: x0, y0: y0, x1: x1, y1: y1, T: o.T || rnd(7.5, 11) * (o.many ? .62 : 1), t: G.t + (o.wait || 0), w1: rnd(1.5, 2.6) * (Math.random() < .5 ? -1 : 1), w2: rnd(1.3, 2.3), w3: rnd(.8, 1.7), sway: rnd(.5, 1.15), near: near, s0: rnd(.80, 1.15), push: o.many ? rnd(.10, .30) : 0 }));
  }
  var out = {}, U = { a: 0 };
  function leaves(t, dt, page, yH, wv) {
    var W = G.W, H = G.H, F = L.F, fwd = L.fwd, i, f, dy, sz, x, y, px = page * H, D = L.D; ln = 0;
    // 浮着的：水面坐标，慢慢往右漂，风一来推一把
    for (i = lake.length - 1; i >= 0; i--) {
      f = lake[i]; var n = Math.sin(t * .13 + f.p) * .003; f.x += dt * (f.vx + n + wv * .055); f.z += dt * (f.vz + Math.cos(t * .11 + f.p * 2) * .002); f.spin += dt * (f.vs + wv * .5 * (f.p > 3 ? 1 : -1));
      var z = f.z - fwd; if (z < .12) continue; dy = F / z; x = L.cx + f.x * dy; y = yH + dy; sz = dy * SIZE * f.s; var y0 = L.yH + F / f.z, x0 = W / 2 + f.x * F / f.z;
      if (x0 > W + 90 || x0 < -90 || y0 < L.yH + 8) { lake.splice(i, 1); continue; }
      var ok = free(x0, y0, sz * .55 + 6) ? 1 : 0; f.a += ((f.gone ? 0 : ok) - f.a) * (1 - Math.exp(-dt / (f.gone ? 2.5 : 1.2))); if (f.gone && f.a < .01) { lake.splice(i, 1); continue; }
      if (y < -90 || y > H + 90) continue; var tl = Math.acos(Math.min(.90, .16 + dy / F * .74)), bk = Math.sin(t * 1.1 + f.p) * .06 + wv * .10 * Math.sin(t * 5 + f.p), dk = ease((y0 - L.yH) / (H - L.yH) * 1.1), br = (.98 - .34 * dk) * (.35 + .65 * D);
      pose(U, f.spin, tl, bk, sz); f.at = [x, y, f.id, br]; f.u = U.a.concat(U.b, U.n);
      out = { a: U.a, b: U.b, n: [-U.n[0], -U.n[1]] }; push(x, y + sz * .035, out, f.id, br * .62, f.a * .55, 1.1, f.curl * 1.5, 1, 0, f.p); push(x, y, U, f.id, br, f.a, 0, f.curl, 0, .10, -f.p - .1);
    }
    // 空中的
    for (i = air.length - 1; i >= 0; i--) {
      f = air[i]; var q = (G.t - f.t) / f.T; if (q < 0) continue;
      if (q >= 1) { air.splice(i, 1); if (!f.near) { f.t = G.t; f.a = 1; f.spin = f.last; lake.push(f); rip.unshift({ x: f.x, z: f.z, t: G.t, a: f.s }); rip.length = Math.min(rip.length, RN); if (lake.length > (G.phone ? 14 : 27)) { var old = lake.find(function (l) { return !l.gone; }); if (old) old.gone = 1; } } continue; }
      var tt = G.t - f.t, land = f.near ? 0 : ease((q - .84) / .16), y1 = f.near ? H * 1.25 : f.y1, X = q + .10 * Math.sin(q * 6.28) * (1 - q), Y = Math.pow(q, 1.18) + .018 * Math.sin(tt * f.w2 * 1.0 + f.p) * (1 - q) * Math.min(1, q * 6), s1 = (F / f.z) * SIZE * f.s, s0 = 46 * L.u * f.s0;
      dy = Math.max(6, y1 - L.yH); sz = f.near ? s0 * (1.3 + 1.7 * q) : s0 + (s1 - s0) * ease(q * 1.05); x = f.x0 + (f.x1 - f.x0) * X + Math.sin(tt * f.w2 + f.p) * sz * f.sway * 1.25 * (1 - land) * Math.min(1, q * 7) + f.push * W * Math.sin(Math.min(1, q * 1.6) * 3.14) * .35; y = f.y0 + (y1 - f.y0) * Y;
      var par = 1 - .0 * q, sy = y - px * (f.near ? 1.15 : par * (.97 + .03)), sp = f.p + tt * f.w1 * .55 * (1 - land * .0), flat = Math.acos(Math.min(.90, .16 + dy / F * .74));
      var ti = .30 + 1.15 * Math.sin(tt * f.w2 + f.p + 1.2) + (f.near ? 0 : 0), ba = 1.05 * Math.sin(tt * f.w3 + f.p * 2); ti += (flat - ti) * land; ba *= 1 - land; f.last = sp; pose(U, sp, ti, ba, sz);
      var al = Math.min(1, q * 14) * (f.near ? .92 * Math.min(1, (1 - q) * 6) : 1), lit = (.62 + .55 * Math.abs(Math.sin(tt * f.w2 * .5 + f.p))), hid = free(x, y, sz * .4) ? 1 : 0; f.h = f.h === undefined ? hid : f.h + (hid - f.h) * (1 - Math.exp(-dt / .35)); al *= .06 + .94 * f.h;
      lit += (.98 - .34 * ease((y1 - L.yH) / (H - L.yH) * 1.1) - lit) * land;
      if (!f.near) { var ry = 2 * y1 - y + 0, rs = sz * .92; if (ry < H + rs) { out = { a: [U.a[0], -U.a[1]], b: [U.b[0], -U.b[1]], n: [U.n[0], -U.n[1]] }; push(x, ry - px, out, f.id, .52, al * (.18 + .42 * ease((q - .55) / .4)), 1.4, f.curl, 1, 0, f.p); } }
      push(x, sy, U, f.id, lit * (.4 + .6 * D), al, f.near ? 2.2 : .15, f.curl * (1 + .6 * Math.sin(tt * 3 + f.p)), 0, .55 * (1 - land) + .10 * land, f.p + .1);
    }
    // 第二屏：几片从两侧漂过，不从字后面穿
    var v = G.v; if (v > .12) {
      var text = Math.min(W, W > 999 && W < H ? 1040 : W < H ? 860 : 1240), gap = (W - text) / 2 + (W < 761 ? 20 : 44);
      side.forEach(function (s) {
        s.y -= dt * (.008 + .006 * s.w); if (s.y < -.08) s.y += 1.2; s.spin += dt * (s.vs + wv * .5); var size = Math.min(118, 62 + 60 * s.w) * L.u * s.z, room = Math.max(8, gap - size * .55 - 10), xx = room < 30 ? size * (.16 * s.w - .06) : 6 + room * (.12 + .78 * s.w), yy = H * s.y + (1 - v) * H * 1.0 - G.more * H * .9 + Math.sin(t * .5 + s.p) * 5;
        if (yy < -120 || yy > H + 120) return; pose(U, s.spin, Math.acos(.80), Math.sin(t * .9 + s.p) * .07, size); var X0 = W / 2 + s.s * (W / 2 - xx), al = ease((v - .12) / .3) * (W < 761 ? .8 : 1);
        out = { a: U.a, b: U.b, n: [-U.n[0], -U.n[1]] }; push(X0, yy + size * .04, out, s.id, .5, al * .5, 1.1, s.curl * 1.5, 1, 0, s.p); push(X0, yy, U, s.id, .66, al, 0, s.curl, 0, .08, -s.p - .1);
      });
    }
    rings.fill(0); rip.forEach(function (r, i) { rings.set([r.x, r.z, G.t - r.t, G.t - r.t < 7 ? r.a * 1.05 : 0], i * 4); });
  }

  // —— 每一帧 ——
  var T0 = 40, born = -1, drift = 0, gust = [[-9, 0], [-9, 0]], breath = 9, C = {}, once = false;
  function blow(m) { gust.shift(); gust.push([G.t, m]); }
  G.frame = function () {
    if (!set || !set.ok || set !== sets[L.key]) return;
    var W = G.W, H = G.H, t = G.t + T0, dt = G.dt, d = L.d, v = G.v, it = opt.intro ? (born < 0 ? 0 : G.t - born) : 99, P = L.key === 'p', D = it > 20 ? 1 : ease((it - .4) / 5) * .5 + Math.max(0, Math.min(1, (it - .4) / 5)) * .5, page = v + G.more;
    var yH = L.yH - page * H - G.my * 3, cx = W / 2 - G.mx * 3, lh = L.lw * d.land[0], bx = G.text(); if (!L.box) L.box = new Float32Array(8); for (var j = 0; j < 8; j++) L.box[j] = bx[j]; L.box[1] += scrollY; L.box[5] += scrollY;
    if (L.for !== L.key + W) { L.for = L.key + W; begin(); if (!drift) drift = d.fly; } L.D = D; L.cx = cx; L.fwd = v * .10 + G.more * .05; drift += dt * .00125;
    if (opt.intro && it > 1.5 && !once) { once = true; drop({ tip: d.first.slice(0, 2), to: d.first.slice(2), T: 4.6 }); }
    if (G.t > when) { when = G.t + rnd(2.4, 4.6) * (G.phone ? 1.5 : 1); if (it > 3) drop({}); }
    breath -= dt; if (breath < 0) { breath = rnd(12, 20); blow(rnd(.30, .55)); }
    var gu = gust.map(function (g) { var q = G.t - g[0]; return [-.25 + q * .62, q < 7 ? g[1] : 0]; }), big = gust[1], q = G.t - big[0], rp = q < 4.2 ? Math.sin(Math.min(1, q / 4.2) * Math.PI) * big[1] : 0;
    leaves(t, dt, page, yH, rp);
    var mh = Math.max(L.yH * 1.02, H * .94), sq = 1 + .60 * ease(v) + .3 * Math.min(1, G.more), com = C, cw = P ? Math.max(W * 1.22, L.yH * 1.26) : Math.max(W * 1.04, L.yH * 2.2);
    com.uR = [W, H, G.K]; com.uT = [t, v, drift, D]; com.uQ = [cx, yH, L.Q, P ? 0 : 1]; com.uLa = [cx - L.lw / 2 - G.mx * 2, yH - lh, L.lw, lh]; com.uMirR = [W / 2 - W * .62, W * 1.24, mh, yH]; com.uCl = [cw, cw * CH * (P ? .84 : .58), P ? L.yH * .17 : 0, lh * .97];
    com.uMood = [.66 + .34 * Math.sin((t - T0 - 7) * .043 + 1.0), .62 + .38 * Math.cos((t - T0 - 8) * .061), .62 + .38 * Math.cos((t - T0 - 8) * .083)];
    com.uLb = d.land.slice(1); com.uShr = set.shore; com.uSk = skyT; com.uCd = cd.tex; com.uLand = set.land.tex; com.uNoise = G.noise; com.uTx = bx; com.uGu = [].concat(gu[0], gu[1]); com.uCm = [L.ux, L.uy, page * H * 1.06 + G.my * 5, cx - G.mx * 5]; frames[NF * 4 + 2] = sp.up; com.uF = frames; com.uAx = axes; com.uI = sp.tex; com.uTp = [P ? .50 : .33, W < 761 ? 104 : P ? 150 : 175, page * H, 0];
    water.step(t);
    function boughs(mi) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); maple.use(com); maple.use({ uMi: mi }); gl.bindVertexArray(set.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, NX * NY * 6, mi ? set.back : set.n); gl.bindVertexArray(null); gl.disable(gl.BLEND); }
    gl.disable(gl.BLEND); mir.bind(); mirP.use(com); mirP.use({ uMz: [ms, ms] }); G.fill(); boughs(1); mir.mips();
    G.screen(); main.use(com); main.use({ uMir: mir.tex[0], uW0: water.tex[0], uLk: [cx, L.F, L.fwd, .44], uLs: [water.size[0], water.size[1], gu[1][0], rp * 1.15], uMirR: [W / 2 - W * .62, W * 1.24, mh * sq, yH], uRp: rings, uGd: [L.yH, H - L.yH, page, W < 761 ? 1 : 0] }); G.fill();
    if (yH > -40) boughs(0);
    if (ln) { gl.bindBuffer(gl.ARRAY_BUFFER, lvbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, leafB, 0, ln * 16); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); leaf.use(com); leaf.use({ uI: lv.tex, uF: lframes }); gl.bindVertexArray(lvao); gl.drawArraysInstanced(gl.TRIANGLES, 0, LS * LS * 6, ln); gl.bindVertexArray(null); gl.disable(gl.BLEND); }
  };

  G.width(); set = load(L.key);
  return {
    ready: Promise.all([G.compiled(), set.ready]).then(function () { G.first(); }).catch(function (e) { console.error(e); G.stop(); box.classList.add('no-gl'); G.canvas.remove(); return e; }),
    start: function () { if (born < 0) { born = G.t; L.for = ''; } G.start(); }, stop: G.stop, destroy: G.destroy, view: G,
    gust: function () {   // 换项目时一阵风：枝条大幅弯下去再弹回来，带下一小群叶子，湖面倒影碎开再合拢
      blow(1); breath = Math.max(breath, 10); for (var i = 0; i < (G.phone ? 4 : 8); i++) drop({ many: 1, wait: rnd(.5, 2.2) });
    }
  };
};
// 花饰页码：当前的是一片亮着的枫叶，其余是小的暗枫叶（样式见 scene.css .b-maple-fuji）
homeScenes['maple-fuji'].bud = '<g><path d="M-0.41 3.64L-1.30 3.79L-3.94 4.57L-2.01 2.60L-2.52 2.60L-3.50 2.61L-7.70 0.42L-2.97 0.30L-2.14 0.81L-3.65 -0.20L-5.90 -5.63L-1.30 -1.97L-0.81 -0.22L-1.68 -2.50L0.00 -9.00L1.68 -2.50L0.81 -0.22L1.30 -1.97L5.90 -5.63L3.65 -0.20L2.14 0.81L2.97 0.30L7.70 0.42L3.50 2.61L2.52 2.60L2.01 2.60L3.94 4.57L1.30 3.79L0.50 3.61Z"/><path class="st" d="M0 2.4C.2 5 .8 7.4 2.3 9.8"/></g>';
homeScenes['maple-fuji'].fleuron = homeScenes['maple-fuji'].bud;
