/**
 * Web Deck Player v1.0 - script file
 * 
 * Welcome to the script file! 
 * 
 * CONTENTS:
 * 1. Playlists Array
 * 2. Initial Playlist
 * 3. Themes
 * 4. Current Theme
*/


/** [1. PLAYLISTS] Built-in examples; add your own via Manage playlists. */
var myPlaylists = WebdeckPlaylists.builtin;
/**
 * [2. INITIAL PLAYLIST ]
 * The first playlist that the player will load on startup. You may change it by
 * writing the name of the new playlist below.
*/
var currentPlaylist = "Raveeeee";


/**
 * [3. THEMES]
 * Themes are a great way to customize the look of your player! Refer to the website
 * instructions to get new themes or to know how can you create yours. Then, you may 
 * add them to the list below using the format ( "THEME NAME": 'theme-folder-name' ).
 * 
 * You can also delete the themes that you don't want.
*/
var myThemes = {
    "TOOLSKIN V3": 'toolskin_v3',
    "TOOLSKIN V2": 'toolskin_v2',
    "TOOLSKIN V1": 'toolskin',
};


/**
 * [4. CURRENT THEME]
 * Set the theme of your player writing its name below.
 */
var currentTheme = "TOOLSKIN V3";

/** Themes that use Font Awesome icons instead of theme PNGs */
var FA_ICON_THEMES = { toolskin_v2: true, toolskin_v3: true };

function themeFolder() {
    return myThemes[currentTheme];
}

function usesFaIcons() {
    return !!FA_ICON_THEMES[themeFolder()];
}

function themeIconImg(name) {
    return "<img src='./themes/" + themeFolder() + "/images/" + name + ".png' alt=''>";
}

function themeIconFa(cls) {
    return "<i class='fa-solid " + cls + "' aria-hidden='true'></i>";
}

function setVolumeButtonIcon(muted) {
    volumeButton.innerHTML = usesFaIcons()
        ? themeIconFa(muted ? 'fa-volume-xmark' : 'fa-volume-high')
        : themeIconImg(muted ? 'mute' : 'sound');
}

function setPlayButtonIcon(playing) {
    playButton.innerHTML = usesFaIcons()
        ? themeIconFa(playing ? 'fa-pause' : 'fa-play')
        : themeIconImg(playing ? 'pause' : 'play');
}

function applyThemeControlIcons() {
    setVolumeButtonIcon(volumeBar.value == 0);
    prevButton.innerHTML = usesFaIcons() ? themeIconFa('fa-backward-step') : themeIconImg('prev');
    setPlayButtonIcon(player && player.getPlayerState && player.getPlayerState() == 1);
    stopButton.innerHTML = usesFaIcons() ? themeIconFa('fa-stop') : themeIconImg('stop');
    nextButton.innerHTML = usesFaIcons() ? themeIconFa('fa-forward-step') : themeIconImg('next');
    infoButton.innerHTML = usesFaIcons() ? themeIconFa('fa-circle-info') : themeIconImg('info');
}


// ===== END OF CONFIGURATION =====



document.getElementById("player-theme").setAttribute("href", "./themes/"+ myThemes[currentTheme] + "/webdeck-player.css");


var tag = document.createElement('script'); 

tag.src = "https://www.youtube.com/iframe_api";
var firstScriptTag = document.getElementsByTagName('script')[0];
firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);

var player;
var songLabel = document.getElementById("songLabel");
var statusLabel = document.getElementById("statusLabel");
var statusLabelInterval;
var playbackReady = false;
function showPlaybackUnavailable() {
    if (playbackReady) return;
    clearTimeout(playbackTimeout);
    statusLabel.textContent = "Playback unavailable";
    statusLabel.dataset.playbackState = "error";
    document.dispatchEvent(new Event("wdp:playback-unavailable"));
}
statusLabel.textContent = "Loading…";
statusLabel.dataset.playbackState = "loading";
var playbackTimeout = setTimeout(showPlaybackUnavailable, 8000);
tag.addEventListener("error", showPlaybackUnavailable, { once: true });

var savedVolume = 50;
var volumeButton = document.getElementById("volumeButton");
var volumeBar = document.getElementById("volumeBar");
var isSlidingVolumeBar = true;
var videoButton = document.getElementById("videoButton");
var isVideoShowing = true;
/*
var logo = document.getElementById("playerLogo");
logo.innerHTML = "<img src='./themes/" + myThemes[currentTheme] + "/logo.png' alt=''>";
*/
var seekBar = document.getElementById("seekBar");
var isSlidingSeekBar = true;
var prevButton = document.getElementById("prevButton");
var playButton = document.getElementById("playButton");
var stopButton = document.getElementById("stopButton");
var nextButton = document.getElementById("nextButton");
var shuffleButton = document.getElementById("shuffleButton");
var shufflePlaylist = true;
var infoButton = document.getElementById("infoButton");
applyThemeControlIcons();

var playlistSelector = document.getElementById("playlistSelector");
var managePlaylistOption = '__manage_playlists__';
function refreshPlaylistOptions() {
    playlistSelector.replaceChildren();
    WebdeckPlaylists.options().forEach(function (entry) {
        playlistSelector.add(new Option(entry.name, entry.key));
    });
    playlistSelector.add(new Option('Manage playlists…', managePlaylistOption));
    playlistSelector.value = currentPlaylist;
}
function selectWebdeckPlaylist(key) {
    if (!WebdeckPlaylists.get(key)) return;
    currentPlaylist = key;
    refreshPlaylistOptions();
    document.dispatchEvent(new Event('wdp:playlist-change'));
    if (!playbackReady) return;
    player.stopVideo();
    loadCurrentPlaylist();
}
function loadCurrentPlaylist() {
    var entry = WebdeckPlaylists.get(currentPlaylist);
    if (entry.listId) player.loadPlaylist({ list: entry.listId, listType: 'playlist' });
    else player.loadPlaylist(entry.tracks.map(function (track) { return track.id; }), 0, 0);
}
refreshPlaylistOptions();

var themeSelector = document.getElementById("themeSelector");
for(var key in myThemes){
    var option = document.createElement('option');
    option.value = key;
    option.innerHTML = key;
    themeSelector.appendChild(option);
}
themeSelector.value = currentTheme;




function onYouTubeIframeAPIReady() {
    player = new YT.Player('youtube-player', {
    height: '100%',
    width: '100%',
    playerVars: {
        'controls': 0,
        'autoplay': 0,
        'playsinline': 1,
        'loop': 0,
        ...(/^https?:$/.test(location.protocol) ? { origin: location.origin } : {})
    },
    events: {
        'onReady': onPlayerReady,
        'onStateChange': onPlayerStateChange,
        'onError': onPlayerError,
        'onAutoplayBlocked': function () { statusLabel.textContent = 'Press Play to start'; }
    }
    });
}

function updateSongLabel() {
    if(player.getVideoData() && player.getVideoData().title != undefined){
        if(player.getVideoData().title == ""){
            songLabel.innerHTML = "<b>READY</b>";
        }
        else{
            songLabel.innerHTML = "<div class='marquee-container'><b class='marquee-text'>" + player.getVideoData().title + " - " + player.getVideoData().author + "</b></div>";
        }
    }else{
        songLabel.innerHTML = "<b>Loading...</b>";
    }
}

function updateStatusLabel() {
    // Guard: player or playlist may not be ready yet during state transitions
    if (!player || typeof player.getPlayerState !== "function") return;

    let statusLabelText = "";
    // getPlaylist() returns null before the playlist is loaded — guard against .length on null
    const playlist = player.getPlaylist ? player.getPlaylist() : null;
    const playlistLen = playlist ? playlist.length : 0;
    const playlistIdx = (playlist && playlistLen > 0)
        ? Math.max(0, player.getPlaylistIndex() + 1)
        : 0;
    const listText = playlistLen > 0 ? " " + playlistIdx + "/" + playlistLen : "";
    let timeText = "0:00/0:00";

    const duration = player.getDuration ? (player.getDuration() || 0) : 0;
    seekBar.setAttribute("max", duration);
    if(!isSlidingSeekBar){
        seekBar.value = player.getCurrentTime ? (player.getCurrentTime() || 0) : 0;
    }
    if(!isSlidingVolumeBar){
        volumeBar.value = player.getVolume ? player.getVolume() : 50;
    }

    
    switch (player.getPlayerState()) {
    case -1: 
        statusLabelText = "Stopped";
        break;
    case 0:
        statusLabelText = "Ended";
        break;
    case 1: 
        statusLabelText = "Playing";
        break;
    case 2: 
        statusLabelText = "Paused";
        break;
    case 3:
        statusLabelText = "Loading... ";
        break;
    case 5:
        statusLabelText = "Video Cued";
        break;
    }
    timeText = formatTime(player.getCurrentTime()) + "/" + formatTime(player.getDuration());
    statusLabel.innerHTML = "<b>" + statusLabelText + "</b>" + listText + " " + "<time>" + timeText + "</time>";

    if(player.getPlayerState() == 2 /* Paused */){
        statusLabel.setAttribute('class', 'blink');
    }
    else{
        statusLabel.removeAttribute('class');
    }
}

function formatTime(input) {
    var minutes = Math.trunc(input / 60);
    var seconds = Math.trunc(input - minutes * 60);
    if(seconds < 10) {
    return minutes + ":0" + seconds;
    }
    else {
    return minutes + ":" + seconds;
    }
}




volumeButton.addEventListener("click", function(){
    if(volumeBar.value != 0){
        savedVolume = volumeBar.value;
        player.setVolume(0);
        volumeBar.value = 0;
        setVolumeButtonIcon(true);
    }
    else{
        player.setVolume(savedVolume);
        volumeBar.value = savedVolume;
        setVolumeButtonIcon(false);
    }
    
});

volumeBar.addEventListener("input", function(){
    isSlidingVolumeBar = true;
    player.setVolume(this.value);
    setVolumeButtonIcon(volumeBar.value == 0);
});
volumeBar.addEventListener("mouseup", function(){
    isSlidingVolumeBar = false;
});

videoButton.addEventListener("click", function(){
    if(isVideoShowing){
        document.getElementById("youtube-player").hidden = true;
        isVideoShowing = false;
        videoButton.setAttribute('state', 'off');
    }
    else{
        document.getElementById("youtube-player").hidden = false;
        isVideoShowing = true;
        videoButton.setAttribute('state', 'on');
    }
});

/* === YT THUMBNAIL BACKGROUND SYNC === */

var playerDisplay = document.getElementById("player-display");

function __ts_getVideoId() {
    try {
        return player && player.getVideoData && player.getVideoData().video_id;
    } catch (e) {
        return null;
    }
}

function __ts_setBgFromVideo() {
    var id = __ts_getVideoId();
    if (!id) return;

    var url = "https://img.youtube.com/vi/" + id + "/maxresdefault.jpg";

    playerDisplay.style.backgroundImage = "url('" + url + "')";
    playerDisplay.style.backgroundSize = "cover";
    playerDisplay.style.backgroundPosition = "center";
    playerDisplay.style.backgroundRepeat = "no-repeat";
}

/* hook into existing player state changes */
var __ts_original_onPlayerStateChange = onPlayerStateChange;

onPlayerStateChange = function(event) {
    if (event.data === YT.PlayerState.PLAYING || event.data === YT.PlayerState.CUED) {
        __ts_setBgFromVideo();
    }
    if (__ts_original_onPlayerStateChange) {
        __ts_original_onPlayerStateChange(event);
    }
};

/* enhance video toggle */
var __ts_original_videoToggle = videoButton.onclick;
videoButton.addEventListener("click", function(){
    if (!isVideoShowing) {
        __ts_setBgFromVideo();
    }
});


seekBar.addEventListener("input", function(){
    isSlidingSeekBar = true;
    player.seekTo(this.value);
});
seekBar.addEventListener("mouseup", function(){
    isSlidingSeekBar = false;
});


playButton.addEventListener("click", function() {
    if(player.getPlayerState() == 1) {
        player.pauseVideo();
    }
    else {
        player.playVideo();
    }
});

stopButton.addEventListener("click", function() {
    if(player.getPlayerState() == 1 || player.getPlayerState() == 2) {
        player.stopVideo();
    }
});

nextButton.addEventListener("click", function() {
    player.nextVideo();
});

prevButton.addEventListener("click", function() {
    player.previousVideo();
});

shuffleButton.addEventListener("click", function() {
    if(shufflePlaylist == false){
        shufflePlaylist = true;
        shuffleButton.setAttribute('state', 'on');
    }
    else{
        shufflePlaylist = false;
        shuffleButton.setAttribute('state', 'off');
    }
    if (!playbackReady) return;
    player.setShuffle(shufflePlaylist);
    document.dispatchEvent(new Event("wdp:track-change"));
});

infoButton.addEventListener("click", function() {
    alert("Webdeck Player - created by Chris\ngithub.com/cristiancfm/webdeck-player\n(c) MIT License");
});

playlistSelector.addEventListener("change", function () {
    var value = playlistSelector.value;
    if (value === managePlaylistOption) {
        playlistSelector.value = currentPlaylist;
        window.WebdeckPlaylistManager?.open(playlistSelector);
    } else {
        selectWebdeckPlaylist(value);
    }
});

themeSelector.addEventListener("change", function() {
    currentTheme = themeSelector.value;
    var folder = myThemes[currentTheme];
    document.getElementById("player-theme").setAttribute("href", "./themes/" + folder + "/webdeck-player.css");
    applyThemeControlIcons();
});





function onPlayerReady(event) {
    playbackReady = true;
    clearTimeout(playbackTimeout);
    statusLabel.textContent = "Ready";
    statusLabel.dataset.playbackState = "ready";
    loadCurrentPlaylist();
    player.setVolume(50);
    player.setLoop(true);
}

function onPlayerError(event) {
    if (event.data === 153) {
        playbackReady = false;
        clearTimeout(playbackTimeout);
        statusLabel.textContent = location.protocol === 'file:'
            ? 'Open over HTTP(S) for YouTube playback (153)'
            : 'YouTube could not identify this embed (153)';
        statusLabel.dataset.playbackState = 'error';
        document.dispatchEvent(new Event('wdp:playback-unavailable'));
    } else if (event.data === 101 || event.data === 150) {
        statusLabel.textContent = 'Embedding is disabled for this video';
    } else if (event.data === 100) {
        statusLabel.textContent = 'Video unavailable';
    }
}

function onPlayerStateChange(event) {
    //Change play/pause button icons
    setPlayButtonIcon(player.getPlayerState() == 1 /* Playing */);
    

    //Load next video
    if (event.data == YT.PlayerState.ENDED) {
        player.nextVideo();
    }
    updateSongLabel();
    document.dispatchEvent(new Event("wdp:track-change"));
    clearInterval(statusLabelInterval);
    statusLabelInterval = setInterval(updateStatusLabel, 100);
}