import { createWave } from './wave.js';
import { createModulation } from './modulation.js';
import { createSignature } from './signature.js';
import { createSdr } from './sdr.js';
import { createConstellation } from './constellation.js';
import { createIdentity } from './identity.js';
import { createReplay } from './replay.js';
import { createLimits } from './limits.js';
import { createUses } from './uses.js';
import { createProject } from './project.js';
import { createQr } from './qr.js';

// Bölüm kimliği → 2B panel. 3D ağırlıklı sahnelerde (1–4, 13) panel yok.
export const PANELS = {
  lab: createWave,
  mod: createModulation,
  imza: createSignature,
  sdr: createSdr,
  takim: createConstellation,
  kimlik: createIdentity,
  replay: createReplay,
  sinir: createLimits,
  kullanim: createUses,
  proje: createProject,
  kapanis: createQr,
};
