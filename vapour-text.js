/**
 * VapourText — Vanilla JS port of VaporizeTextCycle
 * Supports multiple independent canvas instances.
 * Casona Monetta Spa & Eventos
 */

(function () {
  'use strict';

  /* ─── Helpers ─────────────────────────────────────── */

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function easeOutCubic(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); }

  function parseColor(color) {
    const m = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (m) return `rgba(${m[1]},${m[2]},${m[3]},${m[4] ?? 1})`;
    return 'rgba(255,255,255,1)';
  }

  function calcSpread(fontSize) {
    const pts = [{ s: 20, v: .2 }, { s: 50, v: .5 }, { s: 100, v: 1.5 }];
    if (fontSize <= pts[0].s) return pts[0].v;
    if (fontSize >= pts[pts.length - 1].s) return pts[pts.length - 1].v;
    let i = 0;
    while (i < pts.length - 1 && pts[i + 1].s < fontSize) i++;
    const p1 = pts[i], p2 = pts[i + 1];
    return p1.v + (fontSize - p1.s) * (p2.v - p1.v) / (p2.s - p1.s);
  }

  /* ─── VapourText class ────────────────────────────── */

  class VapourText {
    constructor(canvas, opts = {}) {
      this.canvas = canvas;
      this.ctx    = canvas.getContext('2d');

      this.texts     = opts.texts     || ['Casona Monetta'];
      this.fontFamily = opts.fontFamily || 'Cormorant Garamond, Georgia, serif';
      this.fontSize   = opts.fontSize   || 52;
      this.fontWeight = opts.fontWeight || 400;
      this.color      = opts.color      || 'rgb(255,255,255)';
      this.spread     = opts.spread     || 5;
      this.alignment  = opts.alignment  || 'center';
      this.direction  = opts.direction  || 'left-to-right';

      this.vaporizeDuration = (opts.vaporizeDuration ?? 2.2) * 1000;
      this.fadeInDuration   = (opts.fadeInDuration   ?? 1.0) * 1000;
      this.waitDuration     = (opts.waitDuration     ?? 0.8) * 1000;

      const d01 = clamp((opts.density ?? 5), 0, 10) / 10;
      this.transformedDensity = 0.3 + d01 * 0.7;

      this.dpr       = Math.min(window.devicePixelRatio * 1.5 || 1, 3);
      this.particles = [];
      this.textBounds = null;
      this.textIdx    = 0;
      this.state      = 'fadingIn';
      this.stateStart = performance.now();
      this._vProg     = 0;
      this.raf        = null;
      this.alive      = true;
      this._last      = performance.now();

      const baseSpread = calcSpread(this.fontSize);
      this.vSpread     = baseSpread * this.spread;

      this._resize();
      this._buildParticles();

      // IntersectionObserver — only animate when visible
      this._paused = false;
      this._io = new IntersectionObserver(entries => {
        this._paused = !entries[0].isIntersecting;
        if (!this._paused && !this.raf) this._startLoop();
      }, { threshold: 0.1, rootMargin: '60px' });
      this._io.observe(canvas);

      this._ro = new ResizeObserver(() => {
        this._resize();
        this._buildParticles();
        this._resetPos();
      });
      this._ro.observe(canvas.parentElement || canvas);

      this._startLoop();
    }

    _startLoop() {
      if (this.raf) cancelAnimationFrame(this.raf);
      this._last = performance.now();
      this.raf = requestAnimationFrame(t => this._loop(t));
    }

    _resize() {
      const parent = this.canvas.parentElement || document.body;
      const w = parent.clientWidth  || 400;
      const h = parent.clientHeight || 120;
      this.canvas.style.width  = w + 'px';
      this.canvas.style.height = h + 'px';
      this.canvas.width  = Math.floor(w * this.dpr);
      this.canvas.height = Math.floor(h * this.dpr);
      this.W = w; this.H = h;
    }

    _buildParticles() {
      const { canvas, ctx, dpr } = this;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const scaledSize = this.fontSize * dpr;
      ctx.font         = `${this.fontWeight} ${scaledSize}px ${this.fontFamily}`;
      ctx.textBaseline = 'middle';
      ctx.textAlign    = this.alignment;
      ctx.fillStyle    = parseColor(this.color);

      let textX;
      if      (this.alignment === 'center') textX = canvas.width / 2;
      else if (this.alignment === 'left')   textX = 0;
      else                                  textX = canvas.width;

      const textY = canvas.height / 2;
      const text  = this.texts[this.textIdx];

      const metrics = ctx.measureText(text);
      const tw      = metrics.width;
      let textLeft;
      if      (this.alignment === 'center') textLeft = textX - tw / 2;
      else if (this.alignment === 'left')   textLeft = textX;
      else                                  textLeft = textX - tw;

      this.textBounds = { left: textLeft, right: textLeft + tw, width: tw };

      ctx.fillText(text, textX, textY);

      const imgData    = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data       = imgData.data;
      const baseDPR    = 3;
      const sampleRate = Math.max(1, Math.round(dpr / baseDPR));

      this.particles = [];
      for (let y = 0; y < canvas.height; y += sampleRate) {
        for (let x = 0; x < canvas.width; x += sampleRate) {
          const i = (y * canvas.width + x) * 4;
          const a = data[i + 3];
          if (a > 0) {
            const origAlpha = (a / 255) * (sampleRate / dpr);
            this.particles.push({
              x, y, ox: x, oy: y,
              r: data[i], g: data[i+1], b: data[i+2],
              opacity: origAlpha, origAlpha,
              vx: 0, vy: 0, speed: 0, quickFade: false,
            });
          }
        }
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    _resetPos() {
      this.particles.forEach(p => {
        p.x = p.ox; p.y = p.oy;
        p.opacity = p.origAlpha;
        p.vx = 0; p.vy = 0; p.speed = 0; p.quickFade = false;
      });
    }

    _updateParticles(vx, dt) {
      let allGone = true;
      this.particles.forEach(p => {
        const reached = this.direction === 'left-to-right' ? p.ox <= vx : p.ox >= vx;
        if (reached) {
          if (p.speed === 0) {
            const angle = Math.random() * Math.PI * 2;
            p.speed     = (Math.random() * 1 + 0.5) * this.vSpread;
            p.vx        = Math.cos(angle) * p.speed;
            p.vy        = Math.sin(angle) * p.speed;
            p.quickFade = Math.random() > this.transformedDensity;
          }
          if (p.quickFade) {
            p.opacity = Math.max(0, p.opacity - dt);
          } else {
            const dx   = p.ox - p.x, dy = p.oy - p.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const damp = Math.max(0.95, 1 - dist / (100 * this.vSpread));
            const rand = this.vSpread * 3;
            p.vx = (p.vx + (Math.random()-.5)*rand + dx*.002) * damp;
            p.vy = (p.vy + (Math.random()-.5)*rand + dy*.002) * damp;
            const maxV = this.vSpread * 2;
            const cv   = Math.sqrt(p.vx*p.vx + p.vy*p.vy);
            if (cv > maxV) { p.vx *= maxV/cv; p.vy *= maxV/cv; }
            p.x += p.vx * dt * 20;
            p.y += p.vy * dt * 10;
            const fadeRate = 0.25 * (2000 / this.vaporizeDuration);
            p.opacity = Math.max(0, p.opacity - dt * fadeRate);
          }
          if (p.opacity > 0.01) allGone = false;
        } else {
          allGone = false;
        }
      });
      return allGone;
    }

    _render() {
      const { ctx, dpr } = this;
      ctx.save();
      ctx.scale(dpr, dpr);
      this.particles.forEach(p => {
        if (p.opacity <= 0) return;
        ctx.fillStyle = `rgba(${p.r},${p.g},${p.b},${p.opacity})`;
        ctx.fillRect(p.x / dpr, p.y / dpr, 1, 1);
      });
      ctx.restore();
    }

    _loop(now) {
      if (!this.alive) return;
      if (this._paused) { this.raf = requestAnimationFrame(t => this._loop(t)); return; }

      const dt      = Math.min((now - this._last) / 1000, .05);
      this._last    = now;
      const elapsed = now - this.stateStart;

      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

      switch (this.state) {

        case 'fadingIn': {
          const t = clamp(elapsed / this.fadeInDuration, 0, 1);
          const ctx = this.ctx, dpr = this.dpr;
          ctx.save(); ctx.scale(dpr, dpr);
          this.particles.forEach(p => {
            const o = easeOutCubic(t) * p.origAlpha;
            ctx.fillStyle = `rgba(${p.r},${p.g},${p.b},${o})`;
            ctx.fillRect(p.ox / dpr, p.oy / dpr, 1, 1);
          });
          ctx.restore();
          if (elapsed >= this.fadeInDuration) {
            this._resetPos();
            this._setState('waiting');
          }
          break;
        }

        case 'waiting': {
          this._render();
          if (elapsed >= this.waitDuration) {
            this._vProg = 0;
            this._setState('vaporizing');
          }
          break;
        }

        case 'vaporizing': {
          this._vProg = clamp(
            this._vProg + dt * 100 / (this.vaporizeDuration / 1000), 0, 100
          );
          const pct    = this._vProg / 100;
          const bounds = this.textBounds;
          const vx     = this.direction === 'left-to-right'
            ? bounds.left + bounds.width * pct
            : bounds.right - bounds.width * pct;

          const done = this._updateParticles(vx, dt);
          this._render();

          if (pct >= 1 && done) {
            this.textIdx = (this.textIdx + 1) % this.texts.length;
            this._buildParticles();
            this._resetPos();
            this.particles.forEach(p => { p.opacity = 0; });
            this._setState('fadingIn');
          }
          break;
        }
      }

      this.raf = requestAnimationFrame(t => this._loop(t));
    }

    _setState(s) { this.state = s; this.stateStart = performance.now(); }

    destroy() {
      this.alive = false;
      if (this.raf) cancelAnimationFrame(this.raf);
      if (this._ro) this._ro.disconnect();
      if (this._io) this._io.disconnect();
    }
  }

  /* ─── Init function — call for each canvas ──────── */
  window.VapourText = VapourText;

  function init() {
    // ── Footer vapour band ───────────────────────────
    const footerCanvas = document.getElementById('vapourCanvas');
    if (footerCanvas) {
      new VapourText(footerCanvas, {
        texts: [
          'Casona Monetta',
          'Spa & Eventos',
          'Matrimonios',
          'Mostazal · Chile',
          'Momentos Eternos',
        ],
        fontFamily:       'Cormorant Garamond, Georgia, serif',
        fontSize:         window.innerWidth < 600 ? 36 : 58,
        fontWeight:       400,
        color:            'rgb(212,182,120)',
        spread:           4,
        density:          6,
        alignment:        'center',
        direction:        'left-to-right',
        vaporizeDuration: 2.4,
        fadeInDuration:   1.1,
        waitDuration:     0.8,
      });
    }

    // ── Testimonials quote canvas ────────────────────
    const quoteCanvas = document.getElementById('testiQuoteCanvas');
    if (quoteCanvas) {
      new VapourText(quoteCanvas, {
        texts: [
          '"Perfecto en cada detalle"',
          '"Una noche que no olvidaremos"',
          '"El lugar más mágico"',
          '"Superó todas nuestras expectativas"',
          '"El equipo más dedicado"',
          '"La boda de nuestros sueños"',
        ],
        fontFamily:       'Cormorant Garamond, Georgia, serif',
        fontSize:         window.innerWidth < 600 ? 22 : 32,
        fontWeight:       400,
        color:            'rgb(196,169,107)',
        spread:           3,
        density:          7,
        alignment:        'center',
        direction:        'left-to-right',
        vaporizeDuration: 2.0,
        fadeInDuration:   1.2,
        waitDuration:     1.2,
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
