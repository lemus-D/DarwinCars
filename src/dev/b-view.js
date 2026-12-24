// Dev harness: the race view with fake karts in every mode and every hazard.
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import { RaceView } from '../render/view.js';
import { buildTrack } from '../shared/track.js';
import { TRACKS, CHARACTERS, KARTS, SKINS } from '../shared/data.js';

const canvas = document.getElementById('c');
canvas.width = 1200; canvas.height = 700;
const view = new RaceView(canvas);
const params = new URLSearchParams(location.search);
const track = buildTrack(TRACKS.find((t) => t.id === (params.get('track') || 'meadow')));
view.loadNow(track);
view.resize();
window.VIEW = view;
window.shotState = (cfg) => {
  const { cam, karts, hazards } = cfg;
  window.__karts = karts; window.__haz = hazards;
};
let t = 0;
window.runFrames = (n, cfg) => {
  const { karts, hazards, meIdx = 0 } = cfg;
  for (let i = 0; i < n; i++) {
    t += 0.033;
    const list = karts.map((k, idx) => ({ ...k, isMe: idx === meIdx, steerInput: k.steerInput }));
    view.render(0.033, t, list, list[meIdx], hazards || [], new Set());
  }
  return true;
};
window.dataUrl = () => canvas.toDataURL('image/png');
window.READY = true;
window.DATA = { CHARACTERS, KARTS, SKINS, track: { pts: track.points?.length } };
