'use strict';
// Optional accelerated path. Interpolate elastic grid coordinates in the vertex
// pipeline so pinching, refraction and contact shading share one texture fetch.
function elasticView(target){
 const layer=document.createElement('canvas');
 const gl=layer.getContext('webgl',{antialias:false,alpha:true,depth:false,stencil:false,premultipliedAlpha:false,powerPreference:'low-power',failIfMajorPerformanceCaveat:true});
 if(!gl)return null;
 function compile(kind,text){
  const s=gl.createShader(kind);gl.shaderSource(s,text);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error('Texture deformation unavailable');
  return s
 }
 let program=gl.createProgram();
 gl.attachShader(program,compile(gl.VERTEX_SHADER,`
 attribute vec2 pos;
 attribute vec3 delta;
 varying vec2 coord;
 varying float shine;
 void main() {
   coord = pos + delta.xy * 0.001;
   shine = delta.z;
   gl_Position = vec4(pos.x*2.0-1.0,1.0-pos.y*2.0,0.,1.);
 }`));
 gl.attachShader(program,compile(gl.FRAGMENT_SHADER,`
 precision mediump float;
 varying vec2 coord;
 varying float shine;
 uniform sampler2D picture;
 void main(){
   vec4 px=texture2D(picture,coord);
   float lit=max(0.,shine)/255.;
   px.rgb=px.rgb*(1.+min(shine,0.)*.0051)+lit*(1.28-px.rgb*.816);
   px.a+=lit*(1.-px.a);
   gl_FragColor=px;
 }`));
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
 gl.useProgram(program);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
 const coords=new Float32Array(GN*2),mesh=new Uint16Array((G-1)*(G-1)*6),diff=new Float32Array(GN*3);
 for(let y=0,k=0,t=0;y<G;y++)for(let x=0;x<G;x++,k++){
  coords[2*k]=x/(G-1);coords[2*k+1]=y/(G-1);
  if(x===G-1||y===G-1)continue;
  mesh[t++]=k;mesh[t++]=k+1;mesh[t++]=k+G;mesh[t++]=k+1;mesh[t++]=k+G+1;mesh[t++]=k+G
 }
 function attribute(name,n,data,usage){
  let a=gl.getAttribLocation(program,name);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,data,usage);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,n,gl.FLOAT,false,0,0)
 }
 attribute('pos',2,coords,gl.STATIC_DRAW);attribute('delta',3,diff,gl.DYNAMIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh,gl.STATIC_DRAW);
 const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
 for(const flag of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,flag,gl.CLAMP_TO_EDGE);
 for(const flag of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,flag,gl.LINEAR);
 gl.uniform1i(gl.getUniformLocation(program,'picture'),0);
 layer.setAttribute('aria-hidden','true');layer.className='pressure';layer.hidden=true;
 target.parentNode.insertBefore(layer,target);
 let lost=false;
 function rest(){layer.hidden=true;target.style.opacity='1'}
 layer.addEventListener('webglcontextlost',()=>{lost=true;rest()});
 return {rest,paint(field,source,resolution){
   if(lost||gl.isContextLost())return false;
   if(layer.width!==resolution){layer.width=layer.height=resolution;gl.viewport(0,0,resolution,resolution)}
   for(let i=0;i<GN;i++){
    diff[i*3]=field.u[i];diff[i*3+1]=field.v[i];diff[i*3+2]=field.shine[i]
   }
   gl.bufferSubData(gl.ARRAY_BUFFER,0,diff);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source.canvas);
   gl.drawElements(gl.TRIANGLES,mesh.length,gl.UNSIGNED_SHORT,0);
   if(layer.hidden){layer.hidden=false;target.className='';target.style.opacity='0'}
   return true
 }}
}
