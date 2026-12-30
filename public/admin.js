(function () {
  var FONTS = ["Space Grotesk", "Playfair Display", "Bebas Neue", "Orbitron", "Cinzel", "Pacifico", "Lobster", "Oswald",
    "Archivo Black", "Righteous", "Permanent Marker", "Press Start 2P", "Cormorant Garamond", "Syne", "Unbounded",
    "DM Serif Display", "Abril Fatface", "Anton", "Caveat", "Monoton", "Bungee", "Rubik Glitch", "Special Elite", "VT323"];

  var state = { products: [], selected: null, dirty: false, pendingDeletes: [] };
  var previews = {};
  var password = sessionStorage.getItem("bls_pw") || "";
  var app = document.getElementById("app");
  var loginBox = document.getElementById("login");
  var loadedFonts = {};

  function loadFont(name) {
    if (!name || name === "Space Grotesk" || loadedFonts[name]) return;
    loadedFonts[name] = true;
    var l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=" + encodeURIComponent(name).replace(/%20/g, "+") + "&display=swap";
    document.head.appendChild(l);
  }

  function el(tag, props) {
    var n = document.createElement(tag);
    props = props || {};
    Object.keys(props).forEach(function (k) {
      var v = props[k];
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k === "style") n.style.cssText = v;
      else if (k === "value") n.value = v;
      else if (k.slice(0, 2) === "on") n.addEventListener(k.slice(2), v);
      else if (v === true) n.setAttribute(k, "");
      else if (v != null && v !== false) n.setAttribute(k, v);
    });
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c == null || c === false) continue;
      if (Array.isArray(c)) c.forEach(function (x) { n.appendChild(x); });
      else n.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    }
    return n;
  }

  function uid() { return "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function current() { return state.products.filter(function (p) { return p.id === state.selected; })[0]; }
  function fontStack(f) { return '"' + String(f || "Space Grotesk").replace(/"/g, "") + '", "Space Grotesk", sans-serif'; }

  async function api(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign({ "x-admin-password": password }, opts.headers || {});
    var r = await fetch(path, opts);
    var j = null;
    try { j = await r.json(); } catch (e) {}
    if (!r.ok) { var err = new Error((j && j.error) || "Request failed (" + r.status + ")"); err.status = r.status; throw err; }
    return j;
  }

  /* ---------- login ---------- */
  document.getElementById("loginForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    var err = document.getElementById("loginErr");
    err.textContent = "";
    password = document.getElementById("pw").value;
    try {
      await api("/api/login", { method: "POST" });
      sessionStorage.setItem("bls_pw", password);
      start();
    } catch (ex) {
      err.textContent = ex.status === 401 ? "Wrong password." : ex.message;
    }
  });

  async function start() {
    try {
      var r = await api("/api/data");
      state.products = ((r.data && r.data.products) || []).map(function (p) {
        p.updates = p.updates || [];
        p.images = (p.images || []).map(function (im) { return { path: im.path, caption: im.caption || "", committed: true }; });
        return p;
      });
      state.selected = state.products.length ? state.products[0].id : null;
      loginBox.hidden = true;
      app.hidden = false;
      render();
    } catch (ex) {
      if (ex.status === 401) { sessionStorage.removeItem("bls_pw"); loginBox.hidden = false; app.hidden = true; }
      else alert("Couldn't load data: " + ex.message);
    }
  }
  if (password) start();

  /* ---------- state helpers ---------- */
  function markDirty() {
    state.dirty = true;
    var b = document.getElementById("publishBtn");
    if (b) b.disabled = false;
    setStatus("Unpublished changes", "");
  }
  function setStatus(t, kind) {
    var s = document.getElementById("status");
    if (s) { s.textContent = t; s.className = "status " + (kind || ""); }
  }
  window.addEventListener("beforeunload", function (e) { if (state.dirty) { e.preventDefault(); e.returnValue = ""; } });

  /* ---------- render ---------- */
  function render() {
    app.innerHTML = "";
    app.appendChild(el("div", { class: "layout" }, renderSide(), el("div", { class: "main", id: "main" })));
    renderEditor();
  }

  function renderSide() {
    var list = el("div", { class: "plist", id: "plist" });
    var side = el("div", { class: "side" },
      el("h2", { text: "BLS Progress" }),
      list,
      el("button", { class: "btn", onclick: addProduct }, "+ Add product"),
      el("button", { class: "btn primary", id: "publishBtn", disabled: !state.dirty, onclick: publish }, "Publish"),
      el("div", { class: "status", id: "status" }),
      el("div", { class: "urlbox" }, "Publish commits to GitHub. The customer site redeploys on Vercel in about a minute."),
      el("button", { class: "btn small", onclick: function () { sessionStorage.removeItem("bls_pw"); location.reload(); } }, "Sign out")
    );
    setTimeout(renderSideList, 0);
    return side;
  }

  function renderSideList() {
    var list = document.getElementById("plist");
    if (!list) return;
    list.innerHTML = "";
    if (!state.products.length) list.appendChild(el("p", { class: "hint", text: "No products yet." }));
    state.products.forEach(function (p, i) {
      list.appendChild(el("div", { class: "row" },
        el("button", {
          class: "pitem grow" + (p.id === state.selected ? " active" : ""),
          onclick: function () { state.selected = p.id; renderSideList(); renderEditor(); }
        },
          el("span", { class: "dot", style: "background:" + p.accent }),
          el("span", { class: "pname", text: p.name || "Untitled" }),
          el("span", { class: "ppct", text: p.percent + "%" })
        ),
        el("div", { style: "display:flex;flex-direction:column;gap:2px" },
          el("button", { class: "btn small", "aria-label": "Move up", disabled: i === 0, onclick: function () { moveProduct(i, -1); } }, "\u2191"),
          el("button", { class: "btn small", "aria-label": "Move down", disabled: i === state.products.length - 1, onclick: function () { moveProduct(i, 1); } }, "\u2193")
        )
      ));
    });
  }

  async function loadPreview(im, img) {
    if (im.local) { img.src = im.local; return; }
    if (previews[im.path]) { img.src = previews[im.path]; return; }
    try {
      var r = await fetch("/api/image?path=" + encodeURIComponent(im.path), { headers: { "x-admin-password": password } });
      if (!r.ok) throw new Error("x");
      var u = URL.createObjectURL(await r.blob());
      previews[im.path] = u;
      img.src = u;
    } catch (e) { img.alt = "Preview unavailable"; }
  }

  function moveProduct(i, d) {
    var j = i + d;
    if (j < 0 || j >= state.products.length) return;
    var t = state.products[i]; state.products[i] = state.products[j]; state.products[j] = t;
    markDirty(); renderSideList();
  }

  function addProduct() {
    var p = { id: uid(), name: "New product", accent: "#ffffff", font: "Space Grotesk", percent: 0, updates: [], images: [] };
    state.products.push(p);
    state.selected = p.id;
    markDirty(); renderSideList(); renderEditor();
  }

  function removeProduct() {
    var p = current();
    if (!p) return;
    if (!confirm('Delete "' + (p.name || "Untitled") + '" and all its images? This takes effect when you Publish.')) return;
    p.images.forEach(function (im) { if (im.committed) state.pendingDeletes.push(im.path); });
    state.products = state.products.filter(function (x) { return x.id !== p.id; });
    state.selected = state.products.length ? state.products[0].id : null;
    markDirty(); renderSideList(); renderEditor();
  }

  function renderEditor() {
    var main = document.getElementById("main");
    if (!main) return;
    main.innerHTML = "";
    var p = current();
    if (!p) { main.appendChild(el("p", { class: "hint", text: "Add a product to get started." })); return; }
    loadFont(p.font);

    var nameIn = el("input", { type: "text", value: p.name, maxlength: "120", oninput: function (e) { p.name = e.target.value; markDirty(); updatePreview(); renderSideList(); } });

    var hexIn = el("input", { type: "text", value: p.accent, maxlength: "7", style: "width:110px", oninput: function (e) {
      var v = e.target.value.trim();
      if (v[0] !== "#") v = "#" + v;
      if (/^#[0-9a-f]{6}$/i.test(v)) { setAccent(v.toLowerCase()); }
    } });
    var colIn = el("input", { type: "color", value: p.accent, oninput: function (e) { setAccent(e.target.value); } });
    function setAccent(v) { p.accent = v; colIn.value = v; if (document.activeElement !== hexIn) hexIn.value = v; markDirty(); updatePreview(); renderSideList(); }

    var fontSel = el("select", { onchange: function (e) { p.font = e.target.value; loadFont(p.font); markDirty(); updatePreview(); } },
      FONTS.map(function (f) { var o = el("option", { value: f, text: f }); if (f === p.font) o.selected = true; return o; }));

    var range = el("input", { type: "range", min: "0", max: "100", step: "1", value: p.percent, class: "grow", oninput: function (e) { setPct(e.target.value); } });
    var num = el("input", { type: "number", min: "0", max: "100", step: "1", value: p.percent, class: "pctnum", oninput: function (e) { setPct(e.target.value); } });
    function setPct(v) {
      v = Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
      p.percent = v; range.value = v; if (document.activeElement !== num) num.value = v;
      markDirty(); updatePreview(); renderSideList();
    }

    main.appendChild(el("h2", { text: "Edit product" }));
    main.appendChild(el("label", { text: "Name" })); main.appendChild(nameIn);
    main.appendChild(el("label", { text: "Accent colour" }));
    main.appendChild(el("div", { class: "row" }, colIn, hexIn));
    main.appendChild(el("label", { text: "Title font (body text stays Space Grotesk)" })); main.appendChild(fontSel);
    main.appendChild(el("label", { text: "Progress" }));
    main.appendChild(el("div", { class: "row" }, range, num, el("span", { text: "%" })));
    main.appendChild(el("label", { text: "Preview (as customers see it)" }));
    main.appendChild(el("div", { class: "preview", id: "preview" }));
    updatePreview();

    /* updates */
    var updWrap = el("div", { id: "upds" });
    main.appendChild(el("div", { class: "section" },
      el("h3", { text: "Updates" }),
      el("p", { class: "hint", text: "Shown on the Updates tab, in this order. Leave a blank line between paragraphs." }),
      el("button", { class: "btn small", onclick: function () { p.updates.unshift({ id: uid(), date: today(), text: "" }); markDirty(); renderUpdates(p, updWrap); } }, "+ New update"),
      el("div", { style: "height:14px" }),
      updWrap
    ));
    renderUpdates(p, updWrap);

    /* images */
    var fileIn = el("input", { type: "file", accept: "image/*", multiple: true, hidden: true, onchange: function (e) { uploadFiles(p, e.target.files, imgWrap); e.target.value = ""; } });
    var imgWrap = el("div", { id: "imgs" });
    main.appendChild(el("div", { class: "section" },
      el("h3", { text: "Images" }),
      el("p", { class: "hint", text: "Resized to max 1800px and uploaded straight away. They go live when you Publish." }),
      el("button", { class: "btn small", onclick: function () { fileIn.click(); } }, "+ Upload images"),
      fileIn,
      imgWrap
    ));
    renderImages(p, imgWrap);

    main.appendChild(el("div", { class: "section" },
      el("button", { class: "btn danger", onclick: removeProduct }, "Delete this product")
    ));
  }

  function updatePreview() {
    var p = current(); var box = document.getElementById("preview");
    if (!p || !box) return;
    box.innerHTML = "";
    box.appendChild(el("div", { class: "top" },
      el("div", { class: "nm", style: "color:" + p.accent + ";font-family:" + fontStack(p.font), text: p.name || "Untitled" }),
      el("div", { style: "font-weight:600", text: p.percent + "%" })
    ));
    box.appendChild(el("div", { class: "bar" }, el("div", { class: "fill", style: "background:" + p.accent + ";width:" + p.percent + "%" })));
  }

  function renderUpdates(p, wrap) {
    wrap.innerHTML = "";
    if (!p.updates.length) wrap.appendChild(el("p", { class: "hint", text: "No updates yet." }));
    p.updates.forEach(function (u, i) {
      wrap.appendChild(el("div", { class: "upd" },
        el("div", { class: "row" },
          el("input", { type: "date", value: u.date || "", oninput: function (e) { u.date = e.target.value; markDirty(); } }),
          el("div", { class: "grow" }),
          el("button", { class: "btn small", disabled: i === 0, onclick: function () { swap(p.updates, i, i - 1); markDirty(); renderUpdates(p, wrap); } }, "\u2191"),
          el("button", { class: "btn small", disabled: i === p.updates.length - 1, onclick: function () { swap(p.updates, i, i + 1); markDirty(); renderUpdates(p, wrap); } }, "\u2193"),
          el("button", { class: "btn small danger", onclick: function () { if (confirm("Delete this update?")) { p.updates.splice(i, 1); markDirty(); renderUpdates(p, wrap); } } }, "Delete")
        ),
        el("textarea", { value: u.text, placeholder: "Write the update\u2026", oninput: function (e) { u.text = e.target.value; markDirty(); } })
      ));
    });
  }

  function swap(arr, i, j) { var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }

  function renderImages(p, wrap) {
    wrap.innerHTML = "";
    var grid = el("div", { class: "igrid" });
    p.images.forEach(function (im, i) {
      var thumb = el("img", { alt: "" });
      loadPreview(im, thumb);
      grid.appendChild(el("div", { class: "itile" },
        thumb,
        el("input", { type: "text", value: im.caption || "", placeholder: "Caption (optional)", maxlength: "300", oninput: function (e) { im.caption = e.target.value; markDirty(); } }),
        el("div", { class: "row" },
          el("div", {},
            el("button", { class: "btn small", disabled: i === 0, onclick: function () { swap(p.images, i, i - 1); markDirty(); renderImages(p, wrap); } }, "\u2190"),
            " ",
            el("button", { class: "btn small", disabled: i === p.images.length - 1, onclick: function () { swap(p.images, i, i + 1); markDirty(); renderImages(p, wrap); } }, "\u2192")
          ),
          el("button", { class: "btn small danger", onclick: function () {
            if (!confirm("Remove this image?")) return;
            if (im.committed) state.pendingDeletes.push(im.path);
            p.images.splice(i, 1); markDirty(); renderImages(p, wrap);
          } }, "Remove")
        )
      ));
    });
    wrap.appendChild(grid);
  }

  /* ---------- images ---------- */
  async function shrink(file) {
    var bmp = await createImageBitmap(file);
    var sc = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
    var c = document.createElement("canvas");
    c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
    var ctx = c.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    function toBlob(q) { return new Promise(function (r) { c.toBlob(r, "image/jpeg", q); }); }
    var b = await toBlob(0.85);
    if (b.size > 4.2 * 1024 * 1024) b = await toBlob(0.7);
    return b;
  }

  async function uploadFiles(p, files, wrap) {
    var list = Array.prototype.slice.call(files);
    for (var i = 0; i < list.length; i++) {
      setStatus("Uploading image " + (i + 1) + " of " + list.length + "\u2026", "");
      try {
        var blob = await shrink(list[i]);
        var r = await api("/api/upload?name=" + encodeURIComponent(list[i].name), {
          method: "POST", headers: { "content-type": "application/octet-stream" }, body: blob
        });
        p.images.push({ path: r.path, sha: r.sha, caption: "", committed: false, local: URL.createObjectURL(blob) });
        markDirty();
        renderImages(p, wrap);
      } catch (ex) {
        setStatus("Upload failed: " + ex.message, "bad");
        return;
      }
    }
    setStatus("Images uploaded. Publish to make them live.", "");
  }

  /* ---------- publish ---------- */
  async function publish() {
    var btn = document.getElementById("publishBtn");
    btn.disabled = true;
    setStatus("Publishing\u2026", "");
    try {
      var newImages = [];
      state.products.forEach(function (p) {
        p.images.forEach(function (im) { if (!im.committed) newImages.push({ path: im.path, sha: im.sha }); });
      });
      await api("/api/save", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ products: state.products, newImages: newImages, deletePaths: state.pendingDeletes })
      });
      state.products.forEach(function (p) { p.images.forEach(function (im) { im.committed = true; }); });
      state.pendingDeletes = [];
      state.dirty = false;
      setStatus("Published " + new Date().toLocaleTimeString() + ". Live after Vercel redeploys (~1 min).", "good");
    } catch (ex) {
      btn.disabled = false;
      setStatus("Publish failed: " + ex.message, "bad");
    }
  }
})();
