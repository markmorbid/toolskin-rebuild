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
    var renderedLive = false;
    var pendingTrackList = []; // videoIds rendered from getPlaylist() or the snapshot
    var previousLiveQueue = []; // iframe can keep reporting the old list during a switch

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

        if (btn) {
            btn.setAttribute('data-panel-open', 'true');
            btn.setAttribute('aria-expanded', 'true');
        }

        // Load tracks if not yet rendered
        renderTrackList();
    }

    function closePanel() {
        var panel = $(PANEL_ID);
        var btn = $(PANEL_BTN_ID);
        if (!panel) return;

        try { panel.hidePopover(); } catch (e) { /* already hidden */ }
        panelOpen = false;

        if (btn) {
            btn.removeAttribute('data-panel-open');
            btn.setAttribute('aria-expanded', 'false');
            btn.focus();
        }
    }

    function togglePanel() {
        if (panelOpen) closePanel(); else openPanel();
    }

    /* ─── 4. Panel toggle button injection ──────────────────── */
    function injectPanelButton(root) {
        if ($(PANEL_BTN_ID)) return; // already injected

        var playlistWrap = root.querySelector('.wdp-playlist-wrap');
        if (!playlistWrap) return;

        // Create the panel toggle button
        var btn = document.createElement('button');
        btn.id = PANEL_BTN_ID;
        btn.type = 'button';
        btn.setAttribute('data-tooltip', 'Show playlist tracks');
        btn.setAttribute('aria-label', 'Toggle playlist panel');
        btn.setAttribute('aria-expanded', 'false');
        btn.setAttribute('aria-controls', PANEL_ID);
        btn.innerHTML = '<i class="fa-solid fa-list" aria-hidden="true"></i>';

        // Apply Toolskin classes before inserting the button.
        btn.classList.add('ts-btn', 'ts-btn--secondary', 'ts-btn--icon', 'wdp-icon-btn');

        btn.addEventListener('click', function () {
            togglePanel();
            btn.setAttribute('aria-expanded', panelOpen ? 'true' : 'false');
        });
        playlistWrap.appendChild(btn);
    }

    /* ─── 5. Track list render ───────────────────────────────── */
    function readPlayerQueue() {
        try {
            var queue = window.player?.getPlaylist?.();
            return Array.isArray(queue) ? queue : [];
        } catch (e) {
            return [];
        }
    }

    function readPlaylistSnapshot() {
        var entry = window.WebdeckPlaylists?.get(window.currentPlaylist);
        if (entry?.tracks.length) return entry.tracks;
        return window.webdeckPlaylistSnapshot?.[entry?.listId || window.myPlaylists?.[window.currentPlaylist]] || [];
    }

    function readCurrentQueue(snapshot) {
        var queue = readPlayerQueue();
        if (!queue.length) return [];
        // The iframe has not loaded the new list if it still returns the old
        // tracks, even when it returns them shuffled.
        var knownIds = new Set(snapshot.map(function (track) { return track.id; }));
        var exactKnownQueue = knownIds.size === queue.length &&
            new Set(queue).size === queue.length && queue.every(function (id) { return knownIds.has(id); });
        if (!exactKnownQueue && previousLiveQueue.length === queue.length) {
            var sortedQueue = queue.slice().sort();
            if (previousLiveQueue.every(function (id, i) { return id === sortedQueue[i]; })) return [];
        }
        if (knownIds.size && !queue.some(function (id) { return knownIds.has(id); })) return [];
        previousLiveQueue = [];
        return queue;
    }

    document.addEventListener('wdp:playback-unavailable', function () {
        if (panelOpen) renderTrackList(true);
    });

    function renderTrackList(localOnly) {
        var list = $('wdp-track-list');
        if (!list) return;

        var ytPlayer = window.player;
        var snapshot = readPlaylistSnapshot();
        var livePlaylist = localOnly ? [] : readCurrentQueue(snapshot);
        var live = livePlaylist.length > 0;
        var playlist = live ? livePlaylist : snapshot.map(function (track) { return track.id; });
        var titles = new Map(snapshot.map(function (track) { return [track.id, track.title]; }));
        var nameEl = $('wdp-panel-playlist-name');
        var countEl = $('wdp-panel-count');
        var currentIndex = -1;
        if (live) {
            try { currentIndex = ytPlayer.getPlaylistIndex(); } catch (e) { /* still loading */ }
        }
        if (nameEl) nameEl.textContent = $('playlistSelector')?.selectedOptions[0]?.textContent || '';
        if (countEl) countEl.textContent = playlist.length + ' tracks';

        renderedLive = live;
        pendingTrackList = playlist.slice();
        currentTrackIndex = currentIndex;

        if (!playlist.length) {
            list.innerHTML = '<li class="wdp-track-list--loading">No saved tracks for this playlist</li>';
            return;
        }

        // Build HTML for all tracks
        var fragment = document.createDocumentFragment();

        var order = snapshot.length ? snapshot.map(track => track.id) :
            Array.from(list.querySelectorAll('[data-videoid]'), row => row.dataset.videoid);
        var rank = new Map(order.map((id, i) => [id, i]));
        var rows = playlist.map((id, queueIndex) => ({ id, queueIndex }));
        rows.sort((a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity) || a.queueIndex - b.queueIndex);
        rows.forEach(function (row, idx) {
            var videoId = row.id;
            var li = document.createElement('li');
            li.className = 'wdp-track-item';
            li.setAttribute('role', 'option');
            li.setAttribute('data-index', row.queueIndex);
            li.setAttribute('data-videoid', videoId);
            li.setAttribute('aria-label', 'Track ' + (idx + 1));

            if (row.queueIndex === currentIndex) {
                li.setAttribute('data-active', 'true');
                li.setAttribute('aria-selected', 'true');
            }

            var thumbUrl = 'https://img.youtube.com/vi/' + videoId + '/default.jpg';
            var title = trackTitleCache[videoId] || titles.get(videoId) || '';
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

            if (!live) li.setAttribute('aria-disabled', 'true');
            // Click: jump to track
            li.addEventListener('click', function () {
                if (!live) return;
                try { ytPlayer.playVideoAt(row.queueIndex); } catch (e) { /* */ }

            });

            fragment.appendChild(li);
        });

        list.innerHTML = '';
        list.appendChild(fragment);
        markActiveTrack(currentIndex);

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
                var state = window.player?.getPlayerState?.();
                item.dataset.playbackState = ({1: 'playing', 2: 'paused', 3: 'loading'})[state] || 'stopped';
                item.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            } else {
                item.removeAttribute('data-active');
                item.removeAttribute('aria-selected');
                delete item.dataset.playbackState;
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

    /* ─── 8. Playlist source and live updates ─────────────────── */
    document.addEventListener('wdp:playlist-change', function () {
        previousLiveQueue = readPlayerQueue().slice().sort();
        currentTrackIndex = -1;
        pendingTrackList = [];
        renderedLive = false;
        var list = $('wdp-track-list');
        if (list) list.textContent = '';
        if (panelOpen) renderTrackList(true);
    });

    document.addEventListener('wdp:track-change', function () {
        var ids = readCurrentQueue(readPlaylistSnapshot());
        if (!ids.length) return;

        cacheCurrentTrackTitle();
        if (panelOpen && (!renderedLive || ids.length !== pendingTrackList.length ||
            ids.some(function (id, i) { return id !== pendingTrackList[i]; }))) {
            renderTrackList();
        } else {
            try { markActiveTrack(window.player.getPlaylistIndex()); } catch (e) { /* still loading */ }
        }
    });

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

    }

    boot();

})();
