(function () {
    'use strict';
    const library = window.WebdeckPlaylists;
    const $ = id => document.getElementById('wdp-manager-' + id);
    const dialog = document.getElementById('wdp-playlist-manager');
    const picker = $('saved');
    const name = $('name');
    const source = $('source');
    const message = $('message');
    let launcher;
    let editing = '';
    let confirmDelete = false;

    function note(text) { message.textContent = text; }
    function resetDelete() {
        confirmDelete = false;
        $('delete').textContent = 'Delete saved list';
    }
    function syncPicker(key) {
        picker.replaceChildren(new Option('New playlist', ''));
        for (const item of library.saved()) picker.add(new Option(item.name, item.key));
        picker.value = key || '';
        $('json').disabled = $('csv').disabled = !library.exportable().length;
    }
    function loadEditor() {
        editing = picker.value;
        const item = editing ? library.get(editing) : null;
        name.value = item?.name || '';
        source.value = !item ? '' : item.listId
            ? 'https://www.youtube.com/playlist?list=' + item.listId
            : item.tracks.map(track => track.title ? track.id + ' | ' + track.title : track.id).join('\n');
        $('delete').hidden = !item;
        resetDelete();
        note('');
    }
    function open(button) {
        if (dialog.open) return;
        launcher = button;
        syncPicker('');
        loadEditor();
        dialog.showModal();
        name.focus();
    }
    $('close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => launcher?.focus());
    picker.addEventListener('change', loadEditor);

    $('form').addEventListener('submit', event => {
        event.preventDefault();
        resetDelete();
        try {
            let entry = library.parseSource(name.value, source.value);
            const existing = editing ? library.get(editing) : null;
            if (entry.listId && entry.listId === existing?.listId && existing.tracks.length) {
                entry = { ...entry, tracks: existing.tracks };
            }
            const save = event.submitter?.value === 'save';
            if (!save) {
                const item = library.useTemporary(entry);
                selectWebdeckPlaylist(item.key);
                dialog.close();
                return;
            }
            const result = editing ? library.update(editing, entry) : library.add([entry]);
            const item = result.item || result.items[0];
            selectWebdeckPlaylist(item.key);
            if (result.persisted) dialog.close();
            else {
                syncPicker(item.key);
                loadEditor();
                note('Loaded for this session. Browser storage is unavailable; export a copy before closing the page.');
            }
        } catch (error) { note(error.message); }
    });
    $('delete').addEventListener('click', () => {
        if (!editing) return;
        if (!confirmDelete) {
            confirmDelete = true;
            $('delete').textContent = 'Confirm delete';
            note('This removes the saved list from this browser.');
            return;
        }
        const removed = editing;
        library.remove(removed);
        if (window.currentPlaylist === removed) selectWebdeckPlaylist(Object.keys(library.builtin)[0]);
        else refreshPlaylistOptions();
        syncPicker('');
        loadEditor();
        note('Playlist deleted.');
    });
    $('import').addEventListener('click', () => $('file').click());
    $('file').addEventListener('change', async () => {
        const file = $('file').files[0];
        $('file').value = '';
        if (!file) return;
        try {
            if (file.size > 4_000_000) throw new Error('Choose a JSON or CSV file under 4 MB.');
            const entries = library.importText(await file.text(), file.name.replace(/\.[^.]+$/, ''));
            const {items, persisted} = library.add(entries);
            selectWebdeckPlaylist(items[0].key);
            syncPicker(items[0].key);
            loadEditor();
            note(items.length + ' imported. First playlist loaded.' +
                (persisted ? '' : ' Storage is unavailable; export before closing this page.'));
        } catch (error) { note(error.message); }
    });
    function download(format) {
        const entries = library.exportable();
        if (!entries.length) return;
        const data = format === 'json'
            ? JSON.stringify({ version: 1, playlists: entries.map(({name,listId,tracks}) => ({name,listId,tracks})) }, null, 2)
            : library.toCsv(entries);
        const blob = new Blob([data], {type: format === 'json' ? 'application/json' : 'text/csv;charset=utf-8'});
        const url = URL.createObjectURL(blob);
        const link = Object.assign(document.createElement('a'), {href: url, download: 'webdeck-playlists.' + format});
        dialog.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        note('Exported ' + entries.length + (entries.length === 1 ? ' playlist.' : ' playlists.'));
    }
    $('json').addEventListener('click', () => download('json'));
    $('csv').addEventListener('click', () => download('csv'));
    window.WebdeckPlaylistManager = { open };
})();
