// dotgrid.js
// Vanilla JS port of the DotGrid React component

const throttle = (func, limit) => {
  let lastCall = 0;
  return function (...args) {
    const now = performance.now();
    if (now - lastCall >= limit) {
      lastCall = now;
      func.apply(this, args);
    }
  };
};

function hexToRgb(hex) {
  const m = hex.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
  if (!m) return { r: 0, g: 0, b: 0 };
  return {
    r: parseInt(m[1], 16),
    g: parseInt(m[2], 16),
    b: parseInt(m[3], 16)
  };
}

class DotGrid {
  constructor(canvasId, wrapperId, options = {}) {
    this.canvas = document.getElementById(canvasId);
    this.wrapper = document.getElementById(wrapperId);
    if (!this.canvas || !this.wrapper) return;

    this.options = {
      dotSize: 16,
      gap: 32,
      baseColor: '#5227FF',
      activeColor: '#5227FF',
      proximity: 150,
      speedTrigger: 100,
      shockRadius: 250,
      shockStrength: 5,
      maxSpeed: 5000,
      resistance: 750,
      returnDuration: 1.5,
      ...options
    };

    this.baseRgb = hexToRgb(this.options.baseColor);
    this.activeRgb = hexToRgb(this.options.activeColor);

    this.circlePath = new Path2D();
    this.circlePath.arc(0, 0, this.options.dotSize / 2, 0, Math.PI * 2);

    this.dots = [];
    this.pointer = {
      x: 0, y: 0, vx: 0, vy: 0, speed: 0, lastTime: 0, lastX: 0, lastY: 0
    };

    this.rafId = null;

    this.buildGrid = this.buildGrid.bind(this);
    this.draw = this.draw.bind(this);
    this.onMove = this.onMove.bind(this);
    this.onClick = this.onClick.bind(this);

    // Ensure GSAP plugins are registered if available
    if (window.gsap && window.InertiaPlugin) {
      gsap.registerPlugin(InertiaPlugin);
    }

    this.init();
  }

  init() {
    this.buildGrid();
    
    if ('ResizeObserver' in window) {
      this.ro = new ResizeObserver(this.buildGrid);
      this.ro.observe(this.wrapper);
    } else {
      window.addEventListener('resize', this.buildGrid);
    }

    this.draw();

    this.throttledMove = throttle(this.onMove, 50);
    // Bind to wrapper or window? The react component bound to window.
    window.addEventListener('mousemove', this.throttledMove, { passive: true });
    window.addEventListener('click', this.onClick);
  }

  buildGrid() {
    const { width, height } = this.wrapper.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    this.canvas.width = width * dpr;
    this.canvas.height = height * dpr;
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    
    const ctx = this.canvas.getContext('2d');
    if (ctx) ctx.scale(dpr, dpr);

    const { dotSize, gap } = this.options;
    const cols = Math.floor((width + gap) / (dotSize + gap));
    const rows = Math.floor((height + gap) / (dotSize + gap));
    const cell = dotSize + gap;

    const gridW = cell * cols - gap;
    const gridH = cell * rows - gap;

    const extraX = width - gridW;
    const extraY = height - gridH;

    const startX = extraX / 2 + dotSize / 2;
    const startY = extraY / 2 + dotSize / 2;

    this.dots = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const cx = startX + x * cell;
        const cy = startY + y * cell;
        this.dots.push({ cx, cy, xOffset: 0, yOffset: 0, _inertiaApplied: false });
      }
    }
  }

  draw() {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    const { x: px, y: py } = this.pointer;
    const proxSq = this.options.proximity * this.options.proximity;

    for (const dot of this.dots) {
      const ox = dot.cx + dot.xOffset;
      const oy = dot.cy + dot.yOffset;
      const dx = dot.cx - px;
      const dy = dot.cy - py;
      const dsq = dx * dx + dy * dy;

      let style = this.options.baseColor;
      if (dsq <= proxSq) {
        const dist = Math.sqrt(dsq);
        const t = 1 - dist / this.options.proximity;
        const r = Math.round(this.baseRgb.r + (this.activeRgb.r - this.baseRgb.r) * t);
        const g = Math.round(this.baseRgb.g + (this.activeRgb.g - this.baseRgb.g) * t);
        const b = Math.round(this.baseRgb.b + (this.activeRgb.b - this.baseRgb.b) * t);
        style = `rgb(${r},${g},${b})`;
      }

      ctx.save();
      ctx.translate(ox, oy);
      ctx.fillStyle = style;
      ctx.fill(this.circlePath);
      ctx.restore();
    }

    this.rafId = requestAnimationFrame(this.draw);
  }

  onMove(e) {
    if (!window.gsap) return;
    const now = performance.now();
    const pr = this.pointer;
    const dt = pr.lastTime ? now - pr.lastTime : 16;
    const dx = e.clientX - pr.lastX;
    const dy = e.clientY - pr.lastY;
    
    let vx = (dx / dt) * 1000;
    let vy = (dy / dt) * 1000;
    let speed = Math.hypot(vx, vy);
    
    if (speed > this.options.maxSpeed) {
      const scale = this.options.maxSpeed / speed;
      vx *= scale;
      vy *= scale;
      speed = this.options.maxSpeed;
    }
    
    pr.lastTime = now;
    pr.lastX = e.clientX;
    pr.lastY = e.clientY;
    pr.vx = vx;
    pr.vy = vy;
    pr.speed = speed;

    const rect = this.canvas.getBoundingClientRect();
    pr.x = e.clientX - rect.left;
    pr.y = e.clientY - rect.top;

    for (const dot of this.dots) {
      const dist = Math.hypot(dot.cx - pr.x, dot.cy - pr.y);
      if (speed > this.options.speedTrigger && dist < this.options.proximity && !dot._inertiaApplied) {
        dot._inertiaApplied = true;
        gsap.killTweensOf(dot);
        const pushX = dot.cx - pr.x + vx * 0.005;
        const pushY = dot.cy - pr.y + vy * 0.005;
        
        gsap.to(dot, {
          inertia: { xOffset: pushX, yOffset: pushY, resistance: this.options.resistance },
          onComplete: () => {
            gsap.to(dot, {
              xOffset: 0,
              yOffset: 0,
              duration: this.options.returnDuration,
              ease: 'elastic.out(1,0.75)'
            });
            dot._inertiaApplied = false;
          }
        });
      }
    }
  }

  onClick(e) {
    if (!window.gsap) return;
    const rect = this.canvas.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    
    for (const dot of this.dots) {
      const dist = Math.hypot(dot.cx - cx, dot.cy - cy);
      if (dist < this.options.shockRadius && !dot._inertiaApplied) {
        dot._inertiaApplied = true;
        gsap.killTweensOf(dot);
        const falloff = Math.max(0, 1 - dist / this.options.shockRadius);
        const pushX = (dot.cx - cx) * this.options.shockStrength * falloff;
        const pushY = (dot.cy - cy) * this.options.shockStrength * falloff;
        
        gsap.to(dot, {
          inertia: { xOffset: pushX, yOffset: pushY, resistance: this.options.resistance },
          onComplete: () => {
            gsap.to(dot, {
              xOffset: 0,
              yOffset: 0,
              duration: this.options.returnDuration,
              ease: 'elastic.out(1,0.75)'
            });
            dot._inertiaApplied = false;
          }
        });
      }
    }
  }
}

window.DotGrid = DotGrid;
