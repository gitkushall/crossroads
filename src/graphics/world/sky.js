import * as T from 'three';

// A tiled noise field lets the sky share cloud detail across camera angles.
function cloudField() {
  let seed = 137;
  const data = new Uint8Array(256*256*4);
  for (let i=0; i<data.length; i++) {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    data[i] = seed >>> 24;
  }
  const texture = new T.DataTexture(data,256,256);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function citySky(clock) {
  return new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false, fog:false,
    uniforms:{
      field:{value:cloudField()}, clock, topColour:{value:new T.Color()},
      horizon:{value:new T.Color()}, lightDir:{value:new T.Vector3()},
      daylight:{value:1}, wet:{value:0}, warmth:{value:0}
    },
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction = position;
        // Keep the dome centred on each view, including the inverted road pass.
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix * modelMatrix) * position,1.);
        gl_Position = clip.xyww;
      }`,
    fragmentShader:`
      varying vec3 direction;
      uniform sampler2D field;
      uniform vec3 topColour, horizon, lightDir;
      uniform float clock, daylight, wet, warmth;
      float billows(vec2 p) {
        mat2 turn=mat2(1.6,1.2,-1.2,1.6);
        float n=.52*texture2D(field,p).r;
        p=turn*p; n+=.255*texture2D(field,p).g;
        p=turn*p; n+=.13*texture2D(field,p).b;
        p=turn*p; n+=.065*texture2D(field,p).a;
        return n+.03*texture2D(field,turn*p).r;
      }
      void main(){
        vec3 d=normalize(direction);
        float h=max(0.,d.y), sun=max(0.,dot(d,lightDir));
        float haze=smoothstep(.002,.21,h);
        vec3 sky=mix(horizon,topColour,pow(h,.44));
        vec3 tint=mix(vec3(1.,.91,.76),vec3(1.,.42,.135),warmth);
        vec2 p=d.xz/(h+.075)*vec2(.012,.018)+clock*vec2(.00021,.000068);
        float cloud=billows(p+vec2(.0018,-.0013)*billows(p*2.7));
        float threshold=.555-.32*wet;
        float cover=smoothstep(threshold-.09,threshold+.16,cloud)*haze;
        float rim=1.-smoothstep(threshold,threshold+.24,cloud);
        vec3 silver=mix(vec3(.46,.54,.68),vec3(1.55,1.59,1.62),rim);
        silver*=mix(vec3(1.),tint,.8*warmth)*(.014+daylight)*(1.-.68*wet);
        float through=(1.-wet)*daylight;
        sky+=tint*through*(.24*pow(sun,8.)+.58*pow(sun,75.));
        sky=mix(sky,silver+tint*through*rim*pow(sun,12.),cover);
        sky+=tint*through*(1.-cover)*smoothstep(.999935,.99997,sun)*10.;
        // Cool moonlight replaces the sun below the horizon.
        vec3 moon=normalize(vec3(.46,.84,.35));
        float lunar=max(0.,dot(moon,d));
        float clearNight=(1.-wet)*(1.-daylight)*(1.-cover);
        sky+=clearNight*vec3(.61,.76,1.)*(.052*pow(lunar,105.)+1.8*smoothstep(.99991,.99995,lunar));
        sky+=vec3(.0025,.005,.013)*(1.-daylight)*haze;
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        // Fog is applied after tone mapping by the standard materials.
        gl_FragColor.rgb=mix(horizon,gl_FragColor.rgb,smoothstep(0.,.14,h));
        #include <encodings_fragment>
      }`
  });
}
