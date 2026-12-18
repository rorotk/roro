(() => {
  "use strict";
  const get = (s, root = document) => root.querySelector(s);
  const all = (s, root = document) => Array.from(root.querySelectorAll(s));
  const byId = id => document.getElementById(id);
  const two = n => String(n).padStart(2, "0");
  const pressed = (nodes, i) => nodes.forEach((node, n) => {
    node.setAttribute("aria-pressed", String(n === i));
  });

  /* Consultation */
  const site = window.SITE;
  const modal = byId("concierge");
  const labels = {
    name: "상호", owner: "대표자", businessNumber: "사업자등록번호",
    address: "주소", email: "이메일", privacyOfficer: "개인정보 보호책임자",
  };
  const phoneLabel = site.phone.trim();
  const phone = phoneLabel.replace(/[\s().-]/g, "");
  const allowCall = /^\+?[0-9]{7,15}$/.test(phone);
  const info = Object.entries(site.company).filter(([, value]) => value)
    .map(([key, value]) => [labels[key], value].filter(Boolean).join(" "));
  if (allowCall) info.push("전화 " + phoneLabel);
  get("[data-company]").textContent = info.join(" · ");
  get("[data-copy]").textContent = "© " + site.copyrightYear + " " + site.brand + ". All rights reserved.";
  all("[data-hours]").forEach(n => { n.textContent = site.hours; });
  const prefs = matchMedia("(prefers-reduced-motion: reduce)");
  const invite = get("[data-invite]");
  const response = get("[data-contact]");
  const channel = get("[data-message]", modal);
  const countdown = get("[data-countdown]", modal);
  const messages = site.messages;
  const chat = /^https:\/\/[^\s]+$/i.test(site.kakaoUrl.trim()) ? site.kakaoUrl.trim() : "";
  let timer, closing;

  const figures = {
    ...site.limits,
    total: site.limits.mobile + site.limits.content,
    age: site.minimumAge, minutes: site.processingMinutes,
    deposit: site.depositMinutes.join("~"), reviews: site.reviews.length,
  };
  all("[data-value]").forEach(n => { n.textContent = figures[n.dataset.value].toLocaleString("ko-KR"); });
  all("[data-schedule]").forEach(n => { n.textContent = site.hours.replace(/ (상담|연중무휴)$/, ""); });
  if (invite) invite.textContent = allowCall ? messages.invitation : messages.chat;
  if (response) response.textContent = allowCall ? messages.online : messages.offline;

  function resetTimer() {
    clearInterval(timer);
    countdown.hidden = true;
    countdown.textContent = "";
  }

  function dismiss() {
    if (!modal.open || modal.hasAttribute("data-closing")) return;
    resetTimer();
    const done = () => {
      modal.close();
      modal.removeAttribute("data-closing");
    };
    if (prefs.matches) return done();
    modal.setAttribute("data-closing", "");
    closing = setTimeout(done, 235);
  }

  function contact(mode) {
    clearTimeout(closing);
    modal.removeAttribute("data-closing");
    resetTimer();
    const busy = mode === "phone";
    const choose = mode === "choose";
    channel.textContent = choose ? messages.choice : busy ? messages.busy : messages.unavailable;
    const actions = get(".channels", modal);
    actions.hidden = !choose && !(busy && chat);
    get('[data-channel="phone"]', actions).hidden = !choose;
    if (busy && chat) {
      let seconds = Math.max(1, Math.round(site.redirectSeconds || 3));
      const update = () => {
        countdown.textContent = messages.redirect.replace("{seconds}", seconds);
      };
      countdown.hidden = false;
      update();
      timer = setInterval(() => {
        if (!modal.open || modal.hasAttribute("data-closing")) return resetTimer();
        if (--seconds > 0) return update();
        resetTimer();
        modal.close();
        location.assign(chat);
      }, 1000);
    } else if (busy) {
      countdown.textContent = messages.unavailable;
      countdown.hidden = false;
    }
    if (!modal.open) modal.showModal();
    else get("form button", modal).focus({ preventScroll: true });
  }

  all("[data-bell]").forEach(n => {
    n.setAttribute("aria-haspopup", "dialog");
    n.onclick = () => contact("choose");
  });
  all("[data-channel]").forEach(n => {
    const voice = n.dataset.channel === "phone";
    const url = voice ? allowCall && "tel:" + phone : chat;
    if (url) {
      n.href = url;
      if (!voice) {
        n.target = "_blank";
        n.rel = "noopener noreferrer";
      }
      n.addEventListener("click", () => { if (modal.open) dismiss(); });
    } else {
      n.setAttribute("aria-haspopup", "dialog");
      n.onclick = e => {
        e.preventDefault();
        contact(n.dataset.channel);
      };
    }
  });
  modal.addEventListener("close", resetTimer);
  modal.addEventListener("cancel", e => { e.preventDefault(); dismiss(); });
  get("form", modal).onsubmit = e => { e.preventDefault(); dismiss(); };
  modal.addEventListener("click", e => {
    if (e.target.closest(".faq-link, .sign")) dismiss();
    if (e.target !== modal) return;
    const bounds = modal.getBoundingClientRect();
    if (e.clientX < bounds.left || e.clientX > bounds.right || e.clientY < bounds.top || e.clientY > bounds.bottom) dismiss();
  });
  window.addEventListener("pagehide", resetTimer);

  /* Menu */
  const toggle = get(".toggle");
  const opened = () => toggle.getAttribute("aria-expanded") === "true";
  function expand(state) {
    toggle.setAttribute("aria-expanded", String(state));
    for (const section of all("main, footer")) section.inert = state;
    toggle.setAttribute("aria-label", state ? "메뉴 닫기" : "메뉴 열기");
  }
  toggle.onclick = () => expand(!opened());
  document.addEventListener("click", e => {
    if (opened() && !toggle.contains(e.target)) expand(false);
  });
  document.addEventListener("focusin", e => {
    if (opened() && !e.target.closest("header")) expand(false);
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && opened()) {
      expand(false);
      toggle.focus();
    }
  });
  matchMedia("(max-width: 1079px)").addEventListener("change", () => expand(false));
  all("#menu a").forEach(n => {
    if (n.getAttribute("href") === document.body.className.slice(5) + ".html") {
      n.setAttribute("aria-current", "page");
    }
  });

  const header = get("header");
  const floating = get(".float");
  const follow = () => {
    header.toggleAttribute("data-solid", scrollY > 12);
    floating.toggleAttribute("data-show", scrollY > Math.min(innerHeight * .6, 510));
  };
  window.addEventListener("scroll", follow, { passive: true });
  window.addEventListener("pageshow", follow);
  window.addEventListener("resize", follow, { passive: true });
  follow();

  /* Review sequence */
  const voices = get(".voices");
  if (voices) {
    const quotes = get(".quotes", voices);
    const list = get(".letters");
    const template = byId("letter");
    const entries = [];
    function stars(rating) {
      const row = document.createElement("i");
      row.className = "stars";
      row.setAttribute("role", "img");
      row.setAttribute("aria-label", "5점 만점에 " + rating + "점");
      row.textContent = "★".repeat(Math.floor(rating));
      if (rating % 1) {
        const half = document.createElement("b");
        half.textContent = "☆";
        row.append(half);
      }
      row.append("☆".repeat(5 - Math.ceil(rating)));
      return row;
    }
    site.reviews.forEach(({ type, author, title, body, rating }, i) => {
      const byline = type + " " + author + "님";
      const page = document.createElement("article");
      const heading = document.createElement("h3");
      const text = document.createElement("p");
      const credit = document.createElement("small");
      heading.textContent = "“" + title + "”";
      text.textContent = body;
      credit.textContent = byline;
      const rated = Number.isInteger(rating * 2) && rating >= .5 && rating <= 5;
      if (rated) page.append(stars(rating));
      page.append(heading, text, credit);
      page.hidden = i !== 0;
      quotes.append(page);
      entries.push(page);
      if (list) {
        const item = template.content.firstElementChild.cloneNode(true);
        item.dataset.type = type;
        item.open = i === 0;
        get("small", item).textContent = byline;
        get("span", item).textContent = title;
        get("p", item).textContent = body;
        if (rated) get("small", item).append(stars(rating));
        list.append(item);
      }
    });
    if (list) get("[data-count]").textContent = site.reviews.length;
    const count = entries.length;
    const buttons = all(".turn button", voices);
    const counter = get(".turn output", voices);
    const volume = get(".volume", voices);
    const image = get(".binding img", volume);
    const title = get(".titlepage", volume);
    const controls = get(".turn", volume);
    const single = matchMedia("(max-width: 740px)");
    const clamp = x => Math.max(0, Math.min(1, x));
    const index = step => (active + step + count) % count;
    let active = 0;
    let drag;
    let flip;
    let frame;

    const contents = get(".contents", title);
    const range = get("[data-range]", contents);
    const catalog = get("ol", contents);
    const segments = all(".contents-head button", contents);
    const groupSize = 5;
    const groups = Math.ceil(count / groupSize);
    const group = i => Math.floor(i / groupSize);
    let spreadIndex;

    function showContents(part) {
      if (spreadIndex !== part) {
        const start = part * groupSize;
        const end = Math.min(count, start + groupSize);
        range.textContent = two(start + 1) + " – " + two(end);
        catalog.replaceChildren();
        site.reviews.slice(start, end).forEach(({ type, title }, offset) => {
          const i = start + offset;
          const row = document.createElement("li");
          const link = document.createElement("button");
          const service = document.createElement("small");
          const name = document.createElement("span");
          const page = document.createElement("em");
          link.type = "button";
          service.textContent = type;
          name.textContent = title;
          page.textContent = two(i + 1);
          link.setAttribute("aria-label", (i + 1) + "쪽 " + type + " " + title);
          link.append(service, name, page);
          link.onclick = () => {
            if (i !== active) turn(i - active);
            if (single.matches) get(".leaf", volume).scrollIntoView({ block: "center" });
          };
          row.append(link);
          catalog.append(row);
        });
        spreadIndex = part;
      }
      all("button", catalog).forEach((btn, n) => {
        if (n + part * groupSize === active) btn.setAttribute("aria-current", "page");
        else btn.removeAttribute("aria-current");
      });
    }

    contents.hidden = !count;
    segments.forEach((button, n) => {
      button.hidden = groups < 2;
      button.onclick = () => showContents((spreadIndex + (n ? 1 : -1) + groups) % groups);
    });

    function select(i) {
      active = i;
      if (count) showContents(group(i));
      entries.forEach((entry, n) => { entry.hidden = i !== n; });
      counter.textContent = two(count ? i + 1 : 0) + " / " + two(count);
    }

    function clearFlip() {
      cancelAnimationFrame(frame);
      if (!flip) return;
      title.style.removeProperty("opacity");
      controls.style.removeProperty("opacity");
      flip.paper.remove();
      flip.shade.remove();
      flip.penumbra.remove();
      flip.under.removeAttribute("data-under");
      quotes.removeAttribute("data-turning");
      flip = null;
    }

    function addSurface(name, edge, width, top, height) {
      const node = document.createElement("div");
      node.className = name;
      node.setAttribute("aria-hidden", "true");
      node.inert = true;
      Object.assign(node.style, {
        left: edge + "px", width: width + "px", top: top + "px", height: height + "px",
      });
      volume.append(node);
      return node;
    }

    function imprint(source, left, top) {
      const copy = source.cloneNode(true);
      const box = source.getBoundingClientRect();
      copy.hidden = false;
      copy.style.removeProperty("opacity");
      copy.removeAttribute("data-under");
      if (source !== title) copy.className = "impression";
      all("a", copy).forEach(n => n.removeAttribute("href"));
      Object.assign(copy.style, {
        top: box.top - top + "px",
        width: box.width + "px", padding: getComputedStyle(source).padding,
      });
      return { copy, left: box.left - left, width: box.width };
    }

    function surface(strip, ink, offset, size) {
      const face = document.createElement("div");
      if (ink && ink.left < offset + size && ink.left + ink.width > offset) {
        const text = ink.copy.cloneNode(true);
        text.style.left = ink.left - offset + "px";
        face.append(text);
      }
      strip.append(face);
    }

    function prepare(step) {
      clearFlip();
      if (prefs.matches) return;
      volume.removeAttribute("data-enter");
      const book = image.getBoundingClientRect();
      const spread = volume.getBoundingClientRect();
      const gutter = book.left + book.width / 2;
      const top = book.top + book.height * .135;
      const width = book.width * .35;
      const height = book.height * .715;
      if (width < 1) return;
      const box = [gutter - spread.left, width, top - spread.top, height];
      const shade = addSurface("page-shade", ...box);
      const penumbra = addSurface("page-shade", ...box);
      const paper = addSurface("sheet", ...box);
      const under = entries[step > 0 ? index(step) : active];
      const front = imprint(entries[step > 0 ? active : index(step)], gutter, top);
      const back = single.matches ? null : imprint(title, gutter - width, top);
      const count = single.matches ? 22 : 30;
      const pitch = width / count;
      const overlap = 1.2;
      const grip = drag ? clamp((drag.y - top) / height) : .72;
      paper.style.perspective = width * 5.6 + "px";
      const strips = Array.from({ length: count }, (_, i) => {
        const strip = document.createElement("div");
        strip.className = "fold";
        strip.style.width = pitch + overlap + "px";
        surface(strip, front, pitch * i, pitch + overlap);
        surface(strip, back, width - pitch * (i + 1) - overlap, pitch + overlap);
        paper.append(strip);
        return strip;
      });
      quotes.setAttribute("data-turning", "");
      under.setAttribute("data-under", "");
      flip = { step, paper, shade, penumbra, width, under, strips, pitch, grip, progress: 0 };
    }

    function render(progress) {
      const { paper, shade, penumbra, width, step, strips, pitch, grip } = flip;
      flip.progress = progress;
      const t = step > 0 ? progress : 1 - progress;
      const middle = Math.acos(1 - t * (single.matches ? 1.85 : 2));
      const lift = Math.sin(middle);
      const curl = 1.22 * lift * lift;
      const height = u => lift * width * (.135 * (grip - .6) * u - .085 * Math.sin(Math.PI * u));
      const angle = u => middle + curl * (2 * u - 1);
      const tone = u => {
        const a = angle(u);
        const spine = Math.exp(-u * 34);
        const fold = Math.sin(a);
        const light = .045 * Math.cos(a * 4 - 1.1);
        return (100 * clamp(.009 + .14 * spine + lift * (.22 * fold ** 4 + light))).toFixed(1) + "%";
      };
      let x = 0, z = 0, y = 0, color = tone(0), east = 0, west = 0;
      strips.forEach((strip, i) => {
        const a = angle((i + .5) / strips.length);
        const end = (i + 1) / strips.length;
        const next = height(end);
        const cos = Math.cos(a), sin = Math.sin(a);
        const edge = tone(end);
        strip.style.transform = "matrix3d(" + [cos, (next - y) / pitch, sin, 0, 0, 1, 0, 0, -sin, 0, cos, 0, x, y, z, 1].join(",") + ")";
        strip.style.setProperty("--near-tone", color);
        strip.style.setProperty("--far-tone", edge);
        x += pitch * cos;
        z += pitch * sin;
        east = Math.max(east, x);
        west = Math.min(west, x);
        y = next;
        color = edge;
      });
      if (!single.matches) {
        title.style.opacity = clamp((.45 - t) * 7.2);
        paper.style.setProperty("--print", clamp((t - .44) * 5));
      } else {
        paper.style.translate = -width * .12 * clamp((t - .82) / .18) + "px 0";
      }
      controls.style.opacity = clamp(1 - 3.5 * Math.sin(Math.PI * t));
      shade.style.transform = "scaleX(" + (east / width + .18 * lift) + ")";
      penumbra.style.transform = "scaleX(" + (west / width - .16 * lift) + ")";
      shade.style.opacity = lift * (.98 - t * .28);
      penumbra.style.opacity = lift * (.72 + t * .28);
    }

    function settle(commit) {
      if (prefs.matches || !flip) return clearFlip();
      const from = flip.progress;
      const delta = Number(commit) - from;
      if (Math.abs(delta) < .002) return clearFlip();
      const duration = (commit ? 770 : 415) * Math.sqrt(Math.abs(delta));
      const start = performance.now();
      function tick(now) {
        const t = clamp((now - start) / duration);
        if (t >= 1) return clearFlip();
        const eased = !from ? t * t * (3 - 2 * t) : 1 - (1 - t) ** 2;
        render(from + delta * eased);
        frame = requestAnimationFrame(tick);
      }
      render(from);
      frame = requestAnimationFrame(tick);
    }

    function turn(step) {
      if (count < 2 || drag) return;
      prepare(step);
      select(index(step));
      settle(true);
    }

    function release(e, cancel = false) {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      const { id, x, y, span } = drag;
      drag = null;
      volume.removeAttribute("data-dragging");
      if (volume.hasPointerCapture(id)) volume.releasePointerCapture(id);
      const dx = cancel ? 0 : e.clientX - x;
      const dy = cancel ? 0 : e.clientY - y;
      const commit = Math.abs(dx) >= Math.max(Math.min(68, span * .135), 32, Math.abs(dy) * 1.1);
      const step = dx < 0 ? 1 : -1;
      if (commit && flip?.step !== step) prepare(step);
      if (commit) select(index(step));
      settle(commit);
    }

    select(0);
    buttons.forEach(n => { n.disabled = count < 2; });
    buttons[0].onclick = () => turn(-1);
    buttons[1].onclick = () => turn(1);
    window.addEventListener("keydown", e => {
      if (e.key === "Escape") release(null, true);
    });
    voices.addEventListener("keydown", e => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const fromContents = catalog.contains(e.target);
      turn(e.key === "ArrowLeft" ? -1 : 1);
      if (fromContents) get("[aria-current]", catalog)?.focus({ preventScroll: true });
    });

    if (count > 1) volume.setAttribute("data-readable", "");
    volume.addEventListener("pointerdown", e => {
      if (count < 2 || drag || !e.isPrimary || e.button !== 0 || e.target.closest("a, button")) return;
      if (single.matches && e.target.closest(".titlepage")) return;
      clearFlip();
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, span: image.getBoundingClientRect().width * .35 };
      if (e.isTrusted) volume.setPointerCapture(e.pointerId);
    });
    volume.addEventListener("pointermove", e => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!volume.hasAttribute("data-dragging")) {
        if (Math.abs(dy) > Math.max(8, Math.abs(dx))) return release(e, true);
        if (Math.abs(dx) < 5) return;
        volume.setAttribute("data-dragging", "");
      }
      if (prefs.matches) return;
      const step = dx < 0 ? 1 : -1;
      if (flip?.step !== step) prepare(step);
      if (flip) render(clamp(Math.abs(dx) / (drag.span * (single.matches ? 1 : 1.3))));
    });
    volume.addEventListener("pointerup", e => release(e));
    volume.addEventListener("pointercancel", e => release(e, true));
    volume.addEventListener("lostpointercapture", e => release(e, true));
    const reset = () => {
      release(null, true);
      clearFlip();
    };
    window.addEventListener("blur", reset);
    window.addEventListener("resize", reset);
    prefs.addEventListener("change", reset);
  }

  /* Page links */
  function visit(id) {
    const node = byId(id);
    if (!node) return;
    if (node.matches("details")) node.open = true;
  }
  const followHash = () => visit(location.hash.split(":").pop().replace(/^#/, ""));
  followHash();
  window.addEventListener("hashchange", followHash);
  /* Page transitions */
  const here = document.body.className.slice(5) + ".html";
  const body = document.body;
  let destination;
  window.addEventListener("pageshow", () => {
    clearTimeout(destination);
    body.removeAttribute("data-leaving");
  });

  window.addEventListener("click", e => {
    const a = e.target.closest("a[href]");
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (opened()) expand(false);
    if (a.hasAttribute("data-channel") || a.target || a.hasAttribute("download")) return;
    const href = a.getAttribute("href");
    const next = href.match(/^([a-z-]+\.html)(?:#(.+))?$/);
    if (href.startsWith("#") || next?.[1] === here) {
      if (a.hash) visit(a.hash.slice(1));
      if (modal.open) dismiss();
      return;
    }
    if (!next || prefs.matches) return;
    e.preventDefault();
    e.stopPropagation();
    if (body.hasAttribute("data-leaving")) return;
    if (modal.open) dismiss();
    body.setAttribute("data-leaving", "");
    destination = setTimeout(() => {
      if (window.previewPage) window.previewPage(next[1], next[2]);
      else location.assign(a.href);
    }, 250);
  }, true);

  /* Entrance */
  const scenes = [
    ".cover", ".series-head", ".edition", ".drape", ".seal", ".seal + h2", ".issuers li",
    ".fan ul", ".fan-copy p", ".fan-copy .line", "main > section:not(.house) > .line", ".present", "#facts",
    ".volume", ".faq-head", ".acc__item", ".questions > a", ".contact", ".desk",
    ".story", ".compare", ".related", ".information", ".reviews h2", ".letters details",
    ".document nav", ".document article", ".notices > *", ".salon img", ".salon dl > div",
  ];
  let observer;
  let exitObserver;
  function entrances() {
    observer?.disconnect();
    exitObserver?.disconnect();
    const nodes = all(scenes.join(","));
    nodes.forEach(n => n.removeAttribute("data-enter"));
    if (prefs.matches || !("IntersectionObserver" in window)) return;
    observer = new IntersectionObserver(entries => {
      entries.forEach(({ target, isIntersecting }) => {
        if (isIntersecting) target.setAttribute("data-enter", "");
      });
    });
    exitObserver = new IntersectionObserver(entries => {
      entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) target.removeAttribute("data-enter");
      });
    }, { rootMargin: "80px 0px" });
    nodes.forEach(n => {
      observer.observe(n);
      exitObserver.observe(n);
    });
  }

  function stagger(selector, delay, limit, columns = 0) {
    all(selector).forEach((node, i) => {
      node.style.setProperty("--wait", Math.min(columns ? i % columns : i, limit) * delay + "ms");
    });
  }
  const pairs = matchMedia("(max-width: 960px)");
  const cases = () => stagger(".edition", 128, 3, pairs.matches ? 2 : 4);
  cases();
  pairs.addEventListener("change", cases);
  stagger(".issuers li", 54, 8);
  stagger(".letters details", 55, 5);
  stagger(".acc__item", 65, 4);
  stagger(".salon dl > div", 110, 2);
  stagger("#menu > a", 40, 6);
  prefs.addEventListener("change", entrances);
  entrances();

  /* Guestbook */
  const filters = all(".filter button");
  const letters = all(".letters details");
  filters.forEach((n, i) => {
    n.onclick = () => {
      pressed(filters, i);
      let count = 0;
      letters.forEach(letter => {
        letter.hidden = i > 0 && letter.dataset.type !== n.textContent;
        letter.open = !letter.hidden && count === 0;
        if (!letter.hidden) count++;
      });
      get("[data-count]").textContent = count;
    };
  });

  /* Questions */
  const input = get('input[type="search"]');
  if (input) {
    const items = all(".acc__item");
    const reset = get("[data-reset]");
    const status = get("[role=status]");
    const answers = items.map(item => get("details", item));
    const clean = s => s.replace(/\s/g, "").toLowerCase();
    const index = answers.map(n => clean(n.textContent + " " + n.dataset.keywords));
    const search = () => {
      const query = clean(input.value);
      const found = [];
      items.forEach((item, i) => {
        item.hidden = !index[i].includes(query);
        if (item.hidden) answers[i].open = false;
        else found.push(answers[i]);
      });
      if (!query || found.length === 1) found[0].open = true;
      reset.hidden = !query;
      status.textContent = !query ? "" : found.length
        ? "검색 결과 " + found.length + "건"
        : "일치하는 질문이 없어요. 다른 단어로 검색해 보세요.";
    };
    input.oninput = search;
    input.form.onsubmit = e => {
      e.preventDefault();
      search();
      byId("faq").scrollIntoView();
    };
    reset.onclick = () => {
      input.value = "";
      search();
      input.focus();
    };
  }

  /* Policies */
  const law = get("[data-law]");
  if (law) {
    const terms = site[law.dataset.law];
    get("[data-date]").textContent = "개정일 " + terms.revised;
    terms.clauses.forEach(({ title, body }, i) => {
      const heading = document.createElement("h2");
      const text = document.createElement("p");
      const link = document.createElement("a");
      heading.id = "article-" + i;
      heading.textContent = link.textContent = title;
      text.textContent = body.replace("{age}", site.minimumAge);
      link.href = "#" + heading.id;
      link.append(get(".up svg").cloneNode(true));
      get("[data-index]").append(link);
      law.append(heading, text);
    });
  }
})();

