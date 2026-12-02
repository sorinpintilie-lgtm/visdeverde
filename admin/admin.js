/* Vis de Verde — blog admin (/admin/) */
(function () {
  'use strict';

  var API = '/api/blog';
  var MAX_UPLOAD = 5 * 1024 * 1024;

  var app = document.getElementById('app');
  var $ = function (id) { return document.getElementById(id); };

  var els = {
    loginForm: $('loginForm'),
    loginError: $('loginError'),
    barUser: $('barUser'),
    logoutBtn: $('logoutBtn'),
    postList: $('postList'),
    stateChip: $('stateChip'),
    previewBtn: $('previewBtn'),
    draftBtn: $('draftBtn'),
    publishBtn: $('publishBtn'),
    title: $('titleInput'),
    excerpt: $('excerptInput'),
    excerptCount: $('excerptCount'),
    slug: $('slugInput'),
    slugHint: $('slugHint'),
    date: $('dateInput'),
    coverBox: $('coverBox'),
    coverPreview: $('coverPreview'),
    coverEmpty: $('coverEmpty'),
    coverPick: $('coverPick'),
    coverRemove: $('coverRemove'),
    coverFile: $('coverFile'),
    dangerZone: $('dangerZone'),
    unpublishBtn: $('unpublishBtn'),
    deleteBtn: $('deleteBtn'),
    toasts: $('toasts')
  };

  var state = {
    user: null,
    posts: [],
    filter: 'all',
    current: null,      // saved post being edited (null for a new one)
    cover: '',
    dirty: false,
    slugTouched: false,
    busy: false,
    quill: null,
    lastHash: '',
    ignoreHash: false
  };

  /* ---------------------------------------------------------------- */
  /* Helpers                                                           */
  /* ---------------------------------------------------------------- */

  function setView(view) { app.setAttribute('data-view', view); }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  var dateFmt = new Intl.DateTimeFormat('ro-RO', { day: 'numeric', month: 'long', year: 'numeric' });
  var dateTimeFmt = new Intl.DateTimeFormat('ro-RO', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  function fmtDate(iso, withTime) {
    var t = Date.parse(iso);
    if (isNaN(t)) return '';
    return (withTime ? dateTimeFmt : dateFmt).format(new Date(t));
  }

  function toLocalInput(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function slugify(input) {
    var slug = String(input || '').toLowerCase()
      .replace(/[ăâ]/g, 'a').replace(/î/g, 'i').replace(/[șş]/g, 's').replace(/[țţ]/g, 't')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
      .slice(0, 80).replace(/-+$/g, '');
    return slug;
  }

  function postState(p) {
    if (!p) return 'new';
    if (p.status !== 'published') return 'draft';
    return Date.parse(p.publishedAt) > Date.now() ? 'scheduled' : 'published';
  }

  function badge(kind) {
    var labels = { published: 'Publicat', scheduled: 'Programat', draft: 'Ciornă' };
    return '<span class="badge badge-' + kind + '">' + labels[kind] + '</span>';
  }

  function toast(message, type, link) {
    var el = document.createElement('div');
    el.className = 'toast' + (type ? ' toast-' + type : '');
    var span = document.createElement('span');
    span.textContent = message;
    el.appendChild(span);
    if (link) {
      var a = document.createElement('a');
      a.href = link.href;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = link.label;
      el.appendChild(a);
    }
    els.toasts.appendChild(el);
    setTimeout(function () { el.remove(); }, type === 'error' ? 7000 : 4500);
  }

  function SessionExpired(message) { this.message = message; }

  async function api(path, opts) {
    opts = opts || {};
    var method = opts.method || 'GET';
    var init = { method: method, headers: {}, credentials: 'same-origin' };
    if (method !== 'GET') init.headers['X-VDV-Admin'] = '1';
    if (opts.body !== undefined) {
      if (opts.body instanceof Blob) {
        init.body = opts.body;
        init.headers['Content-Type'] = opts.body.type;
      } else {
        init.body = JSON.stringify(opts.body);
        init.headers['Content-Type'] = 'application/json';
      }
    }

    var res;
    try {
      res = await fetch(API + path, init);
    } catch (e) {
      throw new Error('Nu există conexiune la internet. Încearcă din nou.');
    }

    if (opts.raw && res.ok) return res;

    var data = await res.json().catch(function () { return {}; });
    if (res.status === 401 && path !== '/login') {
      showLogin(data.error || 'Sesiunea a expirat. Autentifică-te din nou.');
      throw new SessionExpired(data.error);
    }
    if (!res.ok) throw new Error(data.error || ('Eroare neașteptată (' + res.status + ').'));
    return data;
  }

  function handleError(err) {
    if (err instanceof SessionExpired) return;
    toast(err && err.message ? err.message : 'A apărut o eroare.', 'error');
  }

  /* ---------------------------------------------------------------- */
  /* Auth                                                              */
  /* ---------------------------------------------------------------- */

  function showLogin(message) {
    state.user = null;
    setView('login');
    if (message) {
      els.loginError.textContent = message;
      els.loginError.hidden = false;
    } else {
      els.loginError.hidden = true;
    }
    var user = els.loginForm.elements.username;
    setTimeout(function () { (user.value ? els.loginForm.elements.password : user).focus(); }, 30);
  }

  els.loginForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    var form = els.loginForm;
    var username = form.elements.username.value.trim();
    var password = form.elements.password.value;
    if (!username || !password) {
      els.loginError.textContent = 'Completează utilizatorul și parola.';
      els.loginError.hidden = false;
      return;
    }
    var button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = 'Se verifică…';
    els.loginError.hidden = true;
    try {
      var data = await api('/login', { method: 'POST', body: { username: username, password: password } });
      form.elements.password.value = '';
      await startApp(data.user);
    } catch (err) {
      els.loginError.textContent = err.message;
      els.loginError.hidden = false;
      form.elements.password.select();
    } finally {
      button.disabled = false;
      button.textContent = 'Intră în cont';
    }
  });

  els.logoutBtn.addEventListener('click', async function () {
    if (state.dirty && !confirm('Ai modificări nesalvate. Ieși oricum?')) return;
    state.dirty = false;
    try { await api('/logout', { method: 'POST' }); } catch (e) { /* ignore */ }
    showLogin();
  });

  async function startApp(user) {
    state.user = user;
    els.barUser.textContent = user || '';
    initEditor();
    await loadPosts();
    route();
  }

  /* ---------------------------------------------------------------- */
  /* Post list                                                         */
  /* ---------------------------------------------------------------- */

  async function loadPosts() {
    var data = await api('/posts');
    state.posts = data.posts || [];
    renderList();
  }

  function renderList() {
    var counts = { all: state.posts.length, published: 0, draft: 0 };
    state.posts.forEach(function (p) { if (p.status === 'published') counts.published++; else counts.draft++; });
    Object.keys(counts).forEach(function (k) {
      var el = document.querySelector('[data-count="' + k + '"]');
      if (el) el.textContent = counts[k];
    });
    document.querySelectorAll('.filter').forEach(function (b) {
      var active = b.getAttribute('data-filter') === state.filter;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', String(active));
    });

    var items = state.posts.filter(function (p) {
      if (state.filter === 'published') return p.status === 'published';
      if (state.filter === 'draft') return p.status !== 'published';
      return true;
    });

    if (!items.length) {
      var empty = state.posts.length
        ? '<h2>Niciun articol aici</h2><p>Schimbă filtrul pentru a vedea celelalte articole.</p>'
        : '<h2>Încă nu ai niciun articol</h2><p>Scrie primul articol despre ce se întâmplă în grădină.</p><a href="#/nou" class="btn btn-green">+ Scrie primul articol</a>';
      els.postList.innerHTML = '<div class="list-empty"><img src="/images/plant.png" alt="" />' + empty + '</div>';
      return;
    }

    els.postList.innerHTML = items.map(function (p) {
      var kind = postState(p);
      var when = kind === 'published' ? 'Publicat pe ' + fmtDate(p.publishedAt)
        : kind === 'scheduled' ? 'Apare pe ' + fmtDate(p.publishedAt, true)
        : 'Modificat pe ' + fmtDate(p.updatedAt);
      var thumb = p.coverImage
        ? '<img src="' + escapeHtml(p.coverImage) + '" alt="" loading="lazy" />'
        : '<img src="/images/logo.png" alt="" class="placeholder" />';
      var view = kind === 'published'
        ? '<a class="icon-btn" href="/blog/' + encodeURIComponent(p.slug) + '" target="_blank" rel="noopener" data-stop>Vezi</a>'
        : '';
      return '<article class="post-row" data-id="' + p.id + '">' +
        '<div class="post-thumb">' + thumb + '</div>' +
        '<div class="post-info"><h2>' + escapeHtml(p.title) + '</h2>' +
        '<p>' + badge(kind) + '<span>' + escapeHtml(when) + '</span></p></div>' +
        '<div class="post-actions">' + view +
        '<button type="button" class="icon-btn" data-edit>Editează</button>' +
        '<button type="button" class="icon-btn danger" data-delete>Șterge</button></div>' +
        '</article>';
    }).join('');
  }

  document.querySelector('.filters').addEventListener('click', function (event) {
    var btn = event.target.closest('.filter');
    if (!btn) return;
    state.filter = btn.getAttribute('data-filter');
    renderList();
  });

  els.postList.addEventListener('click', function (event) {
    var row = event.target.closest('.post-row');
    if (!row) return;
    if (event.target.closest('[data-stop]')) return;
    var id = row.getAttribute('data-id');
    if (event.target.closest('[data-delete]')) {
      var post = state.posts.find(function (p) { return p.id === id; });
      confirmDelete(post);
      return;
    }
    location.hash = '#/articol/' + id;
  });

  async function confirmDelete(post) {
    if (!post) return;
    if (!confirm('Ștergi definitiv articolul „' + post.title + '”?\n\nAcțiunea nu poate fi anulată.')) return;
    try {
      await api('/posts/' + post.id, { method: 'DELETE' });
      toast('Articolul a fost șters.', 'success');
      if (state.current && state.current.id === post.id) {
        state.dirty = false;
        state.current = null;
        navigate('#/');
      }
      await loadPosts();
    } catch (err) { handleError(err); }
  }

  /* ---------------------------------------------------------------- */
  /* Editor                                                            */
  /* ---------------------------------------------------------------- */

  function initEditor() {
    if (state.quill || typeof Quill === 'undefined') return;

    state.quill = new Quill('#editor', {
      theme: 'snow',
      placeholder: 'Scrie articolul aici…',
      modules: {
        toolbar: {
          container: [
            [{ header: [2, 3, false] }],
            ['bold', 'italic', 'underline'],
            [{ list: 'ordered' }, { list: 'bullet' }],
            ['blockquote', 'link'],
            [{ align: [] }],
            ['image', 'video'],
            ['clean']
          ],
          handlers: { image: pickInlineImage }
        },
        uploader: {
          mimetypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
          handler: uploadDroppedImages
        }
      }
    });

    state.quill.on('text-change', function (delta, old, source) {
      if (source === 'user') markDirty();
    });

    var titles = {
      '.ql-bold': 'Îngroșat (Ctrl+B)', '.ql-italic': 'Cursiv (Ctrl+I)', '.ql-underline': 'Subliniat (Ctrl+U)',
      '.ql-list[value="ordered"]': 'Listă numerotată', '.ql-list[value="bullet"]': 'Listă cu buline',
      '.ql-blockquote': 'Citat', '.ql-link': 'Adaugă link', '.ql-image': 'Adaugă imagine',
      '.ql-video': 'Adaugă video YouTube', '.ql-clean': 'Șterge formatarea', '.ql-align': 'Aliniere', '.ql-header': 'Stil text'
    };
    Object.keys(titles).forEach(function (sel) {
      document.querySelectorAll('.ql-toolbar ' + sel).forEach(function (el) { el.setAttribute('title', titles[sel]); });
    });
  }

  function fillEditor(post) {
    state.current = post || null;
    state.slugTouched = Boolean(post);
    els.title.value = post ? post.title : '';
    els.slug.value = post ? post.slug : '';
    els.excerpt.value = post && !post.excerptAuto ? post.excerpt : '';
    els.date.value = post && post.publishedAt ? toLocalInput(post.publishedAt) : '';
    setCover(post ? post.coverImage : '', true);

    if (state.quill) {
      state.quill.setContents(state.quill.clipboard.convert({ html: post ? post.content || '' : '' }), 'silent');
      state.quill.history.clear();
    }

    updateCounts();
    state.dirty = false;
    updateChrome();
    setView('editor');
    autoGrow(); // measure only once the editor is visible
    window.scrollTo(0, 0);
    if (!post) setTimeout(function () { els.title.focus(); }, 30);
  }

  function updateChrome() {
    var kind = postState(state.current);
    var chip = kind === 'new' ? 'Articol nou'
      : kind === 'draft' ? badge('draft')
      : kind === 'scheduled' ? badge('scheduled') + '<span>' + escapeHtml(fmtDate(state.current.publishedAt, true)) + '</span>'
      : badge('published');
    if (state.dirty) chip += '<span class="unsaved">• Modificări nesalvate</span>';
    els.stateChip.innerHTML = chip;

    var isPublished = state.current && state.current.status === 'published';
    els.draftBtn.hidden = Boolean(isPublished);
    els.publishBtn.textContent = isPublished ? 'Salvează modificările' : 'Publică';
    els.dangerZone.hidden = !state.current;
    els.unpublishBtn.hidden = !isPublished;
    els.slugHint.textContent = state.current
      ? 'Atenție: dacă schimbi adresa, linkurile vechi duc automat la cea nouă.'
      : 'Se completează automat din titlu.';
  }

  function markDirty() {
    if (!state.dirty) {
      state.dirty = true;
      updateChrome();
    }
  }

  function setBusy(busy) {
    state.busy = busy;
    [els.previewBtn, els.draftBtn, els.publishBtn].forEach(function (b) { b.disabled = busy; });
  }

  function autoGrow() {
    els.title.style.height = 'auto';
    els.title.style.height = els.title.scrollHeight + 'px';
  }

  function updateCounts() { els.excerptCount.textContent = els.excerpt.value.length; }

  els.title.addEventListener('input', function () {
    autoGrow();
    if (!state.slugTouched) els.slug.value = slugify(els.title.value);
    markDirty();
  });
  els.title.addEventListener('keydown', function (event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (state.quill) state.quill.focus();
    }
  });
  els.slug.addEventListener('input', function () { state.slugTouched = true; markDirty(); });
  els.slug.addEventListener('blur', function () {
    els.slug.value = slugify(els.slug.value) || slugify(els.title.value);
    if (!els.slug.value) state.slugTouched = false;
  });
  els.excerpt.addEventListener('input', function () { updateCounts(); markDirty(); });
  els.date.addEventListener('input', markDirty);
  window.addEventListener('resize', autoGrow);

  /* Cover image */
  function setCover(url, silent) {
    state.cover = url || '';
    els.coverPreview.hidden = !state.cover;
    els.coverEmpty.hidden = Boolean(state.cover);
    els.coverRemove.hidden = !state.cover;
    els.coverBox.classList.toggle('has-image', Boolean(state.cover));
    els.coverPick.textContent = state.cover ? 'Schimbă imaginea' : 'Alege imagine';
    if (state.cover) els.coverPreview.src = state.cover;
    else els.coverPreview.removeAttribute('src');
    if (!silent) markDirty();
  }

  els.coverPick.addEventListener('click', function () { els.coverFile.click(); });
  els.coverRemove.addEventListener('click', function () { setCover(''); });
  els.coverFile.addEventListener('change', async function () {
    var file = els.coverFile.files[0];
    els.coverFile.value = '';
    if (!file) return;
    els.coverPick.disabled = true;
    els.coverPick.textContent = 'Se încarcă…';
    try {
      setCover(await uploadImage(file));
    } catch (err) {
      handleError(err);
      setCover(state.cover, true);
    } finally {
      els.coverPick.disabled = false;
    }
  });

  /* Images */
  async function prepareImage(file) {
    if (!file || !/^image\//.test(file.type)) throw new Error('Fișierul ales nu este o imagine.');
    var direct = ['image/jpeg', 'image/png', 'image/webp'].indexOf(file.type) !== -1;
    if (file.type === 'image/gif') {
      if (file.size > MAX_UPLOAD) throw new Error('GIF-ul este prea mare (maximum 5 MB).');
      return file;
    }

    var bitmap;
    try {
      bitmap = await createImageBitmap(file);
    } catch (e) {
      if (direct && file.size <= MAX_UPLOAD) return file;
      throw new Error('Formatul imaginii nu este acceptat. Folosește o poză JPG sau PNG.');
    }

    var maxSide = 1800;
    var scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && direct && file.size <= 900 * 1024) {
      if (bitmap.close) bitmap.close();
      return file;
    }

    var canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    if (bitmap.close) bitmap.close();

    var blob = await new Promise(function (resolve) { canvas.toBlob(resolve, 'image/jpeg', 0.85); });
    if (!blob) throw new Error('Imaginea nu a putut fi procesată.');
    return blob;
  }

  async function uploadImage(file) {
    var blob = await prepareImage(file);
    if (blob.size > MAX_UPLOAD) throw new Error('Imaginea este prea mare (maximum 5 MB).');
    var data = await api('/upload', { method: 'POST', body: blob });
    return data.url;
  }

  function pickInlineImage() {
    var input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = function () {
      if (input.files[0]) insertImages([input.files[0]], state.quill.getSelection(true));
    };
    input.click();
  }

  function uploadDroppedImages(range, files) {
    insertImages(Array.prototype.slice.call(files), range);
  }

  async function insertImages(files, range) {
    var quill = state.quill;
    var index = range ? range.index : quill.getLength();
    for (var i = 0; i < files.length; i++) {
      toast('Se încarcă imaginea…');
      try {
        var url = await uploadImage(files[i]);
        quill.insertEmbed(index, 'image', url, 'user');
        index += 1;
        quill.setSelection(index, 0, 'silent');
      } catch (err) { handleError(err); }
    }
  }

  // Images pasted as HTML (e.g. from Word) arrive as data: URLs. Upload them
  // before saving so articles never contain huge inline images.
  async function uploadInlineDataImages() {
    var quill = state.quill;
    var imgs = Array.prototype.slice.call(quill.root.querySelectorAll('img[src^="data:"]'));
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      var blot = Quill.find(img);
      if (!blot) continue;
      var blob = await (await fetch(img.getAttribute('src'))).blob();
      var url = await uploadImage(new File([blob], 'imagine', { type: blob.type || 'image/png' }));
      var index = quill.getIndex(blot);
      quill.deleteText(index, 1, 'silent');
      quill.insertEmbed(index, 'image', url, 'silent');
    }
  }

  function editorHtml() {
    var quill = state.quill;
    if (quill.getText().trim() === '' && !quill.root.querySelector('img, iframe')) return '';
    return quill.getSemanticHTML().replace(/&nbsp;/g, ' ').replace(/ /g, ' ');
  }

  function collect(status) {
    return {
      id: state.current ? state.current.id : undefined,
      title: els.title.value.trim(),
      slug: slugify(els.slug.value),
      excerpt: els.excerpt.value.trim(),
      coverImage: state.cover,
      content: editorHtml(),
      status: status,
      publishedAt: els.date.value ? new Date(els.date.value).toISOString() : ''
    };
  }

  async function save(status) {
    if (state.busy) return;
    if (!els.title.value.trim()) {
      toast('Adaugă un titlu articolului.', 'error');
      els.title.focus();
      return;
    }
    setBusy(true);
    try {
      await uploadInlineDataImages();
      var payload = collect(status);
      var data = state.current
        ? await api('/posts/' + state.current.id, { method: 'PUT', body: payload })
        : await api('/posts', { method: 'POST', body: payload });

      var post = data.post;
      var wasNew = !state.current;
      state.current = post;
      state.slugTouched = true;
      els.slug.value = post.slug;
      els.date.value = post.publishedAt ? toLocalInput(post.publishedAt) : '';
      state.dirty = false;
      updateChrome();
      if (wasNew) navigate('#/articol/' + post.id, true);

      var kind = postState(post);
      var link = { href: '/blog/' + encodeURIComponent(post.slug), label: 'Vezi articolul' };
      if (kind === 'published') toast(status === 'published' && wasNew ? 'Articolul a fost publicat!' : 'Modificările au fost salvate și sunt live.', 'success', link);
      else if (kind === 'scheduled') toast('Articolul este programat pentru ' + fmtDate(post.publishedAt, true) + '.', 'success');
      else toast('Ciorna a fost salvată.', 'success');

      loadPosts().catch(function () {});
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  }

  els.draftBtn.addEventListener('click', function () { save('draft'); });
  els.publishBtn.addEventListener('click', function () {
    var willSchedule = els.date.value && new Date(els.date.value).getTime() > Date.now();
    if (!state.current || state.current.status !== 'published') {
      var msg = willSchedule
        ? 'Programezi articolul să apară pe site pe ' + fmtDate(new Date(els.date.value).toISOString(), true) + '?'
        : 'Publici articolul acum? Va fi vizibil imediat pe site.';
      if (!confirm(msg)) return;
    }
    save('published');
  });
  els.unpublishBtn.addEventListener('click', function () {
    if (confirm('Retragi articolul de pe site? Va deveni ciornă și nu va mai fi vizibil vizitatorilor.')) save('draft');
  });
  els.deleteBtn.addEventListener('click', function () { confirmDelete(state.current); });

  els.previewBtn.addEventListener('click', async function () {
    if (state.busy) return;
    if (!els.title.value.trim()) {
      toast('Adaugă un titlu pentru previzualizare.', 'error');
      return;
    }
    var win = window.open('', '_blank');
    if (!win) {
      toast('Browserul a blocat fereastra nouă. Permite ferestrele pop-up pentru acest site.', 'error');
      return;
    }
    win.document.write('<p style="font-family:sans-serif;padding:40px;color:#4f7f28">Se pregătește previzualizarea…</p>');
    setBusy(true);
    try {
      await uploadInlineDataImages();
      var res = await api('/preview', { method: 'POST', body: collect('draft'), raw: true });
      var html = await res.text();
      win.document.open();
      win.document.write(html);
      win.document.close();
    } catch (err) {
      win.close();
      handleError(err);
    } finally {
      setBusy(false);
    }
  });

  document.addEventListener('keydown', function (event) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's' && app.getAttribute('data-view') === 'editor') {
      event.preventDefault();
      save(state.current && state.current.status === 'published' ? 'published' : 'draft');
    }
  });

  window.addEventListener('beforeunload', function (event) {
    if (state.dirty) {
      event.preventDefault();
      event.returnValue = '';
    }
  });

  /* ---------------------------------------------------------------- */
  /* Routing                                                           */
  /* ---------------------------------------------------------------- */

  function navigate(hash, replace) {
    state.ignoreHash = true;
    if (replace) history.replaceState(null, '', hash);
    else location.hash = hash;
    state.lastHash = hash;
    setTimeout(function () { state.ignoreHash = false; }, 0);
  }

  async function route() {
    var hash = location.hash || '#/';
    var leavingEditor = app.getAttribute('data-view') === 'editor';
    if (leavingEditor && state.dirty && hash !== state.lastHash) {
      if (!confirm('Ai modificări nesalvate. Le abandonezi?')) {
        navigate(state.lastHash || '#/', true);
        return;
      }
      state.dirty = false;
    }
    state.lastHash = hash;

    if (hash === '#/nou') {
      fillEditor(null);
      return;
    }

    var match = hash.match(/^#\/articol\/([a-f0-9-]{36})$/);
    if (match) {
      if (state.current && state.current.id === match[1] && app.getAttribute('data-view') === 'editor') return;
      setView('loading');
      try {
        var data = await api('/posts/' + match[1]);
        fillEditor(data.post);
      } catch (err) {
        handleError(err);
        if (!(err instanceof SessionExpired)) navigate('#/', true), showList();
      }
      return;
    }

    showList();
  }

  function showList() {
    state.current = null;
    setView('list');
    renderList();
  }

  window.addEventListener('hashchange', function () {
    if (state.ignoreHash || !state.user) return;
    route();
  });

  /* ---------------------------------------------------------------- */
  /* Boot                                                              */
  /* ---------------------------------------------------------------- */

  (async function boot() {
    if (typeof Quill === 'undefined') {
      setView('login');
      els.loginError.textContent = 'Editorul nu s-a putut încărca. Verifică conexiunea la internet și reîncarcă pagina.';
      els.loginError.hidden = false;
      return;
    }
    try {
      var me = await api('/me');
      if (me.authenticated) {
        await startApp(me.user);
      } else {
        showLogin(me.configured ? '' : 'Contul de administrare nu este configurat încă în Netlify.');
      }
    } catch (err) {
      showLogin(err.message);
    }
  })();
})();
