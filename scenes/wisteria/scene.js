// 场景「夜色紫藤」（春季夜晚）：夜空和薄云 / 远岸和石头 / 静水倒影和涟漪 / 整树垂下的花串 / 落花。一块画布
// 照片只给远岸、树干、花串和单朵花的样子，都是均匀光；暖光从花后面透出来、明暗、开场一层层亮起，全在着色器里算。天、远岸、整棵树先画进一张小图，水里从那儿取倒影，所以永远同步
homeScenes.wisteria.mount = function (box, opt) {
  'use strict';
  box.classList.add('s-wisteria');
  var G = SceneGL.create(box);
  if (!G) { box.classList.add('no-gl'); return { ready: Promise.resolve(), start: function () {}, stop: function () {}, destroy: function () {} }; }  // 静态图见 scene.css
  var gl = G.gl, X = SceneGL.glsl;
  // 图集里每一片：左、上、宽、高、挂在哪一点（flowers.avif 的像素，由 flowers.py 打印）
  var FR = [[12,12,159,882,84.3],[372,12,162,838,74.5],[183,12,177,870,78.0],[1095,12,154,754,96.2],[911,12,172,760,85.5],[1602,12,182,706,68.3],[546,12,164,798,95.9],[1261,12,165,748,101.0],[1438,12,152,712,63.3],[722,12,177,780,78.0],[342,906,149,424,115.0],[12,906,168,470,72.9],[653,906,150,305,65.8],[947,906,119,284,59.7],[503,906,138,366,70.3],[1796,12,206,477,99.3],[192,906,138,452,59.4],[815,906,120,295,67.3],[1078,906,206,241,90.4],[253,1388,260,220,102.4],[1779,906,199,228,92.5],[12,1388,229,220,125.6],[1296,906,214,239,101.8],[525,1388,222,213,133.8],[1522,906,245,229,117.2],[759,1388,203,201,95.8]], ATLAS = [2048, 1632], FL = 18;   // 前 FL 片是花串，后面是叶枝
  var CH = .4844;   // 云的长卷：高是宽的几倍
  var LF = [[837,12,109,104],[128,12,92,126],[462,12,118,109],[709,12,116,106],[592,12,105,108],[232,12,102,118],[12,161,113,104],[346,12,104,112],[12,12,104,137]], LATLAS = [1024, 288];
  // 都按照片像素记（竖 1530×2720，横 2720×1530）。hz 远岸的水边；yw 树下的水面在哪（倒影从这里对折）；lamp 花后面的暖光 [x，y，多大，多强]；land、tree 两张图在照片里的位置
  // ys 每一列石头脚下的水边，一列隔 ds；rows 花串沿着哪条枝挂 [第几层（0 枝后，1 枝前），串数，最短，最长，折线…]
  var sizes = {
    p: { w: 1530, h: 2720, hz: 1565, yw: 1672, lamp: [[1120, 1230, 330, 1], [1140, 930, 330, .78], [650, 1130, 300, .30], [1480, 1090, 260, .62]], land: [0, 760, 1530, 1999.6], foot: [686.9, 1571.8, 1530, 2165.1], tree: [0, 200, 1530, 1690], ds: 22,
      ys: [1569,1569,1570,1570,1570,1568,1567,1569,1569,1568,1566,1567,1567,1566,1566,1566,1566,1566,1567,1568,1567,1568,1568,1566,1566,1569,1569,1569,1573,1582,1587,1590,1610,1616,1709,1714,1719,1724,1727,1730,1743,1745,1745,1754,1757,1845,1864,1868,1869,1869,1868,1867,1867,1865,1864,1808,1913,1914,1917,1922,1925,1925,1924,1923,1921,1916,1911,1899,1897,1897],
      rows: [
        [0, 15, 300, 420, 640, 560, 900, 480, 1160, 400, 1540, 420], [0, 14, 280, 400, 420, 760, 700, 700, 1000, 640, 1300, 700, 1540, 700], [0, 24, 260, 400, 520, 930, 820, 850, 1160, 850, 1540, 860], [0, 22, 200, 320, 600, 1080, 860, 1120, 1160, 1020, 1540, 1010], [0, 15, 170, 270, 860, 1270, 1060, 1270, 1270, 1300],
        [1, 11, 260, 400, 1090, 330, 1230, 285, 1350, 320, 1540, 370], [1, 17, 330, 480, 590, 530, 720, 490, 860, 520, 1000, 500, 1110, 500], [1, 9, 170, 290, 390, 725, 480, 675, 610, 690], [1, 6, 320, 420, 640, 800, 960, 720], [1, 12, 340, 500, 1170, 660, 1290, 630, 1420, 620, 1540, 650], [1, 18, 330, 510, 118, 915, 240, 880, 360, 860, 520, 870, 670, 865], [1, 15, 230, 370, 262, 1265, 400, 1240, 520, 1225, 640, 1200], [1, 10, 190, 300, 645, 1455, 740, 1410, 880, 1390], [1, 5, 160, 240, 900, 1300, 1050, 1290]] },
    l: { w: 2720, h: 1530, hz: 998, yw: 1120, lamp: [[1900, 740, 330, 1], [1930, 470, 340, .78], [1420, 650, 300, .30], [2280, 600, 280, .62]], land: [0, 0, 2720, 1440], foot: [1361.1, 958.3, 2720, 1548.6], tree: [660, 0, 2720, 1040], ds: 40, ys: [1015,1017,1019,1019,1019,1018,1016,1019,1012,1015,1010,1014,1013,1011,1007,1008,1004,1005,1003,1005,1004,1001,1001,1002,1001,1000,1002,1000,999,1001,1002,1002,1004,1006,1023,1030,1033,1033,1035,1038,1115,1121,1131,1135,1155,1156,1166,1167,1267,1272,1270,1268,1269,1264,1194,1239,1246,1253,1378,1383,1388,1390,1388,1379,1374,1353,1359,1358,1348], rows: [
        [0, 20, 300, 430, 1120, 60, 1500, -50, 2100, -70, 2750, -40], [0, 20, 280, 420, 1230, 330, 1600, 250, 2000, 230, 2400, 200, 2750, 230], [0, 30, 260, 420, 1280, 440, 1650, 380, 2050, 420, 2750, 430], [0, 26, 200, 330, 1380, 640, 1650, 650, 1950, 560, 2300, 560, 2750, 520], [0, 17, 170, 280, 1610, 800, 1850, 795, 2050, 800],
        [1, 17, 300, 430, 1100, 70, 1350, 0, 1650, -60, 1950, -40], [1, 16, 360, 520, 1930, 50, 2220, 10, 2480, 20, 2750, -30], [1, 20, 340, 520, 800, 295, 960, 262, 1150, 245, 1450, 305], [1, 7, 320, 430, 1340, 250, 1640, 170], [1, 17, 240, 380, 962, 690, 1100, 655, 1250, 640, 1370, 620], [1, 12, 190, 310, 1380, 890, 1500, 845, 1660, 815], [1, 7, 160, 250, 1690, 760, 1870, 725], [1, 8, 240, 360, 2360, 370, 2750, 320]] }
  };

  // —— 着色器共用 ——
  var VIEW = X.noise + `
uniform vec3 uR;         // 宽、高（CSS 像素），每个 CSS 像素几个点
uniform vec4 uT;         // 时间，滚动 0～1，云飘了多远（屏宽），开场亮到哪 0～1
uniform vec4 uQ;         // 照片左上角在屏上的 x、y，一个照片像素几个 CSS 像素，横屏 1
uniform vec4 uHz;        // 远岸水边 y，天空坐标里 1 有多高（CSS 像素），树下水面比远岸低多少，画面正中 x
uniform vec4 uMirR;      // 倒影小图盖住的 左、宽、高，地平线 y
uniform vec4 uLp[4];     // 花后面的暖光：屏上的 x、y，多大，此刻多强
vec2 at(vec4 f){return vec2(f.x,-f.y)/uR.z+vec2(0,uR.y);}
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
float reach(vec2 p){return length((p-uLp[0].xy)*vec2(1.,.92))/(uQ.z*1000.);}                                     // 离最亮处多远，开场照它一层层亮开
float lit(float r,float w){return uT.w>=1.?1.:smoothstep(0.,1.,(uT.w*1.75-r-.04)/w);}
float field(vec2 p){float s=0.;for(int i=0;i<4;i++){vec2 d=(p-uLp[i].xy)/uLp[i].z;s+=uLp[i].w*exp(-dot(d,d));}return s*(uT.w>=1.?1.:smoothstep(0.,.30,uT.w-reach(p)*.42));}
`;
  var WORLD = VIEW + `
uniform vec4 uCl;        // 云图：一张盖多宽、多高（CSS 像素），图底离地平线多高
uniform vec4 uLa;        // 远岸：左、上、宽、高
uniform sampler2D uCd,uLand,uFoot;uniform vec4 uFo;uniform float uHvL;   // uHvL：换成大图后 mip 要多退几层
vec3 night(vec2 p){   // 没有云的夜空：深靛蓝，往地平线泛一点紫，靠树那边被花光映暖
  float h=clamp((uHz.x-p.y)/uHz.y,0.,1.2);vec3 c=mix(vec3(.205,.185,.345),vec3(.118,.122,.270),smoothstep(0.,.42,h));c=mix(c,vec3(.062,.070,.182),smoothstep(.25,1.05,h));
  vec2 d=(p-uLp[1].xy)/vec2(uHz.y*.62,uHz.y*.50);c+=vec3(.110,.052,.060)*exp(-dot(d,d))*(.55+.45*uLp[1].w)*lit(.55,.5);return c*mix(.30,1.,lit(.75,.7));
}
// 薄云：一条头尾相接的长卷慢慢往右飘，被涡揉着换形；哪里浓、哪里散另由一张大噪声定
vec3 sky(vec2 p,float lod){
  float h=(uHz.x-p.y)/uHz.y;vec3 c=night(p);if(h<0.)return c;
  vec2 a=vec2(p.x-uHz.w,uHz.x-p.y)/uHz.y,w=(noise(a*3.1+vec2(-uT.x*.020,uT.x*.012)).xy-.5)*.060+(noise(a*8.3+vec2(uT.x*.03,-uT.x*.022)+5.).zw-.5)*.016+(noise(a*24.+vec2(-uT.x*.05,uT.x*.04)).xy-.5)*.0045;
  vec2 u=vec2((p.x-uHz.w)/uCl.x-uT.z*uR.x/uCl.x+w.x*uHz.y/uCl.x,1.-(uHz.x-p.y-uCl.z-(p.x-uHz.w)*.10)/uCl.y+w.y*uHz.y/uCl.y*.6);float al=0.,s=0.;
  if(u.y<.995&&u.y>.005){vec4 t=textureLod(uCd,u,lod);float g=noise(vec2(a.x*1.5-uT.z*2.2,h*3.4+uT.x*.007)+3.).x,th=mix(.80,-.10,smoothstep(.28,.72,g));
    al=t.a*smoothstep(th,th+.42,t.g*.60+t.a*.30+.05+(noise(a*vec2(4.2,13.)+vec2(-uT.x*.02,uT.x*.015)+4.).y-.5)*.20+(noise(a*vec2(14.,34.)+vec2(-uT.x*.05,uT.x*.04)).z-.5)*.10)*smoothstep(.12,.34,h)*smoothstep(.995,.92,u.y)*smoothstep(.005,.08,u.y);
    s=clamp((t.r-.38)/.46+(t.b-.5)*.55,0.,1.);}
  // 星：只有最淡的几颗，云一来就没了
  vec2 k=(p-uHz.zw*vec2(0.,1.)*0.-vec2(uQ.x,uQ.y))/(uHz.y*.082),ic=floor(k),fc=k-ic;vec4 r=vec4(hash(ic),hash(ic+17.),hash(ic+41.),hash(ic+73.));
  if(r.x<.20){vec2 q=(fc-.2-.6*r.yz)*uHz.y*.082;c+=vec3(.62,.64,.86)*exp(-dot(q,q)*1.5)*(.10+.30*r.w*r.w)*(.75+.25*sin(uT.x*(.5+r.y)+r.z*40.))*smoothstep(.22,.5,h)*(1.-al)*lit(.9,.6);}
  // 云比背后的天亮：背光的厚处灰紫，薄边和朝着花光的一面被映成暗玫瑰
  vec2 d=(p-uLp[1].xy)/vec2(uHz.y*.85,uHz.y*.70);float near=exp(-dot(d,d))*lit(.6,.5);
  vec3 q=c+mix(vec3(.030,.028,.062),vec3(.098,.090,.165),s)+vec3(.200,.098,.085)*near*(.25+.75*s)*(.6+.4*uLp[1].w);return mix(c,q,al*.85);
}
vec4 bank(vec2 u,float lod){return textureLod(uLand,clamp(u,vec2(.001),vec2(.999)),lod+uHvL);}
vec3 earth(vec3 l,vec2 p,float far){   // 远岸上色：夜里的蓝绿，越远越没进空气；离花近的地方沾一点暖
  float w=field(p);vec3 c=mix(l,vec3(lum(l)),.35)*vec3(.80,.82,1.06)*mix(1.,.86,far)+vec3(.012,.014,.034);c=mix(c,vec3(.125,.128,.250),far*.38);
  c+=l*vec3(1.35,.72,.42)*w*.62+vec3(.085,.040,.026)*w;return c*mix(.18,1.,lit(reach(p)*.8,.45));
}
vec3 world(vec2 p){vec3 c=sky(p,0.);vec2 u=(p-uLa.xy)/uLa.zw;if(u.y<=0.)return c;vec4 l=texture(uLand,clamp(u,vec2(.001),vec2(.999)));float far=1.-smoothstep(mix(.22,.34,uQ.w),mix(.52,.52,uQ.w),u.x);return mix(c,earth(l.rgb,p,far),l.a);}
float puff(vec2 q,float s){return fbm(q*vec2(1.,2.6)+vec2(-uT.x*s,uT.x*s*.12))*.62+fbm(q*vec2(2.3,5.2)+vec2(-uT.x*s*1.7,-uT.x*s*.2)+5.)*.38;}
vec3 fog(vec3 c,vec2 p){   // 贴着水面淌的薄雾：远岸水边上下都有，越往右（近岸）越少
  float e=(uHz.x-p.y)/uR.y,x=(p.x-uQ.x)/(uQ.z*1530.),n=puff(vec2(x*1.5,e*3.2),.045),t=.030+.050*noise(vec2(x*1.6-uT.x*.022,2.)).x,m=max(smoothstep(.30,.72,n)*(e>0.?exp(-pow(e/t,2.)):exp(-pow(e/.026,2.))),(.30+.35*n)*exp(-pow(e/.0075,2.)));
  float s=smoothstep(mix(.95,1.35,uQ.w),mix(.35,.55,uQ.w),x);return mix(c,vec3(.250,.245,.415)+vec3(.20,.09,.06)*field(p)*.8,m*mix(.15,.62,s)*mix(.1,1.,uT.w));
}
`;
  var mirP = G.program(WORLD + `
out vec4 o;uniform vec2 uMz;
// 横屏远岸树丛和紫藤之间露出一小块亮天，倒影左右两条直边，第二屏拉长以后像个蓝方块：倒影里这一带的天往远岸的暗色收（只压暗不提亮）。按照片上的横坐标收，边放得很宽
void main(){vec2 u=gl_FragCoord.xy/uMz,p=vec2(uMirR.x+u.x*uMirR.y,uMirR.w-u.y*uMirR.z);vec3 c=fog(world(p),p);float g=((p.x-uQ.x)/uQ.z-900.)/330.;o=vec4(mix(c,min(c,vec3(.078,.074,.170)),.85*uQ.w*exp(-g*g)),1);}`);

  // —— 整幅：上面是天和远岸，下面是水和近岸的石头 ——
  var RN = 7, YN = 70, main = G.program(WORLD + X.lake.replace('uniform vec4 uMirR;', '').replace('+.0008;', '+.0008+.0075*smoothstep(.22,1.2,dy/uR.y);').replace('amp=uLk.w*(', 'amp=uLk.w*mix(1.,.42,smoothstep(.30,1.15,dy/uR.y))*(').replace(/uSt/g, 'uT') + `
out vec4 o;
uniform vec4 uRp[${RN}];     // 涟漪：水面上的 x、z，过了几秒，多大
uniform vec4 uGd;            // 没滚动时的水边 y、水边以下多高，页面滚过几屏，手机 1
vec3 cap(vec3 c,float top,float m){float l=dot(c*c,vec3(.2126,.7152,.0722))+1e-4,k=l*pow(1.+pow(l/top,4.),-.25);return c*mix(1.,sqrt(k/l),m);}   // 亮处柔和封顶，暗处不动；整幅横着一样，不跟着字块走，所以看不出边
void main(){
  vec2 p=at(gl_FragCoord),u=(p-uLa.xy)/uLa.zw;vec3 c;
  if(p.y<uHz.x)c=world(p);
  else{
    float dy=max(p.y-uHz.x,.3),z=uLk.y/dy;vec2 w=vec2((p.x-uLk.x)/uLk.y*z,z+uLk.z),d=vec2(0),wv;float ring=0.;
    for(int i=0;i<${RN};i++){vec4 q=uRp[i];if(q.w<=0.)continue;vec2 e=(w-q.xy)*tame(q.y,120.);float r=length(e),R=q.z*.095,s=.045+q.z*.026,a=exp(-pow((r-R*.80)/s,2.))*q.w*exp(-q.z*.50)*smoothstep(0.,.7,q.z)*smoothstep(R+.03,R,r);if(a<.004)continue;
      a*=smoothstep(.7,2.4,.05*dy*dy/uLk.y*uR.z);float f=sin((r-R)*(125./(1.+q.z*.35)));d+=e/max(r,.001)*f*a*.045;ring+=f*a;}
    c=lake(p,d,wv);
    float el=dy/uR.y,x=p.x/uR.x,py=p.y/uR.y+uGd.z,e0=clamp((py*uR.y-uGd.x)/uGd.y,0.,1.6);                                   // e0：在第一屏里离水边多深，跟着页面走
    float k=mix(1.05,.95,smoothstep(0.,.14,e0));k=mix(k,.62,smoothstep(.12,.42,e0));k=mix(k,.44,smoothstep(.40,.70,e0));k=mix(k,.36,smoothstep(.66,1.,e0));k=mix(k,.52,smoothstep(1.,1.5,e0));
    k*=mix(1.,1.55,uQ.w*smoothstep(.45,.72,x)*smoothstep(1.5,.9,e0));   // 横屏字在左边，右边的紫金倒影可以亮些
    float g=lum(c);c=mix(c,g*vec3(1.05,.86,1.42),.22*smoothstep(.06,.5,e0));
    c=c*k+vec3(.020,.022,.066)*smoothstep(.0,.5,e0)*mix(.25,1.,uT.w);
    c*=1.+clamp(wv.y*8.,-.22,.36)*mix(1.,.7,smoothstep(.2,.8,e0));ring=max(ring,-.45);c+=ring*(vec3(.17,.14,.24)+c*.8)*(.35+k);
    // 石头和岸的倒影：每块石头各按自己的水线对折，事先算好存成一张小图（实拍岸.py），这里只加水波
    vec2 fu=(p+vec2(wv.x*620.,wv.y*560.)*uQ.z-uFo.xy)/uFo.zw;if(fu.x>0.&&fu.x<1.&&fu.y>0.&&fu.y<1.){vec4 l=texture(uFoot,vec2(fu.x,fu.y*.5));c=mix(c,earth(l.rgb,p,0.)*vec3(.78,.76,1.02),l.a*.90);}
    float gd=lum(c);c=mix(c,gd*vec3(.92,.86,1.62),smoothstep(.15,.06,gd)*.75);                                                              // 暗水里不留褐色和绿色，都归到靛紫
    float dp=smoothstep(.85,1.4,e0);c=mix(c,vec3(.062,.056,.138)*(.80+.40*noise(vec2(p.x/uR.y*1.6+uT.x*.02,py*2.2)).x)+c*.62,dp*.78);                            // 第二屏：水深下去，倒影只剩隐约几分
    if(u.y<1.){vec4 l=texture(uLand,clamp(u,vec2(.001),vec2(.999)));vec3 e=earth(l.rgb,p,1.-smoothstep(mix(.22,.34,uQ.w),.52,u.x));
      vec2 v=(p-uFo.xy)/uFo.zw;if(v.x>0.&&v.y>0.&&v.y<1.)e+=l.rgb*vec3(1.75,.98,.62)*texture(uFoot,vec2(v.x,.5+v.y*.5)).r*(field(p)+.20*uT.w);c=mix(c,e,l.a);}   // 石头朝灯的上沿沾一点暖光
  }
  if(p.y>uHz.x-.16*uR.y&&p.y<uHz.x+.08*uR.y)c=fog(c,p);
  float gl=field(p);c+=vec3(.170,.082,.052)*gl*(p.y<uHz.x?1.:exp(-(p.y-uHz.x)/(uR.y*.05)))*.75;                                       // 花后面的空气也被照亮
  if(p.y>uHz.x){float e1=((p.y/uR.y+uGd.z)*uR.y-uGd.x)/uGd.y;c=cap(c,.142,smoothstep(.02,.20,e1));c=cap(c,.100,smoothstep(-.10,.16,p.y/uR.y-(1.-uGd.z)));}
  o=vec4(dither(clamp(c,0.,1.),gl_FragCoord.xy,fract(uT.x)),1.);
}`);

  // —— 树干 ——
  var PUT = `
uniform float uMi;   // 1 是画进倒影小图：树离得近，照它脚下的水面对折
vec4 put(vec2 p){return uMi>.5?vec4((p.x-uMirR.x)/uMirR.y*2.-1.,(uMirR.w-p.y+uHz.z*2.)/uMirR.z*2.-1.,0,1):vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0,1);}
`;
  var wood = G.program(VIEW + `
in vec2 q,pp;out vec4 o;uniform sampler2D uTree;uniform float uMi;uniform vec4 uTp;
void main(){vec4 t=texture(uTree,q);float a=t.a*smoothstep(1.,.965,q.y);if(a<.004)discard;float g=lum(t.rgb),w=field(pp);t.rgb/=1.+max(g-.22,0.)*2.6;g=lum(t.rgb);
  vec3 c=mix(t.rgb,vec3(g)*vec3(.92,.92,1.2),.45)*vec3(.50,.50,.78)*mix(.18,1.,lit(reach(pp),.35))+vec3(.006,.006,.020);c+=t.rgb*vec3(1.10,.68,.44)*w*.62;
  c*=mix(1.,uTp.x,smoothstep(uTp.y,uTp.y*.35,pp.y+uTp.z));o=vec4(c,1.)*a;}`, VIEW + PUT + `
uniform vec4 uTr;out vec2 q,pp;   // 树图在屏上的 左、上、宽、高
void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1);pp=uTr.xy+q*uTr.zw;gl_Position=put(pp);}`);

  // —— 花串：每串一条竖着的细网格，绕自己的挂点摆。弯多少 = 过去四秒的风 × 一根弹簧的回响；越长弹簧越软、摆得越慢；越靠末端看到的风越早，所以末端晚一拍 ——
  var NX = 2, NY = 14, NF = FR.length;
  var bloom = G.program(VIEW + `
in vec2 q,pp,lo;in vec4 k,e;out vec4 o;uniform sampler2D uI;uniform float uMi;uniform vec4 uTp;   // k：层，明暗，种子，此刻的风；e：虚多少，这一串有多长（照片像素）
void main(){
  vec4 t=texture(uI,q,e.x);float a=t.a;if(k.x<.5)a=smoothstep(.04,.80,a);if(a<.004)discard;
  float g=lum(t.rgb),w=field(pp),r=reach(pp),s=k.z,n=noise(pp/(uQ.z*150.)+vec2(uT.x*.05,s*9.)).x;
  // 夜里的本色：紫，近白的瓣边带一点冷光；每串深浅、偏蓝偏粉都差一点
  float rim=smoothstep(.15,.95,r);vec3 cool=mix(t.rgb,vec3(g),.18)*mix(mix(vec3(.50,.43,.80),vec3(.64,.47,.76),s),vec3(.36,.34,.70),rim*.75)*mix(.55,1.,smoothstep(.0,.34,lo.y))*mix(.80,.66,rim)*k.y;cool+=t.rgb*t.rgb*vec3(.13,.12,.18)*k.y*(1.-.4*rim);
  cool*=mix(.78,1.12,smoothstep(.25,.75,noise(pp/(uQ.z*230.)+7.).y));                                                       // 整棵树一片明一片暗，不是平的一层
  // 暖光从背后透过花瓣：薄的、浅的地方最亮，花心和重叠处暗；越靠里越金，越往外越玫瑰
  float th=smoothstep(.18,.78,g),edge=1.-abs(lo.x*2.-1.);vec3 hot=mix(vec3(.95,.40,.50),vec3(1.18,.74,.46),clamp(w*.90-.15,0.,1.));
  float in_=w*(k.x<.5?1.18:.72)*(.72+.56*n);vec3 warm=(t.rgb*.55+t.rgb*t.rgb*.95)*hot*(.35+.85*th)*in_;
  vec3 c=cool*mix(1.,.62,clamp(w*1.1,0.,1.))*(k.x<.5?.42:1.)*mix(.05,1.,lit(r,.30))+warm;
  if(k.x>1.5){c=(mix(t.rgb,vec3(g),.55)*mix(vec3(.30,.34,.44),vec3(.25,.28,.46),rim)*k.y*mix(.7,1.15,n)+vec3(.004,.006,.014))*mix(.05,1.,lit(r,.30))+t.rgb*(.4+g)*vec3(1.02,.74,.36)*w*(.42+.4*n);if(uMi>.5)c=lum(c)*vec3(1.0,.74,1.15);}   // 叶子：夜里的墨绿，暖光照透时发金
  c*=mix(1.,uTp.x,smoothstep(uTp.y,uTp.y*.35,pp.y+uTp.z));c=c/(1.+max(lum(c)-.50,0.)*.75);
  o=vec4(c,1.)*a;}`, VIEW + PUT + `
layout(location=0) in vec4 a;layout(location=1) in vec4 b;   // a：挂点 x y、多长（照片像素），哪一片（负数左右翻）；b：层，明暗，种子，左右宽窄
uniform vec4 uGu,uF[${NF + 1}];uniform float uAx[${NF}];out vec2 q,pp,lo;out vec4 k,e;   // uGu：两阵风各自的前沿（屏宽）和大小
float wind(float x,float y,float d){
  float t=uT.x-d,n=noise(vec2(x*1.9-t*.24,y*1.5+t*.04)).x,w=.04+.36*smoothstep(.32,.90,n);
  for(int i=0;i<2;i++){vec2 s=i==0?uGu.xy:uGu.zw;float u=s.x-d*.50-x-(noise(vec2(y*4.,x*3.)).y-.5)*.14;w+=s.y*1.9*smoothstep(0.,.24,u)*exp(-max(u,0.)*1.5);}return w;}
void main(){
  int g=gl_VertexID/6,m=gl_VertexID%6;ivec2 c=ivec2(g%${NX},g/${NX})+ivec2(m==1||m==2||m==4,m==2||m==4||m==5);lo=vec2(c)/vec2(${NX},${NY});
  int id=int(abs(a.w)+.5);vec4 r=uF[id];float f=sign(a.w+.5),L=a.z*uQ.z,K=L/r.w,s=lo.y,sd=b.z;
  vec2 A=uQ.xy+a.xy*uQ.z;float wx=A.x/uR.x,wy=(a.y+sd*90.)/1500.,om=1.75*sqrt(330./a.z)*(.80+.42*fract(sd*11.7)),z=.62,lag=s*(.20+.30*a.z/400.),B=0.;
  for(int i=0;i<14;i++){float d=.15+.30*float(i);B+=wind(wx+(sd-.5)*.10,wy+fract(sd*5.3)*1.7,d+lag+sd*.35)*sin(om*d)*exp(-z*d);}B*=.30*(z*z+om*om)/om;
  float amp=.17*(.75+.5*fract(sd*7.3))*mix(.85,1.15,clamp((a.z-200.)/250.,0.,1.)),th=(-(B-.16)*amp*(.45+.75*s))+(fract(sd*3.7)-.5)*.05+(b.x>1.5?b.w:0.)+.014*s*sin(uT.x*(.55+.7*sd)+sd*40.-s*2.2);
  float ta=th+(-(B-.16)*amp*.75*s);vec2 dir=vec2(-sin(th),cos(th)),pr=vec2(cos(ta),sin(ta));
  float X=(lo.x*r.z-uAx[id])*f*K*(b.x>1.5?1.:b.w)*(1.+.05*sin(uT.x*(.35+.3*sd)+sd*50.));pp=A+dir*s*L+pr*X;
  q=(r.xy+lo*r.zw)/uF[${NF}].xy;k=vec4(b.x,b.y,sd,B);e=vec4(b.x<.5?1.1:-.35,a.z,0,0);if(uMi>.5)e.x+=.4;gl_Position=put(pp);
}`);

  // —— 落下的花：空中的、浮着的、倒影，同一种小网格，三根轴由 CPU 算好 ——
  var MAX = 120, LS = 6, leafB = new Float32Array(MAX * 16), lvbo = gl.createBuffer(), lvao = gl.createVertexArray(), ln = 0;
  var leaf = G.program(X.noise + `
in vec2 q,g;in vec4 k,e;flat in vec4 fr;out vec4 o;uniform sampler2D uI;uniform vec4 uT;   // k：亮，不透明，虚，倒影 1；e：透光，种子，浮着 1，弧度
void main(){
  vec2 u=q;if(k.w>.5)u.x+=(noise(vec2(gl_FragCoord.y*.07,uT.x*1.3+e.y*9.)).x-.5)*.010;
  // 花瓣转到侧面，瓣尖不到一个点粗：只取点中心会漏成一串碎点，所以在一个点里取八处平均，细的地方自然淡下去
  vec4 t=vec4(0);vec2 dx=dFdx(q)*.125,dy=dFdy(q)*.125;for(int i=0;i<8;i++){vec4 s=textureLod(uI,clamp(u+dx*(float(i)-3.5)+dy*(float(i*5%8)-3.5),fr.xy,fr.zw),k.z);t+=vec4(s.rgb*s.a,s.a);}t.rgb/=max(t.a,.001);t.a*=.125;
  t.a*=mix(1.,smoothstep(0.,.7,t.a),smoothstep(.12,.30,max(length(dx),length(dy))*8./length(fr.zw-fr.xy)));
  float a=t.a*k.y;if(a<.004)discard;float r=dot(g,g),L=dot(t.rgb,vec3(.3,.59,.11));
  vec3 c=t.rgb*vec3(.56,.47,.84)*k.x*(1.+e.w*(r*2.-.35));c+=(t.rgb*.5+t.rgb*t.rgb*.6)*vec3(1.05,.62,.46)*e.x;
  if(e.z>.5)c+=vec3(.05,.05,.09)*smoothstep(.10,.30,r)*(noise(g*5.+e.y*9.).x)*k.x;                     // 湿的瓣边映一点天光
  if(k.w>.5)c=c*vec3(.42,.38,.58);
  c=mix(L*vec3(.03,.03,.07),c,smoothstep(.12,.85,uT.w));o=vec4(c,1.)*a;}`, `
layout(location=0) in vec4 a;layout(location=1) in vec4 b;layout(location=2) in vec4 c;layout(location=3) in vec4 d;   // a：中心、横轴；b：竖轴、翘起的轴；c：哪一片，亮，不透明，虚；d：翘多少，倒影，透光，种子（负的是浮着）
uniform vec3 uR;uniform vec4 uTp,uF[${LF.length + 1}];out vec2 q,g;out vec4 k,e;flat out vec4 fr;
void main(){int n=gl_VertexID/6,m=gl_VertexID%6;ivec2 i=ivec2(n%${LS},n/${LS})+ivec2(m==1||m==2||m==4,m==2||m==4||m==5);vec2 lo=vec2(i)/${LS}.;vec4 r=uF[int(c.x+.5)];
  g=(lo-vec2(.5,.45))*vec2(r.z/r.w,1.);float up=d.x*(dot(g,g)*3.2-.22+g.x*g.y*1.1);vec2 p=a.xy+a.zw*g.x-b.xy*g.y+b.zw*up;
  fr=vec4(r.xy,r.xy+r.zw)/uF[${LF.length}].xyxy;q=(r.xy+lo*r.zw)/uF[${LF.length}].xy;float th=abs(a.z*b.y-a.w*b.x)/max(length(a.zw),length(b.xy))*uR.z;k=vec4(c.y,c.z*smoothstep(.4,2.,th),clamp(log2(r.w/max(length(a.zw)*uR.z,1.))-.3+c.w,0.,5.),d.y);e=vec4(d.z,abs(d.w),step(d.w,0.),d.x);float tp=mix(1.,uTp.x,uTp.w*smoothstep(uTp.y,uTp.y*.35,a.y+uTp.z));k.x*=tp;e.x*=tp;gl_Position=vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0,1);}`);
  gl.bindVertexArray(lvao); gl.bindBuffer(gl.ARRAY_BUFFER, lvbo); gl.bufferData(gl.ARRAY_BUFFER, leafB.byteLength, gl.DYNAMIC_DRAW);
  [0, 1, 2, 3].forEach(function (i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null);

  // —— 图：只下当前这套 ——
  var fl = G.image('scenes/wisteria/flowers.avif', { alpha: true, mip: true, aniso: true }), lv = G.image('scenes/wisteria/petals.avif', { alpha: true, mip: true }), cd = G.image('scenes/wisteria/cloud.avif', { alpha: true, mip: true, repeat: true });
  var all = Promise.all([fl.ready, lv.ready, cd.ready]), sets = {}, frames = new Float32Array((NF + 1) * 4), axes = new Float32Array(NF), LN = LF.length, lframes = new Float32Array((LN + 1) * 4);
  FR.forEach(function (f, i) { frames.set(f.slice(0, 4), i * 4); axes[i] = f[4]; }); frames.set(ATLAS, NF * 4); LF.forEach(function (f, i) { lframes.set(f.slice(0, 4), i * 4); }); lframes.set(LATLAS, LN * 4);
  var hash = function (n) { n = Math.sin(n * 127.1) * 43758.5453; return n - Math.floor(n); };
  function hang(d) {   // 沿着每条枝把花串挂上：间隔、长短、哪一片都错开，相邻两串不用同一片
    var A = [], n = 0, last = -1;
    d.rows.forEach(function (r) {
      var P = [], i, j; for (i = 4; i < r.length; i += 2) P.push([r[i], r[i + 1]]);
      for (i = 0; i < r[1]; i++) {
        var h = hash(++n), h2 = hash(n + .37), h3 = hash(n + .71), x = P[0][0] + (P[P.length - 1][0] - P[0][0]) * (i + .5 + (h - .5) * .75) / r[1]; for (j = 0; j < P.length - 2 && x > P[j + 1][0]; j++); var y = P[j][1] + (P[j + 1][1] - P[j][1]) * (x - P[j][0]) / (P[j + 1][0] - P[j][0]) + (h2 - .5) * 46;
        var len = r[2] + (r[3] - r[2]) * h3, big = FR.slice(0, FL).map(function (f, k) { return [Math.abs(Math.log(len / f[3] / .45)), k]; }).filter(function (k) { return k[1] !== last; }).sort(function (a, b) { return a[0] - b[0]; }), id = big[Math.floor(h2 * 97 + h * 31) % 4][1]; last = id;
        A.push([x, y, len, (h > .5 ? id : -id - (id ? 0 : 0)), r[0], .80 + .40 * hash(n + .13), hash(n + .53), .92 + .20 * h2]);
      }
    });
    d.rows.forEach(function (r) {   // 叶子盖住每条枝顶上的花梗
      var x0 = r[4], x1 = r[r.length - 2], m = Math.round((x1 - x0) / (r[0] ? 78 : 130)); if (r[0] ? r[1] < 9 : r[2] < 280) return;
      for (var i = 0; i <= m; i++) {
        var h = hash(++n), h2 = hash(n + .37), h3 = hash(n + .71), x = x0 + (x1 - x0) * (i + (h - .5) * .9) / m, j = 4; while (j < r.length - 4 && x > r[j + 2]) j += 2; var y = r[j + 1] + (r[j + 3] - r[j + 1]) * (x - r[j]) / (r[j + 2] - r[j]);
        if (h3 < .18) continue; A.push([x, y - 34 - 40 * h2, 72 + 62 * h3, FL + Math.floor(h * 97) % (FR.length - FL), 2, .75 + .5 * h2, hash(n + .53), (h - .5) * 1.9]);
      }
    });
    return A.sort(function (a, b) { return a[4] - b[4] || a[1] - b[1]; });
  }
  function load(k) {
    if (sets[k]) return sets[k];
    var d = sizes[k], o = sets[k] = { ok: false, foot: G.image(k === 'p' ? 'scenes/wisteria/foot-p.avif' : 'scenes/wisteria/foot-l.avif', { alpha: true }), land: G.image(k === 'p' ? 'scenes/wisteria/land-p.avif' : 'scenes/wisteria/land-l.avif', { alpha: true, mip: true, hd: k === 'p' ? 'scenes/wisteria/land-p-4k.avif' : 'scenes/wisteria/land-l-4k.avif' }), tree: G.image(k === 'p' ? 'scenes/wisteria/tree-p.avif' : 'scenes/wisteria/tree-l.avif', { alpha: true, mip: true, hd: k === 'p' ? 'scenes/wisteria/tree-p-4k.avif' : 'scenes/wisteria/tree-l-4k.avif' }) };
    var A = hang(d); o.list = A.filter(function (a) { return a[4] === 1; }); o.n = A.length; o.back = A.filter(function (a) { return !a[4]; }).length; o.ys = new Float32Array(YN); for (var i = 0; i < YN; i++) o.ys[i] = d.ys[Math.min(i, d.ys.length - 1)];
    var flat = []; A.forEach(function (a) { flat.push.apply(flat, a); }); o.vao = gl.createVertexArray(); o.vbo = gl.createBuffer(); gl.bindVertexArray(o.vao); gl.bindBuffer(gl.ARRAY_BUFFER, o.vbo); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(flat), gl.STATIC_DRAW);
    [0, 1].forEach(function (i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null);
    o.ready = Promise.all([all, o.foot.ready, o.land.ready, o.tree.ready]).then(function () { o.ok = true; }); return o;
  }
  var water = SceneGL.water(G, { sizeA: 1.7, sizeB: .36, slopeA: .013, slopeB: .017, g: .10, dir: [.25, -1], waves: 24, seed: 67 });
  var ms = G.phone ? 512 : 1024, mir = G.target(ms, ms, { mip: true });

  // —— 取景：照片铺满宽，远岸水边落在 yH ——
  var L = {}, set = null;
  G.onresize = function () {
    var W = G.W, H = G.H, k = W < H ? 'p' : 'l', d = sizes[k]; L.key = k; L.d = d;
    L.yH = k === 'l' ? (W < 761 ? Math.max(H * .30, H - (H > 700 ? 468 : 374)) : H * (.66 - Math.max(0, 1.35 - W / H) * .17)) : W < 761 ? H - (H > 700 ? 468 : 374) : H * (.588 - Math.max(0, W / H - .5625) * .36 - Math.max(0, W / H - .76) * .2);   // 手机和窄窗口：字块高度固定，商标要整个落在水面上；接近方形时字贴着底边排，再往上让一点，商标不碰花尖
    L.k = k === 'l' ? Math.max(W * 1.02 / d.w, L.yH * 1.012 / d.hz) : W * 1.02 / d.w; L.F = k === 'p' ? W : W * .62; L.ox = k === 'l' ? W * 1.01 - d.w * L.k : W / 2 - d.w * L.k / 2; L.S = Math.max(L.yH, d.hz * L.k * .8); L.u = Math.max(.42, Math.min(1.5, L.k * (k === 'p' ? 1.06 : 1.4)));
    if (set && load(k) !== set) load(k).ready.then(function () { set = load(L.key); });   // 转屏：另一套下好再换
  };
  var rnd = function (a, b) { return a + Math.random() * (b - a); }, ease = function (x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

  // —— 落花（做法同枫下富士的落叶） ——
  var air = [], lake = [], rings = new Float32Array(RN * 4), rip = [], SIZE = .047, side = [], when = 0;
  function free(x, y, m) {   // 第一屏里这一点离字够不够远（CSS 像素，没滚动时）
    for (var i = 0; i < 2; i++) { var s = L.box, k = i * 4; if (s && Math.abs(x - s[k]) < s[k + 2] + m && Math.abs(y - s[k + 1]) < s[k + 3] + m * .7) return false; } return Math.abs(x - G.W / 2) > 34 + m || y < G.H - 62 - m;
  }
  function shore(x, y) { var d = L.d, i = Math.max(0, Math.min(YN - 1, Math.round((x - L.ox) / L.k / d.ds))); return (y - L.yH) / L.k + d.hz < set.ys[i] + 26; }   // 这一点是不是石头和岸
  function glow(x, y) { var s = 0; for (var i = 0; i < 4; i++) { var a = (x - lamps[i * 4]) / lamps[i * 4 + 2], b = (y - lamps[i * 4 + 1]) / lamps[i * 4 + 2]; s += lamps[i * 4 + 3] * Math.exp(-a * a - b * b); } return s; }   // 同着色器的 field()
  function pose(f, spin, tilt, bank, size) {   // 三根轴投到屏上：先在叶面里转，再前后仰、左右倾
    var cs = Math.cos(spin), ss = Math.sin(spin), ct = Math.cos(tilt), st = Math.sin(tilt), cb = Math.cos(bank), sb = Math.sin(bank);
    f.a = [size * (cs * cb), size * (-ss * ct - cs * sb * st)]; f.b = [size * (-ss * cb), size * (-cs * ct + ss * sb * st) * -1]; f.b = [size * ss * cb, size * (cs * ct - ss * sb * st)]; f.n = [size * sb, -size * st * cb]; f.face = ct * cb;
  }
  function push(x, y, f, id, br, al, blur, curl, ref, thru, seed) { if (ln < MAX && al > .004) { leafB.set([x, y, f.a[0], f.a[1], f.b[0], f.b[1], f.n[0], f.n[1], id, br, al, blur, curl, ref, thru, seed], ln * 16); ln++; } }
  function float(x, y, o) {   // 屏上的一点（没滚动时）换成水面上的位置
    var dy = Math.max(4, y - L.yH), z = L.F / dy; return Object.assign({ x: (x - G.W / 2) / L.F * z, z: z, id: Math.floor(rnd(0, LN)), s: rnd(.78, 1.18), spin: rnd(0, 6.28), vs: rnd(-.05, .05), p: rnd(0, 6.28), curl: rnd(.10, .26), a: 1, t: G.t, vx: rnd(.004, .009), vz: rnd(-.002, .002) }, o || {});
  }
  function begin() {
    lake = []; air = []; rip = []; var W = G.W, H = G.H;
    for (var n = 0, k = 0; n < 40 && k < (G.phone ? 5 : 13); n++) { var x = rnd(.02, .98) * W, y = L.yH + (.10 + .88 * Math.sqrt(Math.random())) * (H - L.yH); if (free(x, y, 16) && !shore(x, y)) { lake.push(float(x, y)); k++; } }
    side = []; for (var i = 0; i < (G.phone ? 6 : 9); i++) side.push({ s: i % 2 ? 1 : -1, y: ((i + rnd(-.3, .3)) / (G.phone ? 6 : 9) * 1.2 + (i % 2) * .08) % 1.2, w: rnd(0, 1), id: Math.floor(rnd(0, LN)), z: rnd(.7, 1.15), spin: rnd(0, 6.28), vs: rnd(-.04, .04), p: rnd(0, 6.28), curl: rnd(.12, .26) });
    when = G.t + (opt.intro ? 2.2 : .5);
  }
  function drop(o) {   // 从枝头松开一片：先定好落到水上哪一点
    var W = G.W, H = G.H, a = set.list[Math.floor(rnd(0, set.list.length))], x0, y0, x1, y1, i = 0;
    if (o.first) a = set.list.reduce(function (m, b) { return b[1] + b[2] > m[1] + m[2] ? b : m; });   // 开场那朵从垂得最低的一串上落
    x0 = L.ox + a[0] * L.k + rnd(-14, 14) * L.u; y0 = L.yH + (a[1] + a[2] * rnd(.55, .9) - L.d.hz) * L.k;
    if (o.first) { x1 = W * (W < 761 ? .16 : L.key === 'p' ? .17 : .53); y1 = L.yH + (H - L.yH) * (W < 761 ? .20 : L.key === 'p' ? .36 : .56); }
    else do { x1 = Math.max(.03, Math.min(.97, x0 / W + rnd(-.24, .20))) * W; y1 = L.yH + (H - L.yH) * (Math.random() < .3 ? rnd(.07, .20) : rnd(.24, .96)); if (i > 5) x1 = (Math.random() < .5 ? rnd(.02, .20) : rnd(.80, .98)) * W; } while ((!free(x1, y1, 20 * L.u + 14) || shore(x1, y1)) && i++ < 20);
    var f = float(x1, y1, { s: rnd(.8, 1.15) }), near = !o.to && !o.many && Math.random() < .08; if (near) { x0 = (L.key === 'l' || Math.random() < .5 ? rnd(.80, .92) : rnd(.03, .12)) * W; x1 = x0 + rnd(-.03, .06) * W; }   // 贴着镜头的只从两边落，不经过字
    air.push(Object.assign(f, { x0: x0, y0: y0, x1: x1, y1: y1, T: o.T || rnd(7.5, 11) * (o.many ? .62 : 1), t: G.t + (o.wait || 0), w1: rnd(1.5, 2.6) * (Math.random() < .5 ? -1 : 1), w2: rnd(1.3, 2.3), w3: rnd(.8, 1.7), sway: rnd(.5, 1.15), near: near, s0: rnd(.80, 1.15), push: o.many ? rnd(.10, .30) : 0 }));
  }
  var out = {}, U = { a: 0 }, lamps = new Float32Array(16);
  function leaves(t, dt, page, yH, wv) {
    var W = G.W, H = G.H, F = L.F, fwd = L.fwd, i, f, dy, sz, x, y, px = page * H, D = L.D; ln = 0;
    // 浮着的：水面坐标，慢慢往右漂，风一来推一把
    for (i = lake.length - 1; i >= 0; i--) {
      f = lake[i]; var n = Math.sin(t * .13 + f.p) * .003; f.x += dt * (f.vx + n + wv * .055); f.z += dt * (f.vz + Math.cos(t * .11 + f.p * 2) * .002); f.spin += dt * (f.vs + wv * .5 * (f.p > 3 ? 1 : -1));
      var z = f.z - fwd; if (z < .12) continue; dy = F / z; x = L.cx + f.x * dy; y = yH + dy; sz = dy * SIZE * f.s; var y0 = L.yH + F / f.z, x0 = W / 2 + f.x * F / f.z;
      if (!f.gone && shore(x0, y0)) f.gone = 1;   // 漂到石头跟前就淡掉，不爬上石头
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
      var tt = G.t - f.t, land = f.near ? 0 : ease((q - .84) / .16), y1 = f.near ? H * 1.25 : f.y1, X = q + .10 * Math.sin(q * 6.28) * (1 - q), Y = Math.pow(q, 1.18) + .018 * Math.sin(tt * f.w2 * 1.0 + f.p) * (1 - q) * Math.min(1, q * 6), s1 = (F / f.z) * SIZE * f.s, s0 = 27 * L.u * f.s0;
      dy = Math.max(6, y1 - L.yH); sz = f.near ? s0 * (1.3 + 1.7 * q) : s0 + (s1 - s0) * ease(q * 1.05); x = f.x0 + (f.x1 - f.x0) * X + Math.sin(tt * f.w2 + f.p) * sz * f.sway * 1.25 * (1 - land) * Math.min(1, q * 7) + f.push * W * Math.sin(Math.min(1, q * 1.6) * 3.14) * .35; y = f.y0 + (y1 - f.y0) * Y;
      var par = 1 - .0 * q, sy = y - px * (f.near ? 1.15 : par * (.97 + .03)), sp = f.p + tt * f.w1 * .55 * (1 - land * .0), flat = Math.acos(Math.min(.90, .16 + dy / F * .74));
      var ti = .30 + 1.15 * Math.sin(tt * f.w2 + f.p + 1.2) + (f.near ? 0 : 0), ba = 1.05 * Math.sin(tt * f.w3 + f.p * 2); ti += (flat - ti) * land; ba *= 1 - land; f.last = sp; pose(U, sp, ti, ba, sz);
      var al = Math.min(1, q * 14) * (f.near ? .92 * Math.min(1, (1 - q) * 6) : 1), lit = (.62 + .55 * Math.abs(Math.sin(tt * f.w2 * .5 + f.p))), hid = free(x, y, sz * .4) ? 1 : 0; f.h = f.h === undefined ? hid : f.h + (hid - f.h) * (1 - Math.exp(-dt / .35)); al *= .06 + .94 * f.h;
      lit += (.98 - .34 * ease((y1 - L.yH) / (H - L.yH) * 1.1) - lit) * land;
      if (!f.near) { var ry = 2 * y1 - y + 0, rs = sz * .92; if (ry < H + rs) { out = { a: [U.a[0], -U.a[1]], b: [U.b[0], -U.b[1]], n: [U.n[0], -U.n[1]] }; push(x, ry - px, out, f.id, .52, al * (.18 + .42 * ease((q - .55) / .4)), 1.4, f.curl, 1, 0, f.p); } }
      push(x, sy, U, f.id, lit * (.4 + .6 * D), al, f.near ? 2.2 : .15, f.curl * (1 + .6 * Math.sin(tt * 3 + f.p)), 0, glow(x, sy) * (1 - .8 * land), f.p + .1);
    }
    // 第二屏：几片从两侧漂过，不从字后面穿
    var v = G.v; if (v > .12) {
      var text = Math.min(W, W > 999 && W < H ? 1040 : W < H ? 860 : 1240), gap = (W - text) / 2 + (W < 761 ? 20 : 44);
      side.forEach(function (s) {
        s.y -= dt * (.008 + .006 * s.w); if (s.y < -.08) s.y += 1.2; s.spin += dt * (s.vs + wv * .5); var size = (30 + 24 * s.w) * Math.max(.62, L.u) * s.z, room = Math.max(8, gap - size * .55 - 10), xx = room < 30 ? size * (.16 * s.w - .06) : 6 + room * (.12 + .78 * s.w), yy = H * s.y + (1 - v) * H * 1.0 - G.more * H * .9 + Math.sin(t * .5 + s.p) * 5;
        if (yy < -120 || yy > H + 120) return; pose(U, s.spin, Math.acos(.80), Math.sin(t * .9 + s.p) * .07, size); var X0 = W / 2 + s.s * (W / 2 - xx), al = ease((v - .12) / .3) * (W < 761 ? .8 : 1), hid = free(X0, yy + px, size * .8) ? 1 : 0; s.h = s.h === undefined ? hid : s.h + (hid - s.h) * (1 - Math.exp(-dt / .25)); al *= s.h;   // 滚动途中经过首屏的字就淡掉
        out = { a: U.a, b: U.b, n: [-U.n[0], -U.n[1]] }; push(X0, yy + size * .04, out, s.id, .5, al * .5, 1.1, s.curl * 1.5, 1, 0, s.p); push(X0, yy, U, s.id, .84, al, 0, s.curl, 0, .10, -s.p - .1);
      });
    }
    rings.fill(0); rip.forEach(function (r, i) { rings.set([r.x, r.z, G.t - r.t, G.t - r.t < 7 ? r.a * 1.05 : 0], i * 4); });
  }

  // —— 每一帧 ——
  var T0 = 40, born = -1, drift = 0, gust = [[-9, 0], [-9, 0]], breath = 9, C = {}, once = false;
  function blow(m) { gust.shift(); gust.push([G.t, m]); }
  G.frame = function () {
    if (!set || !set.ok || set !== sets[L.key]) return;
    var W = G.W, H = G.H, t = G.t + T0, dt = G.dt, d = L.d, v = G.v, it = opt.intro ? (born < 0 ? 0 : G.t - born) : 99, P = L.key === 'p', D = it > 20 ? 1 : ease((it - .3) / 5.6) * .4 + Math.max(0, Math.min(1, (it - .3) / 5.6)) * .6, page = v + G.more;
    var yH = L.yH - page * H - G.my * 3, cx = W / 2 - G.mx * 3, k = L.k, ox = L.ox - G.mx * 3, oy = yH - d.hz * k, bx = G.text(); if (!L.box) L.box = new Float32Array(8); for (var j = 0; j < 8; j++) L.box[j] = bx[j]; L.box[1] += scrollY; L.box[5] += scrollY;
    if (L.for !== L.key + W) { L.for = L.key + W; begin(); if (!drift) drift = .1; } L.D = D; L.cx = cx; L.fwd = v * .10 + G.more * .05; drift += dt * .00105;
    if (opt.intro && it > 1.9 && !once) { once = true; drop({ first: 1, T: 4.4 }); }
    if (G.t > when) { when = G.t + rnd(3.4, 6.2) * (G.phone ? 1.4 : 1); if (it > 4) drop({}); }
    breath -= dt; if (breath < 0) { breath = rnd(13, 21); blow(rnd(.26, .46)); }
    var gu = gust.map(function (g) { var q = G.t - g[0]; return [-.30 + q * .50, q < 11 ? g[1] : 0]; }), big = gust[1], q = G.t - big[0], rp = q < 4.6 ? Math.sin(Math.min(1, q / 4.6) * Math.PI) * big[1] : 0;
    leaves(t, dt, page, yH, rp);
    d.lamp.forEach(function (l, i) { var s = t - T0 - 7; lamps.set([ox + l[0] * k, oy + l[1] * k, l[2] * k, l[3] * (.90 + .13 * Math.cos(s * .26 + i * .9) + .07 * Math.sin(s * .11 + i * 2.1))], i * 4); });   // 暖光缓缓明暗，几处不同步；入场刚停下时正好最亮
    var mh = Math.max((d.hz + (d.yw - d.hz) * 2 - (P ? 160 : 0)) * k, L.yH), sq = 1 + 1.1 * ease(v) + .5 * Math.min(1, G.more), com = C, cw = P ? Math.max(W * 1.35, L.yH * 1.2) : Math.max(W * 1.04, L.yH * 2.2), dw = (d.yw - d.hz) * k;
    com.uR = [W, H, G.K]; com.uT = [t, v, drift, D]; com.uQ = [ox, oy, k, P ? 0 : 1]; com.uHz = [yH, L.S, dw, cx]; com.uMirR = [W / 2 - W * .62, W * 1.24, mh, yH]; com.uLp = lamps; com.uCl = [cw, cw * CH * (P ? 1.0 : .62), L.S * (P ? .24 : .30), 0];
    com.uLa = [ox + d.land[0] * k, oy + d.land[1] * k, (d.land[2] - d.land[0]) * k, (d.land[3] - d.land[1]) * k]; com.uFo = [ox + d.foot[0] * k, oy + d.foot[1] * k, (d.foot[2] - d.foot[0]) * k, (d.foot[3] - d.foot[1]) * k]; com.uTr = [ox + d.tree[0] * k, oy + d.tree[1] * k, (d.tree[2] - d.tree[0]) * k, (d.tree[3] - d.tree[1]) * k];
    com.uCd = cd.tex; com.uLand = set.land.tex; com.uFoot = set.foot.tex; com.uHvL = Math.log2(set.land.up); com.uTree = set.tree.tex; com.uNoise = G.noise; com.uGu = [].concat(gu[0], gu[1]); com.uF = frames; com.uAx = axes; com.uI = fl.tex;
    var near = P ? Math.max(0, W / H - .76) / .24 : 0;   // 接近方形的窗口：顶栏正压在灯照亮的花上，顶上收得更暗、更高，飘过的花瓣也一起收
    com.uTp = [P ? Math.max(.20, .62 - .76 * near) : .42, W < 761 ? 90 : 130 + 110 * near, page * H, Math.min(1, near * 3)];
    water.step(t);
    function tree(mi) {   // 枝后的花、树干、枝前的花
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); bloom.use(com); bloom.use({ uMi: mi }); part(0, set.back);
      wood.use(com); wood.use({ uMi: mi }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); bloom.use(com); bloom.use({ uMi: mi }); part(set.back, set.n - set.back); gl.disable(gl.BLEND);
    }
    function part(from, n) { gl.bindVertexArray(set.vao); gl.bindBuffer(gl.ARRAY_BUFFER, set.vbo); [0, 1].forEach(function (i) { gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, from * 32 + i * 16); }); gl.drawArraysInstanced(gl.TRIANGLES, 0, NX * NY * 6, n); gl.bindVertexArray(null); }
    gl.disable(gl.BLEND); mir.bind(); mirP.use(com); mirP.use({ uMz: [ms, ms] }); G.fill(); tree(1); mir.mips();
    G.screen(); main.use(com); main.use({ uMir: mir.tex[0], uW0: water.tex[0], uLk: [cx, L.F, L.fwd, .50], uLs: [water.size[0], water.size[1], gu[1][0], rp * 1.1], uMirR: [W / 2 - W * .62, W * 1.24, mh * sq, yH], uRp: rings, uGd: [L.yH, H - L.yH, page, W < 761 ? 1 : 0] }); G.fill();
    if (yH + dw > -60) tree(0);
    if (ln) { gl.bindBuffer(gl.ARRAY_BUFFER, lvbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, leafB, 0, ln * 16); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); leaf.use(com); leaf.use({ uI: lv.tex, uF: lframes }); gl.bindVertexArray(lvao); gl.drawArraysInstanced(gl.TRIANGLES, 0, LS * LS * 6, ln); gl.bindVertexArray(null); gl.disable(gl.BLEND); }
  };

  G.width(); set = load(L.key);
  return {
    ready: Promise.all([G.compiled(), set.ready]).then(function () { G.first(); }).catch(function (e) { console.error(e); G.stop(); box.classList.add('no-gl'); G.canvas.remove(); return e; }),
    start: function () { if (born < 0) { born = G.t; L.for = ''; } G.start(); }, stop: G.stop, destroy: G.destroy, view: G,
    gust: function () { blow(1); breath = Math.max(breath, 13); for (var i = 0; i < (G.phone ? 4 : 9); i++) drop({ many: 1, wait: rnd(.4, 2.6) }); }   // 换项目时一阵风穿过花帘，落下一小阵花
  };
};
// 花饰页码：一小串紫藤。当前的盛开，其余是还没开的花穗（样式见 scene.css .b-wisteria）
homeScenes.wisteria.bud = '<g class="full"><path class="st" d="M.6-11.2C.2-9.6 0-8.2 0-6.6"/><path class="a" d="M-6.2-4.6C-6.4-7.4-2.6-8.6-1-6.4-.4-3.8-3.8-2.4-6.2-4.6ZM6.4-5C6.4-7.8 2.6-8.8 1.2-6.6.8-4 4.2-2.8 6.4-5ZM-5.2.2C-5.4-2.4-1.8-3.4-.4-1.4 0 .9-3 2.2-5.2.2ZM5.2-.2C5.2-2.8 1.8-3.8.5-1.8.3.6 3.2 1.8 5.2-.2ZM-3.6 4.6C-3.8 2.3-.8 1.4.2 3.1.4 5.2-1.9 6.2-3.6 4.6ZM3.7 4.2C3.8 2 .9 1 0 2.8-.1 4.9 2.1 5.8 3.7 4.2ZM-1.9 8.2C-2 6.4.4 5.8 1.1 7.2 1.2 8.8-.7 9.5-1.9 8.2Z"/><path class="b" d="M-3.8-3.2C-3.2-5-1.2-5-.6-3.4-1.2-1.7-3-1.6-3.8-3.2ZM3.9-3.6C3.4-5.2 1.4-5.2.9-3.7 1.4-2 3.1-2 3.9-3.6ZM-3 1.4C-2.5-.1-.8-.2-.3 1.1-.8 2.6-2.4 2.7-3 1.4ZM3 1.1C2.6-.4 1-.5.5.8.9 2.3 2.5 2.4 3 1.1ZM-1.4 5.4C-1 4.3.6 4.3 1 5.3.6 6.5-.9 6.6-1.4 5.4ZM-.5 9.4C-.2 8.6.8 8.6 1 9.4.9 10.4.6 11.2.3 11.8-.1 11.1-.4 10.3-.5 9.4Z"/></g><g class="shut"><path class="st" d="M.6-9.6C.1-6 .1-3 .2 0"/><path class="a" d="M-2.2-3.6C-1.5-5.2-.2-5-.1-3.7-.3-2.5-1.5-2.4-2.2-3.6ZM2.4-3C1.9-4.6.5-4.6.3-3.2.4-2 1.7-1.8 2.4-3ZM-1.9-.2C-1.3-1.7-.1-1.6.1-.4-.1.8-1.3.9-1.9-.2ZM2.1.5C1.7-1 .4-1.1.2.2.3 1.4 1.5 1.6 2.1.5ZM-1.4 3.1C-.9 1.8.1 1.8.3 2.9.1 4-.9 4.1-1.4 3.1ZM1.5 3.9C1.2 2.7.3 2.6.1 3.6.2 4.7 1.1 4.8 1.5 3.9ZM-.6 6.2C-.3 5.2.6 5.2.8 6.2.7 7.4.4 8.4.1 9.2-.3 8.3-.6 7.3-.6 6.2Z"/></g>';
homeScenes.wisteria.fleuron = homeScenes.wisteria.bud;
