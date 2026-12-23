const canvas=document.querySelector('#c'), status=document.querySelector('#status'), gl=canvas.getContext('webgl2');
if(!gl){status.textContent='WebGL 2 non disponibile';throw Error('WebGL2 unavailable')}
const vs=`#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
const fs=`#version 300 es
precision highp float;
uniform vec2 res;uniform float seed,bloom,angle,pitch;
out vec4 frag;
float hash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=0.,w=.5;for(int i=0;i<5;i++){a+=w*noise(p);p=p*2.03+7.;w*=.5;}return a;}
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){vec2 uv=(2.*gl_FragCoord.xy-res)/res.y;vec3 d=normalize(vec3(uv,2.));d.xz=rot(angle)*d.xz;d.yz=rot(pitch)*d.yz;vec3 o=vec3(0,0,-3.);o.xz=rot(angle)*o.xz;o.yz=rot(pitch)*o.yz;vec3 L=normalize(vec3(-.8,.4,-.5));float n=fb(d*5.+seed);float m=fb(d*12.+n*3.+seed);vec3 c=vec3(.008,.012,.025)+pow(n,3.)*mix(vec3(.12,.035,.23),vec3(.04,.28,.4),m);vec3 cell=floor(d*480.);float st=step(.998,hash(cell));c+=st*pow(hash(cell+1.),3.)*2.;float sun=max(0.,dot(d,L));c+=vec3(1.,.65,.3)*(pow(sun,2500.)*12.+bloom*pow(sun,90.)*.8);
float b=dot(o,d),h=b*b-dot(o,o)+1.;float ha=b*b-dot(o,o)+1.12*1.12;
if(h>0.){vec3 p=o+d*(-b-sqrt(h));vec3 q=normalize(p);float land=fb(q*5.+seed+fb(q*3.+seed)*2.);float cloud=smoothstep(.55,.75,fb(q*13.+seed+4.));vec3 al=mix(vec3(.015,.075,.15),mix(vec3(.12,.22,.11),vec3(.55,.39,.21),smoothstep(.48,.75,land)),smoothstep(.43,.48,land));al=mix(al,vec3(.7,.78,.85),cloud*.8);float lit=max(0.,dot(q,L));c=al*(.025+lit*1.7)+vec3(.08,.27,.55)*pow(1.-max(0.,dot(q,-d)),3.)*lit;}
if(ha>0.&&b<0.){vec3 q=normalize(o+d*(-b-sqrt(ha)));float rim=h>0.?pow(1.-sqrt(clamp(h,0.,1.)),3.):exp(-max(0.,-h)*16.);c+=vec3(.08,.32,.8)*rim*max(.025,dot(q,L))*.8;}
c=1.-exp(-c);c=pow(c,vec3(1./2.2));frag=vec4(c,1);}
`;
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
try{const p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,vs));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.useProgram(p);gl.bindVertexArray(gl.createVertexArray());let angle=0,pitch=0,drag=false,last=performance.now(),frames=0;canvas.onpointerdown=e=>{drag=true;canvas.setPointerCapture(e.pointerId)};canvas.onpointerup=canvas.onpointercancel=()=>drag=false;canvas.onpointermove=e=>{if(drag){angle-=e.movementX*.005;pitch=Math.max(-1.4,Math.min(1.4,pitch+e.movementY*.005))}};const u=n=>gl.getUniformLocation(p,n);function frame(t){let scale=Math.min(devicePixelRatio,1.25);let w=Math.round(canvas.clientWidth*scale),h=Math.round(canvas.clientHeight*scale);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}gl.viewport(0,0,w,h);gl.uniform2f(u('res'),w,h);for(const [n,v] of Object.entries({seed:+document.querySelector('#seed').value,bloom:+document.querySelector('#bloom').value,angle,pitch}))gl.uniform1f(u(n),v);gl.drawArrays(gl.TRIANGLES,0,3);frames++;if(t-last>1000){status.textContent=Math.round(frames*1000/(t-last))+' FPS · WebGL 2';frames=0;last=t}requestAnimationFrame(frame)}requestAnimationFrame(frame)}catch(e){status.textContent=e.message;console.error(e)}