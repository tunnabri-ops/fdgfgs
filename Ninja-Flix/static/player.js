/* =====================================================
   Faphouse Player - HLS.js + Premium Custom Controls
===================================================== */

const $ = (sel) => document.querySelector(sel);

const video = $('#video');
const container = $('#videoContainer');
const spinner = $('#spinner');
const errorOverlay = $('#errorOverlay');
const errorMsg = $('#errorMsg');
const bigPlay = $('#bigPlay');
const actionIndicator = $('#actionIndicator');
const actionIcon = $('#actionIcon');

const playPauseBtn = $('#playPauseBtn');
const playIcon = $('#playIcon');
const pauseIcon = $('#pauseIcon');
const rewindBtn = $('#rewindBtn');
const forwardBtn = $('#forwardBtn');
const muteBtn = $('#muteBtn');
const volIcon = $('#volIcon');
const muteIcon = $('#muteIcon');
const volumeSlider = $('#volumeSlider');
const speedSelect = $('#speedSelect');
const qualitySelect = $('#qualitySelect');
const pipBtn = $('#pipBtn');
const fullscreenBtn = $('#fullscreenBtn');
const fsEnter = $('#fsEnter');
const fsExit = $('#fsExit');

const progressWrap = $('#progressWrap');
const progressPlayed = $('#progressPlayed');
const progressBuffer = $('#progressBuffer');
const progressThumb = $('#progressThumb');
const timeDisplay = $('#timeDisplay');

let hls = null;
let controlsTimer = null;

// SVG icon paths for action indicator
const ICONS = {
    play: 'M8 5v14l11-7z',
    pause: 'M6 5h4v14H6zm8 0h4v14h-4z',
    volumeUp: 'M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0014 7.97v8.05a4.5 4.5 0 002.5-4.02z',
    volumeMute: 'M16.5 12A4.5 4.5 0 0014 7.97v2.21l2.45 2.45c.03-.2.05-.42.05-.63zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.17v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3z',
    forward: 'M11.5 3c4.69 0 8.5 3.81 8.5 8.5S16.19 20 11.5 20 3 16.19 3 11.5H5c0 3.58 2.92 6.5 6.5 6.5S18 15.08 18 11.5 15.08 5 11.5 5c-1.79 0-3.4.74-4.57 1.91L10 10H3V3l2.5 2.5A8.457 8.457 0 0111.5 3z',
    rewind: 'M12.5 3C7.81 3 4 6.81 4 11.5c0 4.69 3.81 8.5 8.5 8.5S21 16.19 21 11.5H19c0 3.58-2.92 6.5-6.5 6.5S6 15.08 6 11.5 8.92 5 12.5 5c1.79 0 3.4.74 4.57 1.91L14 10h7V3l-2.5 2.5A8.457 8.457 0 0012.5 3z',
};

function showAction(iconName) {
    actionIcon.setAttribute('d', ICONS[iconName]);
    actionIndicator.hidden = true;
    // Force reflow to restart animation
    void actionIndicator.offsetWidth;
    actionIndicator.hidden = false;
    setTimeout(() => { actionIndicator.hidden = true; }, 600);
}

// ============ HLS Setup ============
function loadStream(url) {
    spinner.classList.remove('hidden');
    errorOverlay.hidden = true;

    if (hls) { hls.destroy(); hls = null; }
    qualitySelect.innerHTML = '';

    if (Hls.isSupported()) {
        hls = new Hls({
            enableWorker: true,
            lowLatencyMode: false,
            backBufferLength: 60,
        });

        hls.loadSource(url);
        hls.attachMedia(video);

        hls.on(Hls.Events.MANIFEST_PARSED, (_, data) => {
            spinner.classList.add('hidden');
            video.play().catch(() => { bigPlay.hidden = false; });

            qualitySelect.innerHTML = '<option value="-1">Auto</option>';
            data.levels.forEach((level, i) => {
                const label = level.height
                    ? `${level.height}p`
                    : `${Math.round(level.bitrate / 1000)}kbps`;
                const opt = document.createElement('option');
                opt.value = i;
                opt.textContent = label;
                qualitySelect.appendChild(opt);
            });
        });

        hls.on(Hls.Events.ERROR, (_, data) => {
            console.warn('HLS error:', data);
            if (data.fatal) {
                switch (data.type) {
                    case Hls.ErrorTypes.NETWORK_ERROR:
                        hls.startLoad();
                        break;
                    case Hls.ErrorTypes.MEDIA_ERROR:
                        hls.recoverMediaError();
                        break;
                    default:
                        showError('Stream failed to load');
                }
            }
        });

        qualitySelect.onchange = () => {
            hls.currentLevel = parseInt(qualitySelect.value, 10);
        };
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = url;
        video.addEventListener('loadedmetadata', () => {
            spinner.classList.add('hidden');
            video.play().catch(() => { bigPlay.hidden = false; });
        }, { once: true });
        video.addEventListener('error', () => showError('Stream failed to load'));
    } else {
        showError('HLS not supported in this browser');
    }
}

function showError(msg) {
    spinner.classList.add('hidden');
    errorMsg.textContent = msg || 'Stream unavailable';
    errorOverlay.hidden = false;
}

// ============ Play / Pause ============
function togglePlay() {
    if (video.paused) {
        video.play();
        showAction('play');
    } else {
        video.pause();
        showAction('pause');
    }
}

playPauseBtn.addEventListener('click', togglePlay);
video.addEventListener('click', togglePlay);
bigPlay.addEventListener('click', () => {
    bigPlay.hidden = true;
    video.play();
});

video.addEventListener('play', () => {
    playIcon.hidden = true;
    pauseIcon.hidden = false;
    bigPlay.hidden = true;
    container.classList.remove('paused');
});
video.addEventListener('pause', () => {
    playIcon.hidden = false;
    pauseIcon.hidden = true;
    container.classList.add('paused');
});
video.addEventListener('waiting', () => spinner.classList.remove('hidden'));
video.addEventListener('canplay', () => spinner.classList.add('hidden'));
video.addEventListener('playing', () => spinner.classList.add('hidden'));

// ============ Rewind / Forward ============
rewindBtn.addEventListener('click', () => {
    video.currentTime = Math.max(0, video.currentTime - 10);
    showAction('rewind');
});
forwardBtn.addEventListener('click', () => {
    video.currentTime = Math.min(video.duration || 0, video.currentTime + 10);
    showAction('forward');
});

// ============ Volume ============
volumeSlider.addEventListener('input', (e) => {
    video.volume = parseFloat(e.target.value);
    video.muted = video.volume === 0;
    updateMuteIcon();
});

muteBtn.addEventListener('click', () => {
    video.muted = !video.muted;
    if (!video.muted && video.volume === 0) {
        video.volume = 0.5;
        volumeSlider.value = 0.5;
    }
    updateMuteIcon();
    showAction(video.muted ? 'volumeMute' : 'volumeUp');
});

function updateMuteIcon() {
    const muted = video.muted || video.volume === 0;
    volIcon.hidden = muted;
    muteIcon.hidden = !muted;
}

// ============ Playback Speed ============
speedSelect.addEventListener('change', () => {
    video.playbackRate = parseFloat(speedSelect.value);
});

// ============ Fullscreen ============
fullscreenBtn.addEventListener('click', toggleFullscreen);

function toggleFullscreen() {
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        (container.requestFullscreen || container.webkitRequestFullscreen ||
            video.webkitEnterFullscreen)?.call(container);
    } else {
        (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
    }
}

document.addEventListener('fullscreenchange', updateFsIcon);
document.addEventListener('webkitfullscreenchange', updateFsIcon);
function updateFsIcon() {
    const fs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    fsEnter.hidden = fs;
    fsExit.hidden = !fs;
}

// ============ Picture-in-Picture ============
pipBtn.addEventListener('click', async () => {
    try {
        if (document.pictureInPictureElement) {
            await document.exitPictureInPicture();
        } else if (document.pictureInPictureEnabled) {
            await video.requestPictureInPicture();
        }
    } catch (e) { console.warn('PiP failed:', e); }
});

// ============ Progress Bar & Time ============
video.addEventListener('timeupdate', updateProgress);
video.addEventListener('progress', updateBuffer);
video.addEventListener('durationchange', updateTimeDisplay);
video.addEventListener('loadedmetadata', updateTimeDisplay);

function updateProgress() {
    if (!video.duration || !isFinite(video.duration)) {
        timeDisplay.textContent = 'LIVE';
        progressPlayed.style.width = '100%';
        return;
    }
    const percent = (video.currentTime / video.duration) * 100;
    progressPlayed.style.width = percent + '%';
    progressThumb.style.left = percent + '%';
    updateTimeDisplay();
}

function updateBuffer() {
    if (!video.buffered.length || !video.duration || !isFinite(video.duration)) return;
    const end = video.buffered.end(video.buffered.length - 1);
    progressBuffer.style.width = (end / video.duration) * 100 + '%';
}

function updateTimeDisplay() {
    if (!video.duration || !isFinite(video.duration)) {
        timeDisplay.textContent = 'LIVE';
        return;
    }
    timeDisplay.textContent = `${formatTime(video.currentTime)} / ${formatTime(video.duration)}`;
}

function formatTime(sec) {
    if (!sec || !isFinite(sec)) return '0:00';
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    const pad = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

// Seek by clicking progress bar
progressWrap.addEventListener('click', (e) => {
    if (!video.duration || !isFinite(video.duration)) return;
    const rect = progressWrap.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    video.currentTime = percent * video.duration;
});

// Drag-to-seek
let seeking = false;
progressWrap.addEventListener('mousedown', () => { seeking = true; });
document.addEventListener('mouseup', () => { seeking = false; });
document.addEventListener('mousemove', (e) => {
    if (!seeking || !video.duration || !isFinite(video.duration)) return;
    const rect = progressWrap.getBoundingClientRect();
    const percent = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    video.currentTime = percent * video.duration;
});

// Touch seek (mobile)
progressWrap.addEventListener('touchmove', (e) => {
    if (!video.duration || !isFinite(video.duration)) return;
    const touch = e.touches[0];
    const rect = progressWrap.getBoundingClientRect();
    const percent = Math.min(1, Math.max(0, (touch.clientX - rect.left) / rect.width));
    video.currentTime = percent * video.duration;
}, { passive: true });

// ============ Show / Hide Controls ============
function showControls() {
    container.classList.add('show-controls');
    clearTimeout(controlsTimer);
    controlsTimer = setTimeout(() => {
        if (!video.paused) container.classList.remove('show-controls');
    }, 3000);
}
container.addEventListener('mousemove', showControls);
container.addEventListener('touchstart', showControls, { passive: true });

// Double-tap to fullscreen (mobile)
let lastTap = 0;
video.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (now - lastTap < 300) {
        toggleFullscreen();
        e.preventDefault();
    }
    lastTap = now;
});

// ============ Keyboard Shortcuts ============
document.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    switch (e.key.toLowerCase()) {
        case ' ':
        case 'k':
            e.preventDefault();
            togglePlay();
            break;
        case 'm':
            muteBtn.click();
            break;
        case 'f':
            toggleFullscreen();
            break;
        case 'arrowleft':
            video.currentTime = Math.max(0, video.currentTime - 5);
            showAction('rewind');
            break;
        case 'arrowright':
            video.currentTime = Math.min(video.duration || 0, video.currentTime + 5);
            showAction('forward');
            break;
        case 'arrowup':
            e.preventDefault();
            video.volume = Math.min(1, video.volume + 0.1);
            volumeSlider.value = video.volume;
            video.muted = false;
            updateMuteIcon();
            showAction('volumeUp');
            break;
        case 'arrowdown':
            e.preventDefault();
            video.volume = Math.max(0, video.volume - 0.1);
            volumeSlider.value = video.volume;
            updateMuteIcon();
            showAction(video.volume === 0 ? 'volumeMute' : 'volumeUp');
            break;
    }
});

// ============ Retry ============
$('#retryBtn').addEventListener('click', () => loadStream(window.STREAM_URL));

// ============ Init ============
if (window.STREAM_URL) {
    loadStream(window.STREAM_URL);
} else {
    showError('No stream URL provided');
}
