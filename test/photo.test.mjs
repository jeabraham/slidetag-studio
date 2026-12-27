import test from 'node:test';
import assert from 'node:assert/strict';
import { TEMPLATES } from '../js/templates.js';
import { dither } from '../js/render.js';
import { PANEL, SIZE } from '../js/protocol.js';

const photoCode = TEMPLATES.find((t) => t.id === 'photo').code;
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

async function photoLayout(film, photoEdit) {
  const calls = {};
  const art = {
    save() {}, restore() {}, beginPath() {}, clip() {},
    rect(...args) { calls.clip = args; },
    drawImage(...args) { calls.image = args.slice(1); },
  };
  const draw = new AsyncFunction('art', 'ink', 'W', 'H', 'INK', 'FONTS', 'data', 'AREA', photoCode);
  const area = film ? { top: 20, bottom: 220, height: 200 } : { top: 0, bottom: 240, height: 240 };
  const result = await draw(art, {}, 240, 240, {}, {}, { photo: { width: 800, height: 400 }, photoEdit }, area);
  return { calls, result };
}

test('photo crop stays inside the film area and pans across the image', async () => {
  const left = await photoLayout(true, { zoom: 1, x: -1 });
  const right = await photoLayout(true, { zoom: 1, x: 1 });
  assert.deepEqual(left.calls.clip, [0, 20, 240, 200]);
  assert.deepEqual(left.calls.image, [-160, 20, 400, 200]);
  assert.deepEqual(right.calls.image, [0, 20, 400, 200]);
});

test('zoom, framing and photo adjustments apply without film', async () => {
  const { calls, result } = await photoLayout(false, { zoom: 2, x: 1, y: -1, brightness: 1.2, contrast: 1.3, saturation: 0.5 });
  assert.deepEqual(calls.clip, [0, 0, 240, 240]);
  assert.deepEqual(calls.image, [0, -240, 960, 480]);
  assert.deepEqual(result.dither, { brightness: 1.2, contrast: 1.3, saturation: 1.15 * 0.5 });
});

test('brightness is neutral by default and changes the rendered inks', () => {
  const rgba = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let i = 0; i < rgba.length; i += 4) rgba.set([128, 128, 128, 255], i);
  const neutral = dither(rgba);
  assert.deepEqual(dither(rgba, { brightness: 1 }), neutral);
  const dark = dither(rgba, { brightness: 0.5 });
  const lightness = (idx) => idx.reduce((sum, i) => sum + PANEL[i][0] + PANEL[i][1] + PANEL[i][2], 0);
  assert.ok(lightness(dark) < lightness(neutral));
});
