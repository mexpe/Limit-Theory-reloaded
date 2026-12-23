const canvas=document.querySelector('#c'), status=document.querySelector('#status'), gl=canvas.getContext('webgl2');
if(!gl){status.textContent='WebGL 2 non disponibile';throw Error('WebGL2 unavailable')}
const vs=`#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
const fs=`#version 300 es
precision highp float;
uniform samplerCube nebula;uniform float showPlanet;uniform float zoom;uniform vec2 res;uniform float seed,bloom,angle,pitch;
out vec4 frag;
float hash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=0.,w=.5;for(int i=0;i<5;i++){a+=w*noise(p);p=p*2.03+7.;w*=.5;}return a;}
vec3 gamma(vec3 c){return pow(c,vec3(1./2.2));}
float pn(float x){return fract(sin(x)*4137.31315);}
float pn(vec2 x){return pn(x.x+pn(x.y));}
vec3 noise3(float t){return fract(sin(t)*vec3(4372.137,8371.377,1890.643));}
#ifndef include_bezier
#define include_bezier

float bezier3(float t, float y1, float y2, float y3) {
  float y12 = mix(y1, y2, t), y23 = mix(y2, y3, t);
  return mix(y12, y23, t);
}

vec3 bezier3(vec3 t, vec3 y1, vec3 y2, vec3 y3) {
  vec3 y12 = mix(y1, y2, t), y23 = mix(y2, y3, t);
  return mix(y12, y23, t);
}

float bezier4(float t, float y1, float y2, float y3, float y4) {
  float y12 = mix(y1, y2, t), y23 = mix(y2, y3, t), y34 = mix(y3, y4, t);
  float y123 = mix(y12, y23, t), y234 = mix(y23, y34, t);
  return mix(y123, y234, t);
}

vec3 bezier4(vec3 t, vec3 y1, vec3 y2, vec3 y3, vec3 y4) {
  vec3 y12 = mix(y1, y2, t), y23 = mix(y2, y3, t), y34 = mix(y3, y4, t);
  vec3 y123 = mix(y12, y23, t), y234 = mix(y23, y34, t);
  return mix(y123, y234, t);
}

/* Actually a 5-point bezier, with 0.0 and 1.0 as fixed endpoints. */

float beziernorm3(float x, float y1, float y2, float y3) {
  float y01 = mix(0.0, y1, x), y12 = mix(y1, y2, x), y23 = mix(y2, y3, x), y34 = mix(y3, 1.0, x);
  float y012 = mix(y01, y12, x), y123 = mix(y12, y23, x), y234 = mix(y23, y34, x);
  float y0123 = mix(y012, y123, x), y1234 = mix(y123, y234, x);
  return mix(y0123, y1234, x);
}

vec3 beziernorm3(vec3 x, vec3 y1, vec3 y2, vec3 y3) {
  vec3 y01 = mix(vec3(0.0), y1, x), y12 = mix(y1, y2, x), y23 = mix(y2, y3, x), y34 = mix(y3, vec3(1.0), x);
  vec3 y012 = mix(y01, y12, x), y123 = mix(y12, y23, x), y234 = mix(y23, y34, x);
  vec3 y0123 = mix(y012, y123, x), y1234 = mix(y123, y234, x);
  return mix(y0123, y1234, x);
}

#endif









const float b = 1.25;
const float k = 2.30;

const float kVignetteStrength = 0.25;
const float kVignetteHardness = 32.0;

#define HDR 0
#define COLOR_GRADING 1
#define DESAT 0
#define VIGNETTE 1

vec3 originalTone(vec3 inputColor,vec2 uv) {
  vec4 cc = vec4(max(inputColor,vec3(0.)),1.);
  vec3 c = cc.xyz;
  c = gamma(c);

  #if VIGNETTE
    /* NOTE : Applying vignette *before* tonemap allows HDR color to leak into
              the vignette, which is a nice touch. */

    /* Vignetting. */ {
      vec2 uvp = vec2(1.0, 1.0) - 2.0 * abs(vec2(0.5, 0.5) - uv);
      c *= 1.0 - kVignetteStrength * exp(-kVignetteHardness * uvp.x);
      c *= 1.0 - kVignetteStrength * exp(-kVignetteHardness * uvp.y);
    }
  #endif
 
  #if HDR
    c /= pow(lum(c), mix(0.25, 0.0, lum(c)));
  #endif

  /* Expmap with contrast correction. */ {
    #if 0
      c = saturate(c);
    #else
      c = 1.0 - exp(-k * pow(c, 1.25 + c));
    #endif
  }

  #if COLOR_GRADING
    /* Bezier grading with screenspace variation. */ {
      c = beziernorm3(c,
        vec3(0.25, 0.20 + 0.1 * uv.x, 0.35 - 0.15 * uv.y),
        vec3(0.40, 0.50 - 0.20 * uv.y, 0.50),
        vec3(0.80 + 0.2 * uv.y, 0.80, 0.80 - 0.40 * sqrt(uv.x * uv.y))
      );
    }
  #endif

  #if DESAT
    /* Desaturate as lum -> 1 for 'more realistic' highlights. */ {
      vec3 hsl = toHSL(c);
      hsl.y = mix(hsl.y, 0.0, pow4(hsl.z));
      c = toRGB(hsl);
    }
  #endif

  #if HDR
    c = mix(c, vec3(lum(c)), lum(c));
  #endif

  /* Color dither & clamp */ {
    c -= (2.0 * noise3(pn(uv * 16.0)) - vec3(1.0)) / 256.0;
    c = min(vec3(1.0), max(vec3(0.0), c));
  }

  return c;
}

mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){vec2 uv=(2.*gl_FragCoord.xy-res)/res.y;vec3 d=normalize(vec3(uv,zoom));d.xz=rot(angle)*d.xz;d.yz=rot(pitch)*d.yz;vec3 o=vec3(0,0,-3.);o.xz=rot(angle)*o.xz;o.yz=rot(pitch)*o.yz;vec3 L=normalize(vec3(-.8,.4,-.5));vec3 c=pow(max(texture(nebula,d).rgb,vec3(0.)),vec3(2.2));vec3 cell=floor(d*480.);float st=step(.998,hash(cell));c+=st*pow(hash(cell+1.),3.)*2.;float sun=max(0.,dot(d,L));c+=vec3(1.,.65,.3)*pow(sun,2500.)*3.;
float b=dot(o,d),h=b*b-dot(o,o)+1.;float ha=b*b-dot(o,o)+1.12*1.12;
if(h>0.&&showPlanet>0.5){vec3 p=o+d*(-b-sqrt(h));vec3 q=normalize(p);float land=fb(q*5.+seed+fb(q*3.+seed)*2.);float cloud=smoothstep(.55,.75,fb(q*13.+seed+4.));vec3 al=mix(vec3(.015,.075,.15),mix(vec3(.12,.22,.11),vec3(.55,.39,.21),smoothstep(.48,.75,land)),smoothstep(.43,.48,land));al=mix(al,vec3(.7,.78,.85),cloud*.8);float lit=max(0.,dot(q,L));vec3 ambient=vec3(0.);for(int i=0;i<6;i++){vec3 axis=vec3(0.);axis[i/2]=i%2==0?1.:-1.;ambient+=pow(max(textureLod(nebula,axis,5.).rgb,vec3(0.)),vec3(2.2))*max(0.,dot(q,axis));}c=al*(.025+lit*1.7+ambient*.22)+vec3(.08,.27,.55)*pow(1.-max(0.,dot(q,-d)),3.)*lit;}
if(ha>0.&&b<0.&&showPlanet>0.5){vec3 q=normalize(o+d*(-b-sqrt(ha)));float rim=h>0.?pow(1.-sqrt(clamp(h,0.,1.)),3.):exp(-max(0.,-h)*16.);c+=vec3(.08,.32,.8)*rim*max(.025,dot(q,L))*.8;}
frag=vec4(c,1);}
`;
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
let rngState=123456789;function rand(){rngState=(Math.imul(rngState,1664525)+1013904223)>>>0;return (rngState+.5)/4294967296}function gaussian(){return Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand())}function colorLUT(){let points=[0,1],v=.30;for(let i=0;i<5;i++){let next=[];for(let j=0;j<points.length-1;j++){next.push(points[j],(points[j]+points[j+1])*.5+v*gaussian());gaussian();gaussian()}next.push(1);points=next;v*=.6}let a=new Uint8Array(256);for(let i=0;i<256;i++){let q=points.slice(),t=i/255;for(let n=q.length-1;n>0;n--)for(let j=0;j<n;j++)q[j]=q[j]*(1-t)+q[j+1]*t;a[i]=Math.round(255*Math.max(0,Math.min(1,q[0])))}return a}
const nebulaSource="#version 300 es\nprecision highp float;\nout vec4 frag;\nuniform int face;uniform float size;uniform vec3 starDir;\nfloat pow2(float x){return x*x;}float avg(vec3 x){return dot(x,vec3(1./3.));}\nvec3 cubeMapDir(vec2 p){float x=p.x,y=p.y;if(face==0)return normalize(vec3(1.,-y,-x));if(face==1)return normalize(vec3(-1.,-y,x));if(face==2)return normalize(vec3(x,1.,y));if(face==3)return normalize(vec3(x,-1.,-y));if(face==4)return normalize(vec3(x,-y,1.));return normalize(vec3(-x,-y,-1.));}\n#ifndef include_noise\n#define include_noise\n\n/* --- Primitive ------------------------------------------------------------ */\n\nfloat pnNoise(float x) {\n  return fract(sin(x) * 4137.31315);\n}\n\nfloat pnNoise(vec2 x) {\n  return pnNoise(x.x + pnNoise(x.y));\n}\n\nfloat pnNoise(vec3 x) {\n  return pnNoise(x.x + pnNoise(x.yz));\n}\n\nfloat pnNoise(vec4 x) {\n  return pnNoise(x.x + pnNoise(x.yzw));\n}\n\nvec2 noise2(float t) {\n  return fract(sin(t) * vec2(4372.137, 8371.377));\n}\n\nvec3 noise3(float t) {\n  return fract(sin(t) * vec3(4372.137, 8371.377, 1890.643));\n}\n\nvec4 noise4(float t) {\n  return fract(sin(t) * vec4(4372.137, 8371.377, 1890.643, 7777.017));\n}\n\n/* --- Value ---------------------------------------------------------------- */\n\nfloat valueNoise(float x) {\n  float f = floor(x), i = fract(x);\n  return mix(pnNoise(f), pnNoise(f + 1.0), i);\n}\n\nfloat valueNoise(vec2 x) {\n  vec2 f = floor(x), i = fract(x);\n  return mix(mix(pnNoise(f + vec2(0.0, 0.0)), pnNoise(f + vec2(1.0, 0.0)), i.x),\n             mix(pnNoise(f + vec2(0.0, 1.0)), pnNoise(f + vec2(1.0, 1.0)), i.x), i.y);\n}\n\nfloat valueNoise(vec3 x) {\n  vec3 f = floor(x), i = fract(x);\n  return mix(mix(mix(pnNoise(f + vec3(0.0, 0.0, 0.0)), pnNoise(f + vec3(1.0, 0.0, 0.0)), i.x),\n                 mix(pnNoise(f + vec3(0.0, 1.0, 0.0)), pnNoise(f + vec3(1.0, 1.0, 0.0)), i.x), i.y),\n             mix(mix(pnNoise(f + vec3(0.0, 0.0, 1.0)), pnNoise(f + vec3(1.0, 0.0, 1.0)), i.x),\n                 mix(pnNoise(f + vec3(0.0, 1.0, 1.0)), pnNoise(f + vec3(1.0, 1.0, 1.0)), i.x), i.y), i.z);\n}\n\nfloat length2(vec2 p) {\n  return dot(p, p);\n}\n\n/* --- Smooth Value (Cubic) ------------------------------------------------- */\n\nfloat smoothNoise(float p) {\n  float f = floor(p), i = fract(p);\n  return mix(pnNoise(f), pnNoise(f + 1.0), i * i * (3.0 - 2.0*i));\n}\n\nfloat smoothNoise(vec2 p) {\n  vec2 f = floor(p), i = fract(p);\n  i = i * i * (3.0 - 2.0*i);\n  return mix(mix(pnNoise(f + vec2(0.0, 0.0)), pnNoise(f + vec2(1.0, 0.0)), i.x),\n             mix(pnNoise(f + vec2(0.0, 1.0)), pnNoise(f + vec2(1.0, 1.0)), i.x), i.y);\n}\n\nfloat smoothNoise(vec3 p) {\n  vec3 f = floor(p), i = fract(p);\n  i = i * i * (3.0 - 2.0*i);\n  return mix(mix(mix(pnNoise(f + vec3(0.0, 0.0, 0.0)), pnNoise(f + vec3(1.0, 0.0, 0.0)), i.x),\n                 mix(pnNoise(f + vec3(0.0, 1.0, 0.0)), pnNoise(f + vec3(1.0, 1.0, 0.0)), i.x), i.y),\n             mix(mix(pnNoise(f + vec3(0.0, 0.0, 1.0)), pnNoise(f + vec3(1.0, 0.0, 1.0)), i.x),\n                 mix(pnNoise(f + vec3(0.0, 1.0, 1.0)), pnNoise(f + vec3(1.0, 1.0, 1.0)), i.x), i.y), i.z);\n}\n\n/* --- Cell ----------------------------------------------------------------- */\n\nfloat cellNoise(vec2 p, float s) {\n  vec2 f = floor(p);\n  float d = 1e30;\n  for (int xo = -1; xo <= 1; xo++) {\n  for (int yo = -1; yo <= 1; yo++) {\n    vec2 np = f + vec2(int(xo), int(yo));\n    np += noise2(pnNoise(vec3(np, s)));\n    d = min(d, length2(p - np));\n  }}\n  return sqrt(max(0.0, d));\n}\n\nfloat cellNoise(vec3 p, float s) {\n  vec3 f = floor(p);\n  float d = 1e30;\n  for (int xo = -1; xo <= 1; xo++) {\n  for (int yo = -1; yo <= 1; yo++) {\n  for (int zo = -1; zo <= 1; zo++) {\n    vec3 np = f + vec3(int(xo), int(yo), int(zo));\n    np += noise3(pnNoise(vec4(np, s)));\n    d = min(d, dot(p - np, p - np));\n  }}}\n  return sqrt(d);\n}\n\nfloat distMH(vec2 a, vec2 b) {\n  return abs(a.x - b.x) + abs(a.y - b.y);\n}\n\nvec2 cellNoiseMH(vec2 p, float s) {\n  vec2 f = floor(p);\n  float d = 1e30;\n  float d2 = 1e30;\n  for (int xo = -1; xo <= 1; xo++) {\n  for (int yo = -1; yo <= 1; yo++) {\n    vec2 np = f + vec2(int(xo), int(yo));\n    np += noise2(pnNoise(vec3(np, s)));\n    float dist = distMH(p, np);\n    if (dist < d) {\n      d2 = d;\n      d = dist;\n    } else if (dist < d2) {\n      d2 = dist;\n    }\n  }}\n  return vec2(d, d2);\n}\n\n/* --- Fractal Cell --------------------------------------------------------- */\n\nfloat fCellNoise(vec2 p, float s, int octaves, float lac) {\n  float a = 0.0, tw = 0.0, w = 1.0;\n  for (int i = 0; i < octaves; i++) {\n    a += w * cellNoise(p, s + float(i));\n    tw += w;\n    w /= lac;\n    p *= 2.0;\n  }\n  return a / tw;\n}\n\nfloat fCellNoise(vec3 p, float s, int octaves, float lac) {\n  p *= 0.5;\n  float a = 0.0, tw = 0.0, w = 1.0;\n  for (int i = 0; i < octaves; i++) {\n    a += w * cellNoise(p, s);\n    tw += w;\n    w /= lac;\n    p *= 2.0;\n  }\n  return a / tw;\n}\n\n/* --- Fractal Cell (Ridged) ------------------------------------------------ */\n\nfloat frCellNoise(vec2 p, float s, int octaves, float lac) {\n  float a = 0.0, tw = 0.0, w = 1.0;\n  for (int i = 0; i < octaves; i++) {\n    a += w * abs(2.0 * cellNoise(p, s) - 1.0);\n    tw += w;\n    w /= lac;\n    p *= 2.0;\n  }\n  return a / tw;\n}\n\nfloat frCellNoise(vec3 p, float s, int octaves, float lac) {\n  float a = 0.0, tw = 0.0, w = 1.0;\n  for (int i = 0; i < octaves; i++) {\n    a += w * abs(2.0 * cellNoise(p, s) - 1.0);\n    tw += w;\n    w /= lac;\n    p *= 2.0;\n  }\n  return a / tw;\n}\n\n/* --- Fractal Smooth ------------------------------------------------------- */\n\nfloat fSmoothNoise(float p, int octaves, float lac) {\n  float a = 0.0, tw = 0.0, w = 1.0;\n  for (int i = 0; i < octaves; i++) {\n    a += w * smoothNoise(p);\n    tw += w;\n    p *= 2.0;\n    w /= lac;\n  }\n  return a / tw;\n}\n\nfloat fSmoothNoise(vec2 p, int octaves, float lac) {\n  float a = 0.0, tw = 0.0, w = 1.0;\n  for (int i = 0; i < octaves; i++) {\n    a += w * smoothNoise(p);\n    tw += w;\n    p *= 2.0;\n    w /= lac;\n  }\n  return a / tw;\n}\n\nfloat fSmoothNoise(vec3 p, int octaves, float lac) {\n  float a = 0.0, tw = 0.0, w = 1.0;\n  for (int i = 0; i < octaves; i++) {\n    a += w * smoothNoise(p);\n    tw += w;\n    p *= 2.0;\n    w /= lac;\n  }\n  return a / tw;\n}\n\n#endif\n/* --- Here Lies Magic <3 --------------------------------------------------- */\n\n\n\n\n\n\n\n#define ENABLE_HORIZON 0\n\nuniform vec3 color;\nuniform sampler2D lutR;\nuniform sampler2D lutG;\nuniform sampler2D lutB;\nuniform float roughness;\nuniform float seed;\n\nconst float kScale      = 0.040;\nuniform float kSamples;\nconst int kIterations   = 30;\n\nconst float kBrightConstant = 0.075;\nconst float kBrightCell     = 0.100;\n\n/* Thanks Kali! :) Kaliset 4D extension with noise injection & warping. */\nfloat magic(vec3 p) {\n  vec4 z = vec4(vec3(0.53) + p, 0.0);\n  float a = 0.0, l = 0.0, tw = 0.0, w = 1.0;\n  vec4 c = vec4(0.5, 0.55, 0.45, 0.6);\n  for (int i = 0; i < kIterations; ++i) {\n    float m = dot(z, z);\n    z = abs(z) / m - c;\n    z += 0.02 * log(1.e-10 + noise4(float(i) + seed));\n    z += 0.25 * sin(z);\n    a += w * exp(-2.0 * pow2(l - m));\n    tw += w;\n    if (i > 3) w *= roughness;\n    l = m;\n    c = c.yzwx;\n  }\n  return 0.5 + 0.5 * min(cos(30.0 * a / tw), sin(40.0 * a / tw));\n}\n\nfloat bgDensity(vec3 p) {\n  return kBrightConstant + kBrightCell * fSmoothNoise(p * 4.0 + seed, 8, 2.0);\n}\n\nvec4 generate(vec3 dir) {\n  float stretch = 1.0 + exp(-8.0 * abs(dir.y));\n  vec3 c = vec3(0.0);\n  c += vec3(bgDensity(dir));\n  #if ENABLE_HORIZON\n    c *= stretch;\n  #endif\n  float opacity = 1.0;\n  float w = 1.0 / float(kSamples);\n\n  /* Central Star. */ {\n    /* Dots between normalized Vec3fs may still be > 1 due to fp precision! */\n    float d = max(0.0, 1.0 - dot(dir, starDir));\n    float dd = 0.0;\n    dd += 8.0 * exp(-sqrt(4096.0 * d));\n    dd += 4.0 * exp(-sqrt(sqrt(1024.0 * d)));\n    c += dd * color;\n  }\n\n  /* Absorption. */ {\n    vec3 cEmit = color;\n    dir *= kScale;\n    #if ENABLE_HORIZON\n      dir *= stretch;\n    #endif\n    for (float i = 0.0; i < kSamples; ++i) {\n      vec3 p = dir * i * w;\n      float t = magic(p);\n      t = exp(-t * t);\n      vec3 wave = vec3(\n        texture(lutR, vec2(t,0.5)).x,\n        texture(lutG, vec2(t,0.5)).x,\n        texture(lutB, vec2(t,0.5)).x);\n      wave *= sqrt(wave);\n\n      const float k = 6.0;\n      const float q = 1.2;\n      vec3 vs = exp(-q * wave * t);\n      vs -= 1.25 *         exp(-pow( 8.0 * abs(t - 0.90), 0.75));\n      vs += 0.50 * cEmit * exp(-pow(10.0 * abs(t - 0.90), 0.50));\n      c *= exp(-k * w * vs);\n      // c = mix(c, vec3(avg(c)), 1.0 - exp(-w));\n      opacity *= exp(-k * w * avg(vs));\n    }\n  }\n\n  #if 0\n  /* Normalization. */ {\n    float l = lum(c);\n    if (l > 1.0) {\n      const float limit = 2.0;\n      const float k = 1.0 / (limit - 1.0);\n      c /= l;\n      l = 1.0 - (1.0 / k) * (exp(-k*(l - 1.0)) - 1.0);\n      c *= l;\n    }\n  }\n  #endif\n\n  return vec4(c, opacity);\n}\n\nvoid main() {\n  vec3 dir = cubeMapDir(2.*gl_FragCoord.xy/size-1.);\n  frag = generate(dir);\n}\n";
try{const p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,vs));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.useProgram(p);gl.bindVertexArray(gl.createVertexArray());const cube=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_CUBE_MAP,cube);const hdr=!!gl.getExtension('EXT_color_buffer_float');const N=256;for(let i=0;i<6;i++)gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X+i,0,hdr?gl.RGBA16F:gl.RGBA8,N,N,0,gl.RGBA,hdr?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_WRAP_R,gl.CLAMP_TO_EDGE);const np=gl.createProgram();gl.attachShader(np,shader(gl.VERTEX_SHADER,vs));gl.attachShader(np,shader(gl.FRAGMENT_SHADER,nebulaSource));gl.linkProgram(np);if(!gl.getProgramParameter(np,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(np));const fbObj=gl.createFramebuffer();let face=0;gl.useProgram(np);const nu=n=>gl.getUniformLocation(np,n);gl.uniform1f(nu('size'),N);gl.uniform1f(nu('seed'),42.7);gl.uniform1f(nu('roughness'),.65);gl.uniform1f(nu('kSamples'),128);gl.uniform3f(nu('color'),.65,.42,.8);gl.uniform3f(nu('starDir'),-.81,.404,-.505);for(let j=0;j<3;j++){gl.activeTexture(gl.TEXTURE1+j);let t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);let a=colorLUT();gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,1,0,gl.RED,gl.UNSIGNED_BYTE,a);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.uniform1i(nu(['lutR','lutG','lutB'][j]),j+1)}gl.activeTexture(gl.TEXTURE0);const makeProgram=src=>{let a=gl.createProgram();gl.attachShader(a,shader(gl.VERTEX_SHADER,vs));gl.attachShader(a,shader(gl.FRAGMENT_SHADER,src));gl.linkProgram(a);if(!gl.getProgramParameter(a,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(a));return a};const bp=makeProgram("#version 300 es\nprecision highp float;out vec4 frag;uniform vec2 targetSize;\n\n\nuniform sampler2D src;\nuniform vec2 dir;\nuniform vec2 size;\nuniform int radius;\nuniform float variance;\n\nvoid main() {vec2 uv=gl_FragCoord.xy/targetSize;\n  vec4 total = vec4(0.0);\n  vec4 center = texture(src, uv);\n  total += center;\n  float tw = 1.0;\n  float v = variance * variance;\n\n  for (int i = 1; i <= radius; ++i) {\n    float fi = float(i);\n    float w = exp(-(fi * fi) / v);\n    vec2 delta = fi * (dir / size);\n    vec4 c0 = texture(src, uv + delta);\n    vec4 c1 = texture(src, uv - delta);\n    total += w * c0;\n    total += w * c1;\n    tw += 2.0 * w;\n  }\n\n  frag = total / tw;\n}\n"),pp=makeProgram("#version 300 es\nprecision highp float;out vec4 frag;uniform vec2 res;uniform float amount;float avg(vec3 c){return dot(c,vec3(1./3.));}\nvec3 gamma(vec3 c){return pow(c,vec3(1./2.2));}\nfloat pn(float x){return fract(sin(x)*4137.31315);}\nfloat pn(vec2 x){return pn(x.x+pn(x.y));}\nvec3 noise3(float t){return fract(sin(t)*vec3(4372.137,8371.377,1890.643));}\n#ifndef include_bezier\n#define include_bezier\n\nfloat bezier3(float t, float y1, float y2, float y3) {\n  float y12 = mix(y1, y2, t), y23 = mix(y2, y3, t);\n  return mix(y12, y23, t);\n}\n\nvec3 bezier3(vec3 t, vec3 y1, vec3 y2, vec3 y3) {\n  vec3 y12 = mix(y1, y2, t), y23 = mix(y2, y3, t);\n  return mix(y12, y23, t);\n}\n\nfloat bezier4(float t, float y1, float y2, float y3, float y4) {\n  float y12 = mix(y1, y2, t), y23 = mix(y2, y3, t), y34 = mix(y3, y4, t);\n  float y123 = mix(y12, y23, t), y234 = mix(y23, y34, t);\n  return mix(y123, y234, t);\n}\n\nvec3 bezier4(vec3 t, vec3 y1, vec3 y2, vec3 y3, vec3 y4) {\n  vec3 y12 = mix(y1, y2, t), y23 = mix(y2, y3, t), y34 = mix(y3, y4, t);\n  vec3 y123 = mix(y12, y23, t), y234 = mix(y23, y34, t);\n  return mix(y123, y234, t);\n}\n\n/* Actually a 5-point bezier, with 0.0 and 1.0 as fixed endpoints. */\n\nfloat beziernorm3(float x, float y1, float y2, float y3) {\n  float y01 = mix(0.0, y1, x), y12 = mix(y1, y2, x), y23 = mix(y2, y3, x), y34 = mix(y3, 1.0, x);\n  float y012 = mix(y01, y12, x), y123 = mix(y12, y23, x), y234 = mix(y23, y34, x);\n  float y0123 = mix(y012, y123, x), y1234 = mix(y123, y234, x);\n  return mix(y0123, y1234, x);\n}\n\nvec3 beziernorm3(vec3 x, vec3 y1, vec3 y2, vec3 y3) {\n  vec3 y01 = mix(vec3(0.0), y1, x), y12 = mix(y1, y2, x), y23 = mix(y2, y3, x), y34 = mix(y3, vec3(1.0), x);\n  vec3 y012 = mix(y01, y12, x), y123 = mix(y12, y23, x), y234 = mix(y23, y34, x);\n  vec3 y0123 = mix(y012, y123, x), y1234 = mix(y123, y234, x);\n  return mix(y0123, y1234, x);\n}\n\n#endif\n\n\n\n\n\n\n\n\n\nconst float b = 1.25;\nconst float k = 2.30;\n\nconst float kVignetteStrength = 0.25;\nconst float kVignetteHardness = 32.0;\n\n#define HDR 0\n#define COLOR_GRADING 1\n#define DESAT 0\n#define VIGNETTE 1\n\nvec3 originalTone(vec3 inputColor,vec2 uv) {\n  vec4 cc = vec4(max(inputColor,vec3(0.)),1.);\n  vec3 c = cc.xyz;\n  c = gamma(c);\n\n  #if VIGNETTE\n    /* NOTE : Applying vignette *before* tonemap allows HDR color to leak into\n              the vignette, which is a nice touch. */\n\n    /* Vignetting. */ {\n      vec2 uvp = vec2(1.0, 1.0) - 2.0 * abs(vec2(0.5, 0.5) - uv);\n      c *= 1.0 - kVignetteStrength * exp(-kVignetteHardness * uvp.x);\n      c *= 1.0 - kVignetteStrength * exp(-kVignetteHardness * uvp.y);\n    }\n  #endif\n \n  #if HDR\n    c /= pow(lum(c), mix(0.25, 0.0, lum(c)));\n  #endif\n\n  /* Expmap with contrast correction. */ {\n    #if 0\n      c = saturate(c);\n    #else\n      c = 1.0 - exp(-k * pow(c, 1.25 + c));\n    #endif\n  }\n\n  #if COLOR_GRADING\n    /* Bezier grading with screenspace variation. */ {\n      c = beziernorm3(c,\n        vec3(0.25, 0.20 + 0.1 * uv.x, 0.35 - 0.15 * uv.y),\n        vec3(0.40, 0.50 - 0.20 * uv.y, 0.50),\n        vec3(0.80 + 0.2 * uv.y, 0.80, 0.80 - 0.40 * sqrt(uv.x * uv.y))\n      );\n    }\n  #endif\n\n  #if DESAT\n    /* Desaturate as lum -> 1 for 'more realistic' highlights. */ {\n      vec3 hsl = toHSL(c);\n      hsl.y = mix(hsl.y, 0.0, pow4(hsl.z));\n      c = toRGB(hsl);\n    }\n  #endif\n\n  #if HDR\n    c = mix(c, vec3(lum(c)), lum(c));\n  #endif\n\n  /* Color dither & clamp */ {\n    c -= (2.0 * noise3(pn(uv * 16.0)) - vec3(1.0)) / 256.0;\n    c = min(vec3(1.0), max(vec3(0.0), c));\n  }\n\n  return c;\n}\n\n\n\n\n\n\nuniform sampler2D src;\nuniform sampler2D srcBlur;\n\nconst float kBright = 0.15;\nconst float kDark   = 0.10;\n\nvec3 composite(vec2 uv) {\n  vec3 c1 = texture(src, uv).xyz;\n  vec4 cc2 = texture(srcBlur, uv);\n  vec3 c2 = cc2.xyz;\n  float c2w = cc2.w;\n  c1 = max(c1, vec3(0.0));\n  c2 = max(c2, vec3(0.0));\n  float l1 = avg(c1);\n  float l2 = avg(c2);\n\n  vec3 c = c1;\n\n  vec3 dark = sqrt(c1 * c2);\n  vec3 f1 = (c2 / max(avg(c2),1.e-6)) * (1.0 - exp(-1.25 * avg(c2))) * exp(-4.0 * c1);\n  // vec3 f1 = c2 * exp(-4.0 * c1);\n  float f2 = exp(-l1);\n\n  // c = mix(c, c2, f2 * kBright);\n  c = mix(c, c2, f1 * kBright);\n  c = mix(c, dark, f2 * kDark);\n  // c = mix(c, c2, 0.9999);\n\n  return c;\n}\n\nvoid main(){vec2 uv=gl_FragCoord.xy/res;vec3 c=mix(texture(src,uv).rgb,composite(uv),amount);frag=vec4(originalTone(c,uv),1.);}");const targets=[];function target(i,w,h){let a=targets[i];if(!a){a=targets[i]={tex:gl.createTexture(),fbo:gl.createFramebuffer()}}if(a.w!==w||a.h!==h){a.w=w;a.h=h;gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,a.tex);gl.texImage2D(gl.TEXTURE_2D,0,hdr?gl.RGBA16F:gl.RGBA8,w,h,0,gl.RGBA,hdr?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);gl.bindFramebuffer(gl.FRAMEBUFFER,a.fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,a.tex,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Post framebuffer incomplete')}return a}function bindTex(p,n,t,unit){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(gl.getUniformLocation(p,n),unit)}function blurPass(src,dst,x,y){gl.useProgram(bp);gl.bindFramebuffer(gl.FRAMEBUFFER,dst.fbo);gl.viewport(0,0,dst.w,dst.h);bindTex(bp,'src',src.tex,4);let u=n=>gl.getUniformLocation(bp,n);gl.uniform2f(u('targetSize'),dst.w,dst.h);gl.uniform2f(u('size'),dst.w,dst.h);gl.uniform2f(u('dir'),x,y);gl.uniform1i(u('radius'),12);gl.uniform1f(u('variance'),6);gl.drawArrays(gl.TRIANGLES,0,3)}let angle=0,pitch=0,drag=false,last=performance.now(),frames=0;canvas.onpointerdown=e=>{drag=true;canvas.setPointerCapture(e.pointerId)};canvas.onpointerup=canvas.onpointercancel=()=>drag=false;canvas.onpointermove=e=>{if(drag){angle-=e.movementX*.005;pitch=Math.max(-1.4,Math.min(1.4,pitch+e.movementY*.005))}};const u=n=>gl.getUniformLocation(p,n);function frame(t){if(face<6){gl.useProgram(np);gl.bindFramebuffer(gl.FRAMEBUFFER,fbObj);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+face,cube,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){status.textContent='Errore framebuffer nebulosa';return}gl.viewport(0,0,N,N);gl.uniform1i(nu('face'),face);gl.drawArrays(gl.TRIANGLES,0,3);gl.bindFramebuffer(gl.FRAMEBUFFER,null);face++;if(face===6){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_CUBE_MAP,cube);gl.generateMipmap(gl.TEXTURE_CUBE_MAP);gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)}status.textContent='Generazione nebulosa '+face+'/6';last=t;requestAnimationFrame(frame);return}gl.useProgram(p);gl.uniform1i(u('nebula'),0);gl.uniform1f(u('zoom'),+document.querySelector('#zoom').value);let scale=Math.min(devicePixelRatio,1.25);let w=Math.round(canvas.clientWidth*scale),h=Math.round(canvas.clientHeight*scale);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}const scene=target(0,w,h),a=target(1,Math.max(1,w>>2),Math.max(1,h>>2)),bb=target(2,a.w,a.h);gl.bindFramebuffer(gl.FRAMEBUFFER,scene.fbo);gl.viewport(0,0,w,h);gl.uniform1f(u('showPlanet'),document.querySelector('#planet').checked?1:0);gl.uniform2f(u('res'),w,h);for(const [n,v] of Object.entries({seed:+document.querySelector('#seed').value,bloom:+document.querySelector('#bloom').value,angle,pitch}))gl.uniform1f(u(n),v);gl.drawArrays(gl.TRIANGLES,0,3);blurPass(scene,a,1,0);blurPass(a,bb,0,1);gl.useProgram(pp);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);bindTex(pp,'src',scene.tex,4);bindTex(pp,'srcBlur',bb.tex,5);gl.uniform2f(gl.getUniformLocation(pp,'res'),w,h);gl.uniform1f(gl.getUniformLocation(pp,'amount'),+document.querySelector('#bloom').value);gl.drawArrays(gl.TRIANGLES,0,3);frames++;if(t-last>1000){status.textContent=Math.round(frames*1000/(t-last))+' FPS · WebGL 2';frames=0;last=t}requestAnimationFrame(frame)}requestAnimationFrame(frame)}catch(e){status.textContent=e.message;console.error(e)}