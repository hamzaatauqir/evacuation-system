/**
 * CWA Website Advertisements — public homepage popup + banner renderer.
 *
 * Reads the server-embedded payload (window.CWA_ADS, JSON injected by
 * render_public_home / the admin preview) and renders:
 *   - a large accessible popup dialog over a dimmed backdrop, and/or
 *   - a smaller banner card inside #cwaAdBannerSlot (below the hero,
 *     before the services grid).
 *
 * Safety model: every visible element is built with document.createElement /
 * textContent / setAttribute — admin-entered content is NEVER interpreted as
 * HTML. Click-through URLs are re-validated here (defence in depth; the
 * server already rejects unsafe schemes). Any thrown error is swallowed so
 * the homepage keeps working without the advertisement.
 *
 * Dismissal persistence (per owner decision #16):
 *   popup:  localStorage  cwa_ad_dismissed:<id>:<content_version>
 *   banner: localStorage  cwa_ad_banner_dismissed:<id>:<content_version>
 *   session frequency uses sessionStorage with the popup key.
 * A new content_version therefore re-shows an ad dismissed at an older
 * version. Preview mode (payload.preview) never reads or writes storage.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.CwaSiteAds = api;
    if (typeof document !== 'undefined') {
      api._autoInit();
    }
  }
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  // ── Pure logic (unit-tested by tests/smoke/site_ads_logic.mjs) ──

  function popupDismissalKey(id, version) {
    return 'cwa_ad_dismissed:' + String(id) + ':' + String(version);
  }

  function bannerDismissalKey(id, version) {
    return 'cwa_ad_banner_dismissed:' + String(id) + ':' + String(version);
  }

  /**
   * Decide whether the popup should show.
   * opts: { localValue, sessionValue, now } — storage reads are injected so
   * this stays pure and testable.
   */
  function shouldShowPopup(popup, opts) {
    if (!popup) return false;
    opts = opts || {};
    var frequency = popup.frequency || 'once_per_version';
    if (frequency === 'every_visit') return true;
    if (frequency === 'once_per_session') return !opts.sessionValue;
    // once_per_version (default)
    if (!opts.localValue) return true;
    var dismissedAt = parseInt(opts.localValue, 10);
    if (isNaN(dismissedAt)) return true;
    var hours = parseInt(popup.dismissalHours, 10);
    if (isNaN(hours) || hours <= 0) return false; // 0 = never re-show this version
    var now = typeof opts.now === 'number' ? opts.now : Date.now();
    return (now - dismissedAt) >= hours * 3600000;
  }

  /**
   * Validate a click-through URL and derive safe link attributes.
   * Returns null when the URL must not be rendered.
   */
  function ctaAttributes(url, newTab, currentHost) {
    var s = String(url || '').trim();
    if (!s) return null;
    var external = false;
    if (s.indexOf('//') === 0) return null; // protocol-relative
    if (s.charAt(0) === '/') {
      external = false;
    } else if (/^https:\/\//i.test(s)) {
      var hostMatch = s.match(/^https:\/\/([^\/?#]+)/i);
      if (!hostMatch) return null;
      var host = hostMatch[1].toLowerCase();
      if (host.indexOf('@') !== -1) return null; // embedded credentials
      external = !currentHost || host.split(':')[0] !== String(currentHost).toLowerCase().split(':')[0];
    } else {
      return null; // javascript:, data:, http:, malformed — never render
    }
    var target = newTab ? '_blank' : '';
    return {
      href: s,
      target: target,
      rel: target === '_blank' ? 'noopener noreferrer' : '',
      external: external
    };
  }

  // ── Storage wrappers (privacy modes may throw) ──────────────────

  function storageGet(store, key) {
    try { return store.getItem(key); } catch (_err) { return null; }
  }

  function storageSet(store, key, value) {
    try { store.setItem(key, value); } catch (_err) { /* best-effort */ }
  }

  // ── DOM builders (createElement + textContent only; admin content
  //    is never parsed as HTML) ─────────────────────────────────────

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null && text !== '') node.textContent = text;
    return node;
  }

  function buildPicture(data, className, eager) {
    if (!data.image) return null;
    var wrap = el('div', className);
    var img;
    if (data.mobileImage) {
      var picture = document.createElement('picture');
      var source = document.createElement('source');
      source.setAttribute('media', '(max-width: 640px)');
      source.setAttribute('srcset', data.mobileImage);
      picture.appendChild(source);
      img = document.createElement('img');
      picture.appendChild(img);
      wrap.appendChild(picture);
    } else {
      img = document.createElement('img');
      wrap.appendChild(img);
    }
    img.setAttribute('src', data.image);
    img.setAttribute('alt', data.alt || '');
    img.setAttribute('loading', eager ? 'eager' : 'lazy');
    img.addEventListener('error', function () {
      // A missing/broken image must never break the layout.
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
    });
    return wrap;
  }

  /**
   * Clicks that must not switch the sound on: anything inside the video
   * player (its controls and the picture handle sound themselves), the close
   * buttons, and the dimmed backdrop.
   */
  function clickClosesOrControls(target) {
    if (!target || !target.closest) return false;
    if (target.classList && target.classList.contains('cwa-ad-overlay')) return true;
    return !!target.closest('.cwa-ad-player, .cwa-ad-close, .cwa-ad-banner-close');
  }

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var ICON_PATHS = {
    play: 'M8 5.14v13.72a1 1 0 0 0 1.52.85l10.8-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14z',
    pause: 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z',
    sound: 'M4 9v6h4l5 4V5L8 9H4zm12.5 3A4.5 4.5 0 0 0 14 7.97v8.06A4.5 4.5 0 0 0 16.5 12zM14 3.23v2.06a7 7 0 0 1 0 13.42v2.06a9 9 0 0 0 0-17.54z',
    muted: 'M4 9v6h4l5 4V5L8 9H4zm12.59 3L14 9.41 15.41 8 18 10.59 20.59 8 22 9.41 19.41 12 22 14.59 20.59 16 18 13.41 15.41 16 14 14.59z',
    expand: 'M4 9V4h5v2H6v3H4zm10-5h6v5h-2V6h-4V4zM4 15h2v3h3v2H4v-5zm14 3v-3h2v5h-5v-2h3z'
  };

  function icon(name) {
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    var path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', ICON_PATHS[name]);
    svg.appendChild(path);
    return svg;
  }

  function setIcon(button, name) {
    if (button.getAttribute('data-icon') === name) return;
    button.setAttribute('data-icon', name);
    while (button.firstChild) button.removeChild(button.firstChild);
    button.appendChild(icon(name));
  }

  function formatTime(seconds) {
    var total = isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
    var secs = total % 60;
    return Math.floor(total / 60) + ':' + (secs < 10 ? '0' : '') + secs;
  }

  /** CSS url() for an admin-supplied media path; quotes/backslashes/newlines escaped. */
  function cssUrl(url) {
    return 'url("' + String(url).replace(/["\\\n\r]/g, function (c) { return encodeURIComponent(c); }) + '")';
  }

  /** Width ÷ height assumed until the video's own size is known (portrait phone video). */
  var DEFAULT_ASPECT = 9 / 16;

  /** Apply a video's shape to its layout container (popup dialog or banner card). */
  function applyAspect(container, aspect) {
    if (!container || !(aspect > 0)) return;
    container.style.setProperty('--ar', aspect.toFixed(4));
    container.setAttribute('data-orient', aspect >= 1.15 ? 'landscape' : 'portrait');
  }

  function playQuietly(video, onRefused) {
    try {
      var p = video.play();
      if (p && p.catch) p.catch(function () { if (onRefused) onRefused(); });
    } catch (_err) {
      if (onRefused) onRefused();
    }
  }

  /**
   * Advertisement video player (popup or banner), with its own controls.
   * Starts with sound when the browser allows it. Browsers block sound until
   * the visitor has clicked or tapped the page, so it may start muted; the
   * sound then switches on at the visitor's first click outside the player
   * (one-shot), or when they tap the picture or "Tap for sound". The
   * placement's image is the cover picture and a soft blurred backdrop. If
   * the video cannot play, it is replaced by the image (onFail). With
   * `deferred`, nothing plays until wrap.cwaStart() is called — the banner
   * uses this to wait for the popup and for visibility. onAspect(width ÷
   * height) lets the caller fit the layout to the video.
   */
  function buildVideo(popup, onFail, deferred, extraClass, onAspect) {
    var wrap = el('div', 'cwa-ad-media cwa-ad-video cwa-ad-player' + (extraClass ? ' ' + extraClass : ''));
    var reduced = false;
    try {
      reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (_err) {}

    var bg = el('div', 'cwa-ad-player-bg');
    bg.setAttribute('aria-hidden', 'true');
    wrap.appendChild(bg);
    if (popup.image) {
      var posterLayer = el('div', 'cwa-ad-player-poster');
      posterLayer.setAttribute('aria-hidden', 'true');
      posterLayer.style.backgroundImage = cssUrl(popup.image);
      wrap.appendChild(posterLayer);
    }

    var video = document.createElement('video');
    video.muted = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('preload', reduced || deferred ? 'metadata' : 'auto');
    if (popup.image) video.setAttribute('poster', popup.image);
    video.setAttribute('aria-label', popup.heading || popup.alt || popup.disclosure || 'Announcement video');
    video.addEventListener('error', function () {
      if (wrap.parentNode) {
        var fallback = onFail();
        if (fallback) wrap.parentNode.replaceChild(fallback, wrap);
        else wrap.parentNode.removeChild(wrap);
      }
    });
    video.setAttribute('src', popup.video);
    wrap.appendChild(video);

    var spinner = el('span', 'cwa-ad-spinner');
    spinner.setAttribute('aria-hidden', 'true');
    wrap.appendChild(spinner);

    var bigPlay = el('button', 'cwa-ad-bigplay');
    bigPlay.setAttribute('type', 'button');
    bigPlay.setAttribute('aria-label', 'Play video');
    bigPlay.appendChild(icon('play'));
    wrap.appendChild(bigPlay);

    var unmute = el('button', 'cwa-ad-unmute');
    unmute.setAttribute('type', 'button');
    unmute.appendChild(icon('muted'));
    unmute.appendChild(el('span', '', 'Tap for sound'));
    wrap.appendChild(unmute);

    var controls = el('div', 'cwa-ad-controls');
    var playBtn = el('button', 'cwa-ad-ctl');
    playBtn.setAttribute('type', 'button');
    var timeNow = el('span', 'cwa-ad-time', '0:00');
    timeNow.setAttribute('aria-hidden', 'true');
    var seek = document.createElement('input');
    seek.className = 'cwa-ad-seek';
    seek.setAttribute('type', 'range');
    seek.setAttribute('min', '0');
    seek.setAttribute('max', '0');
    seek.setAttribute('step', '0.1');
    seek.setAttribute('aria-label', 'Video position');
    seek.value = '0';
    seek.disabled = true;
    var timeTotal = el('span', 'cwa-ad-time', '0:00');
    timeTotal.setAttribute('aria-hidden', 'true');
    var muteBtn = el('button', 'cwa-ad-ctl');
    muteBtn.setAttribute('type', 'button');
    var fullBtn = el('button', 'cwa-ad-ctl');
    fullBtn.setAttribute('type', 'button');
    fullBtn.setAttribute('aria-label', 'Full screen');
    fullBtn.appendChild(icon('expand'));
    controls.appendChild(playBtn);
    controls.appendChild(timeNow);
    controls.appendChild(seek);
    controls.appendChild(timeTotal);
    controls.appendChild(muteBtn);
    controls.appendChild(fullBtn);
    wrap.appendChild(controls);

    var state = reduced || deferred ? 'paused' : 'loading';
    var waiting = false;
    var idle = false;
    var idleTimer = null;
    var pointerType = 'mouse';
    var startedOnce = false;
    var awaitingGesture = false;

    function sync() {
      wrap.setAttribute('data-state', state);
      wrap.setAttribute('data-muted', video.muted ? 'true' : 'false');
      wrap.setAttribute('data-idle', idle && state === 'playing' ? 'true' : 'false');
      wrap.setAttribute('data-waiting', waiting && state !== 'paused' ? 'true' : 'false');
      bigPlay.hidden = !(state === 'paused' || state === 'ended');
      unmute.hidden = !video.muted;
      var playing = state === 'playing';
      setIcon(playBtn, playing ? 'pause' : 'play');
      playBtn.setAttribute('aria-label', playing ? 'Pause video' : 'Play video');
      setIcon(muteBtn, video.muted ? 'muted' : 'sound');
      muteBtn.setAttribute('aria-label', video.muted ? 'Turn sound on' : 'Mute');
    }

    function syncTime() {
      var duration = isFinite(video.duration) ? video.duration : 0;
      var current = Math.min(video.currentTime || 0, duration);
      timeNow.textContent = formatTime(current);
      timeTotal.textContent = formatTime(duration);
      seek.setAttribute('max', String(duration));
      seek.disabled = !duration;
      seek.value = String(current);
      seek.setAttribute('aria-valuetext', formatTime(current) + ' of ' + formatTime(duration));
      seek.style.setProperty('--p', (duration ? Math.min(100, current / duration * 100) : 0).toFixed(2) + '%');
    }

    // Controls fade away while the video plays untouched, and come back on
    // pointer movement, focus or pause.
    function wake() {
      idle = false;
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(function () { idle = true; sync(); }, 2600);
      sync();
    }

    function play() {
      startedOnce = true;
      playQuietly(video, function () { state = 'paused'; sync(); });
    }

    function togglePlay() {
      if (video.paused || video.ended) play();
      else video.pause();
      wake();
    }

    function soundOn() {
      awaitingGesture = false;
      document.removeEventListener('click', onFirstClick, true);
      video.muted = false;
      if (video.paused) play();
      wake();
    }

    function onFirstClick(event) {
      if (clickClosesOrControls(event.target)) return;
      document.removeEventListener('click', onFirstClick, true);
      awaitingGesture = false;
      if (!video.isConnected || !video.muted) return;
      video.muted = false;
      if (video.paused) playQuietly(video);
    }

    function toggleFullscreen() {
      try {
        if (document.fullscreenElement) {
          var exiting = document.exitFullscreen && document.exitFullscreen();
          if (exiting && exiting.catch) exiting.catch(function () {});
        } else if (document.webkitFullscreenElement) {
          if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        } else if (wrap.requestFullscreen) {
          var entering = wrap.requestFullscreen();
          if (entering && entering.catch) entering.catch(function () {});
        } else if (wrap.webkitRequestFullscreen) {
          wrap.webkitRequestFullscreen();
        } else if (video.webkitEnterFullscreen) {
          // iPhone: only the video element itself can go full screen.
          video.webkitEnterFullscreen();
        }
      } catch (_err) { /* full screen is optional */ }
    }

    bigPlay.addEventListener('click', play);
    playBtn.addEventListener('click', togglePlay);
    unmute.addEventListener('click', soundOn);
    muteBtn.addEventListener('click', function () {
      if (video.muted) soundOn();
      else { video.muted = true; wake(); }
    });
    fullBtn.addEventListener('click', toggleFullscreen);
    seek.addEventListener('input', function () {
      var next = parseFloat(seek.value);
      if (isFinite(next)) {
        try { video.currentTime = next; } catch (_err) {}
      }
      syncTime();
      wake();
    });

    // Tapping the picture: sound on if it is still waiting for a gesture; on
    // a touch screen with the controls hidden, just bring them back;
    // otherwise play/pause.
    video.addEventListener('click', function () {
      if (video.muted && awaitingGesture) { soundOn(); return; }
      if (pointerType === 'touch' && idle && !video.paused) { wake(); return; }
      togglePlay();
    });
    wrap.addEventListener('pointerdown', function (event) {
      pointerType = event.pointerType || 'mouse';
    });
    wrap.addEventListener('pointermove', function (event) {
      if (event.pointerType === 'mouse') wake();
    });
    wrap.addEventListener('mouseleave', function () {
      if (state === 'playing') { idle = true; sync(); }
    });

    video.addEventListener('loadedmetadata', function () {
      syncTime();
      if (onAspect && video.videoWidth > 0 && video.videoHeight > 0) {
        try { onAspect(video.videoWidth / video.videoHeight); } catch (_err) {}
      }
    });
    video.addEventListener('durationchange', syncTime);
    video.addEventListener('timeupdate', syncTime);
    video.addEventListener('play', function () { state = 'playing'; wake(); });
    video.addEventListener('playing', function () { waiting = false; state = 'playing'; sync(); });
    video.addEventListener('pause', function () { state = video.ended ? 'ended' : 'paused'; sync(); });
    video.addEventListener('ended', function () { state = 'ended'; sync(); });
    video.addEventListener('waiting', function () { waiting = true; sync(); });
    video.addEventListener('canplay', function () { waiting = false; sync(); });
    video.addEventListener('volumechange', sync);

    wrap.cwaStart = function () {
      if (reduced || startedOnce) return;
      startedOnce = true;
      video.muted = false;
      var attempt;
      try { attempt = video.play(); } catch (_err) { return; }
      if (!attempt || !attempt.catch) return;
      attempt.catch(function (err) {
        if (!err || err.name !== 'NotAllowedError') return;
        // Sound refused until the visitor interacts: play muted for now.
        video.muted = true;
        awaitingGesture = true;
        document.addEventListener('click', onFirstClick, true);
        playQuietly(video, function () { state = 'paused'; sync(); });
      });
    };
    sync();
    if (!deferred) wrap.cwaStart();
    return wrap;
  }

  /** Start a deferred video once at least half of it is on screen. */
  function startWhenVisible(wrap) {
    if (!wrap || !wrap.cwaStart) return;
    if (typeof IntersectionObserver === 'undefined') {
      wrap.cwaStart();
      return;
    }
    var observer = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].isIntersecting) {
          observer.disconnect();
          wrap.cwaStart();
          return;
        }
      }
    }, { threshold: 0.5 });
    observer.observe(wrap);
  }

  function buildLink(label, attrs, className) {
    var link = el('a', className, label);
    link.setAttribute('href', attrs.href);
    if (attrs.target) link.setAttribute('target', attrs.target);
    if (attrs.rel) link.setAttribute('rel', attrs.rel);
    if (attrs.external) {
      var marker = el('span', 'cwa-ad-external');
      marker.setAttribute('aria-hidden', 'true');
      marker.textContent = ' ↗';
      link.appendChild(marker);
      var sr = el('span', 'cwa-sr-only', ' (external website)');
      link.appendChild(sr);
    }
    return link;
  }

  function buildUrduBlock(heading, description) {
    if (!heading && !description) return null;
    var block = el('div', 'cwa-ad-urdu');
    block.setAttribute('dir', 'rtl');
    block.setAttribute('lang', 'ur');
    if (heading) block.appendChild(el('strong', '', heading));
    if (description) block.appendChild(el('p', '', description));
    return block;
  }

  // ── Popup ────────────────────────────────────────────────────────

  function renderPopup(popup, isPreview, onClosed) {
    var overlay = el('div', 'cwa-ad-overlay');
    var dialog = el('div', 'cwa-ad-dialog');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');

    var closeBtn = el('button', 'cwa-ad-close', '✕');
    closeBtn.setAttribute('type', 'button');
    closeBtn.setAttribute('aria-label', 'Close advertisement');
    dialog.appendChild(closeBtn);

    // With a video: the video beside (portrait) or above (landscape, narrow
    // screens) a text panel whose button stays pinned at the bottom.
    var media;
    if (popup.video) {
      dialog.className = 'cwa-ad-dialog cwa-ad-dialog--video';
      applyAspect(dialog, DEFAULT_ASPECT);
      media = buildVideo(popup, function () {
        // The video failed: fall back to the plain picture layout.
        dialog.className = 'cwa-ad-dialog';
        dialog.removeAttribute('data-orient');
        return buildPicture(popup, 'cwa-ad-media', true);
      }, false, '', function (aspect) { applyAspect(dialog, aspect); });
    } else {
      media = buildPicture(popup, 'cwa-ad-media', true);
    }
    if (media) dialog.appendChild(media);

    var body = el('div', 'cwa-ad-body');
    // The button and contact details go here: the pinned panel footer for a
    // video popup, otherwise straight after the text.
    var foot = popup.video ? el('div', 'cwa-ad-panel-foot') : body;
    body.appendChild(el('span', 'cwa-ad-badge', popup.disclosure || 'Announcement'));

    if (popup.heading) {
      var heading = el('h2', 'cwa-ad-heading', popup.heading);
      heading.id = 'cwaAdPopupHeading';
      body.appendChild(heading);
      dialog.setAttribute('aria-labelledby', 'cwaAdPopupHeading');
    } else {
      dialog.setAttribute('aria-label', popup.disclosure || 'Announcement');
    }
    if (popup.description) {
      var desc = el('p', 'cwa-ad-desc', popup.description);
      desc.id = 'cwaAdPopupDesc';
      body.appendChild(desc);
      dialog.setAttribute('aria-describedby', 'cwaAdPopupDesc');
    }
    var urdu = buildUrduBlock(popup.headingUr, popup.descriptionUr);
    if (urdu) body.appendChild(urdu);

    var currentHost = (typeof location !== 'undefined' && location.host) || '';
    if (popup.ctaLabel) {
      var ctaAttrs = ctaAttributes(popup.ctaUrl, popup.ctaNewTab, currentHost);
      if (ctaAttrs) {
        var actions = el('div', 'cwa-ad-actions');
        actions.appendChild(buildLink(popup.ctaLabel, ctaAttrs, 'cwa-btn primary cwa-ad-cta'));
        foot.appendChild(actions);
      }
    }

    var contactRow = el('div', 'cwa-ad-contact-row');
    if (popup.contact) {
      var digits = String(popup.contact).replace(/[^0-9+]/g, '');
      if (digits.length >= 5) {
        var tel = el('a', 'cwa-ad-contact', popup.contact);
        tel.setAttribute('href', 'tel:' + digits);
        contactRow.appendChild(tel);
      } else {
        contactRow.appendChild(el('span', 'cwa-ad-contact', popup.contact));
      }
    }
    if (popup.website) {
      var webAttrs = ctaAttributes(popup.website, true, currentHost);
      if (webAttrs) {
        contactRow.appendChild(buildLink(popup.website, webAttrs, 'cwa-ad-website'));
      }
    }
    if (contactRow.childNodes.length) foot.appendChild(contactRow);

    if (popup.video) {
      var panel = el('div', 'cwa-ad-panel');
      var panelScroll = el('div', 'cwa-ad-panel-scroll');
      panelScroll.appendChild(body);
      panel.appendChild(panelScroll);
      if (foot.childNodes.length) panel.appendChild(foot);
      dialog.appendChild(panel);
    } else {
      dialog.appendChild(body);
    }
    overlay.appendChild(dialog);

    // Focus management: trap Tab inside the dialog, restore focus on close.
    var previousFocus = document.activeElement;
    var closed = false;

    function focusables() {
      return dialog.querySelectorAll(
        'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    }

    function onKeydown(event) {
      if (event.key === 'Escape' || event.key === 'Esc') {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== 'Tab') return;
      var items = focusables();
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    function close() {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKeydown, true);
      var playing = dialog.querySelector('video');
      if (playing) {
        try { playing.pause(); } catch (_err) {}
      }
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      document.body.classList.remove('cwa-ad-open');
      if (!isPreview) {
        storageSet(window.localStorage, popupDismissalKey(popup.id, popup.v), String(Date.now()));
      }
      if (previousFocus && typeof previousFocus.focus === 'function') {
        try { previousFocus.focus(); } catch (_err) {}
      }
      if (onClosed) {
        try { onClosed(); } catch (_err) {}
      }
    }

    closeBtn.addEventListener('click', close);
    overlay.addEventListener('mousedown', function (event) {
      // Backdrop click closes; never the only close mechanism.
      if (event.target === overlay) close();
    });
    document.addEventListener('keydown', onKeydown, true);

    document.body.appendChild(overlay);
    document.body.classList.add('cwa-ad-open');
    if (!isPreview && popup.frequency === 'once_per_session') {
      storageSet(window.sessionStorage, popupDismissalKey(popup.id, popup.v), '1');
    }
    closeBtn.focus();
  }

  // ── Banner ───────────────────────────────────────────────────────

  function renderBanner(banner, isPreview) {
    var slot = document.getElementById('cwaAdBannerSlot');
    if (!slot) return null;
    if (!isPreview && banner.dismissible &&
        storageGet(window.localStorage, bannerDismissalKey(banner.id, banner.v))) {
      return null;
    }

    var card = el('article', 'cwa-campaign-card cwa-ad-banner');
    card.setAttribute('aria-label', (banner.disclosure || 'Announcement') + ': ' + (banner.heading || ''));

    var copy = el('div', 'cwa-ad-banner-copy');
    copy.appendChild(el('span', 'cwa-ad-badge', banner.disclosure || 'Announcement'));
    if (banner.heading) copy.appendChild(el('h2', 'cwa-ad-banner-heading', banner.heading));
    if (banner.description) copy.appendChild(el('p', 'cwa-ad-banner-desc', banner.description));
    var urdu = buildUrduBlock(banner.headingUr, banner.descriptionUr);
    if (urdu) copy.appendChild(urdu);

    if (banner.buttonLabel) {
      var currentHost = (typeof location !== 'undefined' && location.host) || '';
      var attrs = ctaAttributes(banner.buttonUrl, true, currentHost);
      if (attrs) {
        var actions = el('div', 'cwa-ad-actions');
        actions.appendChild(buildLink(banner.buttonLabel, attrs, 'cwa-btn primary'));
        copy.appendChild(actions);
      }
    }
    card.appendChild(copy);

    var bannerVideo = null;
    var media;
    if (banner.video) {
      card.className = 'cwa-campaign-card cwa-ad-banner cwa-ad-banner--video';
      applyAspect(card, DEFAULT_ASPECT);
      bannerVideo = buildVideo(banner, function () {
        // The video failed: fall back to the plain picture layout.
        card.className = 'cwa-campaign-card cwa-ad-banner';
        card.removeAttribute('data-orient');
        return buildPicture(banner, 'cwa-ad-media cwa-ad-banner-media', false);
      }, true, 'cwa-ad-banner-media', function (aspect) { applyAspect(card, aspect); });
      media = bannerVideo;
    } else {
      media = buildPicture(banner, 'cwa-ad-media cwa-ad-banner-media', false);
    }
    if (media) card.appendChild(media);

    if (banner.dismissible) {
      var dismissBtn = el('button', 'cwa-ad-banner-close', '✕');
      dismissBtn.setAttribute('type', 'button');
      dismissBtn.setAttribute('aria-label', 'Dismiss this ' + (banner.disclosure || 'announcement').toLowerCase());
      dismissBtn.addEventListener('click', function () {
        var v = card.querySelector('video');
        if (v) {
          try { v.pause(); } catch (_err) {}
        }
        if (card.parentNode) card.parentNode.removeChild(card);
        if (!isPreview) {
          storageSet(window.localStorage, bannerDismissalKey(banner.id, banner.v), String(Date.now()));
        }
      });
      card.appendChild(dismissBtn);
    }

    slot.appendChild(card);
    return bannerVideo;
  }

  // ── Init ─────────────────────────────────────────────────────────

  function renderPreviewRibbon() {
    var ribbon = el('div', 'cwa-ad-preview-ribbon', 'Preview — not published');
    ribbon.setAttribute('role', 'status');
    document.body.appendChild(ribbon);
  }

  function init(payload) {
    try {
      if (!payload || typeof payload !== 'object') return;
      var isPreview = !!payload.preview;
      if (isPreview) renderPreviewRibbon();

      var bannerVideo = null;
      if (payload.banner) {
        try { bannerVideo = renderBanner(payload.banner, isPreview); } catch (_err) {}
      }
      var popupShown = false;
      if (payload.popup) {
        var show = isPreview || shouldShowPopup(payload.popup, {
          localValue: storageGet(window.localStorage,
            popupDismissalKey(payload.popup.id, payload.popup.v)),
          sessionValue: storageGet(window.sessionStorage,
            popupDismissalKey(payload.popup.id, payload.popup.v)),
          now: Date.now()
        });
        if (show) {
          try {
            // The banner video waits until the popup closes: never two at once.
            renderPopup(payload.popup, isPreview, function () { startWhenVisible(bannerVideo); });
            popupShown = true;
          } catch (_err) {}
        }
      }
      if (!popupShown) startWhenVisible(bannerVideo);
    } catch (_err) {
      // Advertisement failures must never affect the homepage.
    }
  }

  function _autoInit() {
    function run() { init(window.CWA_ADS); }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', run);
    } else {
      run();
    }
  }

  return {
    popupDismissalKey: popupDismissalKey,
    bannerDismissalKey: bannerDismissalKey,
    shouldShowPopup: shouldShowPopup,
    ctaAttributes: ctaAttributes,
    init: init,
    _autoInit: _autoInit
  };
});
