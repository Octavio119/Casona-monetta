/**
 * DottedSurface — Vanilla JS port of the React Three.js component
 * Animated wave of gold particles as background for the stats section.
 * Casona Monetta Spa & Eventos
 */

(function () {
  'use strict';

  function initDottedSurface() {
    if (typeof THREE === 'undefined') {
      console.warn('DottedSurface: Three.js no está cargado.');
      return;
    }

    const section = document.querySelector('.stats');
    if (!section) return;

    // ── Grid config ──────────────────────────────────
    const SEPARATION = 95;
    const AMOUNTX    = 55;   // columnas (ancho)
    const AMOUNTY    = 22;   // filas    (profundidad)

    // ── Scene ────────────────────────────────────────
    const scene = new THREE.Scene();

    const W = section.offsetWidth  || window.innerWidth;
    const H = section.offsetHeight || 220;

    const camera = new THREE.PerspectiveCamera(55, W / H, 1, 10000);
    camera.position.set(0, 280, 650);
    camera.lookAt(0, 0, -200);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(W, H);
    renderer.setClearColor(0x000000, 0);

    // ── Mount canvas absolutely behind content ────────
    const canvas = renderer.domElement;
    Object.assign(canvas.style, {
      position:      'absolute',
      inset:         '0',
      width:         '100%',
      height:        '100%',
      pointerEvents: 'none',
      zIndex:        '0',
      display:       'block',
    });

    // Ensure section is a stacking context
    section.style.position = 'relative';
    section.style.overflow  = 'hidden';
    section.insertBefore(canvas, section.firstChild);

    // Lift content row above canvas
    const row = section.querySelector('.stats__row');
    if (row) { row.style.position = 'relative'; row.style.zIndex = '1'; }

    // ── Particle geometry ─────────────────────────────
    // Brand gold: rgb(196, 169, 107) → 0‒1
    const CR = 196 / 255, CG = 169 / 255, CB = 107 / 255;

    const positions = new Float32Array(AMOUNTX * AMOUNTY * 3);
    const colors    = new Float32Array(AMOUNTX * AMOUNTY * 3);

    let i = 0;
    for (let ix = 0; ix < AMOUNTX; ix++) {
      for (let iy = 0; iy < AMOUNTY; iy++) {
        positions[i * 3]     = ix * SEPARATION - (AMOUNTX * SEPARATION) / 2;
        positions[i * 3 + 1] = 0;
        positions[i * 3 + 2] = iy * SEPARATION - (AMOUNTY * SEPARATION) / 2;
        colors[i * 3]     = CR;
        colors[i * 3 + 1] = CG;
        colors[i * 3 + 2] = CB;
        i++;
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color',    new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size:         6,
      vertexColors: true,
      transparent:  true,
      opacity:      0.42,
      sizeAttenuation: true,
    });

    const points = new THREE.Points(geometry, material);
    scene.add(points);

    // ── Animation ─────────────────────────────────────
    let count  = 0;
    let rafId  = null;
    let active = false;

    function animate() {
      if (!active) return;
      rafId = requestAnimationFrame(animate);

      const pos = geometry.attributes.position.array;
      let j = 0;
      for (let ix = 0; ix < AMOUNTX; ix++) {
        for (let iy = 0; iy < AMOUNTY; iy++) {
          pos[j * 3 + 1] =
            Math.sin((ix + count) * 0.28) * 45 +
            Math.sin((iy + count) * 0.45) * 45;
          j++;
        }
      }

      geometry.attributes.position.needsUpdate = true;
      renderer.render(scene, camera);
      count += 0.07;
    }

    function start() {
      if (active) return;
      active = true;
      animate();
    }

    function stop() {
      active = false;
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    }

    // ── IntersectionObserver — animate only when visible ──
    const io = new IntersectionObserver(entries => {
      entries[0].isIntersecting ? start() : stop();
    }, { threshold: 0.05 });
    io.observe(section);

    // ── ResizeObserver ─────────────────────────────────
    const ro = new ResizeObserver(() => {
      const w = section.offsetWidth;
      const h = section.offsetHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(section);

    // Kick off if already visible
    const rect = section.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) start();
  }

  // ── Wait for Three.js to load ─────────────────────────
  function waitForThree(cb, tries = 0) {
    if (typeof THREE !== 'undefined') { cb(); return; }
    if (tries > 30) { console.warn('DottedSurface: Three.js no cargó a tiempo.'); return; }
    setTimeout(() => waitForThree(cb, tries + 1), 100);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => waitForThree(initDottedSurface));
  } else {
    waitForThree(initDottedSurface);
  }

})();
