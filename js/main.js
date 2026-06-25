/* ============================================================
   THE ASCENT — interaction layer
   Lenis (smooth scroll) + GSAP ScrollTrigger
   ============================================================ */
(function () {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  gsap.registerPlugin(ScrollTrigger);

  /* ----------------------------------------------------------
     1. Lenis smooth scroll  <->  GSAP sync
  ---------------------------------------------------------- */
  let lenis;
  if (!reduceMotion && typeof Lenis !== "undefined") {
    lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.6,
    });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);

    // anchor links -> Lenis
    document.querySelectorAll('a[href^="#"]').forEach((a) => {
      a.addEventListener("click", (e) => {
        const id = a.getAttribute("href");
        if (id.length > 1) {
          e.preventDefault();
          lenis.scrollTo(id, { offset: 0, duration: 1.4 });
        } else if (id === "#top") {
          e.preventDefault();
          lenis.scrollTo(0, { duration: 1.4 });
        }
      });
    });
  }

  /* ----------------------------------------------------------
     2. Helpers
  ---------------------------------------------------------- */
  // Split an element's text into masked words for a line-style reveal
  function splitToMaskedWords(el) {
    const words = el.textContent.trim().split(/\s+/);
    el.textContent = "";
    const inner = [];
    words.forEach((w, i) => {
      const mask = document.createElement("span");
      mask.className = "line-mask";
      const span = document.createElement("span");
      span.textContent = w;
      mask.appendChild(span);
      el.appendChild(mask);
      if (i < words.length - 1) el.appendChild(document.createTextNode(" "));
      inner.push(span);
    });
    return inner;
  }

  function makeStars(container, count, opts = {}) {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const s = document.createElement("span");
      s.className = "star";
      const size = Math.random() < 0.85 ? 1 : 2 + Math.random() * 1.5;
      s.style.width = s.style.height = size + "px";
      s.style.left = Math.random() * 100 + "%";
      s.style.top = Math.random() * (opts.maxTop || 100) + "%";
      s.style.opacity = (0.3 + Math.random() * 0.7).toFixed(2);
      frag.appendChild(s);
      // twinkle
      if (!reduceMotion && Math.random() < 0.5) {
        gsap.to(s, {
          opacity: 0.1,
          duration: 0.8 + Math.random() * 2,
          repeat: -1,
          yoyo: true,
          delay: Math.random() * 3,
          ease: "sine.inOut",
        });
      }
    }
    container.appendChild(frag);
  }

  /* ----------------------------------------------------------
     3. Custom cursor
  ---------------------------------------------------------- */
  (function cursor() {
    if (window.matchMedia("(hover: none)").matches) return;
    const dot = document.querySelector(".cursor__dot");
    const ring = document.querySelector(".cursor__ring");
    if (!dot || !ring) return;
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
    window.addEventListener("mousemove", (e) => { mx = e.clientX; my = e.clientY; });
    gsap.ticker.add(() => {
      rx += (mx - rx) * 0.16; ry += (my - ry) * 0.16;
      dot.style.transform = `translate(${mx}px, ${my}px) translate(-50%,-50%)`;
      ring.style.transform = `translate(${rx}px, ${ry}px) translate(-50%,-50%)`;
    });
    document.querySelectorAll('[data-cursor="hover"], a, button').forEach((el) => {
      el.addEventListener("mouseenter", () => document.body.classList.add("cursor-hover"));
      el.addEventListener("mouseleave", () => document.body.classList.remove("cursor-hover"));
    });
    document.querySelectorAll('[data-cursor="hide"]').forEach((el) => {
      el.addEventListener("mouseenter", () => document.body.classList.add("cursor-hide"));
      el.addEventListener("mouseleave", () => document.body.classList.remove("cursor-hide"));
    });
  })();

  /* ----------------------------------------------------------
     4. Build stars
  ---------------------------------------------------------- */
  const heroStars = document.getElementById("heroStars");
  const summitStars = document.getElementById("summitStars");
  if (heroStars) makeStars(heroStars, 70, { maxTop: 45 });
  if (summitStars) makeStars(summitStars, 180);

  /* ----------------------------------------------------------
     5. Preloader -> reveal hero
  ---------------------------------------------------------- */
  function startHero() {
    const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
    tl.from(".hero__kicker span", { yPercent: 120, duration: 0.9 })
      .from(".hero__title .line span, .hero__title .line em",
        { yPercent: 115, duration: 1.1, stagger: 0.12 }, "-=0.5")
      .from(".hero__sub", { y: 24, opacity: 0, duration: 0.9 }, "-=0.6")
      .from(".scrollcue", { opacity: 0, y: 16, duration: 0.8 }, "-=0.5");
  }

  (function preloader() {
    const loader = document.getElementById("loader");
    const bar = document.getElementById("loaderBar");
    const count = document.getElementById("loaderCount");
    if (!loader) { startHero(); return; }
    if (lenis) lenis.stop();
    document.body.style.cursor = "wait";

    const state = { v: 0 };
    gsap.to(state, {
      v: 100,
      duration: 1.8,
      ease: "power2.inOut",
      onUpdate() {
        const val = Math.round(state.v);
        if (count) count.textContent = val;
        if (bar) bar.style.width = val + "%";
      },
      onComplete() {
        gsap.to(loader, {
          yPercent: -100,
          duration: 1.0,
          ease: "power4.inOut",
          onComplete() {
            loader.style.display = "none";
            document.body.style.cursor = "";
            if (lenis) lenis.start();
            startHero();
            ScrollTrigger.refresh();
          },
        });
      },
    });
  })();

  /* ----------------------------------------------------------
     6. Hero parallax (mouse + scroll)
  ---------------------------------------------------------- */
  (function heroParallax() {
    const hero = document.getElementById("hero");
    if (!hero) return;
    const layers = hero.querySelectorAll(".layer[data-depth]");

    // scroll: layers drift up/down, type floats away
    gsap.to(".hero__type", {
      yPercent: -40, opacity: 0, ease: "none",
      scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true },
    });
    layers.forEach((layer) => {
      const depth = parseFloat(layer.dataset.depth) || 0.2;
      gsap.to(layer, {
        yPercent: -depth * 60, ease: "none",
        scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true },
      });
    });

    // mouse parallax
    if (!reduceMotion && !window.matchMedia("(hover: none)").matches) {
      hero.addEventListener("mousemove", (e) => {
        const cx = (e.clientX / innerWidth - 0.5) * 2;
        const cy = (e.clientY / innerHeight - 0.5) * 2;
        layers.forEach((layer) => {
          const depth = parseFloat(layer.dataset.depth) || 0.2;
          gsap.to(layer, { x: -cx * depth * 40, duration: 1.2, ease: "power3.out", overwrite: "auto" });
        });
      });
    }
  })();

  /* ----------------------------------------------------------
     7. Generic reveals
  ---------------------------------------------------------- */
  // line-style reveals
  document.querySelectorAll(".reveal-lines").forEach((el) => {
    const spans = splitToMaskedWords(el);
    gsap.set(spans, { yPercent: 110 });
    ScrollTrigger.create({
      trigger: el,
      start: "top 82%",
      onEnter: () =>
        gsap.to(spans, { yPercent: 0, duration: 1, ease: "power4.out", stagger: 0.05 }),
    });
  });

  // fade-up reveals
  gsap.utils.toArray(".reveal-fade").forEach((el) => {
    gsap.to(el, {
      opacity: 1, y: 0, duration: 1, ease: "power3.out",
      scrollTrigger: { trigger: el, start: "top 86%" },
    });
  });

  // photographic backdrops — slow scroll parallax
  gsap.utils.toArray("[data-parallax-img]").forEach((el) => {
    const section = el.closest("section");
    gsap.fromTo(
      el,
      { yPercent: -9 },
      {
        yPercent: 9,
        ease: "none",
        scrollTrigger: { trigger: section, start: "top bottom", end: "bottom top", scrub: true },
      }
    );
  });

  /* ----------------------------------------------------------
     8. Pinned journey — multi-speed parallax + captions
  ---------------------------------------------------------- */
  (function journey() {
    const section = document.getElementById("journey");
    if (!section) return;
    const tl = gsap.timeline({
      scrollTrigger: { trigger: section, start: "top top", end: "bottom bottom", scrub: 1 },
    });

    section.querySelectorAll(".jlayer").forEach((layer) => {
      const speed = parseFloat(layer.dataset.speed) || 100;
      tl.to(layer, { yPercent: -(speed / 8), ease: "none" }, 0);
    });
    // sun rises
    tl.to("#journeySun", { y: -260, ease: "none" }, 0);
    tl.fromTo(".journey__sky", { filter: "brightness(0.7)" }, { filter: "brightness(1.1)", ease: "none" }, 0);

    // captions cross-fade
    const caps = section.querySelectorAll(".jcap");
    caps.forEach((cap, i) => {
      const seg = 1 / caps.length;
      const at = i * seg;
      tl.fromTo(cap, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: seg * 0.45 }, at + seg * 0.1)
        .to(cap, { opacity: 0, y: -30, duration: seg * 0.35 }, at + seg * 0.6);
    });
  })();

  /* ----------------------------------------------------------
     9. Waypoints — horizontal scroll
  ---------------------------------------------------------- */
  (function waypoints() {
    const track = document.getElementById("track");
    const inner = document.getElementById("trackInner");
    if (!track || !inner) return;
    const getDistance = () => inner.scrollWidth - window.innerWidth + (window.innerWidth * 0.06);
    gsap.to(inner, {
      x: () => -getDistance(),
      ease: "none",
      scrollTrigger: {
        trigger: ".waypoints",
        start: "top top",
        end: () => "+=" + getDistance(),
        pin: true,
        scrub: 1,
        invalidateOnRefresh: true,
        anticipatePin: 1,
      },
    });
    // subtle per-card lift
    gsap.utils.toArray(".wp").forEach((card, i) => {
      gsap.from(card, {
        y: 60, opacity: 0, duration: 0.8, ease: "power2.out",
        scrollTrigger: { trigger: card, containerAnimation: undefined, start: "top 95%" },
      });
    });
  })();

  /* ----------------------------------------------------------
     10. Clouds — drift + word-by-word quote
  ---------------------------------------------------------- */
  (function clouds() {
    const section = document.getElementById("clouds");
    if (!section) return;
    gsap.to(".clayer--back", {
      backgroundPositionX: "-30%", ease: "none",
      scrollTrigger: { trigger: section, start: "top bottom", end: "bottom top", scrub: true },
    });
    gsap.to(".clayer--front", {
      backgroundPositionX: "40%", ease: "none",
      scrollTrigger: { trigger: section, start: "top bottom", end: "bottom top", scrub: true },
    });
    const words = section.querySelectorAll(".reveal-word");
    gsap.to(words, {
      opacity: 1, ease: "none", stagger: 1,
      scrollTrigger: { trigger: section, start: "top top", end: "center top", scrub: true },
    });
  })();

  /* ----------------------------------------------------------
     11. Summit — drifting stars + counters
  ---------------------------------------------------------- */
  (function summit() {
    const summit = document.getElementById("summit");
    if (!summit) return;
    gsap.to("#summitStars", {
      yPercent: -18, ease: "none",
      scrollTrigger: { trigger: summit, start: "top bottom", end: "bottom top", scrub: true },
    });
    const elev = document.getElementById("elevCount");
    if (elev) {
      const obj = { v: 0 };
      ScrollTrigger.create({
        trigger: ".summit__stat",
        start: "top 80%",
        once: true,
        onEnter: () =>
          gsap.to(obj, {
            v: 4810,
            duration: 2.2,
            ease: "power2.out",
            onUpdate: () => (elev.textContent = Math.round(obj.v).toLocaleString()),
          }),
      });
    }
  })();

  /* ----------------------------------------------------------
     12. Nav progress + chapter rail
  ---------------------------------------------------------- */
  (function navAndRail() {
    const navBar = document.getElementById("navProgress");
    if (navBar) {
      gsap.to(navBar, {
        width: "100%", ease: "none",
        scrollTrigger: { start: 0, end: "max", scrub: true },
      });
    }
    const railItems = document.querySelectorAll(".rail li");
    document.querySelectorAll("section[data-chapter]").forEach((sec) => {
      ScrollTrigger.create({
        trigger: sec,
        start: "top center",
        end: "bottom center",
        onToggle: (self) => {
          if (!self.isActive) return;
          const ch = sec.getAttribute("data-chapter");
          railItems.forEach((li) =>
            li.classList.toggle("is-active", li.getAttribute("data-chapter") === ch)
          );
        },
      });
    });
  })();

  /* ----------------------------------------------------------
     13. Footer year + refresh safety
  ---------------------------------------------------------- */
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  window.addEventListener("load", () => ScrollTrigger.refresh());
})();
