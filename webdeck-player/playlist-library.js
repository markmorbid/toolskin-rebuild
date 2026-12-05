/* Webdeck's browser-local playlist library. No network calls or API keys. */
(function (root) {
    'use strict';
    const storageKey = 'webdeck.playlists.v1';
    const maxTracks = 500;
    const videoId = /^[\w-]{11}$/;
    const playlistId = /^[\w-]{2,100}$/;
    const builtin = Object.freeze({
        Raveeeee: 'PL9QxBkqgiDK_W-XNrlCxwbqzEgZqkDAv9',
        Tekno_Tribe2: 'PL9QxBkqgiDK-P-YIwK-JxOjVIxLFvlyWM',
        Tekno_Tribe: 'PL9QxBkqgiDK8AxHBeQgxuzg0L9s4TgLz-',
        Morbid_Rave_Mix: 'PL9QxBkqgiDK_TI2EfdahFDMeF7agV_yFA',
        Sick_Screams: 'PL9QxBkqgiDK-WCJUq4O4GZlPm02kBNvIN',
        'Powerful Tracks': 'PL9QxBkqgiDK-9A-bpaKyu9fhjH-Y6RxtK',
        Om_Yoga_Vol_1: 'PLFku9UPnZcCqxDVpGSqVa0OQMY18tFwfj',
        Mix_test: 'RDOhPjmI44y2Y'
    });
    const clean = value => String(value ?? '').trim();
    const checkedList = value => {
        const id = clean(value);
        if (!playlistId.test(id)) throw new Error('Invalid YouTube playlist ID.');
        return id;
    };
    function normalize(input) {
        const name = clean(input?.name).slice(0, 100) || 'Untitled playlist';
        const listId = input?.listId ? checkedList(input.listId) : '';
        if (!Array.isArray(input?.tracks ?? [])) throw new Error('Tracks must be an array.');
        if (input?.tracks?.length > maxTracks) throw new Error('Use at most 500 tracks per playlist.');
        const tracks = new Map();
        for (const item of input?.tracks ?? []) {
            const id = clean(typeof item === 'string' ? item : item?.id);
            const title = clean(item?.title).slice(0, 300);
            if (!videoId.test(id)) throw new Error('Invalid YouTube video ID: ' + id);
            if (!tracks.has(id) || (!tracks.get(id).title && title)) tracks.set(id, { id, title });
        }
        if (!listId && !tracks.size) throw new Error('Add a playlist link or at least one video.');
        return { name, listId, tracks: [...tracks.values()] };
    }
    function parseSource(name, input) {
        const text = clean(input);
        if (/^(?:PL|RD|UU|OLAK5uy_|FL|UL)[\w-]+$/.test(text) && !videoId.test(text)) {
            return normalize({ name, listId: text });
        }
        const tracks = [];
        const lines = text.split(/\r?\n/).filter(line => clean(line));
        for (const line of lines) {
            const pipe = line.indexOf('|');
            const source = clean(pipe < 0 ? line : line.slice(0, pipe));
            const title = pipe < 0 ? '' : clean(line.slice(pipe + 1));
            const urlText = /^(?:www\.|m\.|music\.)?youtube\.com\/|^youtu\.be\//i.test(source) ? 'https://' + source : source;
            if (/^https?:\/\//i.test(urlText)) {
                let url;
                try { url = new URL(urlText); } catch (_) { throw new Error('Invalid YouTube URL.'); }
                if (!/^(?:[\w-]+\.)?youtube(?:-nocookie)?\.com$|^youtu\.be$/i.test(url.hostname)) {
                    throw new Error('Use a YouTube video or playlist URL.');
                }
                const path = url.pathname.split('/').filter(Boolean);
                const first = url.searchParams.get('v') ||
                    (url.hostname === 'youtu.be' ? path[0] : /^(embed|shorts|live)$/.test(path[0]) ? path[1] : '');
                const queue = url.searchParams.get('playlist') || url.searchParams.get('video_ids');
                const list = url.searchParams.get('list');
                if (queue) {
                    if (videoId.test(first ?? '')) tracks.push({ id: first, title });
                    tracks.push(...queue.split(',').map(id => ({ id })));
                } else if (list) {
                    if (lines.length !== 1) throw new Error('Add one YouTube playlist link at a time.');
                    return normalize({ name, listId: list });
                } else {
                    tracks.push({ id: first, title });
                }
            } else {
                const ids = source.split(/[\s,]+/).filter(Boolean);
                tracks.push(...ids.map(id => ({ id, title: ids.length === 1 ? title : '' })));
            }
        }
        return normalize({ name, tracks });
    }

    function parseCsvRows(text) {
        const rows = [];
        let row = [], field = '', quoted = false, closed = false;
        for (let i = 0; i < text.length; i++) {
            const c = text[i];
            if (quoted) {
                if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
                else if (c === '"') { quoted = false; closed = true; }
                else field += c;
            } else if (c === ',' || c === '\n' || c === '\r') {
                row.push(field); field = ''; closed = false;
                if (c !== ',') {
                    if (c === '\r' && text[i + 1] === '\n') i++;
                    if (row.some(Boolean)) rows.push(row);
                    row = [];
                }
            } else if (c === '"' && !field && !closed) {
                quoted = true;
            } else {
                if (closed || c === '"') throw new Error('Invalid CSV quoting.');
                field += c;
            }
        }
        if (quoted) throw new Error('Unclosed quote in CSV.');
        if (row.length || field) rows.push([...row, field]);
        return rows;
    }
    const unescapeCsv = value => /^'(?:['\t\r\n]|\s*[=+@\-])/.test(value ?? '') ? value.slice(1) : value || '';
    function importText(input, fallbackName = 'Imported playlist') {
        const text = clean(String(input).replace(/^\uFEFF/, ''));
        if (!text) throw new Error('The file is empty.');
        let entries;
        if (/^[\[{]/.test(text)) {
            const parsed = JSON.parse(text);
            entries = Array.isArray(parsed) ? parsed : parsed?.playlists ?? [parsed];
            if (Array.isArray(parsed) && parsed.length && parsed.every(item => typeof item === 'string' || item?.id)) {
                entries = [{ name: fallbackName, tracks: parsed }];
            }
            if (!Array.isArray(entries)) throw new Error('Playlist JSON is invalid.');
        } else {
            const [headers, ...rows] = parseCsvRows(text);
            const positions = headers.map(value => clean(value).toLowerCase());
            const idx = (...keys) => keys.map(key => positions.indexOf(key)).find(n => n !== -1) ?? -1;
            const video = idx('video_id','id'), title = idx('title'), list = idx('list_id'), name = idx('name'), group = idx('playlist_key');
            if (video < 0 && list < 0) throw new Error('CSV needs a video_id or list_id column.');
            const groups = new Map();
            for (const row of rows) {
                const id = clean(unescapeCsv(row[video]));
                const listId = clean(unescapeCsv(row[list]));
                if (!id && !listId) throw new Error('A CSV row is missing its video or playlist ID.');
                const entryName = clean(unescapeCsv(row[name])) || fallbackName;
                const key = group < 0 ? JSON.stringify([entryName,listId]) : row[group];
                if (!groups.has(key)) groups.set(key, { name: entryName, listId, tracks: [] });
                const entry = groups.get(key);
                if (entry.name !== entryName || entry.listId !== listId) throw new Error('Conflicting rows in CSV playlist.');
                if (id) entry.tracks.push({ id, title: unescapeCsv(row[title]) });
            }
            entries = [...groups.values()];
        }
        if (!entries.length || entries.length > 100) throw new Error('Import between 1 and 100 playlists.');
        return entries.map(normalize);
    }
    const csvCell = input => {
        let value = String(input ?? '');
        if (/^\s*[=+@\-]|^['\t\r\n]/.test(value)) value = "'" + value;
        return '"' + value.replaceAll('"','""') + '"';
    };
    function toCsv(entries) {
        const rows = [['playlist_key','name','list_id','video_id','title']];
        entries.forEach((entry,i) => {
            const tracks = entry.tracks.length ? entry.tracks : [{}];
            for (const track of tracks) rows.push([i + 1,entry.name,entry.listId,track.id,track.title]);
        });
        return '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
    }

    let saved = [];
    try {
        const data = JSON.parse(root.localStorage?.getItem(storageKey) || '[]');
        if (Array.isArray(data)) saved = data.filter(entry => /^user-[\w-]+$/.test(entry.key)).map(entry => ({ key: entry.key, ...normalize(entry) }));
    } catch (_) { /* Storage is optional, including on file URLs. */ }
    let temporary = null;
    function persist() {
        try {
            if (!root.localStorage) return false;
            root.localStorage.setItem(storageKey, JSON.stringify(saved));
            return true;
        } catch (_) { return false; }
    }
    function add(entries) {
        if (saved.length + entries.length > 100) throw new Error('The library already has too many playlists (100 max).');
        const items = entries.map(entry => ({ key: 'user-' + (root.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2)), ...normalize(entry) }));
        saved = saved.concat(items);
        return { items, persisted: persist() };
    }
    function update(key, entry) {
        const index = saved.findIndex(item => item.key === key);
        if (index < 0) throw new Error('Playlist not found.');
        saved[index] = { key, ...normalize(entry) };
        return { item: saved[index], persisted: persist() };
    }
    function remove(key) {
        saved = saved.filter(entry => entry.key !== key);
        return persist();
    }
    function useTemporary(entry) {
        temporary = { key: 'temporary-playlist', ...normalize(entry) };
        return temporary;
    }
    function get(key) {
        if (Object.hasOwn(builtin, key)) return { key, name: key, listId: builtin[key], tracks: [] };
        return temporary?.key === key ? temporary : saved.find(entry => entry.key === key);
    }
    function options() {
        return [...Object.keys(builtin).map(get), ...saved, ...(temporary ? [temporary] : [])];
    }
    const library = {
        builtin, parseSource, normalize, importText, toCsv, add, update, remove, useTemporary, options, get,
        saved: () => saved.slice(),
        exportable: () => [...saved, ...(temporary ? [temporary] : [])]
    };
    root.WebdeckPlaylists = library;
    if (typeof module === 'object' && module.exports) module.exports = library;
})(globalThis);
