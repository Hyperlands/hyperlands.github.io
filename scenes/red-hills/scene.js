// 场景「云海红山」（秋季清晨）：天色、残月、高空薄云 / 远山、丘陵、右坡、近处的林带 / 在山与山之间流动的云海 / 一行雁。一块画布
// 山和树是一张实拍照片原来的像素（来源见 scenes/CREDITS.md），一动不动，只调大片的明暗和颜色；照片自带的天和雾都抠掉了，换成算的。云海先在水平面上算一张云顶高低和受光的图，再从镜头往外一步步走过去，记下每座山前面隔了多少云、多亮；山按自己的远近去取，所以云能漫过山脊、绕到背后，山像岛一样时隐时现
homeScenes['red-hills'].mount = function (box, opt) {
  'use strict';
  box.classList.add('s-red');
  var G = SceneGL.create(box);
  if (!G) { box.classList.add('no-gl'); return { ready: Promise.resolve(), start: function () {}, stop: function () {}, destroy: function () {} }; }  // 静态图见 scene.css
  var gl = G.gl, X = SceneGL.glsl;
  // 取景，单位是照片缩到 1800 宽以后的像素。w 画面里放进多宽，cx 画面正中是照片的哪一列，hz 地平线 y，F 焦距；land 山图盖住的 左 上 宽 高；moon 残月在照片的哪一列、离地平线多高（天高的几分之几）、半径
  // 长度一律以「镜头比云面高多少」为 1。pool 几处云慢慢涨落：u、1/距离、多宽、最低、再涨多少、几秒一轮、相位
  var sizes = {
    p: { w: 870, cx: 1365, hz: 360, F: 1323, land: [930, 205, 870, 945], moon: [1490, .50, 18], cirrus: [1.55, .30, .16, .86],
      pool: [[.02, .20, .16, .0, .08, 47, -2.9], [-.2, .15, .14, -.02, .07, 71, -2.45], [-.30, .155, .15, -.04, .10, 59, .4], [.05, .09, .15, .0, .07, 67, 3.2], [.20, .26, .10, -.02, .07, 83, 1.], [-.24, .41, .19, .02, .06, 53, 4.]] },
    l: { w: 1800, cx: 900, hz: 360, F: 1323, land: [0, 205, 1800, 945], moon: [1345, .60, 16], cirrus: [1.30, .27, -.06, 1.62],
      pool: [[.05, .18, .14, .0, .08, 47, -2.9], [-.12, .13, .12, -.02, .07, 71, -2.45], [-.42, .16, .12, -.03, .08, 59, .4], [.12, .085, .12, .0, .07, 67, 3.2], [.24, .27, .10, -.02, .07, 83, 1.], [-.25, .40, .18, .02, .06, 53, 4.]] }
  };
  // 每座山在哪里没进云里：照片上的一条折线（x、y），云面在平均高度时就漫到这条线。依次是 远山、中景丘陵后一道和右边的山嘴、丘陵前一道和右边的大山、左下坡和右坡、近处的林带。照着原片的云线定，再往上盖住一点半埋着的树
  var LINES = [
    [[0, 398], [500, 402], [900, 398], [1300, 404], [1800, 402]],
    [[0, 560], [530, 560], [700, 498], [760, 490], [950, 480], [1100, 428], [1180, 432], [1300, 431], [1360, 425], [1400, 432], [1440, 440], [1570, 520], [1800, 520]],
    [[0, 562], [60, 562], [110, 557], [190, 563], [300, 566], [420, 574], [600, 572], [800, 574], [920, 568], [1300, 494], [1345, 500], [1420, 511], [1500, 518], [1600, 526], [1700, 530], [1800, 526]],
    [[0, 900], [160, 900], [262, 690], [350, 692], [440, 712], [700, 750], [1200, 768], [1279, 800], [1305, 870], [1330, 960], [1370, 1200], [1800, 1200]],
    [[0, 742], [200, 752], [400, 758], [520, 774], [600, 792], [680, 834], [780, 884], [900, 944], [1050, 1000], [1200, 1046], [1400, 1085], [1800, 1140]]
  ];
  // 天色：离地平线多高（0 地平线，1 画面顶）处左、中、右三列的颜色；海色：地平线往下多深（1 是第一屏的底）处背光、受光两种颜色。照概念图取样
  var SKY = {
    p: [[0, 224, 172, 150, 252, 196, 156, 255, 220, 172], [.06, 222, 177, 156, 249, 200, 162, 255, 229, 184], [.14, 221, 180, 155, 250, 205, 168, 255, 236, 199], [.22, 220, 187, 163, 248, 212, 181, 255, 239, 207], [.32, 210, 191, 179, 240, 214, 193, 255, 240, 214], [.42, 200, 192, 190, 228, 212, 201, 254, 235, 217], [.52, 188, 188, 196, 214, 205, 205, 243, 226, 218], [.62, 172, 181, 200, 199, 199, 206, 227, 217, 218], [.72, 157, 173, 200, 186, 191, 207, 212, 208, 216], [.84, 143, 163, 197, 168, 177, 204, 190, 194, 213], [1, 127, 152, 192, 148, 163, 199, 164, 177, 205], [1.2, 116, 142, 186, 136, 152, 194, 150, 165, 200]],
    l: [[0, 214, 158, 138, 252, 190, 152, 255, 216, 172], [.08, 208, 160, 144, 254, 201, 162, 255, 236, 196], [.16, 200, 161, 148, 255, 207, 168, 255, 242, 208], [.24, 192, 163, 151, 253, 213, 180, 255, 243, 214], [.34, 182, 167, 160, 247, 218, 197, 255, 243, 222], [.44, 172, 168, 169, 237, 217, 205, 255, 243, 227], [.55, 159, 165, 178, 222, 211, 207, 252, 240, 228], [.66, 147, 161, 184, 206, 203, 209, 243, 235, 229], [.78, 134, 154, 185, 184, 189, 207, 229, 226, 229], [.90, 124, 149, 188, 166, 176, 204, 214, 214, 226], [1, 116, 143, 186, 154, 168, 201, 205, 206, 223], [1.2, 106, 134, 181, 142, 157, 196, 192, 196, 218]]
  }, SEA = [[0, 226, 176, 156, 255, 230, 196], [.05, 216, 170, 158, 255, 227, 194], [.12, 190, 154, 160, 254, 217, 190], [.2, 158, 138, 164, 243, 203, 190], [.3, 120, 114, 158, 228, 194, 192], [.4, 90, 95, 146, 196, 176, 196], [.52, 65, 75, 126, 148, 146, 188], [.66, 50, 60, 108, 104, 116, 168], [.82, 45, 55, 102, 94, 107, 162], [1, 39, 48, 92, 82, 95, 148], [1.3, 37, 45, 89, 95, 107, 162], [1.7, 31, 36, 78, 108, 118, 174], [2.2, 32, 36, 80, 112, 119, 178]];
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
  function lines(F, hz) {   // 五条云线做成一张小贴图：第一行 丘陵、大山、右坡、林带，第二行 远山。存的是地平线往下多少（除以 F）
    var N = 256, d = new Float32Array(N * 8);
    LINES.forEach(function (P, k) { for (var i = 0; i < N; i++) { var x = i / (N - 1) * 1800, j = 0; while (j < P.length - 2 && x > P[j + 1][0]) j++; var u = ease((x - P[j][0]) / (P[j + 1][0] - P[j][0])); d[k ? i * 4 + k - 1 : N * 4 + i * 4] = (P[j][1] + (P[j + 1][1] - P[j][1]) * u - hz) / F; } });
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, N, 2, 0, gl.RGBA, gl.FLOAT, d);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]); }); return t;
  }
  var ease = function (x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, lineT = lines(1323, 360);
  var skyT = { p: table(SKY.p, 1.2), l: table(SKY.l, 1.2) }, seaT = table(SEA, 2.2);

  // —— 着色器共用 ——
  var POOLS = 6, VIEW = X.noise + `
uniform vec3 uR;         // 宽、高（CSS 像素），每个 CSS 像素几个点
uniform vec4 uT;         // 时间，滚动 0～1，开场亮到哪 0～1，横屏 1
uniform vec4 uQ;         // 画面正中 x、地平线 y（跟着页面走）、焦距、云顶图最近处的 1/距离
uniform vec4 uGd;        // 没滚动时的天高、地平线以下多高，页面滚过几屏，手机 1
uniform vec4 uLv;        // 云面平均多高，起伏多大，此刻的风力
uniform vec2 uGs[3];     // 换项目时起的风：每一阵推到哪了（u），多大
uniform vec2 uXr;        // 云顶图左右盖到哪（屏宽的几倍）
uniform vec2 uSw;        // 从右往左扫过的一道大光：到哪了（u），多亮
uniform vec2 uTp;        // 名字上沿、整个字块（竖屏连商标）上沿在页面的哪（屏高）
uniform vec4 uTx[2];     // 字块的位置，见 gl.js 的 G.text()
uniform vec2 uLx;        // 照片（1800 宽）的左边在屏上哪里，整张多宽
uniform sampler2D uLn;   // 每座山的云线，见 lines()
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
// 屏上（u，1/距离）和水平面上的位置互换。第一屏以下镜头不再低头，改成平着往前挪，云的纹理就不会放得太大、拉成长条
float qa(){return .8*uGd.y/uQ.z;}
vec2 spot(float u,float q){float a=qa();return q<a?vec2(u,1.)/q:vec2(u/a,1./a-(q-a)*min(1./(a*a),1.7/a));}
vec2 back(vec2 P){float a=qa();return P.y*a>1.?vec2(P.x,1.)/P.y:vec2(P.x*a,a+(1./a-P.y)/min(1./(a*a),1.7/a));}
// 这一列上每座山离镜头多远：1/距离 = 云线处的深度 + 山坡越往下越近的快慢 × 离云线多远。四座近的，和远山
const vec4 LEAN=vec4(.20,.22,.38,.38),SEAT=vec4(.0,.0,.05,.05);const float LF=.15;   // SEAT：云线是照云面高这么多时定的
// 近处的林带另有一条：字块背后云一直漫到字的上沿，窗口再矮，树也不会顶到字上（竖屏字居中，整幅都抬）
vec4 rock(float px,float s){vec4 a=textureLod(uLn,vec2((px-uLx.x)/uLx.y,.25),0.);float r=uTx[0].x+uTx[0].z,lim=((uTp.y-uGd.z-mix(.018,.020,uT.w))*uR.y-uQ.y)/uQ.z;a.w=mix(a.w,min(a.w,max(lim,.02)),mix(1.,smoothstep(r+.20*uR.x,r-.02*uR.x,px),uT.w));a.z=min(a.z,a.w);return max(a/(1.-SEAT)+LEAN*(s-a),.004);}
float peak(float px,float s){float a=textureLod(uLn,vec2((px-uLx.x)/uLx.y,.75),0.).x;return max(a+LF*(s-a),.004);}
vec2 at(vec4 f){return vec2(f.x,-f.y)/uR.z+vec2(0,uR.y);}
// 太阳漏过来的光：一片片暖光从右往左慢慢扫过，云面和山坡问的是同一个函数。P 是水平面上的位置
// 风从右后方吹向左前方：x 顺风、y 横风
vec2 wind(vec2 P){return vec2(dot(P,vec2(-.86,-.51)),dot(P,vec2(.51,-.86)));}
float puff(vec2 p){float n=noise(p).x*2.-1.,m=noise(p*1.37+4.3).y*2.-1.;return sqrt(n*n*.55+m*m*.45+.5)*1.5-.78;}   // .5 不能小：两张噪声同时过零的地方会凹成针眼，云海上就是一个圆的暗斑
vec2 folds(vec2 A){return A*vec2(.34,.42)+vec2(-uT.x*.0056,uT.x*.0008);}
float beam(vec2 P){float T=uT.x;vec2 q=vec2(P.x*.42+P.y*.10,P.y*.30)+vec2(T*.018,-T*.006);return clamp(smoothstep(.34,.76,noise(q).x*.68+noise(q*2.3+vec2(T*.020,3.)).y*.32)*.75+uSw.y*exp(-pow((P.x/P.y-uSw.x+P.y*.02)/.30,2.)),0.,1.);}
`;
  // —— 云顶：横着是屏幕的 x，竖着是 sqrt(1/距离)。写出 云顶高、软硬、浓淡 ——
  var top = G.program(VIEW + `
out vec4 o;uniform vec2 uMz;uniform sampler2D uFd;uniform vec4 uPool[${POOLS}];   // uPool：常高、常低的几处：u、1/距离、多宽、此刻高多少，见 pools()
void main(){
  vec2 m=gl_FragCoord.xy/uMz;float px=mix(uXr.x,uXr.y,m.x)*uR.x,q=max(m.y*m.y,1e-5)*uQ.w,z=1./q,T=uT.x,u=(px-uQ.x)/uQ.z;vec2 P=spot(u,q);z=max(z,1./qa());
  float fp=max(z*z*2.*sqrt(q*uQ.w)/uMz.y,(uXr.y-uXr.x)*uR.x/uQ.z*z/uMz.x);fp=max(fp,.085);        // 一格盖多大，太细的起伏在远处收掉；云顶本来就软，横着太细的会被视线拖成竖条，也不要
  vec2 A=wind(P),w=(noise(A*vec2(.50,.62)+vec2(-T*.010,T*.004)).xy-.5)*.95+(noise(A*vec2(1.3,1.7)+vec2(-T*.020,-T*.008)).zw-.5)*.30,B=A+w;
  float s1=noise(B*vec2(.42,.58)+vec2(-T*.007,0.)).x,s2=noise(B*vec2(1.05,1.6)+vec2(-T*.017,T*.003)+7.).y;
  float b1=puff(B*vec2(.80,1.02)+vec2(-T*.0125,T*.002)),b2=puff(B*vec2(1.75,2.2)+vec2(-T*.027,T*.004)+5.),s3=noise(B*vec2(3.2,4.2)+vec2(-T*.05,T*.008)+3.).z;   // 一团团圆的起伏：团顶是圆的，团与团之间收成一道柔的凹谷
  vec4 k=smoothstep(vec4(.75),vec4(.22),vec4(.8,1.5,3.2,5.)*fp);
  float h=(s1-.5)*mix(.34,.22,smoothstep(.25,.6,q))*k.x+(b1-.42)*.30*k.y+(b2-.42)*.14*k.z+(s3-.5)*.045*k.w,rl=h;
  h=h*uLv.y+uLv.x-.045;
  for(int i=0;i<${POOLS};i++){vec2 d=vec2(u-uPool[i].x,log(q/uPool[i].y)*.42)/uPool[i].z;h+=uPool[i].w*exp(-dot(d,d));}
  for(int i=0;i<3;i++){float gu=(u-uGs[i].x+(log(q)+1.)*.22-(s2-.5)*.34)/.28;h+=uGs[i].y*.12*(gu<0.?exp(-gu*gu*1.6):exp(-gu*gu*.7))*(.65+.7*s1)*smoothstep(.9,.25,q);}   // 一阵风推着的浪：前坡陡、后坡缓，前后几道可以叠着走
  // 近处的云有个下限：云再低，林子的脚和草坡也埋在云里，只有团与团之间高高低低
  float fl=.07+rl*.24+(rl+sqrt(rl*rl+.003))*.42*smoothstep(.06,-.26,u)*mix(1.,.45,smoothstep(.22,.42,q));h=mix(h,max(h,fl)+log(1.+exp(-abs(h-fl)*24.))/24.,smoothstep(.12,.24,q));
  o=vec4(h,mix(.045,.10,s1),b1,1.);
}`);
  // —— 受光：太阳低低地在左边、略偏镜头后面，和照片里的树影一致。朝太阳那边走几步，有更高的云挡着就在影子里 ——
  var light = G.program(VIEW + `
out vec4 o;uniform vec2 uMz;uniform sampler2D uTop;
float hh(vec2 P,float lod){vec2 b=back(P),m=vec2((b.x*uQ.z+uQ.x)/uR.x,sqrt(b.y/uQ.w));m.x=(m.x-uXr.x)/(uXr.y-uXr.x);return textureLod(uTop,clamp(m,.002,.998),lod).x;}
void main(){
  vec2 m=gl_FragCoord.xy/uMz;vec4 t=textureLod(uTop,m,0.);float px=mix(uXr.x,uXr.y,m.x)*uR.x,q=max(m.y*m.y,1e-5)*uQ.w,z=1./q;vec2 P=spot((px-uQ.x)/uQ.z,q);z=max(z,1./qa());
  const vec2 e=vec2(-.86,-.51);float oc=0.,st=.05*max(1.,z*.35),d=st;
  for(int i=0;i<7;i++){oc=max(oc,(hh(P+e*d,2.2+float(i)*.42)-t.x-d*.20)*min(1.,d*7.));d*=1.62;}                          // 越远的云投下的影子越虚
  float sl=(t.x-hh(P+e*st*1.2,1.))/(st*1.2),sun=exp(-oc*mix(14.,4.5,smoothstep(.22,.5,q)));                                           // 迎光的坡、有没有被挡
  float bk=textureLod(uTop,m,3.).x,up=clamp((t.x-bk)*5.+.5,0.,1.);                                     // 高出周围的顶上亮，凹处暗
  float nr=smoothstep(.22,.55,q),a=sl*mix(1.4,1.25,nr),l=(.10+.90*(.5+a/sqrt(1.+4.*a*a)))*mix(mix(.42,.72,nr),1.,sun)*mix(.62,1.22,up)*mix(1.,clamp(.45+t.z*1.25,.55,1.45),uT.w*mix(.75,.40,smoothstep(.22,.42,q)));
  o=vec4(t.x,l*mix(.68,1.18,beam(P)),t.y,t.z);
}`);
  // —— 走一遍云：远山和天边前面各隔了多少云、多亮。近处的山不用它，见 main 里的 deep ——
  var march = G.program(VIEW + `
out vec4 oF;uniform vec2 uMz;uniform sampler2D uTop;
void main(){
  vec2 p=vec2(gl_FragCoord.x/uMz.x*1.06-.03,(1.-gl_FragCoord.y/uMz.y)*1.04-.02)*uR.xy;float s=(p.y-uQ.y)/uQ.z,u=(p.x-uQ.x)/uQ.z;
  if(s<.0015){oF=vec4(1,0,1,0);return;}
  float zf=1./peak(p.x,s);
  float yt=min(uLv.x+.46*max(uLv.y,.4)+uLv.z*.2,.97),yb=uLv.x-.42,dy=(yt-yb)/26.,sa=qa(),L=sqrt(1.+s*s+u*u),dz=dy/s,j;{ivec2 b=ivec2(gl_FragCoord.xy);int x=b.x^b.y,y=b.y;j=(float(((x&1)<<3)|((y&1)<<2)|((x&2))|((y&2)>>1))+.5)/16.;}   // 4×4 一组各错开一格，soft 里正好平均掉
  vec2 T2=vec2(1),S2=vec2(0);float mx=(p.x/uR.x-uXr.x)/(uXr.y-uXr.x);
  for(int i=0;i<26;i++){
    float y=yt-(float(i)+j)*dy,z=s<sa?(1.-y)/s:1./(s+sa*(1./(1.-y)-1.));vec4 m=textureLod(uTop,vec2(mx,min(sqrt(1./(z*uQ.w)),.998)),0.);
    float in_=(m.x-y)/(m.z*1.5);if(in_<-.5)continue;
    float r=smoothstep(-.5,1.3,in_);r*=r;float a=1.-exp(-r*mix(18.,44.,smoothstep(.2,.8,s))*min(dy/min(s,sa)*L,.6)),l=m.y*mix(.80,1.,exp(-max(m.x-y,0.)*7.))+.16*(1.-smoothstep(0.,1.,in_));    // 薄边透光，深处暗
    vec2 g=vec2(clamp((zf-z)/dz+.5,0.,1.),1.)*a;S2+=T2*g*l;T2*=1.-g;if(T2.y<.01)break;
  }
  oF=vec4(T2.x,S2.x,T2.y,S2.y);
}`);

  // 走云时每个点错开一点步子，免得出一圈圈的台阶；这里 4×4 平均，把错开留下的细纹抹平
  var soft = G.program(`out vec4 c;uniform sampler2D uC;uniform vec2 uMz;
void main(){vec2 u=gl_FragCoord.xy/uMz,e=1./uMz;c=vec4(0);for(int i=0;i<4;i++)c+=textureLod(uC,u+(vec2(i&1,i>>1)*2.-1.)*e+e*.5,0.)*.25;}`);

  // —— 整幅 ——
  var main = G.program(VIEW + `
out vec4 o;
uniform sampler2D uLand,uLay,uFc,uSk,uSea,uFd,uCi,uTop;uniform float uHr;   // 山图的一个像素在屏上占几个点
uniform vec4 uNr;        // 山图在屏上的 左、上、宽、高
uniform vec4 uMn;        // 残月 x y（CSS 像素）、半径、斜多少
uniform vec4 uCc;        // 高空云：一圈多宽（屏宽）、飘了多远（圈）、图底离地平线多高、图多高（天高的几分之几）
uniform vec4 uVe;        // 开场罩着整幅的云还剩多少，往下滚时云淹到多高（屏高），近坡亮起来多少，天色偏暖多少
vec3 cap(vec3 c,float top,float m){float l=dot(c*c,vec3(.2126,.7152,.0722))+1e-4,k=l*pow(1.+pow(l/top,4.),-.25);return c*mix(1.,sqrt(k/l),m);}   // 亮处柔和封顶，暗处不动
vec3 dome(float h,float x){float v=(clamp(h,0.,1.2)/1.2*255.+.5)/256.;vec3 a=textureLod(uSk,vec2(1./6.,v),0.).rgb,b=textureLod(uSk,vec2(.5,v),0.).rgb,c=textureLod(uSk,vec2(5./6.,v),0.).rgb;x=clamp(x,0.,1.);return mix(mix(a,b,smoothstep(0.,.62,x)),c,smoothstep(.38,1.,x));}
vec3 seaC(float f,float l){float v=(clamp(f,0.,2.2)/2.2*255.+.5)/256.;return mix(textureLod(uSea,vec2(.25,v),0.).rgb,textureLod(uSea,vec2(.75,v),0.).rgb,l);}
// 高空薄云：长卷顺着斜的方向飘，大小几档噪声揉着换形；g 小的地方从薄边散掉。返回 明暗、浓淡
vec2 cirrus(float h,float x){
  float T=uT.x,W=uCc.x*uR.x/uGd.x;vec2 a=vec2(x*uR.x/uGd.x,h),w=(noise(a*2.4+vec2(-T*.012,T*.008)).xy-.5)*.046+(noise(a*6.5+vec2(T*.018,-T*.014)+5.).zw-.5)*.022+(noise(a*22.+vec2(-T*.04,T*.03)).xy-.5)*.005;
  vec2 u=vec2(x/uCc.x-uCc.y+w.x/W,1.-(h-uCc.z-(x-.5)*.20)/uCc.w+w.y/uCc.w);if(u.y<.004||u.y>.996)return vec2(0);
  vec4 t=texture(uCi,u);float g=noise(vec2(x*2.1-uCc.y*3.4,h*2.3+T*.006)+3.).x,th=mix(.62,-.18,smoothstep(.22,.62,g));
  t.a*=smoothstep(.10,.30,textureLod(uCi,u,5.6).a);                                               // 周围没有云的小碎块不要
  return vec2(t.r,t.a*smoothstep(th,th+.34,t.a*.9+(noise(a*vec2(7.,15.)+vec2(-T*.02,0.)).y-.5)*.25)*smoothstep(.02,.16,h));
}
// 照片一比一上屏：图比屏幕细时照常缩，差不多一样大时用 Catmull-Rom 取样，挪动零点几个像素叶子也不发虚
vec4 photo(vec2 u){
  if(uHr<.70)return texture(uLand,u,-.5);
  vec2 n=vec2(textureSize(uLand,0)),q=u*n,c=floor(q-.5)+.5,f=q-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,m=(c+w2/w)/n,a=(c-1.)/n,b=(c+2.)/n;
  vec4 s=textureLod(uLand,m,0.)*w.x*w.y+textureLod(uLand,vec2(m.x,a.y),0.)*w.x*w0.y+textureLod(uLand,vec2(a.x,m.y),0.)*w0.x*w.y+textureLod(uLand,vec2(b.x,m.y),0.)*w3.x*w.y+textureLod(uLand,vec2(m.x,b.y),0.)*w.x*w3.y;
  return clamp(s/(w.x*w.y+w.x*w0.y+w0.x*w.y+w3.x*w.y+w.x*w3.y),0.,1.);
}
// 照片的调色：只动大片的曝光、反差和偏色，叶子自己的明暗不压。远的偏蓝灰，染上晨光；近的压一点，让云海亮在前头。L 是扫过来的光，照片本身就是侧光的，当受光用
vec3 grade(vec3 c,vec4 k,float k0,float L,vec3 hz){
  float far=k0+k.x*.55+k.y*.42+k.z*.08;float g=lum(c);
  vec3 m=mix(c,c*c*(1.6-.6*c),.38*(1.-far));                                                           // 近的反差大一点
  m=mix(m*vec3(.80,.75,.88),m*vec3(1.08,1.02,.93)+vec3(.030,.012,.0)*g,L);
  vec3 h=mix(hz*vec3(.56,.53,.76),hz*vec3(.96,.86,.90),clamp((g-.45)/.42,0.,1.));                        // 远山：按自己的明暗在晨雾的深浅两种颜色之间取
  return mix(m,h,k0*.38+k.x*.18+k.y*.14);
}
// 近处一团团的云：x 多厚（0～1），y 朝太阳的一面亮、背面暗。a 是屏上的位置（屏高），z 越大团越小
float lump(vec2 a,float z){float T=uT.x;a*=z;a+=(noise(a*2.3+vec2(T*.012,-T*.009)).zw-.5)*.10;return noise(a*vec2(2.6,4.6)+vec2(-T*.020,T*.010)).x*.52+noise(a*vec2(6.6,10.5)+vec2(-T*.038,T*.018)+3.).y*.28+texture(uFd,a*vec2(.62,1.05)+vec2(-T*.0045,T*.002)).r*.20;}
vec2 bank(vec2 a,float z){float n=lump(a,z);return vec2(n,clamp((n-lump(a+vec2(-.045,-.030)/z,z))*3.4,-1.,1.));}
// 这一点在云面以下多深。q 山有多远，sc 起雾和漫过去放得多宽，ln 见 LEAN，fr 远处的山嘴 1：窄一半，云也只能退到 -.02，树脚照片里是齐着雾切断的，不能露出来
float dive(float q,float sc,float ln,float fr,float s,float mx){float h=mix(mix(.05,.025,smoothstep(.36,.9,sc))+uLv.x,textureLod(uTop,vec2(mx,sqrt(min(q/uQ.w,.99))),3.).x,mix(.8,.28,smoothstep(.36,.9,sc)));return clamp((mix(h,max(h,-.02),fr)-1.+s/q)*q/ln*uQ.z/uR.y/sc,-.4,.4);}
vec3 sky(vec2 p){
  float h=(uQ.y-p.y)/uGd.x,x=1.-p.x/uR.x;vec3 c=dome(h,x);                                       // 天色表和薄云原来是右边亮，左右翻过来：太阳在左
  c*=mix(vec3(.965,.975,1.04),vec3(1.025,.995,.955),clamp(uVe.w+(x-.5)*.3-(h-.4)*.3,0.,1.));
  vec2 d=(p-uMn.xy)/uMn.z;d.x=-d.x;float r=length(d);if(r<1.1){                                               // 残月：朝太阳的左边亮，往右化进天里，隐约几块暗斑
    float cs=cos(uMn.w),sn=sin(uMn.w);vec2 e=mat2(cs,-sn,sn,cs)*d;float z=sqrt(max(1.-dot(e,e),0.)),li=smoothstep(-.10,.80,e.x*.92-z*.26+.02),ma=noise(e*2.1+4.).x*.6+noise(e*4.6).y*.4;c+=(vec3(1.,.985,.96)-c)*li*(.66-.42*smoothstep(.42,.72,ma))*smoothstep(1.,.955,r);}
  if(h>0.){vec2 k=cirrus(h,x);float go=clamp(.35+(x-.5)*.8+(uVe.w-.5)*.6,0.,1.),li=smoothstep(.30,.74,k.x);                        // 被日出从右下照亮：亮面淡金、暗面只比天亮一点，永远不比天暗
    vec3 lit=mix(vec3(1.,.865,.825),vec3(1.,.945,.845),go),sh=c+(1.-c)*vec3(.20,.13,.13);c=mix(c,mix(sh,max(lit,c+.02),li),k.y*mix(.78,.92,li));}
  return c;
}
void main(){
  vec2 p=at(gl_FragCoord);float x=p.x/uR.x,s=(p.y-uQ.y)/uQ.z,u=(p.x-uQ.x)/uQ.z,f=(p.y-uQ.y)/uGd.y,T=uT.x,D=uT.z;f=uT.w>.5&&f>0.&&f<1.?pow(f,1.62):f;float py=p.y/uR.y+uGd.z;
  vec3 c=sky(p),hz=dome(.03,1.-x);
  // 云的细节：按水平面上的位置取实拍云面的细纹，让低清晰度的云图放大以后边上有丝、面上有褶
  float qz=max(s,.012)/(1.-uLv.x*.8),zz=max(1./qz,1./qa());vec2 P=spot(u,qz),A=wind(P),fl=folds(A+(noise(A*vec2(.50,.8)+vec2(-T*.010,T*.004)).xy-.5)*.4);
  float fd=(texture(uFd,fl).r-.5)*smoothstep(14.,4.,zz),fe=(texture(uFd,fl*2.9+vec2(-T*.006,.3)).r-.5)*smoothstep(6.,2.,zz),fg=(texture(uFd,fl*7.7+vec2(-T*.012,.7)).r-.5)*smoothstep(3.6,1.2,zz),de=mix(fd*1.25+fe*.62+fg*.22,(textureLod(uFd,fl*.8,2.6).r-.5)*.8,smoothstep(.60,1.15,f));   // 实拍的云：大团、中团、细丝三档，越远越收
  vec2 fu=vec2((x+.03)/1.06,1.-(p.y/uR.y+.02)/1.04)+vec2(fd,fe)*vec2(.012,.012)/max(zz,.6);
  vec4 fc=textureLod(uFc,fu,0.);
  // 深蓝只留给字背后：离字远的地方海色往浅里取一截，云团的明暗也放开。away 离字多远，near 近处（第一屏以内）
  float away=max(1.-smoothstep(uTp.y-.15,uTp.y-.03,py),uT.w*smoothstep(uTx[0].x+uTx[0].z,uTx[0].x+uTx[0].z+.20*uR.x,p.x)),near=smoothstep(.26,.50,f)*(1.-smoothstep(.95,1.12,py));
  vec2 bk=bank(p/uR.y,1.);float fs=f*(1.-.40*away*near);
  if(s>0.){                                                                                          // 走一遍云得到的明暗，竖着会被视线抹匀；这里直接找视线落在云顶的哪一点，取那一点的受光，一团团的亮面暗面才有正确的远近
    float mx=(x-uXr.x)/(uXr.y-uXr.x),q0=s/(1.-uLv.x),lv=max(clamp(log2(2.2/max(s*6.,.2))+1.3,0.,3.2)+.9*uT.w,4.4*smoothstep(.22,.75,s));vec4 b=vec4(0);for(int i=0;i<3;i++){float hs=textureLod(uTop,vec2(mx,sqrt(min(q0/uQ.w,.99))),4.3).x;q0=mix(q0,(s<qa()?s/(1.-hs):s+qa()*(1./(1.-hs)-1.)),.75);}
      q0=mix(q0,1.6*s,smoothstep(.25,.6,f));                              // 近处匀速取行：跟着高度走时，下面的云低、取样行走得慢，受光在屏上被竖向拉长一倍。1.6 要小于 uQ.w 的 1.7
      {vec2 g=vec2(mx,sqrt(min(q0/uQ.w,.99))),e=exp2(lv)*.55/vec2(textureSize(uTop,0));for(int i=0;i<4;i++)b+=textureLod(uTop,g+(vec2(i&1,i>>1)*2.-1.)*e,lv-.6)*.25;}   // 取四下平均：只取一下的话，糊的那几级一格就有一百多个像素，暗的一格会印成一个圆斑
    float ks=max(.85*smoothstep(.01,.06,s)*mix(1.,.55,smoothstep(.7,1.2,f)),smoothstep(.34,.62,f));fc.yw=mix(fc.yw,b.y*(1.-fc.xz),ks);}   // 近处整个换成云顶表面的受光，山前面、山外面同一个数，不会有接缝
  {float k=smoothstep(.42,.95,f);fc.w=mix(fc.w,clamp(.42+(fc.w-.42)*mix(.55,.80,smoothstep(1.,1.5,f))+de*.05,0.,1.),k);}                                      // 第二屏更安静一点
  fc.w=clamp(fc.w+(bk.y*.62+(bk.x-.5)*.30)*(1.-fc.z)*near*mix(.30,1.,away),0.,1.);
  if(s>0.)c=fog(c,fc.z,fc.w,fs,de);
  vec2 un=(p-uNr.xy)/uNr.zw;
  if(un.x>0.&&un.x<1.&&un.y>0.&&un.y<1.){
    vec4 t=photo(un);float cv=t.a*smoothstep(1.,.93,un.y);if(cv>.004){
      // 这一点是哪座山：k 四座近的各占多少，剩下的是远山
      vec3 y3=textureLod(uLay,un,0.).rgb;vec4 k=vec4((1.-y3.r)*(1.-y3.g)*y3.b,(1.-y3.r)*y3.g,y3.r*y3.b,y3.r*(1.-y3.b));float k0=max(1.-dot(k,vec4(1)),0.);
      vec4 q4=rock(p.x,s);float w=max(1.-k0,.001),q=dot(q4,k)/w,L=mix(beam(vec2(u,1.)/max(mix(dot(q4.yyzw,k)/w,peak(p.x,s),k0),.05)),.6,k0+.35*(k.x+k.y))*uVe.z;                // 丘陵前后两道问同一处的光，交界上才不会一边亮一边暗
      vec3 m=grade(t.rgb,k,k0,L,hz);
      // 云和山的交界：deep 是这一点在云面以下多深，换算成竖着隔了多少（屏高）。先整片起雾，颜色淡成云的颜色，再被一团团的云漫过去；不看叶子的明暗，云里不留零碎的叶子。sc 越远越窄
      // 山嘴和右边大山叠着的地方：两座各算各的再过渡，不能先把远近取平均（会取到别处更低的云，沿着树梢冒出一条明暗）；大山跟前的云挡得住大山，也就挡得住它后面的山嘴，所以山嘴取两者里深的那个
      float kx=k.x/w,sc=dot(k,vec4(.30,.36,.9,1.))/w,mx=(x-uXr.x)/(uXr.y-uXr.x),deep=0.;
      if(kx<.998){vec3 r=k.yzw/max(w-k.x,.001);deep=dive(dot(q4.yzw,r),dot(r,vec3(.36,.9,1.)),1.-dot(LEAN.yzw,r),0.,s,mx);}
      if(kx>.002){float fr=smoothstep(.10,.07,q4.x);deep=mix(deep,max(dive(q4.x,.30-.14*fr,1.-LEAN.x,fr,s,mx),dive(q4.y,.36,1.-LEAN.y,0.,s,mx)),kx);}
      vec2 bn=sc>.6?bk:bank(p/uR.y,1.9);float body=smoothstep(-.02,.075,deep+(bn.x-.5)*.22),veil=smoothstep(-.17,.05,deep+(bn.x-.5)*.08);
      float ft=smoothstep(-.012,.026,s-.022+(noise(vec2(u*7.+T*.006,1.)).x-.5)*.030+(noise(vec2(u*19.-T*.010,4.)).y-.5)*.012),tf=fc.x*(1.-ft);   // 远山脚淡进雾里，不齐着一条线
      float lo=smoothstep(1.,.90,un.y+de*.05),tr=(1.-k0)*(1.-.72*veil)*(1.-body)*lo+k0*tf,lb=fc.w/max(1.-fc.z,.05),l=mix(clamp(lb+(bn.y*.5+.06)*(1.-body)*body*2.,0.,1.)*(1.-tr),mix(min(lb,1.)*(1.-tr),fc.y+(fc.x-tf)*.80,smoothstep(0.,.05,tf)),k0);   // lo 图的下沿永远埋在云里。远山全没进云里时 l 用背后的云色，否则前面的树冠会镶一圈亮边
      c=mix(c,fog(m,tr,l,fs,de*.35),cv*smoothstep(0.,.05,tr));}                                              // 完全埋在云里的地方就用背后的云面，埋着的山不会印出轮廓
  }
  // 往下滚：云从下往上涨，把山整个吞没。边缘是翻着的云，不是一条线
  if(uVe.y<1.4){vec2 q=vec2(x*uR.x,p.y+uGd.z*uR.y)/uR.y;float n=texture(uFd,q*vec2(.55,.8)+vec2(-T*.004,T*.006)).g*.5+noise(q*vec2(2.6,3.4)+vec2(-T*.05,T*.06)).x*.5,a=smoothstep(-.16,.16,p.y/uR.y-uVe.y+(n-.5)*.42);
    float ff=clamp(max(f,.30+.5*a),0.,2.2);c=mix(c,seaC(ff,clamp(.10+n*.62+de*.4,0.,1.)),a*smoothstep(.02,.16,uGd.z)*smoothstep(1.5,.75,f));}
  {bool low=uR.x>760.&&uR.y<501.;   // 手机横放：屏矮，左右过渡要放宽，不然蓝雾和暖雾之间是一道竖边
    float m=smoothstep(uTp.x-mix(.18,.15,uT.w),uTp.x-mix(.04,-.03,uT.w),py);m=mix(m,m*(low?smoothstep(.88,.28,x):smoothstep(.62,.36,x)),uT.w*(1.-smoothstep(.95,1.2,py)));float l0=lum(c);c*=mix(1.,.80,m*smoothstep(1.3,.9,py));c=cap(c,mix(.160,.30,smoothstep(1.24,1.04,py)*smoothstep(.86,1.,py)),m);float r=1.-lum(c)/max(l0,.001);c=mix(c,lum(c)*vec3(.86,.93,1.60),clamp(r*1.7,0.,.85));}                      // 字落着的那一段：横着整幅（横屏是左半边）把亮处收住，跟着页面走
  // 开场：先是一整片云，从薄处破开、往下沉，山一座座露出来
  if(uVe.x>0.){vec2 q=vec2(x*uR.x/uR.y,p.y/uR.y);float n=noise(q*vec2(1.9,2.6)+vec2(-T*.05,T*.03)).x*.5+noise(q*vec2(4.6,6.8)+vec2(-T*.10,T*.05)+3.).y*.27+texture(uFd,q*vec2(.5,.75)+vec2(-T*.012,T*.008)).r*.23,
      n2=noise(q*vec2(1.9,2.6)+vec2(-T*.05,T*.03)+vec2(-.10,.05)).x*.5+noise(q*vec2(4.6,6.8)+vec2(-T*.10,T*.05)+3.+vec2(-.24,.13)).y*.27+.115,th=uVe.x*1.70-.60+(q.y-.5)*.50,a=smoothstep(-.20,.24,th+n-.55);
    float ly=min(uTp.x-uGd.z,.80),lo=smoothstep(ly-.42,ly-.04,q.y),li=smoothstep(.16,.86,n+(n-n2)*1.6+.10*(1.-q.y));                                                       // 朝左上再取一次，差值是迎光面；上面透着日出的暖光，下面是背光的蓝紫
    vec3 m=mix(mix(vec3(.44,.46,.70),vec3(.215,.245,.460),lo),mix(mix(vec3(.93,.79,.83),vec3(1.,.90,.79),smoothstep(.9,.1,x)),vec3(.425,.435,.665),lo),li)*mix(.80,1.,D);c=mix(c,m,a);}
  o=vec4(dither(clamp(c,0.,1.),gl_FragCoord.xy,fract(T)),1.);
}`.replace('void main(){\n  vec2 p=at', `vec3 fog(vec3 c,float t,float l,float f,float de){float a=1.-t;l=clamp(l/max(a,.02),0.,1.)*(1.+de*.62);t=clamp(t-de*1.5*t*(1.-t),0.,1.);return c*t+seaC(f,clamp(l,0.,1.))*(1.-t);}
void main(){\n  vec2 p=at`));

  // —— 雁：一行小剪影，人字排开。每只一个小方片，身子、脖子和两截翅膀在着色器里画；翅尖比翅根慢半拍，扇起来才像翅膀 ——
  var BIRDS = 11, bb = new Float32Array(BIRDS * 8), bvbo = gl.createBuffer(), bvao = gl.createVertexArray(), flock = null, nextFlock = 21;
  var goose = G.program(`
in vec2 q;in vec4 k;out vec4 o;uniform vec4 uCo;   // k：扇到哪（弧度），不透明，一个像素多宽，种子
float seg(vec2 p,vec2 a,vec2 b,float ra,float rb){vec2 e=b-a;float h=clamp(dot(p-a,e)/dot(e,e),0.,1.);return length(p-a-e*h)-mix(ra,rb,h);}
void main(){
  float t1=.16+.66*sin(k.x),t2=.02+.80*sin(k.x-.95),d=seg(q,vec2(-.30,.015),vec2(.12,-.01),.030,.062);                                          // 身子；上面是负的
  d=min(d,seg(q,vec2(.12,-.015),vec2(.40,-.055),.040,.017));d=min(d,seg(q,vec2(.40,-.055),vec2(.455,-.050),.022,.010));
  vec2 s=vec2(.05,-.03),a=s+.40*vec2(.52*cos(t1),-sin(t1)),b=a+.46*vec2(.30*cos(t2)-.22,-sin(t2)),a2=s+.38*vec2(-.50*cos(t1),-sin(t1)*.94),b2=a2+.42*vec2(-.40*cos(t2)-.20,-sin(t2)*.94);
  d=min(d,min(seg(q,s,a,.050,.040),seg(q,a,b,.040,.008)));d=min(d,min(seg(q,s,a2,.046,.034),seg(q,a2,b2,.034,.007)));
  float A=smoothstep(k.z*.75,-k.z*.75,d)*k.y;if(A<.004)discard;o=vec4(uCo.rgb,1.)*A;}`, `
layout(location=0) in vec4 a;layout(location=1) in vec4 b;out vec2 q;out vec4 k;uniform vec3 uR;   // a：中心 x y、半宽、抬头多少
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=c;k=vec4(b.x,b.y,1./(a.z*uR.z),b.z);float s=sin(a.w),e=cos(a.w);vec2 p=a.xy+mat2(e,-s,s,e)*c*a.z;gl_Position=vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0,1);}`);
  gl.bindVertexArray(bvao); gl.bindBuffer(gl.ARRAY_BUFFER, bvbo); gl.bufferData(gl.ARRAY_BUFFER, bb.byteLength, gl.DYNAMIC_DRAW);
  [0, 1].forEach(function (i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null);
  function birds(it, yH, com) {   // 从左边远处飞进来，斜着往上，约四十秒横过天空
    var W = G.W, H = L.yH, S = Math.max(4.6, Math.min(13, W * (L.k === 'p' ? .0062 : .0046)));
    if (!flock) { if (it < nextFlock || G.v > .3) return; flock = { t: G.t, h: .15 + Math.random() * .07, up: .05 + Math.random() * .06, sp: W / (40 + Math.random() * 8), one: 5 + Math.floor(Math.random() * 2) }; }
    var g = G.t - flock.t, n = 0, i; if (g * flock.sp > W + S * 34) { flock = null; nextFlock = it + 38 + Math.random() * 30; return; }
    for (i = 0; i < BIRDS; i++) {
      var arm = i <= flock.one ? 1 : -1, r = arm > 0 ? i : i - flock.one, h = Math.sin(i * 91.7) * .5, w = Math.sin(g * .5 + i * 1.7) * .22, x = -S * 4 + g * flock.sp - S * (r * 2.25 + h * .5 + w), k = x / W;
      var y = yH - H * (flock.h + flock.up * k) + arm * r * S * .74 + S * (h * .35 + Math.sin(g * .7 + i * 2.3) * .20);
      var beat = Math.sin(g * .33 + i * .5) > .93 ? .35 : 1; bb.set([x, y, S, .06, g * 9.4 * (1 + h * .05) - r * .55 + h * 2, .84 * Math.min(1, Math.max(0, (x + S * 4) / (W * .04))), h, beat], n++ * 8);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, bvbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, bb, 0, n * 8); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); goose.use({ uR: com.uR, uCo: [.300, .215, .270, 1] }); gl.bindVertexArray(bvao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.bindVertexArray(null); gl.disable(gl.BLEND);
  }

  // —— 图：只下当前这套 ——
  var ci = G.image('scenes/red-hills/cirrus.avif', { alpha: true, mip: true, repeat: true }), fd = G.image('scenes/red-hills/folds.webp', { mip: true, repeat: true, aniso: true }), sets = {}, set = null, L = {};
  function load(k) {   // land：颜色是照片原来的像素，透明通道是山和树盖住背后多少；layers：前后，见 main 里的 k
    if (sets[k]) return sets[k];
    var u = k === 'p' ? ['scenes/red-hills/land-p.avif', 'scenes/red-hills/land-p-4k.avif', 'scenes/red-hills/layers-p.webp'] : ['scenes/red-hills/land-l.avif', 'scenes/red-hills/land-l-4k.avif', 'scenes/red-hills/layers-l.webp'];
    var o = sets[k] = { land: G.image(u[0], { alpha: true, mip: true, hd: u[1] }), lay: G.image(u[2], {}) };
    o.ready = Promise.all([o.land.ready, o.lay.ready, ci.ready, fd.ready]).then(function () { o.ok = true; }); return o;
  }
  var tw = G.phone ? 512 : 768, th = G.phone ? 384 : 640, A = G.target(tw, th, { mip: true }), B = G.target(tw, th, { mip: true }), fog = null, fog2 = null;

  // —— 取景 ——
  G.onresize = function () {
    var W = G.W, H = G.H, k = W < H || W < 761 ? 'p' : 'l', d = sizes[k]; L.k = k; L.d = d;
    L.s = W * 1.02 / d.w; L.F = d.F * L.s; L.at = 0;   // 字居中排的（宽不到 761 或竖屏）用竖图
    var fw = k === 'p' ? 540 : 960, fh = Math.round(fw * H / W); fw = Math.min(fw, 960); fh = Math.min(fh, 1100); if (fog) { fog.free(); fog2.free(); } fog = G.target(fw, fh); fog2 = G.target(fw, fh);
    if (set && load(k) !== set) load(k).ready.then(function () { set = load(L.k); });   // 转屏：另一套下好再换
  };

  // —— 每一帧 ——
  var T0 = 60, born = -1, pool = new Float32Array(POOLS * 4), com = {};
  // 云面不是一样高：几处山坳里的云各自慢慢涨、慢慢落，山就时隐时现
  function pools(t, it) {
    var d = L.d; d.pool.forEach(function (q, i) { var a = q[3] + q[4] * (.5 + .5 * Math.sin((t - T0) * 6.2832 / q[5] + q[6])); pool.set([q[0], q[1], q[2], a], i * 4); });
  }
  var gusts = [], gs = new Float32Array(6), GUST = 13;   // 一阵风从右推到左要几秒
  G.frame = function () {
    if (!set || !set.ok || set !== sets[L.k]) return;
    var W = G.W, H = G.H, t = G.t + T0, d = L.d, s = L.s, v = G.v, page = v + G.more, it = opt.intro ? (born < 0 ? 0 : G.t - born) : 99, D = ease((it - .2) / 5);
    var tx = G.text(), nt = (tx[1] - tx[3] + scrollY) / H, mk = L.mk = L.at && G.turning() ? L.mk : document.querySelector('.mark').offsetHeight, e = L.at ? 1 - Math.exp(-G.dt / .5) : 1; L.at = L.at ? L.at + (nt - L.at) * e : nt;
    L.yH = L.k === 'l' ? Math.min(d.hz * s, H * .363, Math.max(H * .2, L.at * H - 130 * s)) : Math.min(H * (W < 761 ? .245 : .333), Math.max(H * .2, L.at * H - mk - 370 * s));   // 天是算的，地平线放哪儿都行：矮的屏往上提，让出字的位置，竖屏字块上面还看得见右坡的红叶
    var yH = L.yH - page * H - G.my * 3, cx = W / 2 - G.mx * 4, px = function (x) { return cx + (x - d.cx) * s; }, py = function (y) { return yH + (y - d.hz) * s; }, far = (H - yH) / L.F;
    var wind = 0; gusts = gusts.filter(function (g) { return G.t - g < GUST; }); for (var i = 0; i < 3; i++) { var g = gusts[i] === undefined ? GUST : G.t - gusts[i], a = Math.sin(g / GUST * Math.PI); gs.set([.80 - g * .115, a], i * 2); wind = Math.max(wind, a); } com.uGs = gs;
    pools(t, it);
    com.uTp = [L.at, L.at - (L.k === 'p' ? mk / H : 0)];
    com.uR = [W, H, G.K]; com.uT = [t, v, D, L.k === 'l' ? 1 : 0]; com.uQ = [cx, yH, L.F, far * 1.7]; com.uGd = [L.yH, H - L.yH, page, G.phone ? 1 : 0]; com.uXr = [-.15, 1.45]; com.uNoise = G.noise; com.uPool = pool; com.uTx = tx; com.uLn = lineT; com.uLx = [px(0), 1800 * s]; com.uHr = d.land[2] * s * G.K / set.land.w;
    com.uLv = [.02 * Math.sin((t - T0) * .11) + .72 * (1 - ease(it / 6.5)) + .55 * ease(v), (L.k === 'l' ? 1.5 : 1) * (1 - .35 * ease(v)), wind, 0]; com.uFd = fd.tex; com.uCi = ci.tex;
    com.uNr = [px(d.land[0]), py(d.land[1]), d.land[2] * s, d.land[3] * s]; com.uMn = [px(d.moon[0]), yH - d.moon[1] * L.yH, d.moon[2] * s, .52];
    com.uCc = [d.cirrus[0], d.cirrus[1] + (t - T0) * .001 / d.cirrus[0], d.cirrus[2], d.cirrus[3]]; com.uVe = [it > 8 ? 0 : 1 - ease((it - .1) / 4.8) * .4 - Math.min(1, Math.max(0, (it - .1) / 4.8)) * .6, 1.45 - 1.75 * ease(v * 1.15), ease((it - 3.5) / 4), .5 + .5 * Math.sin((t - T0) * .05 + 1.1)];
    var c0 = (G.t - (opt.intro && born >= 0 ? born : 0) - 1.5) / 41, c1 = c0 < 0 ? 0 : c0 - Math.floor(c0); com.uSw = [1.05 - c1 * 3.1, c0 < 0 ? 0 : [.95, .6, .85, .5][Math.floor(c0) % 4]];
    gl.disable(gl.BLEND); A.bind(); top.use(com); top.use({ uMz: [tw, th] }); G.fill(); A.mips();
    B.bind(); light.use(com); light.use({ uMz: [tw, th], uTop: A.tex[0] }); G.fill(); B.mips();
    fog.bind(); march.use(com); march.use({ uMz: [fog.w, fog.h], uTop: B.tex[0] }); G.fill();
    fog2.bind(); soft.use({ uC: fog.tex[0], uMz: [fog.w, fog.h] }); G.fill();
    G.screen(); main.use(com); main.use({ uLand: set.land.tex, uLay: set.lay.tex, uFc: fog2.tex[0], uSk: skyT[L.k], uSea: seaT, uTop: B.tex[0] }); G.fill();
    birds(opt.intro ? it : G.t - (born < 0 ? G.t : born), yH, com);
  };

  G.width(); set = load(L.k);
  return {
    ready: Promise.all([G.compiled(), set.ready]).then(function () { G.first(); }).catch(function (e) { console.error(e); G.stop(); box.classList.add('no-gl'); G.canvas.remove(); return e; }),
    start: function () { if (born < 0) { born = G.t; L.at = 0; } G.start(); }, stop: G.stop, destroy: G.destroy, view: G,
    gust: function () { if (gusts.length < 3) gusts.push(G.t); }   // 换项目时一阵风推着云涌过近处山脊
  };
};
// 花饰页码：银杏叶
homeScenes['red-hills'].bud = '<g><path class="lf" d="M0 4.2C-1.6 2.2-5.6.9-10.2-1.6-10.6-3.8-9.9-5.4-8.5-6.3-7.9-7.7-6.4-8.7-4.9-8.8-3.6-9.7-1.9-9.8-.9-9.3L-.1-5.4.9-9.3C2-9.8 3.7-9.6 4.9-8.8 6.5-8.6 7.9-7.6 8.5-6.3 9.9-5.3 10.6-3.7 10.2-1.6 5.6.9 1.6 2.2 0 4.2Z"/><path class="vn" d="M-.3 2.6C-2.6.2-5.6-1.6-8.6-3.2M-.2 2C-1.8-1.2-4-4.2-5.9-6.6M.3 2.6C2.6.2 5.6-1.6 8.6-3.2M.2 2C1.8-1.2 4-4.2 5.9-6.6"/><path class="st" d="M0 3.6C.1 6.2.6 8.6 2.1 10.9"/></g>';
homeScenes['red-hills'].fleuron = homeScenes['red-hills'].bud;
