// 场景「芒草与满月」（秋季夜晚）：渐变的天和薄云、满月 / 几层山和山间的雾 / 被风一阵阵推过的草海 / 一株株自己弯的近处芒草 / 逆光草絮。一块画布
// 山和树林是实拍照片的像素，一动不动；另外的图给草海、穗子和草叶、云和月面的纹理；天色、风、云的聚散、雾、每株草的弯和回弹都是算出来的。风只有一个函数 wind()，草海、近草、草絮都问它要
homeScenes['moon-grass'].mount = function (box, opt) {
  'use strict';
  box.classList.add('s-grass');
  var G = SceneGL.create(box);
  if (!G) { box.classList.add('no-gl'); return { ready: Promise.resolve(), start: function () {}, stop: function () {}, destroy: function () {} }; }  // 静态图见 scene.css
  var gl = G.gl, X = SceneGL.glsl;
  // 图集里每一片：左、上、宽、高，杆接在哪 x y（grass.avif 的像素，由 atlas.py 打印）。0～12 是穗子（0～5、11 往左弯），13～17 是草叶
  var FR = [[666,1197,287,374,266.7,370.1],[1211,662,285,418,262,414.8],[441,1197,205,383,174.7,379.4],[673,662,317,432,280.6,428.4],[1728,662,219,403,186.4,399.3],[1010,662,181,424,141.5,420.4],[518,662,135,487,38.9,483.6],[544,20,234,576,78,572.3],[798,20,307,544,95.8,540.6],[1516,662,192,415,70.9,411.1],[20,20,164,622,96.3,618.8],[215,662,283,507,253.3,503.4],[20,662,175,515,104.8,510.9],[973,1197,497,303,250.3,299.3],[204,20,320,585,158.9,580.5],[1125,20,406,537,331.5,532.6],[1551,20,403,519,72.4,515.2],[20,1197,401,402,204.8,397.9]];
  // 尺寸都是照片像素。w h 整幅照片，cut 草海的图从哪一行开始，hills 山林图从哪一行开始、共几行，颜色那一段有几个像素高、整张几个像素高；yh 地平线，ye 天色拟合到哪一行；moon 圆心和半径；top 草海的上沿（从左到右等分）；
  // sky：天色的多项式（skyfit.py 从概念图拟合）；plume：近处的穗子 [哪一片，接点 x y，根 x y，穗长，1 左右翻]；leaf：草叶 [哪一片，根 x y，高，1 翻]；fill：补在后排的小穗 [几株，接点 y 从 到，穗长从 到]；edge：沿草海上沿的一排小穗，错落地挡住树脚 [几株，穗长从 到]
  var sizes = {
    p: { w: 1530, h: 2720, cut: 1130, hills: [800, 504, 672, 1024], yh: 880, ye: 913.75, moon: [558, 794, 87], top: [1176, 1181, 1194, 1202, 1224, 1242, 1260, 1259, 1246, 1242, 1215],
      sky: [0.1712,0.1772,0.3937,0.1326,-0.06499,-0.2245,1.387,3.533,5.836,-6.444,-17.12,-29.71,12.5,35.8,66.57,-6.153,-29.58,-65.33,-0.7909,7.813,23.04,0.03745,0.01899,0.01572,0.2257,0.01035,-0.1128,-1.619,0.5913,2.052,6.26,-2.873,-10.49,-9.736,6.239,23.09,6.799,-4.795,-22.1,-1.839,0.7978,7.528,0.001443,-0.001185,-0.008107,-0.516,-0.2838,-0.1324,5.679,2.67,0.2764,-23.52,-9.365,2.927,44.97,14.74,-13.61,-41,-10.7,19.58,14.47,2.92,-9.198,0.005432,0.003629,0.00327,-0.5295,-0.1311,-0.07744,6.512,1.707,0.806,-28.4,-6.752,-1.229,56.01,11.64,-2.434,-51.07,-9.061,6.878,17.49,2.591,-4.069],
      plume: [[3,795,1830,1040,2330,215],[0,880,1810,1010,2300,190],[0,700,1870,880,2250,150],[1,810,1940,900,2260,145],[3,980,1935,1060,2300,155],[0,600,1960,740,2260,155],[1,720,1950,800,2200,105],[1,900,1690,990,2200,180],[5,1018,1745,1050,2200,165],[4,1090,1700,1130,2200,180],[2,1140,1720,1180,2200,170],[4,1180,1650,1230,2200,185],[2,995,1800,1040,2150,145],[8,1170,1890,1200,2250,170],[2,1075,1910,1110,2200,125],[7,1245,1700,1250,2200,155],[7,1318,1660,1320,2200,205],[8,1350,1810,1340,2250,185,1],[7,1440,1680,1400,2250,215,1],[5,1450,1820,1455,2250,155],[7,1490,1820,1470,2250,175,1],[12,1255,1820,1262,2100,115],[2,1515,1480,1560,2200,155],[4,215,1660,260,2100,160],[6,315,1660,330,2100,125],[5,355,1700,370,2100,125],[2,150,1700,215,2150,125],[2,195,1720,260,2150,105],[6,40,1760,80,2150,135],[5,68,1795,85,2150,115],[2,95,1750,130,2150,105],[7,385,1790,395,2150,135],[5,172,1840,205,2200,125],[9,265,1840,270,2150,85],[1,115,1920,150,2250,85],[12,285,1930,290,2200,105],[9,465,1865,470,2150,75],[1,1040,1890,1090,2150,85]],
      leaf: [[15,1000,2330,330],[16,1180,2360,380],[14,1370,2340,400],[17,760,2420,300],[13,1010,2470,300],[15,1330,2520,440],[16,300,2420,330],[17,90,2380,330],[13,560,2560,330],[14,1500,2560,470,1],[15,180,2640,420],[16,1060,2700,420],[13,1420,2760,420],[17,700,2790,420],[13,300,2830,420]],
      fill: [105, 1475, 1790, 52, 112], edge: [380, 10, 22] },
    l: { w: 2720, h: 1530, cut: 830, hills: [600, 1504 / 3, 752, 1144], yh: 745, ye: 729.6, moon: [1634, 641, 107], top: [866, 894, 922, 968, 988, 1006, 1024, 1044, 1061, 1050, 1022],
      sky: [0.2937,0.3375,0.5674,0.2168,0.04616,0.06948,1.072,1.694,1.678,-5.927,-7.996,-9.45,15.4,18.33,22.56,-16.29,-18.51,-24.5,5.978,6.649,9.644,0.2127,0.1691,0.1571,-0.1706,-0.2461,0.09484,8.223,8.744,4.795,-29.93,-35.39,-20.81,50.22,65.36,38.25,-39.01,-55.41,-32.81,10.86,17.03,10.41,-0.04422,-0.07461,-0.09128,-0.1252,-0.5362,-1.192,1.303,5.87,12.36,8.263,-11.6,-40.66,-37.59,2.235,61.75,48.37,12.52,-43.18,-20.48,-8.729,10.74,-0.1288,-0.1475,-0.1523,-0.831,-1.035,-2.037,4.92,7.942,19.11,-14.27,-24.95,-72.14,23.21,40.96,133.4,-23.47,-37.13,-119.8,10.66,14.51,41.78],
      plume: [[0,1725,1160,1935,1500,150],[1,1850,1190,1975,1480,95],[0,1845,1105,1990,1490,150],[3,1903,1015,2050,1500,165],[1,1920,1085,2010,1500,140],[0,1975,1035,2060,1490,150],[1,2035,950,2120,1500,165],[0,2035,1100,2110,1480,110],[3,2105,1090,2185,1520,140],[4,2110,1015,2160,1490,135],[5,2135,1015,2175,1490,140],[4,2205,1010,2235,1480,160],[5,2225,1000,2260,1470,110],[4,2290,1045,2300,1480,150],[2,2288,895,2355,1500,165],[7,2350,995,2350,1470,150],[5,2420,895,2425,1500,165],[7,2448,970,2435,1490,150],[7,2547,905,2505,1500,165,1],[5,2648,830,2650,1500,130],[11,2452,1050,2440,1470,110,1],[8,2600,1010,2580,1480,125,1],[7,2680,940,2640,1500,165,1],[8,2670,1080,2640,1500,190,1],[12,2510,1060,2505,1470,120],[1,2195,1105,2215,1450,90],[10,2560,1080,2540,1480,120],[6,2718,1090,2700,1500,180],[9,2365,1095,2365,1440,80]],
      leaf: [[15,2040,1520,250],[16,2200,1530,300],[14,2330,1520,330],[15,2470,1540,340],[16,2600,1530,330],[14,2720,1550,360],[17,1880,1540,220],[13,2130,1590,260],[13,2430,1600,290],[13,2660,1610,300],[13,1650,1590,190],[17,1420,1590,190],[13,1130,1600,170],[17,820,1600,190],[13,480,1600,180],[16,180,1600,200]],
      fill: [150, 1070, 1300, 38, 78], edge: [640, 8, 19] }
  };

  // —— 着色器共用：风、明暗、镜头 ——
  var WIND = `
uniform vec3 uR;         // 宽、高（CSS 像素），每个 CSS 像素几个点
uniform vec4 uWn;        // 常吹的风走了多远，有多大 0～1，时间，滚动 0～1
uniform vec4 uGs[4];     // 一阵一阵的风：前沿走到哪，多大，0 从右往左 / 1 从远处到近处，种子。最后一个是开场那阵
uniform vec4 uCm;        // 镜头：放大的中心 x y，整幅往上走了多少，照片一个像素是几个 CSS 像素
uniform vec4 uPh;        // 照片宽、高，地平线 y，横屏 0；竖屏是地平线以下纵向收紧多少（≥1，小屏用）
uniform vec4 uTx[2];     // 字块的位置，见 gl.js 的 G.text()
// 草海当成一块往远处铺开的地。f：照片上的位置（宽高各 0～1）。返回 地上的横坐标、多远（翻几倍）、照片上的横坐标
vec3 ground(vec2 f){float z=clamp(log2(.6/(max(f.y-uPh.z/uPh.y,.02)+.03)),0.,4.2);return vec3((f.x-.5)*uPh.x/uPh.y*exp2(z),z,f.x);}
// 风有多大，d 秒以前。平时一片片轻轻地动；一阵风来时有一道清楚的前沿横着推过去，后面慢慢停
float wind(vec3 g,float d){
  float tr=uWn.x-d*.4,n2=noise(vec2(g.x*2.1+tr*2.2,g.y*2.6)+7.).y,a=uWn.y*(.10+smoothstep(.42,.86,noise(vec2(g.x*.8+tr,g.y*1.1+uWn.z*.03)).x)*(.30+.55*n2));
  for(int i=0;i<4;i++){vec4 s=uGs[i];if(s.y<.01)continue;
    float p=s.z<.5?1.-g.z+(4.2-g.y)*.09:(4.2-g.y)*.30;p+=(noise(vec2(g.y*1.2+g.z*3.*s.z,s.w)).x-.5)*.34;
    float u=s.x-d*.30-p;a+=s.y*smoothstep(0.,.15,u)*exp(-max(u,0.)*2.7)*(.50+.95*n2);}
  return a;
}
float dawn(vec3 g){float u=uGs[3].x-(4.2-g.y)*.30-(noise(vec2(g.x*1.5,4.)).x-.5)*.3;return smoothstep(-.05,.55,u);}   // 开场那阵风吹到哪，哪里亮起来
vec3 dusk(float y,float s){return mix(vec3(1.),uPh.w>.5?vec3(.36,.33,.42):vec3(.72,.68,.76),smoothstep(uPh.w>.5?.70:.80,1.,y))*mix(vec3(1.),vec3(.66,.62,.76),s);}   // 越往脚下、越往下滚越暗
vec3 cap(vec3 c,float top,float m){float l=dot(c*c,vec3(.2126,.7152,.0722))+1e-4,k=l*pow(1.+pow(l/top,4.),-.25);return c*mix(1.,sqrt(k/l),m);}   // 亮处柔和封顶，暗处不动
vec3 hush(vec3 c,vec2 p){                                                  // 字背后的亮处封顶，白字对比度够
  float m=0.;for(int i=0;i<2;i++){vec2 d=max(abs(p-uTx[i].xy)-uTx[i].zw,0.);m=max(m,1.-smoothstep(0.,1.,length(d)/(uR.y*.15)));}
  c=cap(c,.155,m*m);return cap(c,.125,smoothstep(-.13,.07,p.y/uR.y-(1.-uWn.w)));      // 第二屏的列表从下面上来，暮色跟着它一起漫上来，整幅宽，看不出是为字压的
}
vec2 at(vec4 f){return vec2(f.x,-f.y)/uR.z+vec2(0,uR.y);}
`;

  // —— 天、月、云、山、雾、草海、草根 ——
  var main = G.program(X.noise + WIND + `
out vec4 o;
uniform sampler2D uPl,uHi,uRo,uCi,uMo;   // 草海（透明通道是草盖住多少）；山林（上面颜色和盖住多少，下面压成半高的一段是雾该有多浓）；草根；薄云；月面
uniform vec4 uL;         // 照片在屏上的 左、上；草海的图从照片哪一行开始；天色拟合到哪一行
uniform vec4 uHl;        // 山林图从照片哪一行开始、共几行；颜色到图的几成为止，雾从几成开始
uniform vec4 uMn;        // 月亮 x y 半径（照片像素），天色往下收多少：1 是照片原样，越大上面暗的一段越长
uniform vec4 uCl;        // 两层云各飘了多远，雾流了多远，再往下滚的屏数
uniform vec3 uS[28];uniform float uTo[11];
vec3 air(vec2 q){float y=clamp(q.y,0.,1.),x=clamp(q.x,-1.,1.);vec3 c=vec3(0);for(int j=3;j>=0;j--){vec3 a=vec3(0);for(int i=6;i>=0;i--)a=a*y+uS[j*7+i];c=c*x+a;}return max(c,0.);}
// 薄云：照片只当纹理，哪里有由慢慢变的一张大图定，总是顺着自己的丝缕边生、边散
float veil(vec2 k,float h){
  float t=uWn.z,e=1.+.9*h*h;vec2 a=k*vec2(1.,e),wa=a-vec2(uCl.x,0.),wb=a-vec2(uCl.y,0.),w=(noise(a*5.+vec2(t*.03,-t*.02)).xy-.5)*.014;
  vec4 n=noise(wa*vec2(1.7,4.2)+vec2(3.,t*.011));
  // 隔一阵有一缕从月亮前面经过；其余时候月亮周围让开
  vec2 z=k-vec2((uMn.x/uPh.x-.5)*uPh.x/uPh.y,uMn.y/uPh.y);float cy=fract(t*.021+.52),mid=exp(-pow((cy-.5)/.16,2.)),R=uMn.z/uPh.y,nr=exp(-dot(z,z)/(R*R*2.2));   // nr：贴着月亮的地方云要更柔
  vec2 y=vec2(z.x-(cy-.5)*.7,z.y+.004+z.x*.10+(n.z-.5)*.02)/vec2(R*4.5,R*.80);
  float d=textureLod(uCi,(wa+w)*vec2(.95,1.9)+vec2(.2,.05),nr*3.6).r*.62+textureLod(uCi,(wb+w*.6)*vec2(.55,1.35)+vec2(.55,.42),nr*3.6).r*.55;
  float c=.60+(n.x-.5)*.85+(n.y-.5)*.3+exp(-dot(y,y))*mid*.55-exp(-dot(z,z)/(R*R*3.5))*.34*(1.-mid);
  c+=smoothstep(.55,.90,h)*.16-(uPh.w>.5?.30*smoothstep(.70,.45,h):.60*smoothstep(.52,.36,k.x/uPh.x*uPh.y+.5)*smoothstep(.0,.3,h));   // 天边多一点；字背后留干净
  return smoothstep(0.,.62+.55*nr,d-(1.0-c*.95)+.06*nr)*smoothstep(1.04,.96,h);
}
// 山林：照片的像素，缩小时照常取，大小相当时用 Catmull-Rom，镜头挪零点几个像素叶子也不发虚
vec4 photo(vec2 u){
  vec2 sz=vec2(textureSize(uHi,0)),s=u*sz;if(fwidth(s.x)>1.28)return vec4(texture(uHi,u,-.5).rgb,texture(uHi,u).a);
  vec2 c=floor(s-.5)+.5,f=s-c,a=f*(-.5+f*(1.-.5*f)),b=1.+f*f*(-2.5+1.5*f),d=f*(.5+f*(2.-1.5*f)),e=f*f*(-.5+.5*f),g=b+d;vec2 t0=(c-1.)/sz,t1=(c+d/g)/sz,t2=(c+2.)/sz;
  vec4 o=textureLod(uHi,vec2(t1.x,t0.y),0.)*g.x*a.y+textureLod(uHi,vec2(t0.x,t1.y),0.)*a.x*g.y+textureLod(uHi,t1,0.)*g.x*g.y+textureLod(uHi,vec2(t2.x,t1.y),0.)*e.x*g.y+textureLod(uHi,vec2(t1.x,t2.y),0.)*g.x*e.y;
  return clamp(o/(g.x*a.y+a.x*g.y+g.x*g.y+e.x*g.y+g.x*e.y),0.,1.);
}
void main(){
  vec2 s=at(gl_FragCoord);float V=uWn.w,Z=1.+.22*V;vec2 b=uCm.xy+(s+vec2(0.,uCm.z)-uCm.xy)/Z,ph=(b-uL.xy)/uCm.w;ph.y+=max(ph.y-uPh.z,0.)*(max(uPh.w,1.)-1.);vec2 f=ph/uPh.xy;   // b：还没滚动时在哪；ph：照片上的哪一点
  float t=uWn.z,yb=uCm.y+(uL.y+(uPh.z+(uPh.y-uPh.z)/max(uPh.w,1.))*uCm.w-uCm.y)*Z-uCm.z;vec3 c=vec3(0);float sk=0.;   // sk：这里是天
  // 草根从照片的下沿接上去，边界是一片片草叶的样子
  float bl=(noise(vec2(s.x/uR.y*34.+s.y/uR.y*7.,s.y/uR.y*3.)).x-.5)*.12+(noise(vec2(s.x/uR.y*7.,s.y/uR.y*3.+5.)).x-.5)*.22,ro=smoothstep(-.17,.05,(s.y-yb)/uR.y+bl*.8-.16*smoothstep(.22,.0,V));
  if(ro<1.){
    vec2 pu=vec2(f.x,(ph.y-uL.z)/(uPh.y-uL.z));float cov=0.,gr=0.;vec3 gc=vec3(0),hc=vec3(0);   // gr gc：草海盖住多少、什么颜色；它在风里动，草梢挡在不动的树脚前面
    if(pu.y>0.){
      float tx=clamp(f.x,0.,1.)*10.,ty=mix(uTo[int(tx)],uTo[min(int(tx)+1,10)],fract(tx)),fl=smoothstep(ty-30.,ty+16.,ph.y);vec3 g=ground(f);vec2 d=vec2(0);float k=0.;
      if(fl>0.){
        float w0=wind(g,.0),w1=wind(g,.55),v=max(f.y-uPh.z/uPh.y,0.),sw=w0*.6+w1*.5,tw=noise(ph/vec2(24.,40.)/(.4+v*2.4)).x;
        d=vec2(sw*(.82+.36*tw)+sin(t*2.8+tw*12.)*.07*(.25+w0),0.)*(1.5+24.*v)*fl;d.y=-d.x*.22;                             // 往左倒，倒下去也矮一点；各处多少不同
        k=(.34*(w0-.14)+.62*(w0-w1)+(tw-.5)*.30*w0)*fl;k=k>0.?.62*(1.-exp(-k*1.9)):k;
      }
      vec2 pv=pu+d/vec2(uPh.x,uPh.y-uL.z);pv.y=1.-abs(1.-pv.y);vec4 l=texture(uPl,pv);gr=l.a;
      float lu=dot(l.rgb,vec3(.3,.59,.11));
      vec3 m=l.rgb*.90;m*=1.+k*smoothstep(.10,.42,lu)*(uPh.w>.5?.85:1.25)*(1.-.55*smoothstep(.45,.85,lu));gc=mix(m,vec3(dot(m,vec3(.3,.59,.11)))*vec3(1.10,.99,.92),clamp(k,0.,1.)*.35)*mix(.46,1.,dawn(g))*dusk(f.y,V);   // 穗子被风压倒的那一片泛亮，风过去又暗回来
    }
    vec2 hu=vec2(clamp(f.x,.0002,.9998),(ph.y-uHl.x)/uHl.y);
    if(gr<1.&&hu.y>0.&&hu.y<1.){
      vec4 l=photo(vec2(hu.x,min(hu.y*uHl.z,uHl.z-.0008)));cov=l.a;vec3 m=l.rgb;
      if(cov>0.){
      // 雾：夹在一道道山脊之间，慢慢往一边流
        float w=texture(uHi,vec2(hu.x,max(uHl.w+hu.y*(1.-uHl.w),uHl.w+.0015))).r;if(w>.004){
          vec2 q=vec2(f.x*uPh.x/uPh.y,f.y)*vec2(5.5,17.);float n=fbm(q*vec2(.8,1.)+vec2(-uCl.z,uCl.z*.10))*.62+fbm(q*vec2(1.9,2.1)+vec2(-uCl.z*1.7,-uCl.z*.2)+5.)*.38;
          float r=smoothstep(.0,.9,f.x);m=mix(m,mix(mix(vec3(.36,.32,.46),vec3(.62,.49,.56),r),mix(vec3(.66,.56,.66),vec3(.95,.74,.70),r),smoothstep(.45,.75,n)),clamp(smoothstep(.30,.80,n)*w*.70,0.,.72));
        }
      }
      hc=m*dusk(f.y,V);
    }
    c=mix(hc,gc,gr);
    if(gr<1.&&cov<1.){
      vec2 k=vec2((f.x-.5)*uPh.x/uPh.y,f.y);float h=ph.y/uL.w;vec3 a=air(vec2(f.x*2.-1.,pow(clamp(h,0.,1.),uMn.w)));if(uPh.w<.5)a*=mix(.88,1.,smoothstep(.22,.52,f.x));vec2 z=ph-uMn.xy;float r=length(z)/uMn.z;
      a+=vec3(1.,.90,.80)*(exp(-max(r-1.,0.)*1.15)*.13+exp(-max(r-1.,0.)*.30)*.055)*(1.-a*.75);                                       // 一圈很淡的光晕
      float px=1./(uMn.z*uCm.w*uR.z*Z),md=smoothstep(1.+px,1.-px*1.5,r);
      if(md>0.){vec3 mo=textureLod(uMo,z/uMn.z*.485+.5,max(0.,log2(px*160.))).rgb;float q=smoothstep(.10,.92,dot(mo,vec3(.33)));   // 暗的月海透出一点天色，亮处是暖白
        a=mix(a,mix(a*.55+vec3(.36,.31,.31),vec3(1.,.94,.865),q),md*.97);}
      float d=veil(k,h)*(uPh.w>.5?1.:1.-.55*smoothstep(.46,.24,f.x));vec3 tn=mix(vec3(.66,.50,.72),mix(vec3(1.,.70,.66),vec3(1.,.86,.70),smoothstep(-.3,.6,k.x)),smoothstep(.45,.88,h));
      a=mix(a,mix(max(tn,a*1.04),mix(a,tn*vec3(.90,.88,.95),.8),md),d*mix(.42,.78,smoothstep(.4,.9,h)));                                                    // 被霞光染着的薄云
      vec3 sc=a*mix(vec3(1.),vec3(.66,.62,.76),V);sk=(1.-gr)*(1.-cov);c=mix(mix(sc,hc,cov),gc,gr);
    }
  }
  if(ro>0.){
    float ra=uPh.w>.5?1.7778:.5625,rw=max(uR.x*1.06,uR.y*1.16/ra),y=(s.y-yb)/uR.y+.20;vec2 q=vec2((s.x-uR.x*.5)/rw+.5,y*uR.y/(rw*ra));q.x+=(noise(vec2(q.x*7.,q.y*2.-t*.12)).x-.5)*.012*(1.-q.y);
    vec2 q2=vec2(q.x*.60+.22,q.y*.62+.02);
    vec3 r=textureLod(uRo,min(q,vec2(1.,.995)),1.0+.9*V).rgb*1.10,r2=textureLod(uRo,min(q2,vec2(1.,.995)),3.4).rgb*1.2;
    r=mix(r,r2,.36)+vec3(.016,.013,.026);r=mix(r,vec3(dot(r,vec3(.3,.59,.11)))*vec3(1.08,.93,1.10),.25);                              // 棕、橄榄收向茄紫；最暗处也留一层蓝
    float mist=fbm(vec2(s.x/uR.y*1.6-t*.02,s.y/uR.y*2.6+uCm.z/uR.y*2.6))*smoothstep(1.1,.2,y);r+=vec3(.034,.024,.038)*mist;
    c=mix(c,r*mix(.50,1.,smoothstep(.04,.42,y))*mix(1.,.86,smoothstep(.5,1.4,y)),ro);
  }
  c=mix(hush(c,s),c,sk*(1.-ro));{float m=smoothstep(960.,560.,uR.y)*smoothstep(.24,.60,s.x/uR.x)*smoothstep(56.+uR.y*.30,48.,s.y);if(m>0.&&uPh.w<.5)c=mix(c,cap(c,.155,1.)*vec3(.93,.90,1.10),m);}   // 窗口矮的时候顶栏背后正是亮的天：从上往下压成暮紫
  o=vec4(dither(clamp(c,0.,1.),gl_FragCoord.xy,fract(t)),1.);
}`);

  // —— 一株株芒草：细长的带子，从根往上一节节累加转角，根不动、穗尖动得最多 ——
  // 弯多少 = 过去两秒多的风 × 一根弹簧的回响，所以风过去会弹回来、来回晃几下再停；每株的快慢不同。不用记状态
  var SEG = 14, stalk = G.program(X.noise + WIND + `
in vec2 q;in vec4 k;in vec4 e;in vec2 fb;out vec4 o;uniform sampler2D uI;   // k：种类（杆 / 穗 / 叶），沿杆走到哪，虚多少，被风吹亮多少；e：明暗，杆半宽几个点，开场亮度，离根多远
void main(){vec2 s=at(gl_FragCoord);vec3 c;float a;
  if(k.x<.5){float w=1.-abs(q.x);a=smoothstep(0.,1.,w*mix(e.y,2.2,k.z))*smoothstep(.0,.30,k.y);c=mix(vec3(.25,.17,.125),vec3(.66,.46,.32),smoothstep(-.2,.9,q.x)*.8);}
  else{
    vec2 u=q;float sw=noise(vec2(q.x*38.,q.y*30.-uWn.z*1.6)).x-.5;if(k.x<1.5)u.x+=sw*.0030*(.35+k.w*2.2)*k.y;                       // 一缕缕细穗自己颤
    vec4 t=texture(uI,u,k.z*4.2-.6);a=t.a;c=t.rgb;if(k.z>0.)a=mix(a,smoothstep(.0,.9,a),k.z);
    if(k.x<1.5){float l=dot(c,vec3(.3,.59,.11)),rim=smoothstep(.95,.35,a);c=mix(vec3(l),c,.72)*vec3(.98,.775,.68)*(.47+.76*l);c+=vec3(1.,.84,.72)*(rim*.52*l*l+l*l*.10+min(k.w,1.)*.14*l);}   // 逆光：薄的地方透亮，芯子偏暖褐
    else{c=c*vec3(.98,.86,.98)*.92+vec3(.05,.03,.02)*max(k.w,0.);a*=smoothstep(.0,.16+.6*uWn.w,k.y)*(1.-.45*uWn.w);}
  }
  a*=e.w;if(a<.004)discard;
  c*=e.x*e.z*dusk(fb.y,uWn.w);o=vec4(hush(c,s),1.)*a;}`, X.noise + WIND + `
#define SEG ${SEG}
layout(location=0) in vec4 a0;layout(location=1) in vec4 b;layout(location=2) in vec4 c;   // a：根 x y、接点 x y；b：杆弯多少，穗长，哪一片，翻；c：多近，种子，明暗，虚
uniform vec4 uL,uF[36];out vec2 q;out vec4 k;out vec4 e;out vec2 fb;
void main(){
  float sq=max(uPh.w,1.);vec4 a=vec4(a0.x,uPh.z+(a0.y-uPh.z)/sq,a0.z,uPh.z+(a0.w-uPh.z)/sq);if(b.z>12.5)a.w=a.y;
  int g=gl_VertexID/6,m=gl_VertexID%6;float up=(m==2||m==4||m==5)?1.:0.,sd=(m==1||m==2||m==4)?1.:0.;int id=int(b.z+.5);bool leaf=id>12,head=leaf||g>=5;
  vec2 h=a.zw-a.xy;float Ls=leaf?0.:length(h),H=b.y,T=Ls+H,row=float(g)+up,l=leaf?H*row/float(SEG):head?Ls+H*(row-5.)/float(SEG-5):Ls*row/5.;
  float ch=leaf?0.:atan(h.x,-h.y),t=uWn.z,sd1=c.y;
  vec3 w=ground(vec2(a.x+h.x*.5,uPh.z+(a.y-T*.35-uPh.z)*sq)/uPh.xy);w.y=max(w.y,0.);
  float om=mix(3.6,2.5,c.x)*(.80+.45*sd1),B=0.;for(int i=0;i<9;i++){float d=.14+.27*float(i);B+=wind(w,d)*sin(om*d)*exp(-1.15*d);}B*=.27*(1.32+om*om)/om;   // 弹簧：先被压弯，再弹回来
  float now=wind(w,.1);B=B*mix(.46,.60,fract(sd1*7.))*(leaf?.62:1.)+.012*sin(t*(1.1+sd1)+sd1*40.)+.022*now*sin(t*(5.+3.*sd1)+sd1*70.);
  vec2 p=a.xy;float f=0.;const int N=12;float dl=l/float(N);
  for(int i=0;i<N;i++){float x=(float(i)+.5)*dl;f=ch-b.x*.5+b.x*min(x/max(Ls,1.),1.)*(leaf?0.:1.)-B*pow(x/T,1.45)*1.5-(x>Ls?B*.55*(x-Ls)/H:0.);p+=vec2(sin(f),-cos(f))*dl;}
  vec2 n=vec2(cos(f),sin(f));vec4 r=uF[id*2];vec2 at=uF[id*2+1].xy;float K=H/at.y,Z=1.+uWn.w*(.22+2.5*c.x*c.x),bz=uCm.w*Z*uR.z;
  float bl=clamp(c.w+uWn.w*c.x*c.x*1.25,0.,1.),hw=0.;
  if(head){float x=(sd*r.z-at.x)*(b.w>.5?-1.:1.);p+=n*x*K;q=vec2(r.x+sd*r.z,r.y+at.y*(1.-(l-Ls)/H))/uF[35].zw;k=vec4(leaf?2.:1.,(l-Ls)/H,bl,now);}
  else{hw=(.0085*H+1.6)*bz*mix(1.,.6,l/max(Ls,1.))*(1.+bl)+1.;p+=n*(sd*2.-1.)*hw/bz;q=vec2(sd*2.-1.,0.);k=vec4(0.,l/Ls,bl,now);}
  fb=vec2(p.x,uPh.z+(p.y-uPh.z)*sq)/uPh.xy;vec2 s=uL.xy+p*uCm.w;s=uCm.xy+(s-uCm.xy)*Z-vec2(0.,uCm.z);
  float fade=1.-smoothstep(.55,1.,uWn.w*c.x)*.55;                                                       // 掠过镜头的那几株虚下去、淡一点
  e=vec4(c.z,max(hw*.5,1.),mix(.42,1.,dawn(w)),fade);
  gl_Position=vec4(s.x/uR.x*2.-1.,1.-s.y/uR.y*2.,0,1);if(leaf&&g>=SEG)gl_Position=vec4(2,2,2,1);
}`);
  function plant(d, seed) {   // 排好一片草：手摆的近穗、草叶，后排随机补的小穗，还有平时藏在画外、往下滚时从两侧掠过的几株
    var s = seed, R = function () { s = (s * 16807) % 2147483647; return s / 2147483647; }, A = [], land = d.w > d.h, floor = d.top[5], near = function (y) { return Math.max(0, Math.min(1, (y - floor) / (d.h * 1.02 - floor))); };
    d.plume.forEach(function (p) { A.push([p[3], p[4], p[1], p[2], (p[6] ? 1 : -1) * (.10 + .14 * R()), p[5], p[0], p[6] || 0, near(p[4]) * .86, R(), .88 + .2 * R(), 0]); });
    for (var i = 0; i < d.fill[0]; i++) {
      var u = Math.pow(R(), 1.25), y = d.fill[1] + (d.fill[2] - d.fill[1]) * u, H = (d.fill[3] + (d.fill[4] - d.fill[3]) * u) * (.75 + .5 * R()), x = R() * d.w * 1.04 - d.w * .02, ls = H * (1.5 + R()), T = [0, 1, 1, 2, 2, 4, 4, 5, 5, 7, 11, 11, 12, 6][R() * 14 | 0];
      A.push([x + H * (.15 + .5 * R()), y + ls, x, y, -.12 - .2 * R(), H, T, 0, near(y + ls) * .7, R(), .70 + .24 * R(), 0]);
    }
    d.leaf.forEach(function (p) { A.push([p[1], p[2], p[1], p[2], 0, p[3], p[0], p[4] || 0, near(p[2] - p[3] * .2) * .9, R(), .8 + .3 * R(), 0]); });
    A.sort(function (a, b) { return a[1] - b[1]; });
    [[.25, 1.19, 0, .20, 7], [.77, 1.20, 0, .22, 3], [.20, 1.28, 0, .23, 1], [.82, 1.27, 0, .22, 0], [.27, 1.42, 0, .22, 4], [.78, 1.50, 0, .24, 11]].forEach(function (p) {
      var q = land ? .75 : .62, H = d.h * p[3] * q; A.push([(p[0] + .03) * d.w, d.h * p[1] + H * 1.5, p[0] * d.w, d.h * p[1], -.15, H, p[4], 0, .50, R(), .60, .30]);
    });
    s = 77; var E = [];   // 沿草海上沿的一排小穗，另起一串随机数，近处的排法不受影响
    for (var j = 0; j < d.edge[0]; j++) {
      var ex = (j + R()) / d.edge[0], q = Math.min(9, ex * 10 | 0), eh = d.edge[1] + (d.edge[2] - d.edge[1]) * R() * R(), ey = d.top[q] + (d.top[q + 1] - d.top[q]) * (ex * 10 - q) + 3 + 15 * R();
      E.push([ex * d.w, ey + .01, ex * d.w, ey, 0, eh, [1, 2, 4, 5, 11, 12, 1, 4][R() * 8 | 0], R() < .25 ? 1 : 0, 0, R(), .74 + .3 * R(), .12]);
    }
    E.sort(function (a, b) { return a[1] - b[1]; });
    return new Float32Array([].concat.apply([], E.concat(A)));
  }

  // —— 草絮：风来时从草面扬起，顺风飘，被夕光照亮 ——
  var MAX = 110, buf = new Float32Array(MAX * 8), vbo = gl.createBuffer(), vao = gl.createVertexArray(), n = 0;
  var fluff = G.program(X.noise + `
in vec4 k;in vec2 q;out vec4 o;                  // k：虚实，不透明度，种子，亮
void main(){float r=length(q);vec2 w=q+(noise(q*2.2+k.z*70.).xy-.5)*.9;float s=smoothstep(.55,.0,length(w*vec2(1.,1.7)))*.85+smoothstep(1.,.2,r)*smoothstep(.46,.80,noise(w*3.1+k.z*40.).z)*.55;   // 一小撮绒：芯子不圆，边上散着几丝
  s=mix(s,smoothstep(1.,.1,r)*.55,k.x);o=vec4(mix(vec3(1.,.80,.60),vec3(1.,.90,.78),1.-r)*k.w,1.)*s*k.y;}`, `
layout(location=0) in vec4 a;layout(location=1) in vec4 b;out vec4 k;out vec2 q;uniform vec3 uR;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=c;k=b;float s=sin(a.w),e=cos(a.w);vec2 p=a.xy+mat2(e,s,-s,e)*(c*a.z);gl_Position=vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0,1);}`);
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
  [0, 1].forEach(function (i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null);

  // —— 图：只下当前这套 ——
  var cirrus = G.image('scenes/moon-grass/cirrus.webp', { repeat: true, mip: true }), disc = G.image('scenes/moon-grass/moon.webp', { mip: true }), reed = G.image('scenes/moon-grass/grass.avif', { alpha: true, mip: true });
  var both = Promise.all([cirrus.ready, disc.ready, reed.ready]), sets = {}, frames = new Float32Array(36 * 4);
  FR.forEach(function (f, i) { frames.set([f[0], f[1], f[2], f[3], f[4], f[5]], i * 8); }); frames.set([2048, 1632], 35 * 4 + 2);
  function load(k) {
    if (sets[k]) return sets[k];
    var o = sets[k] = { ok: false, field: k === 'p' ? G.image('scenes/moon-grass/field-p.avif', { alpha: true, mip: true }) : G.image('scenes/moon-grass/field-l.avif', { alpha: true, mip: true, hd: 'scenes/moon-grass/field-l-4k.avif' }), hills: k === 'p' ? G.image('scenes/moon-grass/hills-p.avif', { alpha: true, mip: true }) : G.image('scenes/moon-grass/hills-l.avif', { alpha: true, mip: true, hd: 'scenes/moon-grass/hills-l-4k.avif' }), roots: G.image(k === 'p' ? 'scenes/moon-grass/roots-p.webp' : 'scenes/moon-grass/roots-l.webp', { mip: true }), sky: new Float32Array(sizes[k].sky), top: new Float32Array(sizes[k].top) }, d = plant(sizes[k], 4242);
    o.n = d.length / 12; o.vao = gl.createVertexArray(); gl.bindVertexArray(o.vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    [0, 1, 2].forEach(function (i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null);
    o.ready = Promise.all([both, o.field.ready, o.hills.ready, o.roots.ready]).then(function () { o.ok = true; }); return o;
  }

  // —— 取景 ——
  var L = {}, set = null;
  G.onresize = function () {
    var W = G.W, H = G.H, k = W < H ? 'p' : 'l', d = sizes[k]; L.key = k; L.d = d;
    L.s = Math.max(W / d.w, H / d.h) * 1.012; var w = d.w * L.s, h = d.h * L.s;
    if (k === 'p' && W < 1000) L.y = H * .44 - d.yh * L.s; else L.y = -(h - H) * (k === 'p' ? .30 : .42);   // 小屏的字占得多：整幅往下放，天留高一些（天是算出来的，上面不会空）
    L.sq = k === 'p' ? Math.max(1, Math.min(1.36, (d.h - d.yh) * L.s / (H - L.y - d.yh * L.s))) : 0;   // 小屏：地平线以下收紧一点，暗草正好接到目录那一行
    L.x = -(w - W) * (k === 'p' ? .40 : .62); L.cy = L.y + d.yh * L.s;
    if (set && load(k) !== set) load(k).ready.then(function () { set = load(L.key); });   // 转屏：另一套下好再换
  };

  var rnd = function (a, b) { return a + Math.random() * (b - a); }, bits = [], gusts = new Float32Array(16), slot = 0, next = 5.5, owed = 0;
  function blow(m, kind) { gusts.set([-.12, m, kind || 0, Math.random() * 90], slot * 4); slot = (slot + 1) % 3; }
  function particles(dt, up) {
    var i, g, W = G.W, H = G.H, u = Math.max(H, W * .8) * .001, f = 0; n = 0;
    for (i = 0; i < 4; i++) if (gusts[i * 4 + 1] > .3) { var pos = gusts[i * 4]; if (pos > .05 && pos < 1.5) f = Math.max(f, gusts[i * 4 + 1] * (i === 3 ? .7 : 1)); }
    owed += dt * (.7 + 9 * f);
    while (owed > 1) {
      owed--; if (bits.length >= MAX) continue; var z = Math.random(), yy = L.key === 'p' ? rnd(.52, .86) : rnd(.62, .98);   // z：0 远 1 近
      bits.push({ x: W * rnd(.12, 1.12), y: H * yy, z: z, vx: 0, vy: 0, t: 0, l: rnd(4, 8), s: Math.random(), r: (z > .86 ? rnd(7, 12) : rnd(1.6, 3.6) * (.6 + .8 * z)), q: rnd(0, 6) });
    }
    for (i = bits.length - 1; i >= 0; i--) {
      g = bits[i]; g.t += dt; if (g.t > g.l || g.x < -40) { bits.splice(i, 1); continue; }
      var w = .16 + 1.1 * f, s = .5 + 1.1 * g.z; g.vx += (-(60 + 210 * w) * s - g.vx) * dt * .9; g.vy += ((-26 - 52 * w * (1 - g.t / g.l) + 26 * Math.sin(g.t * 1.7 + g.q * 3) + 16 * g.t / g.l * 3) * s - g.vy) * dt * 1.1; g.x += g.vx * u * dt; g.y += g.vy * u * dt;
      var a = Math.min(1, g.t * 1.6) * Math.min(1, (g.l - g.t) * .8), big = g.r > 6 ? 1 : 0; if (n < MAX) buf.set([g.x, g.y - up * (.5 + .7 * g.z), Math.max(1.5, g.r * u * 1.25), g.q + g.t * .5 * (g.s - .5), big, a * (big ? .22 : .85) * (1 - .35 * G.v), g.s, 1 - .42 * G.v], n++ * 8);
    }
  }

  // —— 每一帧 ——
  // 题词底下应当还是暗的天：量它的位置（不受入场动画影响），把天色往下收
  function airy() { var e = document.querySelector('.motto'), y = e.offsetHeight; for (; e; e = e.offsetParent) y += e.offsetTop; var q = Math.max(.05, Math.min(.86, (y - L.y) / (L.d.ye * L.s))); return L.key === 'p' ? Math.max(1, Math.min(4.5, Math.log(.47) / Math.log(q))) : 1; }
  var look = 0, born = -1, ca = 0, cb = 0, fog = 0, tr = 0, C = {};
  function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  G.frame = function () {
    if (!set || !set.ok || set !== sets[L.key]) return;
    var W = G.W, H = G.H, t = G.t, dt = G.dt, d = L.d, i, it = opt.intro ? (born < 0 ? 0 : t - born) : 99, v = G.v, s = ease(v) * .35 + v * .65;
    // 风：平时轻轻的，隔几秒到十几秒来一阵，大小不一；中间真的有停下来的时候
    next -= dt; if (next < 0) { next = rnd(6.5, 12); blow(rnd(.45, 1)); }
    for (i = 0; i < 3; i++) { gusts[i * 4] += dt * .30; if (gusts[i * 4] > 3.2) gusts[i * 4 + 1] = 0; }
    gusts.set([it < 90 ? it * .42 + .52 : 9, it < 6 ? 1.05 : 0, 1, 11], 12);                             // 开场：一阵风从远处推到脚下
    var calm = .30 + .70 * ease(.5 + .75 * Math.sin(t * .31 + .6) * Math.sin(t * .13 + 1.1)); tr += dt * (.16 + .30 * calm); i = L.key === 'p' ? .42 : 1; ca += dt * .0021 * i; cb += dt * .0034 * i; fog += dt * .035;
    if (look-- <= 0) { look = 30; L.to = airy(); if (!L.air) L.air = L.to; } L.air += (L.to - L.air) * Math.min(1, dt * 2);
    var rise = 1 - Math.pow(1 - Math.min(1, it / 3.4), 3), m = d.moon, my = m[1] + m[2] * (2.05 * (1 - rise) - .30 * (1 - Math.exp(-t / 260)));   // 开场从山后升起来，之后几分钟里再慢慢抬一点就停住
    var U = s * H * .95 + G.more * H * .06, com = C; com.uR = [W, H, G.K]; com.uWn = [tr, calm, t, s]; com.uGs = gusts; com.uCm = [W / 2 + G.mx * 4, L.cy, U + G.my * 3, L.s]; com.uPh = [d.w, d.h, d.yh, L.key === 'p' ? L.sq : 0]; com.uTx = G.text(); com.uNoise = G.noise;
    com.uL = [L.x - G.mx * 3, L.y, d.cut, d.ye];
    gl.disable(gl.BLEND); G.screen();
    main.use(com); main.use({ uPl: set.field.tex, uHi: set.hills.tex, uHl: [d.hills[0], d.hills[1], d.hills[2] / d.hills[3], (d.hills[2] + 16) / d.hills[3]], uRo: set.roots.tex, uCi: cirrus.tex, uMo: disc.tex, uMn: [m[0], my, m[2], L.air], uCl: [ca, cb, fog, G.more], uS: set.sky, uTo: set.top }); G.fill();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    stalk.use(com); stalk.use({ uI: reed.tex, uF: frames }); gl.bindVertexArray(set.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, SEG * 6, set.n);
    particles(dt, s * H * .9); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf, 0, n * 8); fluff.use({ uR: com.uR, uNoise: G.noise }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.bindVertexArray(null);
    gl.disable(gl.BLEND); G.screen();
  };

  G.width(); set = load(L.key);
  return {
    ready: Promise.all([G.compiled(), set.ready]).then(function () { G.first(); }).catch(function (e) { console.error(e); G.stop(); box.classList.add('no-gl'); G.canvas.remove(); return e; }),
    start: function () { if (born < 0) born = G.t; G.start(); }, stop: G.stop, destroy: G.destroy, view: G,
    gust: function () { blow(.95); next = Math.max(next, 7); }   // 换项目时来一阵风
  };
};
// 花饰页码：当前的是满月，其余是不同的月相（样式见 scene.css .b-moon-grass）
homeScenes['moon-grass'].bud = '<g class="full"><circle r="9"/><path class="sea" d="M-4.6-3.2C-3-5.6-.4-5-.8-3.2-1.2-1.6-4.4-.6-4.6-3.2ZM1.6-1.6C3.4-3 5.8-1.4 4.6.6 3.4 2.2.4.2 1.6-1.6ZM-3.4 2.2C-1.8 1.2.8 2.6-.4 4.2-1.6 5.4-4.6 3.8-3.4 2.2Z"/></g><g class="ph"><path class="p1" d="M1-6A6 6 0 0 1 1 6 8.6 8.6 0 0 0 1-6Z"/><path class="p2" d="M-1-6A6 6 0 0 1-1 6Z"/><path class="p3" d="M-1-6A6 6 0 0 1-1 6 3.4 6 0 0 1-1-6Z"/><path class="p4" d="M1-6A6 6 0 0 0 1 6 3.4 6 0 0 0 1-6Z"/></g>';
homeScenes['moon-grass'].fleuron = '<g class="full"><circle r="9"/><path class="sea" d="M-4.6-3.2C-3-5.6-.4-5-.8-3.2-1.2-1.6-4.4-.6-4.6-3.2ZM1.6-1.6C3.4-3 5.8-1.4 4.6.6 3.4 2.2.4.2 1.6-1.6ZM-3.4 2.2C-1.8 1.2.8 2.6-.4 4.2-1.6 5.4-4.6 3.8-3.4 2.2Z"/></g>';
