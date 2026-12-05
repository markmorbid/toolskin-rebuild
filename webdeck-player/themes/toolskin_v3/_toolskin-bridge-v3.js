/**
 * Toolskin Bridge v3
 * Extends v2 behavior. Adds:
 *   - Seek/volume progress trail: syncs --ts-range-val robustly
 *   - Playlist panel: popover wiring, track list render, active state
 *   - Playlist panel button: inject into controls row
 *
 * Requires: toolskin-bridge.js (v2) loaded before this file.
 * DOM dependency: #web-deck-player, #wdp-playlist-panel (injected by this script),
 *                 YT player must be initialized for getPlaylist().
 */
(function () {
    'use strict';

    /* ─── Constants ──────────────────────────────────────────── */
    var ROOT_ID = 'web-deck-player';
    var PANEL_ID = 'wdp-playlist-panel';
    var PANEL_BTN_ID = 'playlistPanelBtn';

    /* ─── State ──────────────────────────────────────────────── */
    var panelOpen = false;
    var currentTrackIndex = -1;
    var trackTitleCache = {}; // videoId → title string
    var pendingTrackList = []; // videoIds from getPlaylist()

    /* ─── Utils ──────────────────────────────────────────────── */
    function $(id) { return document.getElementById(id); }
    function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

    /* ─── 1. Range progress trail sync ──────────────────────── */
    /**
     * Syncs --ts-range-val on a range input.
     * Also handles dynamic max (seekbar max changes as video loads).
     */
    function syncRangeVal(el) {
        if (!el) return;
        var min = parseFloat(el.min) || 0;
        var max = parseFloat(el.max) || 100;
        var val = parseFloat(el.value) || 0;
        if (max === min) { el.style.setProperty('--ts-range-val', '0%'); return; }
        var pct = clamp(((val - min) / (max - min)) * 100, 0, 100);
        el.style.setProperty('--ts-range-val', pct.toFixed(2) + '%');
    }

    function bindRangeV3(el) {
        if (!el || el.__tsBridgeV3Bound) return;
        el.__tsBridgeV3Bound = true;

        // Sync on every input + change + max attribute mutation
        el.addEventListener('input', function () { syncRangeVal(el); });
        el.addEventListener('change', function () { syncRangeVal(el); });

        // Watch max attribute changes (seekbar max = video duration, set by script.js)
        var maxObs = new MutationObserver(function () { syncRangeVal(el); });
        maxObs.observe(el, { attributes: true, attributeFilter: ['max', 'min', 'value'] });

        syncRangeVal(el);
    }

    function initRangeBindings(root) {
        root.querySelectorAll('input[type="range"]').forEach(bindRangeV3);
    }

    /* ─── 2. Playlist Panel DOM injection ───────────────────── */
    function createPanel() {
        if ($(PANEL_ID)) return; // already exists

        var panel = document.createElement('aside');
        panel.id = PANEL_ID;
        panel.setAttribute('popover', 'manual');
        panel.setAttribute('role', 'complementary');
        panel.setAttribute('aria-label', 'Playlist');

        panel.innerHTML = [
            '<div class="wdp-panel-header">',
            '  <span class="wdp-panel-title">Playlist</span>',
            '  <span class="wdp-panel-playlist-name" id="wdp-panel-playlist-name"></span>',
            '  <span class="wdp-panel-count" id="wdp-panel-count"></span>',
            '  <button class="wdp-panel-close" id="wdp-panel-close-btn" aria-label="Close playlist panel">',
            '    <i class="fa-solid fa-xmark" aria-hidden="true"></i>',
            '  </button>',
            '</div>',
            '<ol class="wdp-track-list" id="wdp-track-list" role="listbox" aria-label="Tracks"></ol>'
        ].join('');

        document.body.appendChild(panel);

        // Close button
        var closeBtn = $('wdp-panel-close-btn');
        if (closeBtn) {
            closeBtn.addEventListener('click', function () { closePanel(); });
        }

        // Close on backdrop click
        panel.addEventListener('click', function (e) {
            if (e.target === panel) closePanel();
        });

        // Keyboard dismiss
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && panelOpen) closePanel();
        });
    }

    /* ─── 3. Panel open/close ────────────────────────────────── */
    function openPanel() {
        var panel = $(PANEL_ID);
        var btn = $(PANEL_BTN_ID);
        if (!panel) return;

        panel.showPopover();
        panelOpen = true;

        if (btn) btn.setAttribute('data-panel-open', 'true');

        // Load tracks if not yet rendered
        renderTrackList();
    }

    function closePanel() {
        var panel = $(PANEL_ID);
        var btn = $(PANEL_BTN_ID);
        if (!panel) return;

        try { panel.hidePopover(); } catch (e) { /* already hidden */ }
        panelOpen = false;

        if (btn) btn.removeAttribute('data-panel-open');
    }

    function togglePanel() {
        if (panelOpen) closePanel(); else openPanel();
    }

    /* ─── 4. Panel toggle button injection ──────────────────── */
    function injectPanelButton(root) {
        if ($(PANEL_BTN_ID)) return; // already injected

        var infoWrap = root.querySelector('.wdp-info-wrap');
        if (!infoWrap) return;

        // Create the panel toggle button
        var btn = document.createElement('button');
        btn.id = PANEL_BTN_ID;
        btn.type = 'button';
        btn.setAttribute('data-tooltip', 'Show playlist tracks');
        btn.setAttribute('aria-label', 'Toggle playlist panel');
        btn.setAttribute('aria-expanded', 'false');
        btn.innerHTML = '<i class="fa-solid fa-list" aria-hidden="true"></i>';

        // Insert BEFORE the infoWrap (which holds the info button)
        infoWrap.parentNode.insertBefore(btn, infoWrap);

        // Apply Toolskin classes
        btn.classList.add('ts-btn', 'ts-btn--secondary', 'ts-btn--icon', 'wdp-icon-btn');

        btn.addEventListener('click', function () {
            togglePanel();
            btn.setAttribute('aria-expanded', panelOpen ? 'true' : 'false');
        });
    }

    /* ─── 5. Track list render ───────────────────────────────── */
    /**
     * Gets the playlist from the YT player and renders track rows.
     * Titles are obtained lazily from the title cache (populated on play).
     */
    function renderTrackList() {
        var list = $('wdp-track-list');
        if (!list) return;

        // Get YT player reference (defined in script.js as global `player`)
        var ytPlayer = window.player;
        if (!ytPlayer || typeof ytPlayer.getPlaylist !== 'function') {
            list.innerHTML = '<li class="wdp-track-list--loading">Waiting for player...</li>';
            return;
        }

        var playlist = null;
        try { playlist = ytPlayer.getPlaylist(); } catch (e) { playlist = null; }

        if (!playlist || playlist.length === 0) {
            list.innerHTML = '<li class="wdp-track-list--loading">No tracks loaded</li>';
            return;
        }

        // Update panel header metadata
        var nameEl = $('wdp-panel-playlist-name');
        var countEl = $('wdp-panel-count');
        var currentIndex = -1;
        try { currentIndex = ytPlayer.getPlaylistIndex(); } catch (e) { /* */ }

        if (nameEl) {
            var playlistSelect = document.getElementById('playlistSelector');
            nameEl.textContent = playlistSelect ? playlistSelect.value : '';
        }
        if (countEl) countEl.textContent = playlist.length + ' tracks';

        pendingTrackList = playlist;

        // Build HTML for all tracks
        var fragment = document.createDocumentFragment();

        playlist.forEach(function (videoId, idx) {
            var li = document.createElement('li');
            li.className = 'wdp-track-item';
            li.setAttribute('role', 'option');
            li.setAttribute('data-index', idx);
            li.setAttribute('data-videoid', videoId);
            li.setAttribute('aria-label', 'Track ' + (idx + 1));

            if (idx === currentIndex) {
                li.setAttribute('data-active', 'true');
                li.setAttribute('aria-selected', 'true');
            }

            var thumbUrl = 'https://img.youtube.com/vi/' + videoId + '/default.jpg';
            var title = trackTitleCache[videoId] || '';
            var channel = '';

            // If we have cached data from playback
            if (typeof trackTitleCache[videoId + '__channel'] === 'string') {
                channel = trackTitleCache[videoId + '__channel'];
            }

            li.innerHTML = [
                '<span class="wdp-track-index">' + (idx + 1) + '</span>',
                '<img class="wdp-track-thumb" src="' + thumbUrl + '" alt="" loading="lazy" data-loading>',
                '<span class="wdp-track-info">',
                '  <span class="wdp-track-title">' + (title ? escHtml(title) : '<span style="opacity:.4">Track ' + (idx + 1) + '</span>') + '</span>',
                '  <span class="wdp-track-channel">' + (channel ? escHtml(channel) : '') + '</span>',
                '</span>',
                '<span class="wdp-track-play" aria-hidden="true"><i class="fa-solid fa-play"></i></span>'
            ].join('');

            // Remove loading attr once thumb loads
            var thumb = li.querySelector('.wdp-track-thumb');
            if (thumb) {
                thumb.addEventListener('load', function () { thumb.removeAttribute('data-loading'); });
                thumb.addEventListener('error', function () {
                    thumb.style.background = 'var(--ts-bg-2)';
                    thumb.removeAttribute('data-loading');
                });
            }

            // Click: jump to track
            li.addEventListener('click', function () {
                try { ytPlayer.playVideoAt(idx); } catch (e) { /* */ }
                markActiveTrack(idx);
            });

            fragment.appendChild(li);
        });

        list.innerHTML = '';
        list.appendChild(fragment);

        // Scroll active track into view
        var activeItem = list.querySelector('[data-active="true"]');
        if (activeItem) {
            activeItem.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
    }

    /* ─── 6. Active track marker ─────────────────────────────── */
    function markActiveTrack(index) {
        currentTrackIndex = index;
        var list = $('wdp-track-list');
        if (!list) return;

        list.querySelectorAll('.wdp-track-item').forEach(function (item) {
            var idx = parseInt(item.getAttribute('data-index'), 10);
            if (idx === index) {
                item.setAttribute('data-active', 'true');
                item.setAttribute('aria-selected', 'true');
                item.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            } else {
                item.removeAttribute('data-active');
                item.removeAttribute('aria-selected');
            }
        });
    }

    /* ─── 7. Title cache (populated from YT player state changes) */
    function cacheCurrentTrackTitle() {
        var ytPlayer = window.player;
        if (!ytPlayer || typeof ytPlayer.getVideoData !== 'function') return;

        try {
            var data = ytPlayer.getVideoData();
            var id = data && data.video_id;
            if (!id) return;

            if (data.title && data.title !== '') {
                trackTitleCache[id] = data.title;
            }
            if (data.author && data.author !== '') {
                trackTitleCache[id + '__channel'] = data.author;
            }

            // Update the specific track row if panel is open
            if (panelOpen) {
                var item = document.querySelector('[data-videoid="' + id + '"]');
                if (item) {
                    var titleEl = item.querySelector('.wdp-track-title');
                    var channelEl = item.querySelector('.wdp-track-channel');
                    if (titleEl && data.title) titleEl.textContent = data.title;
                    if (channelEl && data.author) channelEl.textContent = data.author;
                }
            }
        } catch (e) { /* */ }
    }

    /* ─── 8. Hook into YT player state changes ───────────────── */
    /**
     * Wraps the global onPlayerStateChange defined by script.js.
     * Called after YT IFrame API is ready, with a retry if player not ready yet.
     */
    function hookPlayerEvents() {
        var ytPlayer = window.player;
        if (!ytPlayer || typeof ytPlayer.addEventListener !== 'function') {
            // Retry up to 20 times × 300ms = 6s
            if ((hookPlayerEvents._attempts || 0) < 20) {
                hookPlayerEvents._attempts = (hookPlayerEvents._attempts || 0) + 1;
                setTimeout(hookPlayerEvents, 300);
            }
            return;
        }

        ytPlayer.addEventListener('onStateChange', function (event) {
            // State 1 = PLAYING, 5 = VIDEO_CUED
            if (event.data === 1 || event.data === 5 || event.data === 0) {
                cacheCurrentTrackTitle();

                // Update active track
                try {
                    var idx = ytPlayer.getPlaylistIndex();
                    if (idx !== currentTrackIndex) {
                        markActiveTrack(idx);
                    }
                } catch (e) { /* */ }

                // Re-render if panel is open and track list is stale
                if (panelOpen) {
                    var list = $('wdp-track-list');
                    if (list && list.children.length === 0) renderTrackList();
                }
            }
        });

        // Also hook playlist change (playlistSelector change clears the track list)
        var playlistSel = document.getElementById('playlistSelector');
        if (playlistSel) {
            playlistSel.addEventListener('change', function () {
                trackTitleCache = {};
                pendingTrackList = [];
                currentTrackIndex = -1;
                // Delay to let script.js load the new playlist
                setTimeout(function () {
                    if (panelOpen) renderTrackList();
                }, 1200);
            });
        }
    }

    /* ─── 9. HTML escape ─────────────────────────────────────── */
    function escHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    /* ─── 10. Main init ──────────────────────────────────────── */
    function init() {
        var root = $(ROOT_ID);
        if (!root) return;

        // Create panel DOM (appended to body)
        createPanel();

        // Inject panel toggle button into controls
        injectPanelButton(root);

        // Bind range progress trail (v3 layer on top of v2 bridge)
        initRangeBindings(root);

        // Observe for dynamic range additions (e.g., after YT loads)
        var rangeObs = new MutationObserver(function (mutations) {
            mutations.forEach(function (m) {
                m.addedNodes.forEach(function (node) {
                    if (node.nodeType !== 1) return;
                    if (node.type === 'range') bindRangeV3(node);
                    node.querySelectorAll && node.querySelectorAll('input[type="range"]').forEach(bindRangeV3);
                });
            });
        });
        rangeObs.observe(root, { childList: true, subtree: true });

        // Hook YT player events (retries internally)
        hookPlayerEvents();
    }

    /* ─── Lifecycle ──────────────────────────────────────────── */
    function boot() {
        // Run after v2 bridge and YT script have had time to load
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', function () {
                // Small delay to let v2 bridge run first
                setTimeout(init, 50);
            });
        } else {
            setTimeout(init, 50);
        }

        // Also hook ts:ready if Toolskin fires it
        window.addEventListener('ts:ready', function () { init(); });

        // Late fallback
        setTimeout(init, 800);
        setTimeout(hookPlayerEvents, 2000);
    }

    boot();

})();
