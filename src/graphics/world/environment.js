import { mobile } from '../core/quality.js';
import * as T from 'three';
import { rnd } from '../../shared/layout.js';
import { col } from '../core/build.js';
import { HORIZON, renderer, scene } from '../core/renderer.js';
import { district, nightLight } from './lighting.js';
import { citySky } from './sky.js';

// ---------- environment ----------
export const SKY = [ // sun elevation (deg), zenith, horizon
  [-12, 0x03050c, 0x141a2a], [-5, 0x0e1a3a, 0x4a3f55], [0, 0x274a80, 0xd9825a], [7, 0x4a79b5, 0xe6bf98], [20, 0x5d8fc9, HORIZON]
].map(([e, a, b]) => [e, col(a), col(b)]);
export const skyGeo = new T.SphereGeometry(1400, 32, 32);
skyGeo.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(skyGeo.attributes.position.count * 3), 3));
const skyMat = new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false });
const clock = { value:0 };
export const dome = citySky(clock);
const sky = new T.Mesh(skyGeo, dome);
sky.frustumCulled=false;
sky.renderOrder=100;
scene.add(sky);
export const pmrem = new T.PMREMGenerator(renderer), envScene = new T.Scene(); envScene.add(new T.Mesh(skyGeo, skyMat));
export const envSun = new T.Mesh(new T.SphereGeometry(60, 12, 8), new T.MeshBasicMaterial({ color: 0xffffff })); envScene.add(envSun);
export const hemi = new T.HemisphereLight(0xdfeaff, 0x5b5245, 0.35); scene.add(hemi);
export const sun = new T.DirectionalLight(0xfff0d8, 2.4);
export const sunTurn = rnd(-.5, .5);
sun.castShadow = true;
const resolution=Math.min(mobile ? 1024 : 4096,renderer.capabilities.maxTextureSize);
sun.shadow.mapSize.set(resolution,resolution);
const extent=mobile ? 60 : 125;
Object.assign(sun.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent, near: 50, far: 700 });
renderer.shadowMap.type = mobile ? T.PCFSoftShadowMap : T.PCFShadowMap;
sun.shadow.radius = 1.65;
sun.shadow.bias = -.000075;
sun.shadow.normalBias = mobile ? .052 : .026;
scene.add(sun); scene.add(sun.target);

// shared by the wet-surface shader
export const WET = { uWet: { value: 0 }, uRef: { value: null }, uRes: { value: new T.Vector2(1, 1) }, uTime: clock, district, nightLight };
export const reflective = new Set(); // ground materials: hidden while the mirror image is drawn
export function wettable(m, paint=false) {
  reflective.add(m);
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, WET);
    sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = `varying vec3 vWP; uniform float uWet, uTime, nightLight; uniform sampler2D district; uniform sampler2D uRef; uniform vec2 uRes;
      float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
    ` + sh.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      // Fade sub-pixel grit instead of letting it shimmer at grazing angles.
      vec2 groundPoint=vWP.xz;
      float closeDetail=1.-smoothstep(.008,.06,length(fwidth(groundPoint)));
      float grain=vn(groundPoint*89.)-.5;
      float stain=vn(groundPoint*1.24)-.5;
      diffuseColor.rgb*=1.+.36*grain*closeDetail+.126*stain;
      ${paint ? `
        float flakes=vn(groundPoint*24.)*.66+vn(groundPoint*4.7)*.34;
        diffuseColor.rgb*=mix(.85, .18+.75*smoothstep(.24,.42,flakes),closeDetail);
      ` : ''}
    `).replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      // Relief from the existing anti-aliased grit. The water film smooths it.
      vec2 gritSlope=vec2(dFdx(grain),dFdy(grain));
      vec3 tangentNoise=vec3(gritSlope.x,gritSlope.y,0.);
      normal=normalize(normal-tangentNoise*closeDetail*(.19-.14*uWet));
      roughnessFactor=clamp(roughnessFactor+.14*stain-.23*uWet,.32,1.);
    `).replace('#include <tonemapping_fragment>', `
      if (uWet > .001) {
        float pud = smoothstep(.52, .68, vn(vWP.xz * .22) * .65 + vn(vWP.xz * .9) * .35) * step(abs(vWP.y), .1);
        float cosT = clamp(dot(normalize(vViewPosition), normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz)), 0., 1.);
        float F = .07 + .93 * pow(1. - cosT, 4.);
        ${mobile ? `
        // Approximate sky and lamp sheen without drawing a second city.
        vec3 skySheen=mix(vec3(.19,.23,.28),vec3(.024,.032,.055),nightLight);
        gl_FragColor.rgb*=1.-uWet*(.27+.17*pud);
        gl_FragColor.rgb+=skySheen*F*uWet*(.36+.72*pud);
        ` : `
        // rain rings
        vec2 cell = vWP.xz * 3., id = floor(cell); float ph = fract(uTime * 1.6 + h21(id) * 7.);
        vec2 q = fract(cell) - .5; float ring = sin((length(q) - ph * .5) * 40.) * (1. - smoothstep(0., .1, abs(length(q) - ph * .5))) * (1. - ph);
        vec2 uv = gl_FragCoord.xy / uRes + ring * .006 * pud;
        float spread = mix(.05, .004, pud), j = h21(gl_FragCoord.xy * .01) - .5; vec3 acc = vec3(0.);
        for (int i = 0; i < 9; i++) { float o = (float(i) - 4. + j) / 4.; acc += min(texture2D(uRef, uv + vec2(o * spread * .12, o * spread)).rgb, vec3(1.6)); }
        vec3 lit = gl_FragColor.rgb * mix(1., mix(.62, .42, pud), uWet);
        gl_FragColor.rgb = lit + acc / 9. * F * mix(.5, 1., pud) * uWet;
        `}
      }
      vec2 atlasUV = vWP.xz / 800. + .5;
      vec3 localLight = texture2D(district, atlasUV).rgb;
      float fade = 1. - smoothstep(382.,399.,max(abs(vWP.x),abs(vWP.z)));
      vec3 spill = vec3(1.,.54,.21)*localLight.g + vec3(.38,.66,1.)*localLight.b;
      gl_FragColor.rgb *= 1. - .54*localLight.r*fade;
      gl_FragColor.rgb += spill*nightLight*fade*(.045+.12*diffuseColor.rgb);
      #include <tonemapping_fragment>`);
  };
  m.customProgramCacheKey = () => paint ? 'roadPaint' : 'wet';
  return m;
}
