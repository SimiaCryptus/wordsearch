/**
 * games/wordsearch/catalog-display.js
 * Custom 3D catalog backdrop for Wordsearch:
 * Floating glowing letter tiles drifting in space with occasional
 * highlighted word-match beams sweeping across aligned letters.
 */

function createLetterTexture(THREE, letter, accentHex, highlight) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d', { willReadFrequently: true });

  ctx.fillStyle = highlight ? accentHex : 'rgba(15, 23, 42, 0.82)';
  ctx.strokeStyle = highlight ? '#ffffff' : accentHex;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(8, 8, size - 16, size - 16, 20);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = highlight ? '#08101e' : '#eef4ff';
  ctx.font = '800 72px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, size / 2, size / 2 + 3);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCatalogDisplay({ THREE, group, accentColor }) {
  const accentHex = `#${accentColor.getHexString()}`;
  const LETTERS = 'WORDSEARCHPUZZLEMARKOVHEXGRID'.split('');
  const tileGeo = new THREE.BoxGeometry(0.76, 0.76, 0.1);
  const sideMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });

  const tiles = [];
  for (let i = 0; i < 32; i++) {
    const ch = LETTERS[i % LETTERS.length];
    const highlight = i % 7 === 0;
    const faceTex = createLetterTexture(THREE, ch, accentHex, highlight);
    const faceMat = new THREE.MeshBasicMaterial({
      map: faceTex,
      transparent: true,
      opacity: highlight ? 0.96 : 0.78,
    });
    const mats = [sideMat, sideMat, sideMat, sideMat, faceMat, faceMat];
    const tile = new THREE.Mesh(tileGeo, mats);

    // Arrange in an expansive cloud framing left, right, and above the focused cabinet
    const col = i % 8;
    const row = Math.floor(i / 8);
    const x = -9.8 + col * 2.8 + (row % 2) * 0.9;
    let y = 0.2 + row * 1.9 + (col % 3) * 0.35;
    // Keep center right behind cabinet slightly higher so letters crown it cleanly
    if (Math.abs(x) < 2.6 && y < 2.6) y += 3.2;
    const z = -3.6 - (i % 5) * 1.35;

    tile.position.set(x, y, z);
    tile.userData = {
      baseX: x,
      baseY: y,
      phase: i * 0.55,
      speed: 0.55 + (i % 4) * 0.18,
      driftX: (i % 2 === 0 ? 1 : -1) * 0.22,
      spinY: (i % 3 === 0 ? 0.45 : -0.3) * 0.5,
    };
    group.add(tile);
    tiles.push(tile);
  }

  // Highlighted word-match pill beam sweeping across the upper backdrop
  const beamGeo = new THREE.CapsuleGeometry(0.16, 4.2, 6, 12);
  const beamMat = new THREE.MeshBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0.32,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.rotation.z = Math.PI / 2 - 0.18;
  beam.position.set(0, 4.4, -5.2);
  group.add(beam);

  return {
    update(dt, t) {
      for (const tile of tiles) {
        const u = tile.userData;
        tile.position.y = u.baseY + Math.sin(t * u.speed + u.phase) * 0.38;
        tile.position.x = u.baseX + Math.cos(t * u.speed * 0.7 + u.phase) * 0.25;
        tile.rotation.y = Math.sin(t * 0.8 + u.phase) * 0.45;
        tile.rotation.z = Math.sin(t * 0.5 + u.phase) * 0.12;
      }
      beam.position.x = Math.sin(t * 0.55) * 4.5;
      beam.material.opacity = 0.18 + Math.abs(Math.sin(t * 1.4)) * 0.24;
    },
  };
}
