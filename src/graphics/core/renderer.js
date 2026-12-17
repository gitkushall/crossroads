import * as T from 'three';
import { $ } from '../../shared/layout.js';

// ---------- renderer ----------
export const canvas = $('#c');
export const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputEncoding = T.sRGBEncoding;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
export const ANISO = renderer.capabilities.getMaxAnisotropy();
export const scene = new T.Scene();
export const camera = new T.PerspectiveCamera(35, 1, 1, 2500);
export const HORIZON = 0xc9d6df;
scene.fog = new T.Fog(HORIZON, 260, 900);
