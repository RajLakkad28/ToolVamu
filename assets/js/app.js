/**
 * ToolJiva — Shared App Utilities & Navigation Behaviors
 */
window.TOOLJIVA_UI = (function () {
  let toastTimer = null;

  function showToast(message) {
    let toast = document.getElementById('tj-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'tj-toast';
      toast.className = 'toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove('show');
    }, 2400);
  }

  async function copyText(text, successMsg) {
    if (!text) {
      showToast('Nothing to copy yet.');
      return false;
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      showToast(successMsg || 'Copied to clipboard');
      return true;
    } catch (_) {
      showToast('Unable to copy. Please copy manually.');
      return false;
    }
  }

  function downloadFile(filename, content, mimeType) {
    if (!content) {
      showToast('Nothing to download yet.');
      return;
    }
    const blob = new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    showToast('Downloaded ' + filename);
  }

  function setStatus(el, type, message) {
    if (!el) return;
    if (!message) {
      el.className = 'tool-status';
      el.textContent = '';
      return;
    }
    el.className = 'tool-status visible ' + (type === 'error' ? 'error' : 'success');
    el.textContent = message;
  }

  function renderToolCard(tool) {
    const iconSvg = (window.TOOLJIVA_ICONS && window.TOOLJIVA_ICONS[tool.icon]) || window.TOOLJIVA_ICONS.code;
    const href = tool.live ? '/tools/' + tool.slug : '/tools/?q=' + encodeURIComponent(tool.name);
    const badge = tool.live
      ? '<span class="badge badge-live">Live</span>'
      : '<span class="badge badge-soon">Planned</span>';
    const cta = tool.live ? 'Open Tool →' : 'View in Roadmap →';
    return (
      '<a class="tool-card" href="' + href + '">' +
      '<div class="tool-card-top">' +
      '<span class="tool-icon" aria-hidden="true">' + iconSvg + '</span>' +
      badge +
      '</div>' +
      '<h3>' + tool.name + '</h3>' +
      '<p>' + tool.description + '</p>' +
      '<div class="tool-card-footer"><span>' + cta + '</span></div>' +
      '</a>'
    );
  }

  function debounce(fn, delay) {
    let timer = null;
    return function () {
      const args = arguments;
      const ctx = this;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(ctx, args); }, delay);
    };
  }

  function checkFileSize(file, maxMB, statusEl) {
    if (!file) return false;
    const limit = (maxMB || 10) * 1024 * 1024;
    if (file.size > limit) {
      const msg = 'File "' + file.name + '" (' + (file.size / 1048576).toFixed(1) + ' MB) exceeds the safe ' + maxMB + ' MB browser limit.';
      if (statusEl) setStatus(statusEl, 'error', msg);
      else showToast(msg);
      return false;
    }
    return true;
  }

  function checkTextSize(text, maxChars, statusEl) {
    if (text && text.length > maxChars) {
      const msg = 'Input is very large (' + text.length.toLocaleString() + ' chars). Safe limit for this tool is ' + maxChars.toLocaleString() + ' chars to keep your browser responsive.';
      if (statusEl) setStatus(statusEl, 'error', msg);
      else showToast(msg);
      return false;
    }
    return true;
  }

  return { showToast, copyText, downloadFile, setStatus, renderToolCard, debounce, checkFileSize, checkTextSize };
})();

document.addEventListener('DOMContentLoaded', function () {
  function isFileAccepted(file, acceptAttr) {
    if (!acceptAttr || !acceptAttr.trim()) return true;
    const tokens = acceptAttr.split(',').map(function (t) { return t.trim().toLowerCase(); }).filter(Boolean);
    if (!tokens.length) return true;
    const name = (file.name || '').toLowerCase();
    const type = (file.type || '').toLowerCase();
    return tokens.some(function (tok) {
      if (tok === 'image/*') return type.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|bmp|ico|avif)$/i.test(name);
      if (tok === 'text/*') return type.startsWith('text/');
      if (tok.startsWith('.')) return name.endsWith(tok);
      return type === tok;
    });
  }

  // Mobile drawer toggle
  const menuBtn = document.getElementById('mobile-menu-btn');
  const drawer = document.getElementById('mobile-drawer');
  if (menuBtn && drawer) {
    menuBtn.addEventListener('click', function () {
      const open = drawer.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', String(open));
      document.body.style.overflow = open ? 'hidden' : '';
    });
  }

  // Dropdown click toggle for touch/keyboard
  document.querySelectorAll('.nav-dropdown').forEach(function (dd) {
    const trigger = dd.querySelector('.nav-dropdown-trigger');
    if (!trigger) return;
    trigger.addEventListener('click', function (e) {
      e.stopPropagation();
      const wasOpen = dd.classList.contains('open');
      document.querySelectorAll('.nav-dropdown.open').forEach(function (other) {
        other.classList.remove('open');
      });
      dd.classList.toggle('open', !wasOpen);
      trigger.setAttribute('aria-expanded', String(!wasOpen));
    });
  });

  document.addEventListener('click', function () {
    document.querySelectorAll('.nav-dropdown.open').forEach(function (other) {
      other.classList.remove('open');
      const t = other.querySelector('.nav-dropdown-trigger');
      if (t) t.setAttribute('aria-expanded', 'false');
    });
  });

  // Record recent tool & enhance tool workspace if page declares data-tool-slug
  const toolSlug = document.body.getAttribute('data-tool-slug');
  if (toolSlug && window.TOOLJIVA_FAVORITES) {
    window.TOOLJIVA_FAVORITES.recordRecent(toolSlug);

    // Inject Save/Favorite button into .tool-meta-bar
    const metaBar = document.querySelector('.tool-meta-bar');
    if (metaBar && !metaBar.querySelector('.btn-fav')) {
      const favBtn = document.createElement('button');
      favBtn.type = 'button';
      favBtn.className = 'btn-fav';
      function syncFav() {
        const active = window.TOOLJIVA_FAVORITES.isFavorite(toolSlug);
        favBtn.classList.toggle('active', active);
        favBtn.setAttribute('aria-pressed', String(active));
        favBtn.innerHTML =
          '<svg viewBox="0 0 24 24" fill="' + (active ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>' +
          '<span>' + (active ? 'Saved' : 'Save Tool') + '</span>';
      }
      favBtn.addEventListener('click', function () {
        const added = window.TOOLJIVA_FAVORITES.toggleFavorite(toolSlug);
        syncFav();
        window.TOOLJIVA_UI.showToast(added ? 'Saved to favorites' : 'Removed from favorites');
      });
      syncFav();
      metaBar.appendChild(favBtn);
    }

    // Add drag-and-drop file support to any tool workspace containing a file input
    const workspace = document.querySelector('.tool-workspace');
    const fileInput = workspace ? workspace.querySelector('input[type="file"]') : null;
    if (workspace) {
      workspace.querySelectorAll('[data-drop-trigger]').forEach(function (zone) {
        const targetId = zone.getAttribute('data-drop-trigger');
        const targetInput = targetId ? document.getElementById(targetId) : fileInput;
        if (!targetInput) return;
        zone.addEventListener('click', function () { targetInput.click(); });
        zone.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            targetInput.click();
          }
        });
      });
    }
    if (workspace && fileInput) {
      let dragDepth = 0;
      ['dragenter', 'dragover'].forEach(function (ev) {
        workspace.addEventListener(ev, function (e) {
          e.preventDefault();
          e.stopPropagation();
          if (ev === 'dragenter') dragDepth++;
          workspace.classList.add('drop-active');
        });
      });
      ['dragleave', 'drop'].forEach(function (ev) {
        workspace.addEventListener(ev, function (e) {
          e.preventDefault();
          e.stopPropagation();
          if (ev === 'dragleave') dragDepth = Math.max(0, dragDepth - 1);
          else dragDepth = 0;
          if (dragDepth === 0) workspace.classList.remove('drop-active');
        });
      });
      workspace.addEventListener('drop', function (e) {
        const files = e.dataTransfer && e.dataTransfer.files;
        if (!files || !files.length) return;
        const acceptAttr = fileInput.getAttribute('accept') || '';
        const allFiles = Array.from(files);
        const accepted = allFiles.filter(function (f) { return isFileAccepted(f, acceptAttr); });
        const wsStatus = workspace.querySelector('#tool-status');
        if (!accepted.length) {
          const msg = 'Unsupported file type' + (acceptAttr ? ' (accepted: ' + acceptAttr + ').' : '.');
          if (wsStatus) window.TOOLJIVA_UI.setStatus(wsStatus, 'error', msg);
          window.TOOLJIVA_UI.showToast(msg);
          return;
        }
        if (accepted.length < allFiles.length) {
          window.TOOLJIVA_UI.showToast('Skipped ' + (allFiles.length - accepted.length) + ' unsupported file(s).');
        }
        let chosen = accepted;
        if (!fileInput.multiple && accepted.length > 1) {
          chosen = [accepted[0]];
          window.TOOLJIVA_UI.showToast('Single-file tool: loaded "' + accepted[0].name + '".');
        }
        try {
          let transferList = chosen;
          if (typeof DataTransfer === 'function') {
            const dt = new DataTransfer();
            chosen.forEach(function (f) { dt.items.add(f); });
            transferList = dt.files;
          }
          fileInput.files = transferList;
          fileInput.dispatchEvent(new Event('change', { bubbles: true }));
        } catch (_) {
          window.TOOLJIVA_UI.showToast('Please select the file using the file picker.');
        }
      });
    }

    // Add live status footer strip + Fullscreen Focus Mode toggle on every .tool-workspace
    if (workspace && !workspace.querySelector('.tool-workspace-footer')) {
      const footer = document.createElement('div');
      footer.className = 'tool-workspace-footer';
      const primaryTextarea = workspace.querySelector('textarea');

      const left = document.createElement('div');
      left.className = 'twf-group';
      const privacyBadge = document.createElement('span');
      privacyBadge.innerHTML = '<span class="twf-dot"></span>Local browser processing';
      left.appendChild(privacyBadge);

      const telemetry = document.createElement('span');
      telemetry.className = 'font-mono';
      telemetry.style.fontSize = '0.74rem';
      function updateTelemetry() {
        if (!primaryTextarea) return;
        const val = primaryTextarea.value || '';
        const len = val.length;
        // Fast line count without allocating a giant array on 500KB+ text
        let lines = len ? 1 : 0;
        if (len <= 250000) {
          for (let i = 0; i < len; i++) if (val.charCodeAt(i) === 10) lines++;
        } else {
          lines = '~' + Math.round(len / 60).toLocaleString();
        }
        const bytes = len <= 200000 ? new Blob([val]).size : len;
        telemetry.textContent = lines + ' lines · ' + len.toLocaleString() + ' chars · ' + bytes.toLocaleString() + (len > 200000 ? '+ B' : ' B');
      }
      if (primaryTextarea) {
        let telTimer = null;
        primaryTextarea.addEventListener('input', function () {
          if ((primaryTextarea.value || '').length > 8000) {
            clearTimeout(telTimer);
            telTimer = setTimeout(updateTelemetry, 160);
          } else {
            updateTelemetry();
          }
        });
        updateTelemetry();
        left.appendChild(telemetry);
      }

      const right = document.createElement('div');
      right.className = 'twf-group';
      const expandBtn = document.createElement('button');
      expandBtn.type = 'button';
      expandBtn.className = 'btn-expand';
      expandBtn.innerHTML = '<span>⤢ Expand</span>';

      const backdrop = document.createElement('div');
      backdrop.className = 'workspace-backdrop';
      document.body.appendChild(backdrop);

      function toggleExpand(force) {
        const next = typeof force === 'boolean' ? force : !workspace.classList.contains('is-expanded');
        workspace.classList.toggle('is-expanded', next);
        backdrop.classList.toggle('open', next);
        document.body.style.overflow = next ? 'hidden' : '';
        expandBtn.innerHTML = next ? '<span>✕ Exit Focus</span>' : '<span>⤢ Expand</span>';
      }
      expandBtn.addEventListener('click', function () { toggleExpand(); });
      backdrop.addEventListener('click', function () { toggleExpand(false); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && workspace.classList.contains('is-expanded')) toggleExpand(false);
      });

      right.appendChild(expandBtn);
      footer.appendChild(left);
      footer.appendChild(right);
      workspace.appendChild(footer);
    }

    // Inline visual feedback on any Copy button inside tool workspace
    if (workspace) {
      workspace.querySelectorAll('button[id^="btn-copy"]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const origHtml = btn.innerHTML;
          if (!btn.style.minWidth) {
            const w = btn.getBoundingClientRect().width;
            if (w > 0) btn.style.minWidth = Math.ceil(w) + 'px';
          }
          btn.classList.add('is-copied');
          btn.textContent = '✓ Copied';
          setTimeout(function () {
            btn.classList.remove('is-copied');
            btn.innerHTML = origHtml;
          }, 1400);
        });
      });

      // Inject subtle "Wrap" toggle on code output labels when paired with .tool-output-box
      workspace.querySelectorAll('.tool-pane').forEach(function (pane) {
        const lbl = pane.querySelector('.tool-label');
        const box = pane.querySelector('.tool-output-box');
        if (lbl && box && !lbl.querySelector('.btn-wrap-toggle') && !lbl.querySelector('.view-tabs')) {
          const wrapBtn = document.createElement('button');
          wrapBtn.type = 'button';
          wrapBtn.className = 'btn-wrap-toggle active';
          wrapBtn.title = 'Toggle line wrapping';
          wrapBtn.textContent = 'Wrap: On';
          wrapBtn.addEventListener('click', function () {
            const noWrap = box.classList.toggle('no-wrap');
            wrapBtn.classList.toggle('active', !noWrap);
            wrapBtn.textContent = noWrap ? 'Wrap: Off' : 'Wrap: On';
          });
          lbl.appendChild(wrapBtn);
        }
      });

      // Global Primary Action Placement & Tactile State Feedback (all 50 tools)
      // Dual-pane tools → Center Action Rail (Input → Action → Output)
      // Single-pane tools → Dedicated Horizontal Action Bar below input/options
      const toolbar = workspace.querySelector('.tool-toolbar');
      const bodyEl = workspace.querySelector('.tool-body');
      const primaryBtn = toolbar ? toolbar.querySelector('button.btn-primary') : null;
      if (toolbar && bodyEl && primaryBtn && !workspace.querySelector('.tool-action-bar') && !workspace.querySelector('.tool-center-actions')) {
        // Skip relocating result-only buttons (Copy / Download stay anchored in the toolbar)
        const isResultOnly = /^btn-(copy|download)/i.test(primaryBtn.id || '') || /^(copy|download)\b/i.test((primaryBtn.textContent || '').trim());
        if (!isResultOnly) {
          const dualPanes = bodyEl.querySelector('.tool-panes');
          const statusEl = bodyEl.querySelector('#tool-status');
          const firstGroup = toolbar.querySelector('.tool-toolbar-group');
          const pairedIds = ['btn-minify-quick', 'btn-minify', 'btn-decode', 'btn-repair', 'btn-rev-words', 'btn-rev-lines', 'btn-swap'];
          // JWT Decoder's dual panes are Header | Payload (input sits above them), so use horizontal bar
          const allowCenterRail = dualPanes && dualPanes.children.length === 2 && toolSlug !== 'jwt-decoder';

          if (allowCenterRail) {
            // Desktop: Center vertical rail between Input & Output (Mobile: stacked row between panes)
            const rail = document.createElement('div');
            rail.className = 'tool-center-actions';
            rail.setAttribute('aria-label', 'Primary tool actions');

            const arrow = document.createElement('span');
            arrow.className = 'tool-center-arrow';
            arrow.setAttribute('aria-hidden', 'true');
            arrow.textContent = '→';
            rail.appendChild(arrow);

            rail.appendChild(primaryBtn);

            if (firstGroup) {
              pairedIds.forEach(function (secId) {
                const sec = firstGroup.querySelector('#' + secId);
                if (sec && sec !== primaryBtn) rail.appendChild(sec);
              });
            }

            dualPanes.classList.add('has-center-actions');
            dualPanes.insertBefore(rail, dualPanes.children[1]);
          } else {
            // Single-pane tools (and JWT Decoder): horizontal action bar between input and output
            const actionBar = document.createElement('div');
            actionBar.className = 'tool-action-bar';
            const btnGroup = document.createElement('div');
            btnGroup.className = 'tool-action-bar-buttons';

            btnGroup.appendChild(primaryBtn);
            if (firstGroup) {
              pairedIds.forEach(function (secId) {
                const sec = firstGroup.querySelector('#' + secId);
                if (sec && sec !== primaryBtn) btnGroup.appendChild(sec);
              });
            }

            const hint = document.createElement('span');
            hint.className = 'tool-action-hint';
            const hasTextarea = Boolean(bodyEl.querySelector('textarea'));
            hint.textContent = hasTextarea ? 'Tip: Paste your input above, then click to run · 100% local' : 'Runs instantly inside your browser · Zero uploads';

            actionBar.appendChild(btnGroup);
            actionBar.appendChild(hint);

            if (toolSlug === 'jwt-decoder' && dualPanes) bodyEl.insertBefore(actionBar, dualPanes);
            else if (statusEl) bodyEl.insertBefore(actionBar, statusEl);
            else bodyEl.appendChild(actionBar);
          }

          // Smart action state feedback helper (zero layout shift)
          const origLabel = primaryBtn.textContent.trim();
          const successVerb = (function (txt) {
            const l = txt.toLowerCase();
            if (l.includes('format')) return '✓ Formatted';
            if (l.includes('minif')) return '✓ Minified';
            if (l.includes('encode')) return '✓ Encoded';
            if (l.includes('decode')) return '✓ Decoded';
            if (l.includes('generat') || l.includes('regenerat')) return '✓ Generated';
            if (l.includes('compar')) return '✓ Compared';
            if (l.includes('replac')) return '✓ Replaced';
            if (l.includes('sort')) return '✓ Sorted';
            if (l.includes('clean')) return '✓ Cleaned';
            if (l.includes('dedup') || l.includes('duplicate')) return '✓ Removed Duplicates';
            if (l.includes('revers')) return '✓ Reversed';
            if (l.includes('parse')) return '✓ Parsed';
            if (l.includes('analyz')) return '✓ Analyzed';
            if (l.includes('hash') || l.includes('comput')) return '✓ Computed';
            if (l.includes('convert')) return '✓ Converted';
            if (l.includes('calculat')) return '✓ Calculated';
            if (l.includes('resiz')) return '✓ Resized';
            if (l.includes('crop')) return '✓ Cropped';
            if (l.includes('view')) return '✓ Loaded Table';
            return '✓ Done';
          })(origLabel);

          let feedbackTimer = null;
          let lastClickTime = 0;

          primaryBtn.addEventListener('click', function () {
            lastClickTime = Date.now();
            // Lock min-width before changing text so neighboring buttons never jump
            if (!primaryBtn.style.minWidth) {
              primaryBtn.style.minWidth = Math.ceil(primaryBtn.getBoundingClientRect().width) + 'px';
            }
          });

          function flashState(kind) {
            clearTimeout(feedbackTimer);
            primaryBtn.classList.remove('btn-state-success', 'btn-state-error');
            void primaryBtn.offsetWidth; // restart shake animation if repeated error
            if (kind === 'success') {
              primaryBtn.classList.add('btn-state-success');
              primaryBtn.textContent = successVerb;
            } else if (kind === 'error') {
              primaryBtn.classList.add('btn-state-error');
              primaryBtn.textContent = '✕ Check Input';
            }
            feedbackTimer = setTimeout(function () {
              primaryBtn.classList.remove('btn-state-success', 'btn-state-error');
              primaryBtn.textContent = origLabel;
            }, kind === 'error' ? 1700 : 1450);
          }

          if (statusEl && typeof MutationObserver === 'function') {
            const obs = new MutationObserver(function () {
              // Only react right after a user clicked the primary button (avoids noisy flashes on passive load)
              if (Date.now() - lastClickTime > 2500) return;
              if (statusEl.classList.contains('success')) flashState('success');
              else if (statusEl.classList.contains('error')) flashState('error');
            });
            obs.observe(statusEl, { attributes: true, attributeFilter: ['class', 'textContent'], childList: true });
          } else {
            // Fallback for tools without #tool-status
            primaryBtn.addEventListener('click', function () { flashState('success'); });
          }
        }
      }
    }
  }

  // Render "Your Recent / Saved Tools" bar inside /tools/ directory if present
  const dirGrid = document.getElementById('dir-grid');
  if (dirGrid && window.TOOLJIVA_FAVORITES && window.TOOLJIVA_TOOLS) {
    const savedSlugs = window.TOOLJIVA_FAVORITES.getFavorites();
    const recentSlugs = window.TOOLJIVA_FAVORITES.getRecent().filter(function (s) { return !savedSlugs.includes(s); });
    const combined = savedSlugs.concat(recentSlugs).slice(0, 6);
    if (combined.length) {
      const strip = document.createElement('div');
      strip.className = 'recent-strip';
      const label = document.createElement('span');
      label.className = 'recent-strip-label';
      label.textContent = savedSlugs.length ? 'Saved & Recent:' : 'Recent Tools:';
      strip.appendChild(label);
      combined.forEach(function (slug) {
        const t = window.TOOLJIVA_TOOLS.find(function (x) { return x.slug === slug; });
        if (!t) return;
        const a = document.createElement('a');
        a.className = 'chip';
        a.href = '/tools/' + t.slug;
        a.textContent = (savedSlugs.includes(slug) ? '★ ' : '') + t.name;
        strip.appendChild(a);
      });
      dirGrid.parentNode.insertBefore(strip, dirGrid);
    }
  }

  // OS-aware shortcut indicator (⌘ on macOS, Ctrl elsewhere)
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');
  const modKey = isMac ? '⌘' : 'Ctrl';
  document.querySelectorAll('.search-trigger kbd, .hero-search-kbd').forEach(function (kbd) {
    if (/Ctrl\s*K/i.test(kbd.textContent || '')) kbd.textContent = isMac ? '⌘ K' : 'Ctrl K';
  });

  // Set current year in footer
  document.querySelectorAll('[data-current-year]').forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });

  // Global tool workspace shortcuts (Ctrl/Cmd+Shift+C to copy, Ctrl/Cmd+Enter to run, Smart Detection, Auto-Format on Paste)
  if (toolSlug) {
    const workspace = document.querySelector('.tool-workspace');
    const bodyEl = workspace ? workspace.querySelector('.tool-body') : null;
    const footerRight = workspace ? workspace.querySelector('.tool-workspace-footer .twf-group:last-child') : null;
    const copyBtn = workspace ? workspace.querySelector('button[id^="btn-copy"]') : null;
    const primaryAction = workspace ? workspace.querySelector('#btn-format, #btn-minify, #btn-encode, #btn-generate, #btn-compare, #btn-replace, #btn-sort, #btn-clean, #btn-dedup, #btn-parse, #btn-analyze, #btn-hash, #btn-calc, #btn-resize, #btn-crop') : null;

    if (footerRight) {
      const kbdHint = document.createElement('span');
      kbdHint.style.display = 'inline-flex';
      kbdHint.style.gap = '6px';
      kbdHint.style.alignItems = 'center';
      if (primaryAction) kbdHint.innerHTML += '<span class="kbd-chip">' + modKey + '+Enter</span>';
      if (copyBtn) kbdHint.innerHTML += '<span class="kbd-chip">' + modKey + '+Shift+C</span>';
      if (kbdHint.innerHTML) footerRight.insertBefore(kbdHint, footerRight.firstChild);
    }

    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'c' && copyBtn) {
        e.preventDefault();
        copyBtn.click();
      } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === 'Enter' && primaryAction) {
        // Avoid double-firing if textarea itself already handled Ctrl+Enter
        if (!e.defaultPrevented && document.activeElement && document.activeElement.tagName !== 'TEXTAREA') {
          e.preventDefault();
          primaryAction.click();
        }
      }
    });

    // Auto-run on paste for formatter/parser tools (skipped safely if pasted input is huge > 500KB)
    const autoPasteTools = new Set(['json-formatter', 'json-minifier', 'xml-formatter', 'html-formatter', 'css-formatter', 'js-formatter', 'sql-formatter', 'url-parser']);
    const mainInput = bodyEl ? bodyEl.querySelector('textarea, input[type="url"]') : null;
    if (mainInput && autoPasteTools.has(toolSlug) && primaryAction) {
      mainInput.addEventListener('paste', function () {
        setTimeout(function () {
          const val = (mainInput.value || '').trim();
          if (val && val.length <= 500000) primaryAction.click();
        }, 60);
      });
    }

    // DevToys-style Smart Format Detection Banner (bounded length to prevent blocking on big pastes)
    if (mainInput && bodyEl) {
      let detectBar = null;
      function clearDetect() { if (detectBar) { detectBar.remove(); detectBar = null; } }
      function showDetect(label, targetSlug) {
        clearDetect();
        detectBar = document.createElement('div');
        detectBar.className = 'smart-detect-bar';
        detectBar.innerHTML =
          '<span>Smart Detection: this looks like <strong>' + label + '</strong>.</span>' +
          '<span class="smart-detect-actions">' +
          '<a class="btn btn-primary btn-sm" href="/tools/' + targetSlug + '">Open Tool →</a>' +
          '<button class="btn btn-ghost btn-sm" type="button" aria-label="Dismiss">✕</button>' +
          '</span>';
        detectBar.querySelector('button').addEventListener('click', clearDetect);
        bodyEl.insertBefore(detectBar, bodyEl.firstChild);
      }

      mainInput.addEventListener('paste', function () {
        setTimeout(function () {
          const v = (mainInput.value || '').trim();
          if (!v || v.length < 12 || v.length > 250000) { clearDetect(); return; }
          if (toolSlug !== 'jwt-decoder' && v.length < 8192 && /^eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*$/.test(v.replace(/^Bearer\s+/i, ''))) {
            showDetect('a JWT Token', 'jwt-decoder');
          } else if (toolSlug !== 'json-formatter' && toolSlug !== 'json-minifier' && toolSlug !== 'text-diff-checker' && (v.startsWith('{') || v.startsWith('[')) && v.length > 15) {
            try { JSON.parse(v); showDetect('JSON data', 'json-formatter'); } catch (_) { clearDetect(); }
          } else if (toolSlug !== 'xml-formatter' && toolSlug !== 'html-formatter' && v.startsWith('<?xml')) {
            showDetect('an XML document', 'xml-formatter');
          } else {
            clearDetect();
          }
        }, 90);
      });
    }
    // Global Drag-and-Drop text/code loader on tool textareas
    if (workspace) {
      const wsFileInput = workspace.querySelector('input[type="file"]');
      const wsStatus = workspace.querySelector('#tool-status');
      const allowBinaryFallback = toolSlug === 'base64-encoder' || toolSlug === 'hash-generator';
      workspace.querySelectorAll('.tool-textarea').forEach(function (ta) {
        ta.addEventListener('dragover', function (e) {
          if (e.dataTransfer && e.dataTransfer.types && Array.from(e.dataTransfer.types).indexOf('Files') !== -1) {
            e.preventDefault();
            ta.classList.add('is-dragover');
          }
        });
        ta.addEventListener('dragleave', function () { ta.classList.remove('is-dragover'); });
        ta.addEventListener('drop', function (e) {
          ta.classList.remove('is-dragover');
          const files = e.dataTransfer && e.dataTransfer.files;
          if (!files || !files.length) return;
          const f = files[0];
          const isImage = Boolean(f.type && f.type.startsWith('image/'));
          const isBinaryExt = /\.(pdf|zip|gz|tar|rar|7z|exe|dll|bin|woff2?|ttf|eot|mp3|mp4|mov|avi|docx?|xlsx?|pptx?)$/i.test(f.name || '');
          if (isImage || isBinaryExt) {
            if (allowBinaryFallback && wsFileInput) return; // let workspace fileInput handle binary/image for base64 & hash
            e.preventDefault();
            e.stopPropagation();
            const msg = 'Unsupported file "' + f.name + '". Please drop a plain-text or code file.';
            if (wsStatus) window.TOOLJIVA_UI.setStatus(wsStatus, 'error', msg);
            window.TOOLJIVA_UI.showToast(msg);
            return;
          }
          if (wsFileInput && wsFileInput.getAttribute('accept') && !isFileAccepted(f, wsFileInput.getAttribute('accept'))) {
            e.preventDefault();
            e.stopPropagation();
            const msg = 'Unsupported file type "' + f.name + '" (accepted: ' + wsFileInput.getAttribute('accept') + ').';
            if (wsStatus) window.TOOLJIVA_UI.setStatus(wsStatus, 'error', msg);
            window.TOOLJIVA_UI.showToast(msg);
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          if (f.size > 5 * 1024 * 1024) {
            window.TOOLJIVA_UI.showToast('File exceeds 5 MB text limit');
            return;
          }
          const reader = new FileReader();
          reader.onerror = function () { window.TOOLJIVA_UI.showToast('Could not read "' + f.name + '".'); };
          reader.onload = function (ev) {
            ta.value = String(ev.target.result || '');
            ta.dispatchEvent(new Event('input'));
            if (primaryAction) primaryAction.click();
            window.TOOLJIVA_UI.showToast('Loaded ' + f.name);
          };
          reader.readAsText(f);
        });
      });
    }
  }
});
