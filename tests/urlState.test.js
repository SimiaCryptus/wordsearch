import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  getModeFromUrl,
  hasUrlConfig,
  applyConfigFromUrl,
  serializeConfigToParams,
  persistConfigToUrl,
} from '../src/ui/urlState.js';

function makeMockRoot(initial = {}) {
  const els = new Map();
  const defs = {
    'cfg-mode': { value: 'play' },
    'cfg-preset': { value: 'fantasy' },
    'cfg-width': { value: '15' },
    'cfg-height': { value: '15' },
    'cfg-order': { value: '3' },
    'cfg-lattice': { value: 'square' },
    'cfg-combiner': { value: 'vote' },
    'cfg-sampling': { value: 'weighted' },
    'cfg-reftext-url': { value: './presets/fantasy/reference.txt' },
    'cfg-words-url': { value: './presets/fantasy/wordlist.txt' },
    'cfg-wordlist-url': { value: 'wordlist.txt' },
    'cfg-wordcount': { value: '0' },
    'cfg-max-adjacency': { value: '1' },
    'cfg-fontscale': { value: '1' },
    'cfg-fontfamily': { value: "'JetBrains Mono', monospace" },
    'cfg-seed': { value: 'abc123' },
    'cfg-no-backwards': { checked: true },
    'cfg-debug': { checked: false },
    'cfg-no-avoid-words': { checked: false },
  };
  for (const [id, def] of Object.entries(defs)) {
    els.set(`#${id}`, { ...def, ...(initial[id] || {}) });
  }
  return {
    els,
    querySelector(sel) {
      return els.get(sel) || null;
    },
  };
}

describe('urlState', () => {
  it('accepts play and collapse modes and rejects removed watch/design modes', () => {
    assert.equal(getModeFromUrl(new URLSearchParams('mode=play')), 'play');
    assert.equal(getModeFromUrl(new URLSearchParams('mode=collapse')), 'collapse');
    assert.equal(getModeFromUrl(new URLSearchParams('mode=watch')), null);
    assert.equal(getModeFromUrl(new URLSearchParams('mode=design')), null);
    assert.equal(getModeFromUrl(new URLSearchParams('')), null);
  });

  it('round-trips full config including unchecked nobackwards and collapse mode', () => {
    const src = makeMockRoot({
      'cfg-mode': { value: 'collapse' },
      'cfg-preset': { value: 'space' },
      'cfg-width': { value: '10' },
      'cfg-height': { value: '12' },
      'cfg-seed': { value: 'orbit-99' },
      'cfg-no-backwards': { checked: false },
      'cfg-no-avoid-words': { checked: true },
    });
    const params = serializeConfigToParams(src);
    assert.equal(params.get('mode'), 'collapse');
    assert.equal(params.get('preset'), 'space');
    assert.equal(params.get('w'), '10');
    assert.equal(params.get('h'), '12');
    assert.equal(params.get('seed'), 'orbit-99');
    assert.equal(params.get('nobackwards'), '0');
    assert.equal(params.get('noavoidwords'), '1');
    assert.equal(params.get('debug'), '0');

    const dst = makeMockRoot();
    assert.equal(hasUrlConfig(params), true);
    applyConfigFromUrl(dst, params);
    assert.equal(dst.querySelector('#cfg-mode').value, 'collapse');
    assert.equal(dst.querySelector('#cfg-preset').value, 'space');
    assert.equal(dst.querySelector('#cfg-width').value, '10');
    assert.equal(dst.querySelector('#cfg-height').value, '12');
    assert.equal(dst.querySelector('#cfg-seed').value, 'orbit-99');
    assert.equal(dst.querySelector('#cfg-no-backwards').checked, false);
    assert.equal(dst.querySelector('#cfg-no-avoid-words').checked, true);
    assert.equal(dst.querySelector('#cfg-debug').checked, false);
  });

  it('falls back to play mode when URL has an unsupported mode value', () => {
    const dst = makeMockRoot();
    applyConfigFromUrl(dst, new URLSearchParams('mode=watch&w=11'));
    assert.equal(dst.querySelector('#cfg-mode').value, 'play');
    assert.equal(dst.querySelector('#cfg-width').value, '11');
  });

  it('uses pushState when push=true and replaceState otherwise', () => {
    const calls = [];
    const prevWindow = globalThis.window;
    globalThis.window = {
      location: { pathname: '/wordsearch/', search: '', hash: '' },
      history: {
        pushState(_s, _t, url) {
          calls.push(['push', url]);
          globalThis.window.location.search = url.includes('?') ? '?' + url.split('?')[1] : '';
        },
        replaceState(_s, _t, url) {
          calls.push(['replace', url]);
          globalThis.window.location.search = url.includes('?') ? '?' + url.split('?')[1] : '';
        },
      },
    };
    try {
      const root = makeMockRoot({ 'cfg-seed': { value: 'first' } });
      persistConfigToUrl(root, { push: false });
      assert.equal(calls.length, 1);
      assert.equal(calls[0][0], 'replace');
      assert.ok(calls[0][1].includes('seed=first'));

      // Identical state should not emit a duplicate history entry.
      persistConfigToUrl(root, { push: true });
      assert.equal(calls.length, 1);

      root.querySelector('#cfg-seed').value = 'second';
      persistConfigToUrl(root, { push: true });
      assert.equal(calls.length, 2);
      assert.equal(calls[1][0], 'push');
      assert.ok(calls[1][1].includes('seed=second'));
    } finally {
      globalThis.window = prevWindow;
    }
  });
});
