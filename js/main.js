/* ============================================================
   LUMORA — interaction & atmosphere
   Lenis + GSAP ScrollTrigger + canvas magic
   ============================================================ */
(function () {
  "use strict";

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isTouch = window.matchMedia("(hover: none)").matches;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  gsap.registerPlugin(ScrollTrigger);

  const pointer = { x: innerWidth / 2, y: innerHeight / 2 };
  let scrollVel = 0;

  /* ---------------------------------------------------------
     Lenis smooth scroll
  --------------------------------------------------------- */
  let lenis;
  if (!reduce && typeof Lenis !== "undefined") {
    lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.5,
    });
    lenis.on("scroll", (e) => {
      ScrollTrigger.update();
      scrollVel = e.velocity || 0;
    });
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);

    document.querySelectorAll('a[href^="#"]').forEach((a) => {
      a.addEventListener("click", (e) => {
        const id = a.getAttribute("href");
        e.preventDefault();
        if (id === "#top") lenis.scrollTo(0, { duration: 1.5 });
        else lenis.scrollTo(id, { duration: 1.5 });
      });
    });
  }

  /* ---------------------------------------------------------
     Helpers
  --------------------------------------------------------- */
  function splitMasked(el) {
    const words = el.innerHTML.trim().split(/(<br\s*\/?>)/i);
    el.innerHTML = "";
    const spans = [];
    words.forEach((chunk) => {
      if (/<br/i.test(chunk)) { el.appendChild(document.createElement("br")); return; }
      chunk.trim().split(/\s+/).forEach((w) => {
        if (!w) return;
        const mask = document.createElement("span");
        mask.className = "line-mask";
        const inner = document.createElement("span");
        inner.textContent = w;
        mask.appendChild(inner);
        el.appendChild(mask);
        el.appendChild(document.createTextNode(" "));
        spans.push(inner);
      });
    });
    return spans;
  }

  window.addEventListener("mousemove", (e) => { pointer.x = e.clientX; pointer.y = e.clientY; });

  /* ---------------------------------------------------------
     Custom cursor
  --------------------------------------------------------- */
  if (!isTouch) {
    const glow = document.querySelector(".cursor__glow");
    const dot = document.querySelector(".cursor__dot");
    let gx = pointer.x, gy = pointer.y;
    gsap.ticker.add(() => {
      gx += (pointer.x - gx) * 0.12; gy += (pointer.y - gy) * 0.12;
      if (glow) glow.style.transform = `translate(${gx}px, ${gy}px) translate(-50%,-50%)`;
      if (dot) dot.style.transform = `translate(${pointer.x}px, ${pointer.y}px) translate(-50%,-50%)`;
    });
    document.querySelectorAll('[data-cursor="hover"], a, button').forEach((el) => {
      el.addEventListener("mouseenter", () => document.body.classList.add("cursor-hover"));
      el.addEventListener("mouseleave", () => document.body.classList.remove("cursor-hover"));
    });
  }

  /* ---------------------------------------------------------
     Canvas: floating motes (global stardust)
  --------------------------------------------------------- */
  (function motes() {
    const canvas = document.getElementById("motes");
    if (!canvas || reduce) return;
    const ctx = canvas.getContext("2d");
    let w, h, parts = [];
    const COLORS = ["94,242,224", "120,110,255", "255,210,122", "255,110,199"];

    function resize() {
      w = canvas.width = innerWidth * DPR;
      h = canvas.height = innerHeight * DPR;
      canvas.style.width = innerWidth + "px";
      canvas.style.height = innerHeight + "px";
      const count = Math.round((innerWidth * innerHeight) / 26000);
      parts = [];
      for (let i = 0; i < count; i++) {
        parts.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: (Math.random() * 1.6 + 0.5) * DPR,
          a: Math.random() * 0.6 + 0.2,
          tw: Math.random() * Math.PI * 2,
          sp: Math.random() * 0.5 + 0.2,
          vx: (Math.random() - 0.5) * 0.2 * DPR,
          c: COLORS[(Math.random() * COLORS.length) | 0],
        });
      }
    }
    resize();
    window.addEventListener("resize", resize);

    function frame() {
      ctx.clearRect(0, 0, w, h);
      const push = scrollVel * 0.9 * DPR;
      for (const p of parts) {
        p.tw += 0.02;
        p.y -= (p.sp * DPR) + push;
        p.x += p.vx + Math.sin(p.tw) * 0.15 * DPR;
        // gentle attraction to pointer
        const dx = pointer.x * DPR - p.x, dy = pointer.y * DPR - p.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < (160 * DPR) ** 2) { p.x += dx * 0.0015; p.y += dy * 0.0015; }
        if (p.y < -10) { p.y = h + 10; p.x = Math.random() * w; }
        if (p.y > h + 10) { p.y = -10; }
        if (p.x < -10) p.x = w + 10; if (p.x > w + 10) p.x = -10;
        const alpha = p.a * (0.6 + 0.4 * Math.sin(p.tw));
        ctx.beginPath();
        ctx.fillStyle = `rgba(${p.c},${alpha})`;
        ctx.shadowBlur = 8 * DPR;
        ctx.shadowColor = `rgba(${p.c},${alpha})`;
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      scrollVel *= 0.9;
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  })();

  /* ---------------------------------------------------------
     Canvas: aurora ribbons
  --------------------------------------------------------- */
  (function aurora() {
    const canvas = document.getElementById("auroraCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let w, h, active = false, intensity = 0, t = 0;
    function resize() {
      w = canvas.width = canvas.offsetWidth * DPR;
      h = canvas.height = canvas.offsetHeight * DPR;
    }
    resize();
    window.addEventListener("resize", resize);

    const bands = [
      { col: [94, 242, 224], amp: 0.10, yo: 0.34, sp: 0.6, wv: 1.4 },
      { col: [80, 200, 255], amp: 0.13, yo: 0.42, sp: 0.8, wv: 1.0 },
      { col: [150, 110, 255], amp: 0.11, yo: 0.50, sp: 1.0, wv: 1.7 },
      { col: [255, 110, 199], amp: 0.08, yo: 0.58, sp: 1.3, wv: 2.1 },
    ];

    // stars behind aurora
    const stars = [];
    function seedStars() {
      stars.length = 0;
      const n = Math.round((canvas.offsetWidth * canvas.offsetHeight) / 9000);
      for (let i = 0; i < n; i++) stars.push({ x: Math.random() * w, y: Math.random() * h * 0.8, r: Math.random() * 1.3 * DPR, a: Math.random() });
    }
    seedStars();
    window.addEventListener("resize", seedStars);

    function draw() {
      if (!active && intensity < 0.01) { requestAnimationFrame(draw); return; }
      t += 0.006;
      ctx.clearRect(0, 0, w, h);
      // stars
      for (const s of stars) {
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + s.a * 10));
        ctx.fillStyle = `rgba(255,255,255,${0.5 * tw * intensity})`;
        ctx.fillRect(s.x, s.y, s.r, s.r);
      }
      // aurora bands
      ctx.globalCompositeOperation = "screen";
      bands.forEach((b, bi) => {
        const grad = ctx.createLinearGradient(0, h * (b.yo - 0.15), 0, h * (b.yo + 0.35));
        grad.addColorStop(0, `rgba(${b.col.join(",")},0)`);
        grad.addColorStop(0.5, `rgba(${b.col.join(",")},${0.5 * intensity})`);
        grad.addColorStop(1, `rgba(${b.col.join(",")},0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, h);
        const steps = 26;
        for (let i = 0; i <= steps; i++) {
          const x = (i / steps) * w;
          const phase = (i / steps) * Math.PI * 2 * b.wv;
          const y = h * b.yo
            + Math.sin(phase + t * b.sp + bi) * h * b.amp
            + Math.sin(phase * 0.5 - t * b.sp * 1.3) * h * b.amp * 0.5;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      });
      ctx.globalCompositeOperation = "source-over";
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);

    ScrollTrigger.create({
      trigger: "#aurora",
      start: "top bottom",
      end: "bottom top",
      onToggle: (self) => (active = self.isActive),
      onUpdate: (self) => {
        // ramp up then hold
        const p = self.progress;
        intensity = reduce ? 1 : Math.min(1, Math.sin(p * Math.PI) * 1.6);
      },
    });
  })();

  /* ---------------------------------------------------------
     Canvas: cosmos starfield
  --------------------------------------------------------- */
  (function starfield() {
    const canvas = document.getElementById("starCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let w, h, stars = [], active = false, t = 0;
    function resize() {
      w = canvas.width = canvas.offsetWidth * DPR;
      h = canvas.height = canvas.offsetHeight * DPR;
      const n = Math.round((canvas.offsetWidth * canvas.offsetHeight) / 4500);
      stars = [];
      for (let i = 0; i < n; i++) {
        stars.push({
          x: Math.random() * w, y: Math.random() * h,
          r: Math.random() < 0.9 ? Math.random() * 1.2 * DPR : (1.4 + Math.random() * 1.4) * DPR,
          a: Math.random(), sp: Math.random() * 1.5 + 0.4,
        });
      }
    }
    resize();
    window.addEventListener("resize", resize);
    function draw() {
      if (!active) { requestAnimationFrame(draw); return; }
      t += 0.01;
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * s.sp + s.a * 12));
        ctx.beginPath();
        ctx.fillStyle = `rgba(255,255,255,${tw})`;
        ctx.shadowBlur = 6 * DPR; ctx.shadowColor = "rgba(180,220,255,.8)";
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.shadowBlur = 0;
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
    ScrollTrigger.create({
      trigger: "#cosmos", start: "top bottom", end: "bottom top",
      onToggle: (self) => (active = self.isActive),
    });
  })();

  /* ---------------------------------------------------------
     Preloader -> hero reveal
  --------------------------------------------------------- */
  function revealHero() {
    const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
    tl.from(".hero__kicker span", { yPercent: 130, duration: 0.9 })
      .from(".hero__title", { yPercent: 16, opacity: 0, scale: 1.04, duration: 1.3 }, "-=0.5")
      .from(".hero__sub", { y: 22, opacity: 0, duration: 0.9 }, "-=0.8")
      .from(".scrollcue", { opacity: 0, y: 14, duration: 0.7 }, "-=0.5");
    // wisp drifts gently
    if (!reduce) {
      gsap.to("#heroWisp", { x: "+=26", y: "-=18", duration: 4, ease: "sine.inOut", yoyo: true, repeat: -1 });
    }
  }

  (function preloader() {
    const loader = document.getElementById("loader");
    const count = document.getElementById("loaderCount");
    if (!loader) { revealHero(); return; }
    if (lenis) lenis.stop();
    const s = { v: 0 };
    gsap.to(s, {
      v: 100, duration: 1.9, ease: "power2.inOut",
      onUpdate: () => { if (count) count.textContent = Math.round(s.v); },
      onComplete: () => {
        gsap.to(loader, {
          opacity: 0, duration: 0.8, ease: "power2.inOut",
          onComplete: () => {
            loader.style.display = "none";
            if (lenis) lenis.start();
            revealHero();
            ScrollTrigger.refresh();
          },
        });
        gsap.to(".loader__orb span", { scale: 6, opacity: 0, duration: 0.8, ease: "power2.in" });
        gsap.to(".loader__word", { letterSpacing: "0.8em", opacity: 0, duration: 0.7 });
      },
    });
  })();

  /* ---------------------------------------------------------
     Reveals
  --------------------------------------------------------- */
  document.querySelectorAll(".reveal-lines").forEach((el) => {
    const spans = splitMasked(el);
    ScrollTrigger.create({
      trigger: el, start: "top 84%",
      onEnter: () => gsap.to(spans, { yPercent: 0, duration: 1.1, ease: "power4.out", stagger: 0.045 }),
    });
  });
  gsap.utils.toArray(".reveal-fade").forEach((el) => {
    gsap.to(el, { opacity: 1, y: 0, duration: 1, ease: "power3.out",
      scrollTrigger: { trigger: el, start: "top 88%" } });
  });

  /* ---------------------------------------------------------
     Photographic parallax
  --------------------------------------------------------- */
  gsap.utils.toArray("[data-parallax-img]").forEach((el) => {
    const section = el.closest("section");
    gsap.fromTo(el, { yPercent: -8 }, {
      yPercent: 8, ease: "none",
      scrollTrigger: { trigger: section, start: "top bottom", end: "bottom top", scrub: true },
    });
  });

  /* ---------------------------------------------------------
     Hero scroll behaviour
  --------------------------------------------------------- */
  (function heroScroll() {
    const hero = document.getElementById("hero");
    if (!hero) return;
    gsap.to(".hero__type", { yPercent: -36, opacity: 0, ease: "none",
      scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } });
    gsap.to(".hero__wisp", { y: -120, scale: 0.4, opacity: 0, ease: "none",
      scrollTrigger: { trigger: hero, start: "top top", end: "60% top", scrub: true } });
    if (!isTouch && !reduce) {
      hero.addEventListener("mousemove", (e) => {
        const cx = (e.clientX / innerWidth - 0.5) * 2;
        const cy = (e.clientY / innerHeight - 0.5) * 2;
        gsap.to(".hero__bg", { x: -cx * 24, y: -cy * 16, duration: 1.2, ease: "power3.out", overwrite: "auto" });
        gsap.to(".hero__wisp", { x: cx * 30, duration: 1.4, ease: "power3.out", overwrite: "auto" });
      });
    }
  })();

  /* ---------------------------------------------------------
     Pinned wood — parallax + captions
  --------------------------------------------------------- */
  (function wood() {
    const section = document.getElementById("wood");
    if (!section) return;
    const tl = gsap.timeline({ scrollTrigger: { trigger: section, start: "top top", end: "bottom bottom", scrub: 1 } });
    tl.fromTo(".wlayer--bg", { scale: 1.25, yPercent: -6 }, { scale: 1.05, yPercent: 6, ease: "none" }, 0);
    const caps = section.querySelectorAll(".wcap");
    caps.forEach((cap, i) => {
      const seg = 1 / caps.length, at = i * seg;
      tl.fromTo(cap, { opacity: 0, y: 26, filter: "blur(6px)" },
        { opacity: 1, y: 0, filter: "blur(0px)", duration: seg * 0.45 }, at + seg * 0.1)
        .to(cap, { opacity: 0, y: -26, filter: "blur(6px)", duration: seg * 0.35 }, at + seg * 0.62);
    });
  })();

  /* ---------------------------------------------------------
     Mirror lake — quote reveal
  --------------------------------------------------------- */
  (function lake() {
    const section = document.getElementById("lake");
    if (!section) return;
    const words = section.querySelectorAll(".reveal-word");
    gsap.to(words, { opacity: 1, ease: "none", stagger: 1,
      scrollTrigger: { trigger: section, start: "top top", end: "70% top", scrub: true } });
  })();

  /* ---------------------------------------------------------
     Realms — horizontal scroll
  --------------------------------------------------------- */
  (function realms() {
    const inner = document.getElementById("trackInner");
    if (!inner) return;
    const dist = () => inner.scrollWidth - innerWidth + innerWidth * 0.08;
    gsap.to(inner, {
      x: () => -dist(), ease: "none",
      scrollTrigger: {
        trigger: ".track", start: "top top", end: () => "+=" + dist(),
        pin: ".track", scrub: 1, invalidateOnRefresh: true, anticipatePin: 1,
      },
    });
  })();

  /* ---------------------------------------------------------
     Nav progress + rail
  --------------------------------------------------------- */
  (function navRail() {
    const bar = document.getElementById("progressBar");
    if (bar) gsap.to(bar, { width: "100%", ease: "none", scrollTrigger: { start: 0, end: "max", scrub: true } });
    const items = document.querySelectorAll(".rail li");
    document.querySelectorAll("section[data-chapter]").forEach((sec) => {
      ScrollTrigger.create({
        trigger: sec, start: "top center", end: "bottom center",
        onToggle: (self) => {
          if (!self.isActive) return;
          const ch = sec.getAttribute("data-chapter");
          items.forEach((li) => li.classList.toggle("is-active", li.getAttribute("data-chapter") === ch));
        },
      });
    });
  })();

  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();
  window.addEventListener("load", () => ScrollTrigger.refresh());
})();
