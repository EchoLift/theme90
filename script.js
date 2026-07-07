/* ═══════════════════════════════════════════════════════
   THE THEME 90° — SCRIPT ENGINE
   Data-driven rendering, interactions & animations
   ═══════════════════════════════════════════════════════ */

// ── STATE ──
let products = [];
let categoryCodes = {};

// ── FETCH DATA ──
async function loadProductData() {
  try {
    const response = await fetch("./data.json");
    const data = await response.json();
    products = data.products;
    categoryCodes = data.categoryCodes;
    renderDesktopGrid();
    renderMobileReel();
    initMobileReelObserver();
    initTapInteractions();
    initScrollAnimations();
  } catch (error) {
    console.error("Failed to load product data:", error);
  }
}

// ── CARD GENERATOR HELPER ──
function createCardNode(product, index, isDesktop) {
  const card = document.createElement("div");

  const spanColClass = isDesktop && product.colSpan === 2 ? "span-col-2" : "";
  const spanRowClass = isDesktop && product.rowSpan === 2 ? "span-row-2" : "";
  const sizingClass = isDesktop ? "bento-card" : "mobile-card";

  card.className = [
    sizingClass,
    "shadow-90",
    "relative",
    "overflow-hidden",
    "border",
    "border-white/[0.08]",
    "group",
    spanColClass,
    spanRowClass
  ].filter(Boolean).join(" ");

  // Large cards get taller min-height only on desktop
  let cardHeight;
  if (isDesktop) {
    const isLarge = product.colSpan === 2 || product.rowSpan === 2;
    cardHeight = isLarge
      ? "min-h-[480px] md:min-h-[540px]"
      : "min-h-[320px] md:min-h-[380px]";
  } else {
    cardHeight = "h-full";
  }

  const codePrefix = categoryCodes[product.category] || "XX";
  const codeIndex = String(index + 1).padStart(3, "0");

  card.innerHTML = `
    <div class="relative ${cardHeight} flex flex-col h-full w-full">
      <!-- Image -->
      <div class="absolute inset-0 overflow-hidden">
        <img
          src="${product.image}"
          alt="${product.name} — ${product.category}"
          class="card-img w-full h-full object-cover grayscale brightness-[0.35] contrast-[1.15]"
          loading="lazy"
        />
      </div>

      <!-- Top: Category tag -->
      <div class="relative z-10 p-5 flex items-start justify-between">
        <div class="flex items-center gap-2">
          <span class="font-mono text-[10px] tracking-[0.2em] uppercase text-white/60">${codePrefix}-${codeIndex}</span>
        </div>
        <span class="font-mono text-[10px] tracking-[0.15em] uppercase text-white/50 border border-white/10 px-2 py-1">${product.category}</span>
      </div>

      <!-- Bottom: Product info -->
      <div class="relative z-10 mt-auto p-5 md:p-6">
        <h3 class="text-lg md:text-xl font-bold tracking-[-0.01em] uppercase text-white mb-1">${product.name}</h3>
        <div class="h-px bg-white/10 w-12 my-3"></div>

        <!-- Technical USP (hidden, revealed on hover/focus) -->
        <div class="card-overlay">
          <p class="text-xs md:text-sm leading-relaxed text-white/90 font-light max-w-md">${product.usp}</p>
          <div class="mt-4 flex items-center gap-2">
            <span class="w-4 h-px bg-white/30"></span>
            <span class="font-mono text-[9px] tracking-[0.2em] uppercase text-white/60">Spec Sheet Available</span>
          </div>
        </div>
      </div>

      <!-- Corner marks -->
      <div class="absolute top-3 left-3 w-4 h-4 border-t border-l border-white/10 pointer-events-none"></div>
      <div class="absolute bottom-3 right-3 w-4 h-4 border-b border-r border-white/10 pointer-events-none"></div>
    </div>
  `;

  return card;
}

// ── RENDER DESKTOP BENTO GRID ──
function renderDesktopGrid() {
  const container = document.getElementById("bento-desktop");
  if (!container) return;
  container.innerHTML = "";

  products.forEach((product, index) => {
    const card = createCardNode(product, index, true);
    container.appendChild(card);
  });
}

// ── RENDER MOBILE DUAL-TRACK REEL ──
function renderMobileReel() {
  const trackA = document.getElementById("track-a");
  const trackB = document.getElementById("track-b");
  if (!trackA || !trackB) return;

  trackA.innerHTML = "";
  trackB.innerHTML = "";

  // Split products: 0-4 for Track A, 5-9 for Track B
  const groupA = products.slice(0, 5);
  const groupB = products.slice(5, 10);

  // Duplicate items in each track to enable seamless infinite scroll loop
  // (Rendering them twice creates the visual illusion of endless scrolling)
  const renderTrack = (trackContainer, items, offsetIndex) => {
    // We append the list twice
    [...items, ...items].forEach((product, idx) => {
      // For original index calculations
      const realIndex = offsetIndex + (idx % items.length);
      const card = createCardNode(product, realIndex, false);
      trackContainer.appendChild(card);
    });
  };

  renderTrack(trackA, groupA, 0);
  renderTrack(trackB, groupB, 5);
}

// ── MOBILE CENTER FOCUS OBSERVER ──
function initMobileReelObserver() {
  const isTouchDevice = () => window.matchMedia("(hover: none) and (pointer: coarse)").matches;
  if (!isTouchDevice()) return;

  const mobileCards = document.querySelectorAll(".mobile-card");
  
  // Create an Intersection Observer that triggers when the center of the card
  // crosses the absolute center of the viewport horizontally.
  const observerOptions = {
    root: null,
    // Narrow horizontal window in the center of the screen
    rootMargin: "0px -45% 0px -45%", 
    threshold: 0
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("center-focus");
      } else {
        entry.target.classList.remove("center-focus");
      }
    });
  }, observerOptions);

  mobileCards.forEach((card) => observer.observe(card));
}


// ── MOBILE TAP HANDLER ──
function initTapInteractions() {
  const cards = document.querySelectorAll(".bento-card");
  let activeCard = null;

  const isTouchDevice = () =>
    window.matchMedia("(hover: none) and (pointer: coarse)").matches;

  cards.forEach((card) => {
    card.addEventListener("click", (e) => {
      if (!isTouchDevice()) return;

      e.preventDefault();

      if (activeCard === card) {
        // Second tap — deactivate
        card.classList.remove("active-tap");
        activeCard = null;
      } else {
        // Deactivate previous
        if (activeCard) {
          activeCard.classList.remove("active-tap");
        }
        // Activate new
        card.classList.add("active-tap");
        activeCard = card;
      }
    });
  });

  // Tap outside to close
  document.addEventListener("click", (e) => {
    if (activeCard && !activeCard.contains(e.target)) {
      activeCard.classList.remove("active-tap");
      activeCard = null;
    }
  });
}


// ── FORM HANDLER ──
function handleFormSubmit(event) {
  event.preventDefault();

  const form = document.getElementById("sample-form");
  const success = document.getElementById("form-success");
  const btn = document.getElementById("submit-btn");

  // Animate button
  btn.textContent = "Processing...";
  btn.disabled = true;
  btn.style.opacity = "0.5";

  setTimeout(() => {
    form.style.display = "none";
    success.classList.remove("hidden");
    success.style.animation =
      "slideUp 0.5s cubic-bezier(0.22, 1, 0.36, 1) forwards";
  }, 800);
}


// ── INTERSECTION OBSERVER (Fade-in on scroll) ──
function initScrollAnimations() {
  const observerOptions = {
    root: null,
    rootMargin: "0px 0px -60px 0px",
    threshold: 0.1,
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.style.opacity = "1";
        entry.target.style.transform = "translateY(0)";
        observer.unobserve(entry.target);
      }
    });
  }, observerOptions);

  document.querySelectorAll(".bento-card").forEach((card, i) => {
    card.style.opacity = "0";
    card.style.transform = "translateY(20px)";
    card.style.transition = `opacity 0.6s cubic-bezier(0.22, 1, 0.36, 1) ${i * 0.07}s, transform 0.6s cubic-bezier(0.22, 1, 0.36, 1) ${i * 0.07}s`;
    observer.observe(card);
  });
}


// ── NAV SCROLL EFFECT ──
function initNavScroll() {
  const nav = document.getElementById("nav-main");
  if (!nav) return;

  window.addEventListener(
    "scroll",
    () => {
      const currentScroll = window.scrollY;
      nav.style.borderBottomColor =
        currentScroll > 100
          ? "rgba(255, 255, 255, 0.12)"
          : "rgba(255, 255, 255, 0.08)";
    },
    { passive: true }
  );
}


// ── MOBILE MENU HANDLER ──
function initMobileMenu() {
  const btn = document.getElementById("mobile-menu-btn");
  const menu = document.getElementById("mobile-menu");
  const links = document.querySelectorAll(".mobile-nav-link");

  if (!btn || !menu) return;

  function toggleMenu() {
    btn.classList.toggle("open");
    if (menu.classList.contains("open")) {
      menu.style.animation = "fadeOut 0.3s ease forwards";
      setTimeout(() => {
        menu.classList.remove("open");
        menu.style.display = "none";
        menu.style.animation = "";
      }, 300);
    } else {
      menu.style.display = "flex";
      menu.classList.add("open");
    }
  }

  btn.addEventListener("click", toggleMenu);

  links.forEach((link) => {
    link.addEventListener("click", toggleMenu);
  });
}

// ── INITIALIZE ──
document.addEventListener("DOMContentLoaded", () => {
  loadProductData();
  initNavScroll();
  initMobileMenu();

  if (typeof DotGrid !== 'undefined') {
    new DotGrid('dot-grid-canvas', 'dot-grid-container', {
      dotSize: 5,
      gap: 15,
      baseColor: '#2F293A',
      activeColor: '#5227FF',
      proximity: 120,
      shockRadius: 250,
      shockStrength: 5,
      resistance: 750,
      returnDuration: 1.5
    });
  }
});
