/**
 * Hrishikesh B — Portfolio Interactions
 * Shared requestAnimationFrame loop with delta-time exponential smoothing
 * and GPU-composited transforms/opacity.
 */

(() => {
  "use strict";

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isTouchPointer = window.matchMedia("(hover: none)").matches;

  /* -------------------------------------------------------
   * 1. DELTA-TIME-INDEPENDENT EXPONENTIAL SMOOTHING
   * ------------------------------------------------------- */
  const damp = (current, target, lambda, dt) =>
    current + (target - current) * (1 - Math.exp(-lambda * dt));

  /* -------------------------------------------------------
   * 2. SHARED POINTER STATE (PASSIVE LISTENERS)
   * ------------------------------------------------------- */
  const pointer = {
    x: window.innerWidth * 0.5,
    y: window.innerHeight * 0.35,
    nx: 0, // normalized [-1, 1]
    ny: 0,
    active: false,
  };

  if (!prefersReducedMotion && !isTouchPointer) {
    window.addEventListener(
      "pointermove",
      (e) => {
        pointer.x = e.clientX;
        pointer.y = e.clientY;
        pointer.nx = (e.clientX / window.innerWidth) * 2 - 1;
        pointer.ny = (e.clientY / window.innerHeight) * 2 - 1;
        pointer.active = true;
      },
      { passive: true }
    );

    window.addEventListener(
      "pointerleave",
      () => {
        pointer.nx = 0;
        pointer.ny = 0;
        pointer.active = false;
      },
      { passive: true }
    );
  }

  /* -------------------------------------------------------
   * 3. COLLECT INTERACTIVE TARGETS
   * ------------------------------------------------------- */
  const cardStates = Array.from(document.querySelectorAll(".bento-card")).map((el) => ({
    el,
    maxTilt: parseFloat(el.dataset.tilt || "4.5"),
    rect: null,
    hovered: false,
    mx: 0,
    my: 0,
    targetMx: 0,
    targetMy: 0,
    rx: 0,
    ry: 0,
    targetRx: 0,
    targetRy: 0,
  }));

  const magneticStates = Array.from(document.querySelectorAll("[data-magnetic]")).map((el) => ({
    el,
    strength: parseFloat(el.dataset.magnetic || "0.22"),
    hovered: false,
    x: 0,
    y: 0,
    tx: 0,
    ty: 0,
  }));

  const kineticWords = Array.from(document.querySelectorAll(".kinetic-word")).map((el) => ({
    el,
    depth: parseFloat(el.dataset.depth || "1"),
    x: 0,
    y: 0,
  }));

  const orbitalStage = document.getElementById("orbital-stage");
  const orbitalState = { x: 0, y: 0 };

  if (!prefersReducedMotion && !isTouchPointer) {
    cardStates.forEach((state) => {
      state.el.addEventListener(
        "pointerenter",
        () => {
          state.hovered = true;
          state.rect = state.el.getBoundingClientRect();
          state.mx = pointer.x - state.rect.left;
          state.my = pointer.y - state.rect.top;
          state.targetMx = state.mx;
          state.targetMy = state.my;
        },
        { passive: true }
      );

      state.el.addEventListener(
        "pointermove",
        (e) => {
          if (!state.hovered) return;
          state.rect = state.el.getBoundingClientRect();
          const lx = e.clientX - state.rect.left;
          const ly = e.clientY - state.rect.top;
          state.targetMx = lx;
          state.targetMy = ly;

          const px = lx / state.rect.width - 0.5;
          const py = ly / state.rect.height - 0.5;
          state.targetRx = -py * state.maxTilt * 2;
          state.targetRy = px * state.maxTilt * 2;
        },
        { passive: true }
      );

      state.el.addEventListener(
        "pointerleave",
        () => {
          state.hovered = false;
          state.targetRx = 0;
          state.targetRy = 0;
        },
        { passive: true }
      );
    });

    magneticStates.forEach((state) => {
      state.el.addEventListener(
        "pointerenter",
        () => {
          state.hovered = true;
        },
        { passive: true }
      );

      state.el.addEventListener(
        "pointermove",
        (e) => {
          if (!state.hovered) return;
          const rect = state.el.getBoundingClientRect();
          const cx = rect.left + rect.width * 0.5;
          const cy = rect.top + rect.height * 0.5;
          state.tx = (e.clientX - cx) * state.strength;
          state.ty = (e.clientY - cy) * state.strength;
        },
        { passive: true }
      );

      state.el.addEventListener(
        "pointerleave",
        () => {
          state.hovered = false;
          state.tx = 0;
          state.ty = 0;
        },
        { passive: true }
      );
    });
  }

  /* -------------------------------------------------------
   * 4. SHARED RAF LOOP
   * ------------------------------------------------------- */
  if (!prefersReducedMotion && !isTouchPointer) {
    let lastTime = performance.now();

    const tick = (now) => {
      // Clamp dt so tab-switching never causes jumps
      const dt = Math.min((now - lastTime) * 0.001, 0.05);
      lastTime = now;

      // Update Bento card spotlights & 3D tilt
      for (let i = 0; i < cardStates.length; i++) {
        const s = cardStates[i];
        s.mx = damp(s.mx, s.targetMx, 18, dt);
        s.my = damp(s.my, s.targetMy, 18, dt);
        s.rx = damp(s.rx, s.targetRx, 12, dt);
        s.ry = damp(s.ry, s.targetRy, 12, dt);

        if (s.hovered || Math.abs(s.rx) > 0.01 || Math.abs(s.ry) > 0.01) {
          s.el.style.setProperty("--mouse-x", `${s.mx.toFixed(1)}px`);
          s.el.style.setProperty("--mouse-y", `${s.my.toFixed(1)}px`);
          s.el.style.setProperty("--tilt-x", `${s.rx.toFixed(2)}deg`);
          s.el.style.setProperty("--tilt-y", `${s.ry.toFixed(2)}deg`);
        }
      }

      // Update magnetic buttons
      for (let i = 0; i < magneticStates.length; i++) {
        const m = magneticStates[i];
        m.x = damp(m.x, m.tx, 16, dt);
        m.y = damp(m.y, m.ty, 16, dt);

        if (m.hovered || Math.abs(m.x) > 0.05 || Math.abs(m.y) > 0.05) {
          m.el.style.setProperty("--mag-x", `${m.x.toFixed(2)}px`);
          m.el.style.setProperty("--mag-y", `${m.y.toFixed(2)}px`);
        }
      }

      // Kinetic hero headline subtle cursor parallax
      for (let i = 0; i < kineticWords.length; i++) {
        const w = kineticWords[i];
        const targetX = pointer.nx * 10 * w.depth;
        const targetY = pointer.ny * 6 * w.depth;
        w.x = damp(w.x, targetX, 7, dt);
        w.y = damp(w.y, targetY, 7, dt);
        w.el.style.setProperty("--kw-x", `${w.x.toFixed(2)}px`);
        w.el.style.setProperty("--kw-y", `${w.y.toFixed(2)}px`);
      }

      // Floating geometric prism gentle parallax
      if (orbitalStage) {
        orbitalState.x = damp(orbitalState.x, pointer.nx * -18, 5, dt);
        orbitalState.y = damp(orbitalState.y, pointer.ny * -14, 5, dt);
        orbitalStage.style.setProperty("--orb-x", `${orbitalState.x.toFixed(2)}px`);
        orbitalStage.style.setProperty("--orb-y", `${orbitalState.y.toFixed(2)}px`);
      }

      requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);
  }

  /* -------------------------------------------------------
   * 5. SCROLL-DRIVEN FALLBACK (only when view() unsupported)
   * ------------------------------------------------------- */
  const supportsViewTimeline = CSS.supports && CSS.supports("animation-timeline: view()");
  if (!supportsViewTimeline && !prefersReducedMotion && "IntersectionObserver" in window) {
    const sections = document.querySelectorAll(".scroll-reveal");
    sections.forEach((s) => s.classList.add("reveal-pending"));

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("reveal-visible");
            entry.target.classList.remove("reveal-pending");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14 }
    );

    sections.forEach((s) => observer.observe(s));
  }

  /* -------------------------------------------------------
   * 6. ASSETGUARD INTERACTIVE MOCK STATUS BADGE
   * ------------------------------------------------------- */
  const agBtn = document.getElementById("assetguard-status-btn");
  const agDot = document.getElementById("assetguard-status-dot");
  const agText = document.getElementById("assetguard-status-text");
  const agTicket = document.getElementById("assetguard-ticket-id");
  const agBar1 = document.getElementById("ag-bar-1");
  const agBar2 = document.getElementById("ag-bar-2");
  const agBar3 = document.getElementById("ag-bar-3");

  const agStates = [
    {
      label: "All Systems Nominal",
      ticket: "LAB-ALL · 0 OPEN",
      dotClass: "status-pulse status-pulse--cyan",
      bars: [0.98, 0.94, 1.0],
    },
    {
      label: "Incident #104 Triaged",
      ticket: "LAB-B204 · IN PROGRESS",
      dotClass: "status-pulse status-pulse--amber",
      bars: [0.89, 0.78, 0.96],
    },
    {
      label: "Lab B-204 Resolved",
      ticket: "INC-104 · CLOSED",
      dotClass: "status-pulse status-pulse--emerald",
      bars: [1.0, 0.97, 1.0],
    },
  ];
  let agIndex = 0;

  if (agBtn) {
    agBtn.addEventListener("click", () => {
      agIndex = (agIndex + 1) % agStates.length;
      const st = agStates[agIndex];
      agText.textContent = st.label;
      agDot.className = st.dotClass;
      agTicket.textContent = st.ticket;
      agBar1.style.transform = `scaleX(${st.bars[0]})`;
      agBar2.style.transform = `scaleX(${st.bars[1]})`;
      agBar3.style.transform = `scaleX(${st.bars[2]})`;
    });
  }

  /* -------------------------------------------------------
   * 7. THE WURST CLIMB INTERACTIVE STATE BADGE & WOBBLE
   * ------------------------------------------------------- */
  const peakBtn = document.getElementById("peak-state-btn");
  const peakDot = document.getElementById("peak-state-dot");
  const peakText = document.getElementById("peak-state-text");
  const peakLabel = document.getElementById("peak-meter-label");
  const peakCheese = document.getElementById("peak-cheese-level");
  const peakFill = document.getElementById("peak-stamina-fill");
  const peakChaosBtn = document.getElementById("peak-chaos-btn");
  const peakCard = peakBtn ? peakBtn.closest(".bento-card") : null;

  const peakStates = [
    {
      badge: "Stamina: 100%",
      meter: "STATE · GRIPPED",
      cheese: "CHEESE: 14m",
      fill: 1.0,
      dotClass: "status-pulse status-pulse--emerald",
    },
    {
      badge: "Cheese Rising!",
      meter: "STATE · CLIMB FASTER",
      cheese: "CHEESE: 42m",
      fill: 0.56,
      dotClass: "status-pulse status-pulse--amber",
    },
    {
      badge: "Ragdoll Engaged",
      meter: "STATE · FALLING",
      cheese: "CHEESE: 61m",
      fill: 0.14,
      dotClass: "status-pulse status-pulse--red",
    },
    {
      badge: "Campfire Revive",
      meter: "STATE · TEAMMATE UP",
      cheese: "CHEESE: 28m",
      fill: 0.88,
      dotClass: "status-pulse status-pulse--cyan",
    },
  ];
  let peakIndex = 0;

  const applyPeakState = (idx) => {
    const st = peakStates[idx];
    peakText.textContent = st.badge;
    peakLabel.textContent = st.meter;
    peakCheese.textContent = st.cheese;
    peakFill.style.transform = `scaleX(${st.fill})`;
    peakDot.className = st.dotClass;
  };

  if (peakBtn) {
    peakBtn.addEventListener("click", () => {
      peakIndex = (peakIndex + 1) % peakStates.length;
      applyPeakState(peakIndex);
    });
  }

  if (peakChaosBtn && peakCard) {
    peakChaosBtn.addEventListener("click", () => {
      peakIndex = 2; // Ragdoll Engaged
      applyPeakState(peakIndex);
      if (!prefersReducedMotion) {
        peakCard.classList.remove("is-ragdoll");
        void peakCard.offsetWidth;
        peakCard.classList.add("is-ragdoll");
      }
    });
  }

  /* -------------------------------------------------------
   * 8. CASE STUDY MODAL (ASSETGUARD & THE WURST CLIMB)
   * ------------------------------------------------------- */
  const caseStudies = {
    assetguard: {
      theme: "cyan",
      category: "CASE STUDY · PBCST304",
      title: "AssetGuard",
      s1Title: "01. Problem",
      s1Body:
        "College computer labs often track broken peripherals, network issues, and software problems over chat messages or paper registers. That makes it easy for reports to get duplicated or forgotten, with no clear log of recurring lab faults.",
      s2Title: "02. Architecture",
      s2Body:
        "AssetGuard uses the MVC (Model–View–Controller) pattern in Core Java so the Swing UI, business logic, and SQLite database layer stay separated and easier to maintain.",
      archNodes: [
        { tag: "VIEW", name: "Java Swing UI", desc: "Forms and incident views" },
        { tag: "CONTROLLER", name: "Core Java Logic", desc: "Validation and status updates" },
        { tag: "MODEL / DB", name: "JDBC + SQLite", desc: "Local incident storage" },
      ],
      s3Title: "03. Team & Scope",
      s3Body:
        "Built as a collaborative PBCST304 coursework project at Marian Engineering College. Work covered UI screens, SQLite schema design, JDBC queries, incident status workflows, and a companion web demo deployed on Vercel.",
      pills: ["Core Java", "MVC", "Java Swing", "SQLite", "JDBC", "Vercel"],
      repoUrl: "https://github.com/Hrishi356/AssetGuard-PBCST304",
      demoUrl: "https://assetguard-pbcst304-web-demo.vercel.app/",
    },
    wurstclimb: {
      theme: "amber",
      category: "CASE STUDY · BROWSER 3D CO-OP",
      title: "The Wurst Climb",
      s1Title: "01. Idea",
      s1Body:
        "A goofy browser-based co-op climbing game inspired by PEAK. The goal was to make a lightweight multiplayer game friends can open from a link without installing anything or running a dedicated game server.",
      s2Title: "02. How It Works",
      s2Body:
        "Three.js handles 3D rendering and the 360° camera, Rapier3D drives ledge grabbing and ragdoll physics, and Trystero syncs player states peer-to-peer over WebRTC.",
      archNodes: [
        { tag: "RENDER", name: "Three.js + Vite", desc: "3D scene and camera controls" },
        { tag: "PHYSICS", name: "Rapier3D", desc: "Stamina climbing and ragdolls" },
        { tag: "NETWORK", name: "Trystero (WebRTC)", desc: "Serverless P2P multiplayer" },
      ],
      s3Title: "03. Features Built",
      s3Body:
        "Includes stamina-limited ledge climbing, ragdoll flopping on missed grabs, rising hot cheese that pushes players upward, campfire revives for teammates, and 360° camera controls. Built with TypeScript and Vite, deployed on Vercel.",
      pills: ["Three.js", "Rapier3D", "Trystero", "WebRTC", "TypeScript", "Vite"],
      repoUrl: "https://github.com/Hrishi356/the-wurst-climb",
      demoUrl: "https://the-wurst-climb.vercel.app/",
    },
  };

  const modal = document.getElementById("case-study-modal");
  const modalPanel = document.getElementById("modal-panel");
  const closeModalBtn = document.getElementById("close-case-study-modal");
  const modalCategory = document.getElementById("modal-category");
  const modalTitle = document.getElementById("modal-title");
  const modalS1Title = document.getElementById("modal-s1-title");
  const modalS1Body = document.getElementById("modal-s1-body");
  const modalS2Title = document.getElementById("modal-s2-title");
  const modalS2Body = document.getElementById("modal-s2-body");
  const modalArchFlow = document.getElementById("modal-arch-flow");
  const modalS3Title = document.getElementById("modal-s3-title");
  const modalS3Body = document.getElementById("modal-s3-body");
  const modalPills = document.getElementById("modal-pills");
  const modalRepoLink = document.getElementById("modal-repo-link");
  const modalDemoLink = document.getElementById("modal-demo-link");
  let lastTrigger = null;

  const populateModal = (key) => {
    const data = caseStudies[key];
    if (!data) return;

    const isAmber = data.theme === "amber";
    modalPanel.classList.toggle("modal-panel--amber", isAmber);
    modalCategory.className = isAmber ? "card-category category-amber" : "card-category category-cyan";
    modalCategory.textContent = data.category;
    modalTitle.textContent = data.title;

    modalS1Title.textContent = data.s1Title;
    modalS1Body.textContent = data.s1Body;
    modalS2Title.textContent = data.s2Title;
    modalS2Body.textContent = data.s2Body;
    modalS3Title.textContent = data.s3Title;
    modalS3Body.textContent = data.s3Body;

    modalArchFlow.innerHTML = "";
    const tagClass = isAmber ? "mono-label accent-amber-text" : "mono-label accent-cyan-text";
    data.archNodes.forEach((node, idx) => {
      const box = document.createElement("div");
      box.className = isAmber ? "arch-node arch-node--amber" : "arch-node";
      const tag = document.createElement("span");
      tag.className = tagClass;
      tag.textContent = node.tag;
      const name = document.createElement("strong");
      name.textContent = node.name;
      const desc = document.createElement("span");
      desc.textContent = node.desc;
      box.append(tag, name, desc);
      modalArchFlow.appendChild(box);

      if (idx < data.archNodes.length - 1) {
        const arrow = document.createElement("span");
        arrow.className = isAmber ? "arch-arrow arch-arrow--amber" : "arch-arrow";
        arrow.setAttribute("aria-hidden", "true");
        arrow.textContent = "⇄";
        modalArchFlow.appendChild(arrow);
      }
    });

    modalPills.innerHTML = "";
    data.pills.forEach((pill) => {
      const span = document.createElement("span");
      span.className = "tech-pill";
      span.textContent = pill;
      modalPills.appendChild(span);
    });

    modalRepoLink.href = data.repoUrl;
    modalDemoLink.href = data.demoUrl;
    modalDemoLink.className = isAmber ? "btn btn-amber pressable" : "btn btn-cyan pressable";
  };

  const openModal = (key, triggerEl) => {
    if (!modal || !caseStudies[key]) return;
    lastTrigger = triggerEl || null;
    populateModal(key);
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    if (closeModalBtn) closeModalBtn.focus();
  };

  const closeModal = () => {
    if (!modal) return;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    if (lastTrigger) lastTrigger.focus();
  };

  document.querySelectorAll("[data-case-study]").forEach((btn) => {
    btn.addEventListener("click", () => {
      openModal(btn.dataset.caseStudy, btn);
    });
  });

  if (closeModalBtn) closeModalBtn.addEventListener("click", closeModal);

  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal && modal.classList.contains("is-open")) {
      closeModal();
    }
  });

  /* -------------------------------------------------------
   * 9. COPY EMAIL WITH TOAST FEEDBACK
   * ------------------------------------------------------- */
  const copyEmailBtn = document.getElementById("copy-email-btn");
  const toast = document.getElementById("toast");
  const toastText = document.getElementById("toast-text");
  let toastTimer = null;

  const showToast = (message) => {
    if (!toast || !toastText) return;
    toastText.textContent = message;
    toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove("is-visible");
    }, 2400);
  };

  if (copyEmailBtn) {
    copyEmailBtn.addEventListener("click", async () => {
      const email = copyEmailBtn.dataset.email || "hrishikeshb2007@gmail.com";
      try {
        await navigator.clipboard.writeText(email);
        showToast(`Copied ${email}`);
      } catch {
        showToast(`Email: ${email}`);
      }
    });
  }
})();
