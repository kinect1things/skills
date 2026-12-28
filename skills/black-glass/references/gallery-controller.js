/* SPDX-License-Identifier: MIT */
/* Black Glass Studio — Interactive Point-and-Click Gallery Controller (Strict-CSP) */
(function () {
  'use strict';

  var state = {
    tpl: '01-product-hub',
    title: '01 · Product Hub',
    desc: '',
    glass: 'dark',
    bg: 'topology-horizon',
    vp: 'desktop'
  };

  function buildUrl() {
    return './' + state.tpl + '.html?glass=' + encodeURIComponent(state.glass) + '&bg=' + encodeURIComponent(state.bg);
  }

  function buildApplyCmd() {
    return 'bash scripts/apply-template.sh ' + state.tpl + ' ./my-app --glass ' + state.glass + ' --bg ' + state.bg;
  }

  function buildAgentPrompt() {
    return 'Use the black-glass skill template ' + state.tpl + ' (' + state.glass + ' glass, ' + state.bg + ' backdrop, strict-CSP zero-CDN CSS) for this view.';
  }

  function syncUi(reloadFrame) {
    var root = document.getElementById('gallery-root');
    if (root) {
      root.setAttribute('data-glass', state.glass);
      root.setAttribute('data-bg', state.bg);
    }

    var titleEl = document.getElementById('gal-title');
    var descEl = document.getElementById('gal-desc');
    var cmdEl = document.getElementById('gal-cmd');
    var openEl = document.getElementById('gal-open-full');
    var frame = document.getElementById('gal-frame');
    var wrap = document.getElementById('gal-frame-wrap');

    if (titleEl) titleEl.textContent = state.title;
    if (descEl && state.desc) descEl.textContent = state.desc;
    if (cmdEl) cmdEl.textContent = buildApplyCmd();
    if (openEl) openEl.setAttribute('href', buildUrl());
    if (wrap) wrap.classList.toggle('is-tablet', state.vp === 'tablet');

    document.querySelectorAll('[data-gal-tpl]').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-gal-tpl') === state.tpl);
    });
    document.querySelectorAll('[data-gal-glass]').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-gal-glass') === state.glass);
    });
    document.querySelectorAll('[data-gal-bg]').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-gal-bg') === state.bg);
    });
    document.querySelectorAll('[data-gal-vp]').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-gal-vp') === state.vp);
    });

    if (frame) {
      if (reloadFrame) {
        frame.setAttribute('src', buildUrl());
      } else if (frame.contentWindow) {
        frame.contentWindow.postMessage({ type: 'bgc-theme', glass: state.glass, bg: state.bg }, '*');
      }
    }
  }

  function copyWithFeedback(button, text) {
    var orig = button.textContent;
    function done() {
      button.textContent = 'Copied';
      window.setTimeout(function () {
        button.textContent = orig;
      }, 1400);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () {
        button.textContent = 'Select CLI box';
        window.setTimeout(function () { button.textContent = orig; }, 1600);
      });
    } else {
      done();
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.addEventListener('click', function (e) {
      var tplBtn = e.target.closest('[data-gal-tpl]');
      if (tplBtn) {
        state.tpl = tplBtn.getAttribute('data-gal-tpl');
        state.title = tplBtn.getAttribute('data-gal-title') || state.tpl;
        state.desc = tplBtn.getAttribute('data-gal-desc') || '';
        var defBg = tplBtn.getAttribute('data-gal-default-bg');
        if (defBg) state.bg = defBg;
        syncUi(true);
        return;
      }

      var glassBtn = e.target.closest('[data-gal-glass]');
      if (glassBtn) {
        state.glass = glassBtn.getAttribute('data-gal-glass');
        syncUi(false);
        return;
      }

      var bgBtn = e.target.closest('[data-gal-bg]');
      if (bgBtn) {
        state.bg = bgBtn.getAttribute('data-gal-bg');
        syncUi(false);
        return;
      }

      var vpBtn = e.target.closest('[data-gal-vp]');
      if (vpBtn) {
        state.vp = vpBtn.getAttribute('data-gal-vp');
        syncUi(false);
      }
    });

    var copyCmdBtn = document.getElementById('gal-copy-cmd');
    if (copyCmdBtn) {
      copyCmdBtn.addEventListener('click', function () {
        copyWithFeedback(copyCmdBtn, buildApplyCmd());
      });
    }

    var copyPromptBtn = document.getElementById('gal-copy-prompt');
    if (copyPromptBtn) {
      copyPromptBtn.addEventListener('click', function () {
        copyWithFeedback(copyPromptBtn, buildAgentPrompt());
      });
    }

    syncUi(false);
  });
})();
