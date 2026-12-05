// ==UserScript==
// @name         Youtube Studio Toolpanel
// @namespace    http://tampermonkey.net/
// @version      1.1.0
// @description  A multi-tool panel for YouTube Studio. Schedules videos with advanced timing and unlists all Premiere videos.
// @author       SatoshiSea (Integrated by Copilot)
// @match        https://studio.youtube.com/*
// @grant        GM_addStyle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @connect      www.youtube.com
// ==/UserScript==

(function() {
    'use strict';

    // =================================================================================
    //       SECTION 0: STATE MANAGEMENT & GLOBALS
    // =================================================================================

    // --- State Management ---
    // Encapsulate state for each module to prevent conflicts.
    const schedulerState = {
        stop: false,
        isPaused: false,
        isRunning: false,
        pausedDuringProcessing: false,
        // Config
        intervalHours: 0,
        intervalMinutes: 20,
        startDateTime: null,
        videoTitles: [],
        useTitles: false,
        isPredefinedInterval: false,
        renameOnlyMode: false,
    };

    const unlisterState = {
        stop: false,
        isRunning: false,
    };
    const draftPublisherState = { // <-- ADD THIS NEW OBJECT
    stop: false,
    isRunning: false,
};
    const GM_KEYS = {
        panelPosX: 'yssPanelPosX',// Key for X position
        panelPosY: 'yssPanelPosY',// Key for Y position
        panelCollapsed: 'yssPanelCollapsed' // ADD THIS LINE: Key for collapsed state
    };
    // --- Global UI Elements ---
    let logArea = null;
    let pauseResumeBtn = null;
    let startStopBtn = null;
    let unlistBtn = null;
    let publishDraftsBtn = null;

    const STORAGE_KEY = "yss_scheduler_progress";

    function saveProgress(data) {
        // Only the scheduler uses progress saving
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
    function loadProgress() {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : null;
    }
    function clearProgress() {
        localStorage.removeItem(STORAGE_KEY);
    }

    // =================================================================================
    //       SECTION 1: UI & CONTROLS
    // =================================================================================

    function injectCSS() {
        if (document.getElementById('yss-styles')) return;
        const css = `
.yss-panel {
  position: fixed;
  bottom: 20px;
  right: 20px;
  width: 600px;
  max-width: 90vw;
  height: 400px;
  background-color: #282828;
  color: #eee;
  border: 1px solid #555;
  border-radius: 8px;
  box-shadow: 0 5px 15px rgba(0, 0, 0, 0.5);
  z-index: 10001;
  display: flex;
  flex-direction: column;
  font-family: "Roboto", sans-serif;
  font-size: 14px;
  resize: both;
  overflow: hidden;
}
.yss-header {
  background-color: #333;
  padding: 8px 12px;
  cursor: move;
  border-bottom: 1px solid #555;
  display: flex;
  justify-content: space-between;
  align-items: center;
  user-select: none;
}
.yss-header-title {
  font-weight: 500;
}
.yss-controls {
  padding: 10px;
  border-bottom: 1px solid #555;
  display: flex;
  gap: 10px;
  align-items: center;
  flex-wrap: wrap;
}
.yss-btn {
  padding: 6px 12px;
  border: 1px solid #666;
  border-radius: 4px;
  cursor: pointer;
  background-color: #444;
  color: #eee;
  font-size: 13px;
}
.yss-btn:hover {
  background-color: #555;
}
.yss-btn:disabled {
  cursor: not-allowed;
  background-color: #333 !important;
  color: #777 !important;
  border-color: #444 !important;
}
.yss-btn-start {
  background-color: #007bff;
  border-color: #007bff;
}
.yss-btn-start:hover {
  background-color: #0056b3;
}
.yss-btn-stop {
  background-color: #dc3545;
  border-color: #dc3545;
}
.yss-btn-stop:hover {
  background-color: #c82333;
}
.yss-btn-pause {
  background-color: #ffc107;
  border-color: #ffc107;
  color: #212529;
}
.yss-btn-pause:hover {
  background-color: #e0a800;
}
.yss-log-wrapper {
  flex-grow: 1;
  position: relative;
  overflow: hidden;
}
.yss-log {
  padding: 10px;
  height: calc(100% - 20px);
  overflow-y: auto;
  font-family: "Consolas", "Courier New", monospace;
  font-size: 12px;
  white-space: pre-wrap;
  word-wrap: break-word;
  background-color: #1e1e1e;
}
.yss-log-entry {
  margin-bottom: 4px;
}
.yss-log-info {
  color: #ccc;
}
.yss-log-success {
  color: #28a745;
}
.yss-log-warn {
  color: #ffc107;
}
.yss-log-error {
  color: #dc3545;
  font-weight: bold;
}
.yss-download-log {
  position: absolute;
  top: 8px;
  right: 8px;
  cursor: pointer;
  color: #aaa;
  font-size: 15px;
  width: 22px;
  height: 22px;
  background: #333;
  border-radius: 40px;
  padding: 3px;
  text-align: center;
  display: flex;
  flex-direction: column;
  flex-wrap: wrap;
  align-content: center;
  justify-content: center;
}
.yss-download-log:hover {
  color: #fff;
}
.yss-checkbox-label {
  display: flex;
  align-items: center;
  gap: 2px;
  cursor: pointer;
  font-size: 12px;
  flex-direction: row;
  flex-wrap: nowrap;
  justify-content: flex-start;
}
.yss-modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background-color: rgba(0, 0, 0, 0.7);
  z-index: 10002;
  display: flex;
  justify-content: center;
  align-items: center;
}
.yss-modal-content {
  background: #282828;
  padding: 20px;
  border-radius: 8px;
  width: 500px;
  max-width: 90vw;
  border: 1px solid #555;
  font-family: "Roboto", sans-serif;
}
.yss-modal-title {
  margin-top: 0;
  margin-bottom: 20px;
  font-size: 1.42rem;
  font-weight: 500!important;
  text-transform: uppercase;
}
.yss-form-group {
  margin-bottom: 15px;
}
.yss-form-group label {
  display: block;
  margin-bottom: 5px;
  color: #ccc;
  font-size: 12px;
}
.yss-form-group input:not([type="radio"]),
.yss-form-group textarea {
  width: 100%;
  background: #1e1e1e;
  border: 1px solid #555;
  color: #eee;
  padding: 8px;
  border-radius: 4px;
  box-sizing: border-box;
  color-scheme: dark;
}

.yss-form-group textarea {
  height: 100px;
  resize: vertical;
}
.yss-form-group input[type="radio"] {
    vertical-align: middle;
    margin: 3px 3px 5px 0;
}
.yss-modal-actions {
  margin-top: 10px;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
input#yss-start-date::-webkit-calendar-picker-indicator,
input[type="time"]::-webkit-calendar-picker-indicator {
  padding: 8px;
  border-radius: 3px;
  background-color: #333;
  cursor: pointer;
}
#yss-toggle-collapse {
  width: 45px;
  height: 34px;
  text-align: center;
  display: flex;
  flex-direction: column;
  flex-wrap: wrap;
  align-content: center;
  justify-content: center;
  position: absolute;
  right: 0;
  top: 0;
  font-size: 26px !important;
}
.yss-panel.collapsed .yss-controls,
.yss-panel.collapsed .yss-log-wrapper {
  display: none;
}
.yss-panel.collapsed {
  height: 34px !important;
  resize: none;
}
.yss-controls .button_group {
  display: flex;
  flex-wrap: nowrap;
  gap: 3px;
}
.yss-controls .button_group:has(#yss-start-stop-btn) {
  flex: 1 1;
}
.yss-form-group:has(input[type="date"], input[type="time"]) {
  display: inline-flex;
  flex: 1 1;
  width: 50%;
  flex-direction: column;
  flex-wrap: wrap;
  align-content: stretch;
  align-items: flex-start;
}
div#yss-scheduling-fields {
    display: flex;
    flex-direction: row;
    flex-wrap: wrap;
    gap: 2%;
}
.yss-form-group input[type="date"],
.yss-form-group input[type="time"] {
  padding: 0 0 0 10px !important;
  line-height: 28px;
  position: relative;
}
.yss-form-group {
  margin-bottom: 8px;
  flex: 1 1 100%;
}
.yss-form-group:has(input[type="radio"]) {
    background: #1e1e1e;
    border: 1px solid #555;
    color: #eee;
    padding: 10px 10px 13px 10px;
    border-radius: 4px;
    font-size: 1.2em;
    line-height: 1.65rem;
}
#yss-custom-interval-group {
    gap: 2%;
    padding: 10px 10px 5px 10px;
    background: #212121;
    border: 1px solid #555;
    border-radius: 0 0 4px 4px;
    margin-top: -11px;
}
input[type=number] {
        position: relative;
      }

      input[type=number]::-webkit-inner-spin-button,
      input[type=number]::-webkit-outer-spin-button {
        opacity: 1;
      }

      input[type=number]::-webkit-outer-spin-button,
      input[type=number]::-webkit-inner-spin-button {
        -webkit-appearance: inner-spin-button !important;
        width: 25px;
        position: absolute;
        top: 0;
        right: 0;
        height: 100%;
      }
    `;
    const style = document.createElement('style');
    style.type = 'text/css';
    style.id = 'yss-styles';
    style.appendChild(document.createTextNode(css));
    document.head.appendChild(style);
}

    function log(message, type = 'info') {
        const timestamp = new Date().toLocaleTimeString();
        const fullMessage = `[${timestamp}] ${message}`;
        switch (type) {
            case 'error': console.error(fullMessage); break;
            case 'warn': console.warn(fullMessage); break;
            default: console.log(fullMessage);
        }
        if (logArea) {
            const entry = document.createElement('div');
            entry.className = `yss-log-entry yss-log-${type}`;
            entry.textContent = fullMessage;
            logArea.appendChild(entry);
            logArea.scrollTop = logArea.scrollHeight;
        }
    }

    function createPanelUI() {
        if (document.getElementById('yss-panel')) return;
        const panel = document.createElement('div');
        panel.id = 'yss-panel';
        panel.className = 'yss-panel';
        const header = document.createElement('div');
        header.className = 'yss-header';
        const headerTitle = document.createElement('span');
        headerTitle.className = 'yss-header-title';
        headerTitle.textContent = 'YT Automation Panel';
        const collapseIcon = document.createElement('span');
        collapseIcon.id = 'yss-toggle-collapse';
        collapseIcon.title = 'Toggle Collapse';
        collapseIcon.style.cursor = 'pointer';
        collapseIcon.style.fontSize = '18px';
        collapseIcon.textContent = '−';
        header.appendChild(headerTitle);
        header.appendChild(collapseIcon);
        panel.appendChild(header);

        const controls = document.createElement('div');
        controls.className = 'yss-controls';

        startStopBtn = document.createElement('button');
        startStopBtn.id = 'yss-start-stop-btn';
        startStopBtn.className = 'yss-btn yss-btn-start';
        startStopBtn.textContent = 'Schedule';
        startStopBtn.setAttribute('title', 'Start/Stop Automated Scheduling of unlisted videos');

        pauseResumeBtn = document.createElement('button');
        pauseResumeBtn.id = 'yss-pause-resume-btn';
        pauseResumeBtn.className = 'yss-btn yss-btn-pause';
        pauseResumeBtn.textContent = 'Pause';
        pauseResumeBtn.disabled = true;

        const renameLabel = document.createElement('label');
        renameLabel.className = 'yss-checkbox-label';
        const renameCb = document.createElement('input');
        renameCb.type = 'checkbox';
        renameCb.id = 'yss-rename-only-cb';
        renameLabel.appendChild(renameCb);
        renameLabel.appendChild(document.createTextNode(' Rename Only'));
        const buttonGroup1 = document.createElement('div');
        buttonGroup1.className = 'button_group';
        const buttonGroup2 = document.createElement('div');
        buttonGroup2.className = 'button_group';

        unlistBtn = document.createElement('button');
        unlistBtn.id = 'yss-unlist-btn';
        unlistBtn.className = 'yss-btn';
        unlistBtn.textContent = 'Unlist';
        unlistBtn.setAttribute('title', 'Bulk Change to Unlisted the Premiere/scheduled Videos');
        unlistBtn.style.backgroundColor = '#8c1c1c';
        unlistBtn.style.borderColor = '#8c1c1c';

         publishDraftsBtn = document.createElement('button');
        publishDraftsBtn.id = 'yss-publish-drafts-btn';
        publishDraftsBtn.className = 'yss-btn';
        publishDraftsBtn.textContent = 'Publish Drafts';
        publishDraftsBtn.setAttribute('title', 'Automatically publish all Draft videos as Unlisted');
        publishDraftsBtn.style.backgroundColor = '#ff5722'; // Use the color from the original script
        publishDraftsBtn.style.borderColor = '#ff5722';

        controls.appendChild(buttonGroup1);
        controls.appendChild(buttonGroup2);
        buttonGroup1.appendChild(startStopBtn);
        buttonGroup1.appendChild(pauseResumeBtn);
        buttonGroup1.appendChild(renameLabel);
        buttonGroup2.appendChild(unlistBtn);
       // buttonGroup2.appendChild(publishDraftsBtn);
        panel.appendChild(controls);

        const logWrapper = document.createElement('div');
        logWrapper.className = 'yss-log-wrapper';
        const downloadBtn = document.createElement('div');
        downloadBtn.title = 'Download Log';
        downloadBtn.id = 'yss-download-log';
        downloadBtn.className = 'yss-download-log';
        downloadBtn.textContent = '⇩';
        logArea = document.createElement('div');
        logArea.id = 'yss-log-area';
        logArea.className = 'yss-log';
        logWrapper.appendChild(downloadBtn);
        logWrapper.appendChild(logArea);
        panel.appendChild(logWrapper);
        document.body.appendChild(panel);

        startStopBtn.addEventListener('click', onSchedulerStartStopClick);
        unlistBtn.addEventListener('click', onUnlisterStartStopClick);
        pauseResumeBtn.addEventListener('click', onSchedulerPauseResumeClick);
         publishDraftsBtn.addEventListener('click', onDraftPublisherStartStopClick);

        renameCb.addEventListener('change', (e) => {
            schedulerState.renameOnlyMode = e.target.checked;
            if (schedulerState.renameOnlyMode){
                startStopBtn.textContent = 'Rename';
                startStopBtn.setAttribute('title', 'Bulk Change to Unlisted the Premiere/scheduled Videos');
            } else {
                startStopBtn.textContent = 'Schedule';
                startStopBtn.setAttribute('title', 'Start/Stop Automated Scheduling of unlisted videos');
            }
            log(`Rename Only mode ${schedulerState.renameOnlyMode ? 'enabled' : 'disabled'}.`, 'info');
        });

        downloadBtn.addEventListener('click', downloadLog);
        panel.style.left = GM_getValue(GM_KEYS.panelPosX, '20px'); // Default to 20px from right
        panel.style.top = GM_getValue(GM_KEYS.panelPosY, 'auto'); // Let CSS handle initial Y
        panel.style.right = GM_getValue(GM_KEYS.panelPosX) ? 'auto' : '20px'; // Use right alignment only if left is not set
        panel.style.bottom = GM_getValue(GM_KEYS.panelPosY) ? 'auto' : '20px'; // Use bottom alignment only if top is not set
        makeDraggable(panel, header, GM_KEYS.panelPosX, GM_KEYS.panelPosY); // Pass the correct keys

        // Function to update the panel's appearance based on collapsed state
        function setPanelCollapsed(isCollapsed) {
            if (isCollapsed) {
                panel.classList.add('collapsed');
                panel.style.height = 'auto';
                collapseIcon.textContent = '+';
            } else {
                panel.classList.remove('collapsed');
                panel.style.height = '400px';
                collapseIcon.textContent = '−';
            }
        }

        // Event listener for the collapse button
        collapseIcon.addEventListener('click', (e) => {
            e.stopPropagation(); // Prevent drag from starting
            const isCurrentlyCollapsed = panel.classList.contains('collapsed');
            // Toggle the state and save it
            setPanelCollapsed(!isCurrentlyCollapsed);
            GM_setValue(GM_KEYS.panelCollapsed, !isCurrentlyCollapsed);
        });

        // On initial load, apply the saved collapsed state
        const isInitiallyCollapsed = GM_getValue(GM_KEYS.panelCollapsed, false);
        if (isInitiallyCollapsed) {
            setPanelCollapsed(true);
        }
        // --- END: New Collapse/Expand Logic ---
        log('UI Panel initialized. Ready to start.', 'success');
    }

    function showConfigModal() {
        return new Promise((resolve) => {
            if (document.getElementById('yss-modal-overlay')) return;
            const now = new Date();
            now.setMinutes(now.getMinutes() + 5);
            const defaultDate = now.toISOString().split('T')[0];
            const defaultTime = now.toTimeString().substring(0, 5);
            const createFormGroup = (label, child) => { const group = document.createElement('div'); group.className = 'yss-form-group'; const labelEl = document.createElement('label'); labelEl.textContent = label; group.appendChild(labelEl); group.appendChild(child); return group; };
            const modalOverlay = document.createElement('div');
            modalOverlay.id = 'yss-modal-overlay';
            modalOverlay.className = 'yss-modal-overlay';
            const modalContent = document.createElement('div');
            modalContent.className = 'yss-modal-content';
            const title = document.createElement('h3');
            title.className = 'yss-modal-title';
            title.textContent = 'Scheduler Configuration';
            modalContent.appendChild(title);

            const schedulingFields = document.createElement('div');
            schedulingFields.id = 'yss-scheduling-fields';
            const dateInput = document.createElement('input');
            dateInput.type = 'date';
            dateInput.id = 'yss-start-date';
            dateInput.value = defaultDate;
            schedulingFields.appendChild(createFormGroup('Start Date', dateInput));
            const timeInput = document.createElement('input');
            timeInput.type = 'time';
            timeInput.id = 'yss-start-time';
            timeInput.value = defaultTime;
            schedulingFields.appendChild(createFormGroup('Start Time (24h format)', timeInput));
            const intervalGroup = document.createElement('div');
            intervalGroup.className = 'yss-form-group';
            const intervalLabel = document.createElement('label');
            intervalLabel.textContent = 'Interval Type';
            intervalGroup.appendChild(intervalLabel);
            const predefinedRadio = document.createElement('input');
            predefinedRadio.type = 'radio';
            predefinedRadio.name = 'intervalType';
            predefinedRadio.id = 'yss-interval-predefined';
            //predefinedRadio.checked = true;
            intervalGroup.appendChild(predefinedRadio);
            intervalGroup.appendChild(document.createTextNode(' Predefined (:20, :30, :40)'));
            intervalGroup.appendChild(document.createElement('br'));
            const customRadio = document.createElement('input');
            customRadio.type = 'radio';
            customRadio.name = 'intervalType';
            customRadio.id = 'yss-interval-custom';
            customRadio.checked = true;
            intervalGroup.appendChild(customRadio);
            intervalGroup.appendChild(document.createTextNode(' Custom'));
            schedulingFields.appendChild(intervalGroup);
            const customIntervalGroup = document.createElement('div');
            customIntervalGroup.className = 'yss-form-group';
            customIntervalGroup.id = 'yss-custom-interval-group';
            customIntervalGroup.style.display = 'flex';
            const hoursInput = document.createElement('input');
            hoursInput.type = 'number';
            hoursInput.id = 'yss-interval-hours';
            hoursInput.value = '2';
            hoursInput.min = '0';
            customIntervalGroup.appendChild(createFormGroup('Interval Hours', hoursInput));
            const minutesInput = document.createElement('input');
            minutesInput.type = 'number';
            minutesInput.id = 'yss-interval-minutes';
            minutesInput.value = '0';
            minutesInput.min = '0';
            customIntervalGroup.appendChild(createFormGroup('Interval Minutes', minutesInput));
            schedulingFields.appendChild(customIntervalGroup);
            modalContent.appendChild(schedulingFields);

            const titlesInput = document.createElement('textarea');
            titlesInput.id = 'yss-titles';
            titlesInput.placeholder = 'Title 1 --- Title 2 --- Title 3';
            modalContent.appendChild(createFormGroup("Video Titles (one per line, separate with '---')", titlesInput));
            const actions = document.createElement('div');
            actions.className = 'yss-modal-actions';
            const cancelBtn = document.createElement('button');
            cancelBtn.id = 'yss-modal-cancel';
            cancelBtn.className = 'yss-btn';
            cancelBtn.textContent = 'Cancel';
            const confirmBtn = document.createElement('button');
            confirmBtn.id = 'yss-modal-confirm';
            confirmBtn.className = 'yss-btn yss-btn-start';
            confirmBtn.textContent = 'Confirm & Start';
            actions.appendChild(cancelBtn);
            actions.appendChild(confirmBtn);
            modalContent.appendChild(actions);
            modalOverlay.appendChild(modalContent);
            document.body.appendChild(modalOverlay);

            if (schedulerState.renameOnlyMode) {
                schedulingFields.style.display = 'none';
                title.textContent = 'Rename Configuration';
            }

            predefinedRadio.onchange = () => customIntervalGroup.style.display = 'none';
            customRadio.onchange = () => customIntervalGroup.style.display = 'flex';
            const cleanup = () => modalOverlay.remove();
            confirmBtn.onclick = () => {
                try {
                    const parsedDateTime = schedulerState.renameOnlyMode ? new Date(0) : validateDateTimeFromModal(dateInput.value, timeInput.value);
                    const isPredefined = predefinedRadio.checked;
                    let iHours = 0, iMins = 0;
                    if (!isPredefined) {
                        iHours = parseInt(hoursInput.value, 10);
                        iMins = parseInt(minutesInput.value, 10);
                        if (isNaN(iHours) || isNaN(iMins) || (iHours === 0 && iMins === 0) || iHours < 0 || iMins < 0) {
                            throw new Error("Invalid interval.");
                        }
                    }
                    let titles = [];
                    let useTitlesFlag = false;
                    if (titlesInput.value && titlesInput.value.trim() !== "") {
                        titles = titlesInput.value.split('---').map(t => t.trim()).filter(Boolean);
                        if (titles.length > 0) useTitlesFlag = true;
                    }
                    cleanup();
                    resolve({
                        startDateTime: parsedDateTime,
                        isPredefinedInterval: isPredefined,
                        intervalHours: iHours,
                        intervalMinutes: iMins,
                        videoTitles: titles,
                        useTitles: useTitlesFlag,
                    });
                } catch (error) {
                    alert(`Configuration Error: ${error.message}`);
                }
            };
            cancelBtn.onclick = () => {
                cleanup();
                resolve(null);
            };
        });
    }

    // --- UI CONTROL HANDLERS ---

    async function onSchedulerStartStopClick() {
        if (schedulerState.isRunning) {
            log('Stop button clicked for Scheduler. Will halt after current step.', 'warn');
            schedulerState.stop = true;
            startStopBtn.textContent = 'Stopping...';
            startStopBtn.disabled = true;
        } else {
            if (logArea) { while (logArea.firstChild) logArea.removeChild(logArea.firstChild); }
            try {
                let progress = loadProgress();
                let resume = false;
                if (progress) {
                    resume = confirm("Previous scheduler progress found. Resume?");
                }
                let config;
                if (resume) {
                    config = progress.config;
                } else {
                    clearProgress();
                    config = await showConfigModal();
                }

                if (config) {
                    Object.assign(schedulerState, config);

                    schedulerState.isRunning = true;
                    schedulerState.stop = false;
                    startStopBtn.textContent = 'Stop Scheduler';
                    startStopBtn.className = 'yss-btn yss-btn-stop';
                    pauseResumeBtn.disabled = false;
                    unlistBtn.disabled = true;
                    document.getElementById('yss-rename-only-cb').disabled = true;

                    processSchedulerVideos(progress && resume ? progress : null);
                } else {
                    log('Scheduler configuration cancelled.', 'info');
                }
            } catch (error) {
                log(`Scheduler config failed: ${error.message}`, 'error');
                console.error(error);
            }
        }
    }

    function onSchedulerPauseResumeClick() {
        schedulerState.isPaused = !schedulerState.isPaused;
        if (schedulerState.isPaused) {
            pauseResumeBtn.textContent = 'Resume';
            log('Scheduler paused.', 'warn');
            // When paused, the other modules can be used.
            unlistBtn.disabled = false;
            startStopBtn.disabled = true; // Can't stop while paused, must resume first.
        } else {
            pauseResumeBtn.textContent = 'Pause';
            log('Scheduler resumed.', 'info');
            // When running, disable other modules.
            unlistBtn.disabled = true;
            startStopBtn.disabled = false;
        }
    }

    function resetSchedulerUI() {
        schedulerState.isRunning = false;
        schedulerState.isPaused = false;
        schedulerState.pausedDuringProcessing = false;
        startStopBtn.textContent = 'Start Scheduler';
        startStopBtn.className = 'yss-btn yss-btn-start';
        startStopBtn.disabled = false;
        pauseResumeBtn.textContent = 'Pause';
        pauseResumeBtn.disabled = true;
        unlistBtn.disabled = false;
        document.getElementById('yss-rename-only-cb').disabled = false;
        clearProgress();
    }

    async function onUnlisterStartStopClick() {
        if (unlisterState.isRunning) {
            log('[Unlister] Stop button clicked.', 'warn');
            unlisterState.stop = true;
            unlistBtn.textContent = 'Stopping...';
            unlistBtn.disabled = true;
        } else {
            if (logArea) { while (logArea.firstChild) logArea.removeChild(logArea.firstChild); }
            if (confirm("Are you sure you want to find all 'Premiere' videos and change them to 'Unlisted'? This action is irreversible.")) {
                log('[Unlister] Starting Unlist Premieres process...', 'info');
                unlisterState.isRunning = true;
                unlisterState.stop = false;
                unlistBtn.textContent = 'Stop Unlisting';
                startStopBtn.disabled = true;
                pauseResumeBtn.disabled = true;
                document.getElementById('yss-rename-only-cb').disabled = true;
                processUnlistVideos();
            } else {
                log('[Unlister] Process cancelled by user.', 'info');
            }
        }
    }

    function resetUnlisterUI() {
        unlisterState.isRunning = false;
        unlisterState.stop = false;
        unlistBtn.textContent = 'Unlist Premieres';
        unlistBtn.disabled = false;
        startStopBtn.disabled = false;
        document.getElementById('yss-rename-only-cb').disabled = false;
    }

    async function onDraftPublisherStartStopClick() {
        if (draftPublisherState.isRunning) {
            log('[DraftPublisher] Stop button clicked.', 'warn');
            draftPublisherState.stop = true;
            publishDraftsBtn.textContent = 'Stopping...';
            publishDraftsBtn.disabled = true;
        } else {
            if (logArea) { while (logArea.firstChild) logArea.removeChild(logArea.firstChild); }
            if (confirm("Are you sure you want to publish ALL draft videos as Unlisted? This process will go through multiple pages and can take a long time.")) {
                log('[DraftPublisher] Starting Publish Drafts process...', 'info');

                draftPublisherState.isRunning = true;
                draftPublisherState.stop = false;
                publishDraftsBtn.textContent = 'Stop Publishing';
                startStopBtn.disabled = true;
                pauseResumeBtn.disabled = true;
                unlistBtn.disabled = true;
                document.getElementById('yss-rename-only-cb').disabled = true;

                processPublishDrafts(); // This is the main function we will create next
            } else {
                log('[DraftPublisher] Process cancelled by user.', 'info');
            }
        }
    }

    function resetDraftPublisherUI() {
        draftPublisherState.isRunning = false;
        draftPublisherState.stop = false;

        publishDraftsBtn.textContent = 'Publish Drafts';
        publishDraftsBtn.disabled = false;

        // Re-enable other master buttons
        startStopBtn.disabled = false;
        unlistBtn.disabled = false;
        document.getElementById('yss-rename-only-cb').disabled = false;
    }
    /*function makeDraggable(el, handle) {
    let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;
    handle.onmousedown = (e) => {
        e.preventDefault();
        pos3 = e.clientX;
        pos4 = e.clientY;
        document.onmouseup = closeDragElement;
        document.onmousemove = elementDrag;
    };
    function elementDrag(e) {
        e.preventDefault();
        pos1 = pos3 - e.clientX;
        pos2 = pos4 - e.clientY;
        pos3 = e.clientX;
        pos4 = e.clientY;
        el.style.top = (el.offsetTop - pos2) + "px";
        el.style.left = (el.offsetLeft - pos1) + "px";
        el.style.right = 'auto';
        el.style.bottom = 'auto';
    }
    function closeDragElement() {
        document.onmouseup = null;
        document.onmousemove = null;
    }
}*/


    // --- Draggable Functionality ---

    function makeDraggable(el, handle, keyPosX, keyPosY) {
        let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;
        handle.onmousedown = (e) => {
            // Prevent dragging from input elements inside the header if any
            if (e.target !== handle && e.target !== handle.querySelector('.yss-header-title')) return;
            e.preventDefault();
            pos3 = e.clientX;
            pos4 = e.clientY;
            document.onmouseup = closeDragElement;
            document.onmousemove = elementDrag;
        };
        function elementDrag(e) {
            e.preventDefault();
            pos1 = pos3 - e.clientX;
            pos2 = pos4 - e.clientY;
            pos3 = e.clientX;
            pos4 = e.clientY;

            // Set the new position
            el.style.top = (el.offsetTop - pos2) + "px";
            el.style.left = (el.offsetLeft - pos1) + "px";

            // IMPORTANT: Unset the initial 'right' and 'bottom' styles
            // once the element has been dragged for the first time.
            el.style.right = 'auto';
            el.style.bottom = 'auto';
        }
        function closeDragElement() {
            document.onmouseup = null;
            document.onmousemove = null;

            // Save the final position using the provided GM keys
            GM_setValue(keyPosX, el.style.left);
            GM_setValue(keyPosY, el.style.top);
            //log(`Panel position saved.`, 'info');
        }
    }
    // --- Toggle Visibility Functionality ---
    function updateToggleVisibilityButtonAppearance(button, isPanelVisible) {
        if (button) {
            button.textContent = isPanelVisible ? 'Hide Panel' : 'Show Panel';
        }
    }

    function downloadLog() {
        if (!logArea || !logArea.innerText) {
            log('Log is empty, nothing to download.', 'warn');
            return;
        }
        const logContent = logArea.innerText;
        const blob = new Blob([logContent], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `youtube-scheduler-log-${new Date().toISOString().replace(/:/g, '-')}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        log('Log file downloaded.', 'success');
    }

    // =================================================================================
    //       SECTION 2: CORE AUTOMATION LOGIC
    // =================================================================================

    // --- GENERIC HELPERS ---

    const sleep = (ms) => new Promise(async (resolve) => {
        let remaining = ms;
        while (remaining > 0) {
            // Always check the current stop conditions on every tick
            if ((schedulerState.isRunning && schedulerState.stop) || (unlisterState.isRunning && unlisterState.stop)) {
                break; // Exit the loop immediately if a stop is requested
            }

            // Handle scheduler pause state
            if (schedulerState.isRunning && schedulerState.isPaused) {
                if (!schedulerState.pausedDuringProcessing) {
                    log('Scheduler paused. Will re-evaluate current item on resume.', 'warn');
                    schedulerState.pausedDuringProcessing = true;
                }
                await new Promise(r => setTimeout(r, 250));
                continue; // Go to next loop iteration without reducing 'remaining'
            }

            const sleepTime = Math.min(remaining, 100);
            await new Promise(r => setTimeout(r, sleepTime));
            remaining -= sleepTime;
        }
        resolve();
    });

    async function waitForVideosToLoad(timeout = 15000) {
        const pollInterval = 300;
        let waited = 0;
        while (waited < timeout) {
            const rows = document.querySelectorAll('ytcp-video-row');
            if (rows.length > 0) return true;
            await sleep(pollInterval);
            waited += pollInterval;
        }
        log('Timeout waiting for videos to load on new page.', 'warn');
        return false;
    }

    const simulateNaturalInteraction = async (element) => {
        const stopCondition = (schedulerState.isRunning && schedulerState.stop) || (unlisterState.isRunning && unlisterState.stop);
        if (stopCondition || !element) return;
        try {
            if (document.activeElement) document.activeElement.blur();
            element.focus();
            await sleep(50);
            if (stopCondition) return;
            element.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, cancelable: true }));
            await sleep(50);
            if (stopCondition) return;
            element.click();
            await sleep(50);
            if (stopCondition) return;
            element.blur();
        } catch (e) {
            log(`[Simulate] Error: ${e.message}`, 'warn');
            if (element && typeof element.click === 'function') {
                log('[Simulate] Falling back to basic click.', 'info');
                element.click();
                await sleep(100);
            }
        }
    };

    const simulateHover = async (element) => {
        const stopCondition = (schedulerState.isRunning && schedulerState.stop) || (unlisterState.isRunning && unlisterState.stop);
        if (stopCondition || !element) return;
        const mouseOverEvent = new MouseEvent('mouseover', { view: window, bubbles: true, cancelable: true });
        element.dispatchEvent(mouseOverEvent);
        await sleep(100);
    };

    const simulateEnterKey = (element) => {
        const stopCondition = (schedulerState.isRunning && schedulerState.stop) || (unlisterState.isRunning && unlisterState.stop);
        if (stopCondition || !element) return;
        try {
            const enterEvent = new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true });
            element.dispatchEvent(enterEvent);
        } catch (e) {
            log(`[Simulate] Enter key error: ${e.message}`, 'warn');
        }
    };

    const clickNextPageButton = async () => {
        const stopCondition = (schedulerState.isRunning && schedulerState.stop) || (unlisterState.isRunning && unlisterState.stop);
        if (stopCondition) return false;
        const nextPageButton = document.querySelector('ytcp-icon-button#navigate-after');
        if (nextPageButton && nextPageButton.getAttribute('aria-disabled') === 'false') {
            log('Clicking next page button...', 'info');
            await simulateNaturalInteraction(nextPageButton);
            await sleep(5000);
            return true;
        } else {
            log('Next page button not found or disabled.', 'info');
            return false;
        }
    };


    // --- MODULE 1: SCHEDULER LOGIC ---

    const formatDate = (date) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
    const formatTime = (date) => {
        const hours = date.getHours();
        const minutes = date.getMinutes();
        const ampm = hours >= 12 ? 'PM' : 'AM';
        let formattedHours = hours % 12;
        if (formattedHours === 0) formattedHours = 12;
        const formattedMinutes = minutes.toString().padStart(2, '0');
        // FIX: Use the special "NARROW NO-BREAK SPACE" (U+202F) that YouTube's UI uses.
        return `${formattedHours}:${formattedMinutes}\u202f${ampm}`;
    };
    function validateDateTimeFromModal(dateStr, timeStr) {
        if (!dateStr || !timeStr) throw new Error("Date or time input is missing.");
        const fullDateTime = new Date(`${dateStr}T${timeStr}:00`);
        if (isNaN(fullDateTime)) throw new Error("Invalid date or time format.");
        if (fullDateTime < new Date()) throw new Error("Start time cannot be in the past.");
        log(`Validated start time: ${fullDateTime.toLocaleString()}`, 'success');
        return fullDateTime;
    }

    const getNextScheduleTime = (currentDateTime) => {
        let nextDateTime = new Date(currentDateTime);
        if (schedulerState.isPredefinedInterval) {
            const mins = nextDateTime.getMinutes();
            if (mins < 20) nextDateTime.setMinutes(20);
            else if (mins < 30) nextDateTime.setMinutes(30);
            else if (mins < 40) nextDateTime.setMinutes(40);
            else {
                nextDateTime.setHours(nextDateTime.getHours() + 1, 20);
            }
        } else {
            nextDateTime.setHours(nextDateTime.getHours() + schedulerState.intervalHours);
            nextDateTime.setMinutes(nextDateTime.getMinutes() + schedulerState.intervalMinutes);
        }
        nextDateTime.setSeconds(0, 0);
        log(`Next schedule time calculated: ${formatTime(nextDateTime)}`, 'info');
        return nextDateTime;
    };

    const handleTitle = async (row, videoTitle) => {
        if (schedulerState.stop) return false;
        const logPrefix = `[Title Vid ${Array.from(document.querySelectorAll('ytcp-video-row')).indexOf(row) + 1}]`;
        try {
            log(`${logPrefix} Assigning title: "${videoTitle}"...`, 'info');
            const videoCell = row.querySelector('ytcp-video-list-cell-video');
            if (!videoCell) {
                log(`${logPrefix} Video cell not found.`, 'error');
                return false;
            }
            await simulateHover(videoCell);
            await sleep(1000);
            if (schedulerState.stop) return false;
            let optionsButton = row.querySelector('ytcp-icon-button[aria-label="Options"]');
            if (!optionsButton) {
                log(`${logPrefix} Options button not found on hover.`, 'error');
                return false;
            }
            await simulateNaturalInteraction(optionsButton);
            await sleep(2500);
            if (schedulerState.stop) return false;
            let menu = Array.from(document.querySelectorAll('body > ytcp-text-menu tp-yt-paper-listbox, body > ytcp-popup-container tp-yt-paper-listbox')).pop();
            if (!menu) {
                log(`${logPrefix} Menu listbox not found.`, 'error');
                return false;
            }
            let editTitleItem = menu.querySelector('tp-yt-paper-item[test-id="edit"]') || Array.from(menu.querySelectorAll('tp-yt-paper-item')).find(item => item.textContent.trim().includes('Edit title'));
            if (!editTitleItem) {
                log(`${logPrefix} Edit menu item not found.`, 'error');
                return false;
            }
            await simulateNaturalInteraction(editTitleItem);
            await sleep(1000);
            if (schedulerState.stop) return false;
            let dialog = document.querySelector('tp-yt-paper-dialog.ytcp-video-list-cell-video-edit-dialog');
            if (!dialog) {
                log(`${logPrefix} Edit dialog not found.`, 'error');
                return false;
            }
            const titleTextbox = dialog.querySelector('#title-input #textbox');
            if (!titleTextbox) {
                log(`${logPrefix} Textbox not found.`, 'error');
                return false;
            }
            titleTextbox.focus();
            await sleep(400);
            document.execCommand('selectAll', false, null);
            await sleep(300);
            document.execCommand('insertText', false, videoTitle);
            await sleep(300);
            titleTextbox.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
            await sleep(500);
            const saveButton = dialog.querySelector('#save-button');
            if (saveButton && !saveButton.disabled) {
                await simulateNaturalInteraction(saveButton);
                await sleep(3500);
                log(`${logPrefix} Title update successful.`, 'success');
                return true;
            } else {
                log(`${logPrefix} Save button disabled or not found.`, 'error');
                const cancelButton = dialog.querySelector('ytcp-button[label="Cancel"]');
                if (cancelButton) await simulateNaturalInteraction(cancelButton);
                return false;
            }
        } catch (error) {
            log(`${logPrefix} UNEXPECTED ERROR during title assignment: ${error.message}`, 'error');
            return false;
        }
    };

    const handleDatePicker = async (currentDateTime) => {
        if (schedulerState.stop) return false;
        log(`[DatePicker] Setting date to: ${formatDate(currentDateTime)}`, 'info');
        let datePicker = Array.from(document.querySelectorAll('body > tp-yt-paper-dialog[aria-label="Choose date"], body > ytcp-date-picker')).find(p => p.offsetParent !== null);
        if (!datePicker) {
            log('Could not find visible date picker dialog.', 'error');
            return false;
        }
        await sleep(500);
        const dateInput = datePicker.querySelector('input.tp-yt-paper-input, input[aria-label^="Date:"]');
        if (dateInput) {
            dateInput.value = formatDate(currentDateTime);
            dateInput.dispatchEvent(new Event('input', { bubbles: true }));
            await sleep(500);
            simulateEnterKey(dateInput);
            await sleep(500);
            return true;
        } else {
            log('Date input field not found in date picker.', 'error');
            return false;
        }
    };

    const handleTimePicker = async (popup, currentDateTime) => {
        if (schedulerState.stop) return false;
        const targetTime = new Date(currentDateTime);
        const formattedTargetTime = formatTime(targetTime);
        log(`[TimePicker] Goal: Set time to "${formattedTargetTime}".`, 'info');

        const timeInputTrigger = popup.querySelector('#time-of-day-container tp-yt-paper-input input');
        if (!timeInputTrigger) {
            log('[TimePicker] CRITICAL: Time input trigger not found.', 'error');
            return false;
        }

        let success = false;
        for (let attempt = 1; attempt <= 2 && !success && !schedulerState.stop; attempt++) {
            log(`[TimePicker] Attempt ${attempt}/2 with "Select, Then Correct" strategy...`);

            timeInputTrigger.click();
            await sleep(1000);

            const dropdownDialog = document.querySelector('body > ytcp-time-of-day-picker > tp-yt-paper-dialog:not([style*="display: none"])');
            if (!dropdownDialog) {
                log('[TimePicker] CRITICAL: Time dropdown did not appear.', 'warn');
                await sleep(1500);
                continue;
            }

            const allItems = Array.from(dropdownDialog.querySelectorAll('tp-yt-paper-item'));
            let baseItem = null;
            let baseTime = null;
            const targetMinutes = targetTime.getHours() * 60 + targetTime.getMinutes();

            for (let i = allItems.length - 1; i >= 0; i--) {
                const itemTime = new Date(`${targetTime.toDateString()} ${allItems[i].textContent.trim()}`);
                if (itemTime.getHours() * 60 + itemTime.getMinutes() <= targetMinutes) {
                    baseItem = allItems[i];
                    baseTime = itemTime;
                    break;
                }
            }
            baseItem = baseItem || allItems[0];
            baseTime = baseTime || new Date(`${targetTime.toDateString()} ${baseItem.textContent.trim()}`);

            log(`[TimePicker] Found base time "${formatTime(baseTime)}". Selecting it...`);
            await simulateNaturalInteraction(baseItem);
            await sleep(1000);

            if (formatTime(baseTime) !== formattedTargetTime) {
                log(`[TimePicker] Correcting to "${formattedTargetTime}"...`);
                const finalTimeInput = popup.querySelector('#time-of-day-container tp-yt-paper-input input');
                finalTimeInput.focus();
                await sleep(400);

                if (document.activeElement === finalTimeInput) {
                    document.execCommand('selectAll', false, null);
                    await sleep(250);
                    document.execCommand('insertText', false, formattedTargetTime);
                    await sleep(400);
                    finalTimeInput.blur();
                    await sleep(800);
                }
            }

            const finalValue = popup.querySelector('#time-of-day-container tp-yt-paper-input input')?.value;
            const normalize = (str) => str.replace(/[\s\u202F]/g, '').replace(/^0(\d:)/, '$1');
            if (finalValue && normalize(finalValue) === normalize(formattedTargetTime)) {
                log(`[TimePicker] Success! Final value is "${finalValue}".`, 'success');
                success = true;
            } else {
                log(`[TimePicker] Verification failed. Expected "${formattedTargetTime}", got "${finalValue}". Retrying...`, 'warn');
            }
        }
        return success;
    };

    const handleSchedulerPopup = async (dateTimeToSet) => {
        if (schedulerState.stop) return false;
        log('[SchedulerPopup] Handling visibility popup...', 'info');
        let popup = Array.from(document.querySelectorAll('body > ytcp-video-visibility-edit-popup')).pop();
        if (!popup || window.getComputedStyle(popup).display === 'none') {
            log('Visibility popup did not appear.', 'error');
            return false;
        }
        await sleep(1500);
        const expandButton = popup.querySelector('#second-container-expand-button');
        if (expandButton) await simulateNaturalInteraction(expandButton);
        await sleep(1500);
        const dateTrigger = popup.querySelector('#datepicker-trigger');
        if (!dateTrigger) {
            log('[SchedulerPopup] CRITICAL: Date picker trigger not found.', 'error');
            return false;
        }
        await simulateNaturalInteraction(dateTrigger);
        await sleep(1000);
        if (!await handleDatePicker(dateTimeToSet)) return false;
        if (!await handleTimePicker(popup, dateTimeToSet)) return false;
        await sleep(1000);
        const premiereCheckbox = popup.querySelector('#checkbox-container #checkbox');
        if (premiereCheckbox && premiereCheckbox.getAttribute('aria-checked') !== 'true') {
            await simulateNaturalInteraction(premiereCheckbox);
            await sleep(1500);
            if (popup.querySelector('#checkbox-container #checkbox').getAttribute('aria-checked') !== 'true') {
                log('Failed to check the Premiere checkbox.', 'error');
                return false;
            }
            log('Premiere checkbox checked successfully.', 'success');
        }
        await sleep(3000);
        const saveButton = popup.querySelector('#save-button');
        if (saveButton && !saveButton.disabled) {
            await simulateNaturalInteraction(saveButton);
            log('Schedule button clicked successfully.', 'success');
            await sleep(5000);
            return true;
        } else {
            log('Schedule button is missing or disabled.', 'error');
            return false;
        }
    };

    const processSchedulerCurrentPage = async (currentDateTime, titleCounter, progress) => {
        if (schedulerState.stop) return { processed: false, currentDateTime, titleCounter, progress };
        const videoRows = Array.from(document.querySelectorAll('ytcp-video-row'));
        if (videoRows.length === 0) return { processed: false, currentDateTime, titleCounter, finished: true, progress };

        let usedTitles = progress?.usedTitles || [];
        let scheduledDates = progress?.scheduledDates || [];
        let successes = progress?.successes || [];
        let pendingTitles = progress?.pendingTitles || [...schedulerState.videoTitles];
        let i = (progress?.currentIndex >= 0 && progress.currentIndex < videoRows.length) ? progress.currentIndex : 0;
        let timeForThisVideo = new Date(currentDateTime);

        if (schedulerState.useTitles && pendingTitles.length === 0) {
            log("All provided titles have been used. Stopping scheduler.", 'success');
            schedulerState.stop = true;
            return { processed: false, currentDateTime, titleCounter, finished: true, progress };
        }

        while (i < videoRows.length && !schedulerState.stop) {
            let rowProcessed = false;
            for (let retries = 0; retries < 3 && !rowProcessed && !schedulerState.stop; retries++) {
                if (schedulerState.pausedDuringProcessing) {
                    log(`Resuming... Re-processing Video ${i + 1}.`, 'info');
                    schedulerState.pausedDuringProcessing = false;
                } else if (retries > 0) {
                    log(`Retrying Video ${i + 1} (Attempt ${retries + 1}/3)...`, 'warn');
                } else {
                    log(`--- Processing Video ${i + 1} of ${videoRows.length} ---`, 'info');
                }
                const row = videoRows[i];
                let titleSuccess = true;
                let scheduleSuccess = true;

                if (schedulerState.useTitles && pendingTitles.length > 0) {
                    titleSuccess = await handleTitle(row, pendingTitles[0]);
                    await sleep(1000);
                }

                if (!schedulerState.renameOnlyMode && titleSuccess) {
                    const editButton = row.querySelector('div.icon-text-edit-triangle-wrap.editable');
                    if (editButton) {
                        await simulateNaturalInteraction(editButton);
                        await sleep(2500);
                        scheduleSuccess = await handleSchedulerPopup(timeForThisVideo);
                    } else {
                        log(`Visibility edit button not found for video ${i + 1}.`, 'error');
                        scheduleSuccess = false;
                    }
                } else if (schedulerState.renameOnlyMode) {
                    log(`[Vid ${i + 1}] Rename-only mode: Skipping scheduling.`, 'info');
                }

                if (titleSuccess && scheduleSuccess) {
                    let usedTitle = schedulerState.useTitles ? pendingTitles.shift() : null;
                    if (usedTitle) usedTitles.push(usedTitle);
                    if (!schedulerState.renameOnlyMode) scheduledDates.push(timeForThisVideo.toISOString());
                    successes.push({ index: i, title: usedTitle, datetime: !schedulerState.renameOnlyMode ? timeForThisVideo.toISOString() : null });
                    saveProgress({ config: schedulerState, usedTitles, scheduledDates, pendingTitles, successes, currentIndex: i + 1 });
                    log(`Progress saved. ${pendingTitles.length} titles remaining.`, "info");
                    rowProcessed = true;
                }
            }
            if (!rowProcessed) {
                log(`Failed to process video ${i + 1} after 3 attempts. Skipping.`, 'error');
            }
            timeForThisVideo = getNextScheduleTime(timeForThisVideo);
            await sleep(2000);
            i++;
        }
        return {
            processed: !schedulerState.stop,
            currentDateTime: timeForThisVideo,
            titleCounter: usedTitles.length,
            finished: (i === 0),
            progress: { usedTitles, scheduledDates, pendingTitles, successes, currentIndex: i }
        };
    };

    async function processSchedulerVideos(progress) {
        try {
            log(`Scheduler started. ${schedulerState.renameOnlyMode ? 'MODE: RENAME ONLY.' : ''}`, 'info');
            if (schedulerState.useTitles) log(`Loaded ${schedulerState.videoTitles.length} titles.`, 'info');
            if (!schedulerState.renameOnlyMode) log(`Starting at: ${schedulerState.startDateTime.toLocaleString()}`, 'info');

            let titleCounter = progress?.usedTitles?.length || 0;
            let nextVideoStartTime = progress?.scheduledDates?.length ? getNextScheduleTime(new Date(progress.scheduledDates[progress.scheduledDates.length - 1])) : new Date(schedulerState.startDateTime);
            let pageNum = 1;
            let localProgress = progress || {};

            while (!schedulerState.stop) {
                log(`===== Processing Scheduler Page ${pageNum} =====`, 'info');
                const { processed, currentDateTime, finished, progress: newProgress } = await processSchedulerCurrentPage(nextVideoStartTime, titleCounter, localProgress);
                nextVideoStartTime = currentDateTime;
                localProgress = newProgress || localProgress;
                if (finished || !processed) break;
                if (schedulerState.useTitles && localProgress.pendingTitles?.length === 0) {
                    log(`All titles assigned. Stopping.`, 'success');
                    break;
                }
                if (!await clickNextPageButton()) break;
                await waitForVideosToLoad();
                pageNum++;
            }
        } catch (error) {
            log(`A critical scheduler error occurred: ${error.message}`, 'error');
            console.error(error);
        } finally {
            log(schedulerState.stop ? 'Scheduler execution stopped.' : 'Scheduler finished.', schedulerState.stop ? 'warn' : 'success');
            resetSchedulerUI();
        }
    }


    // --- MODULE 3: UNLISTER LOGIC ---

    async function handleUnlistPopup() {
        if (unlisterState.stop) return false;
        log('[Unlister] Handling visibility popup...', 'info');

        // Use the reliable popup finder
        let popup = Array.from(document.querySelectorAll('body > ytcp-video-visibility-edit-popup')).pop();
        if (!popup || window.getComputedStyle(popup).display === 'none') {
            log('[Unlister] Visibility popup did not appear.', 'error');
            return false;
        }
        await sleep(1000);

        // --- FIX: RE-INTRODUCE THE EXPAND BUTTON CLICK ---
        // The "Unlisted" radio button is hidden until this is clicked.
        const expandButton = popup.querySelector('#first-container-expand-button');
        if (expandButton) {
            log('[Unlister] Expanding visibility options...', 'info');
            await simulateNaturalInteraction(expandButton);
            await sleep(1000);
        }
        // --- END FIX ---


        const unlistedRadio = popup.querySelector('tp-yt-paper-radio-button[name="UNLISTED"]');
        if (unlistedRadio) {
            log('[Unlister] Clicking "Unlisted" radio button...', 'info');
            // Use a simple, direct click here as it's more reliable for radio buttons
            unlistedRadio.click();
            await sleep(1000);
        } else {
            log('[Unlister] "Unlisted" radio button not found, even after expand.', 'error');
            return false;
        }

        const saveButton = popup.querySelector('#save-button');
        if (saveButton && !saveButton.disabled) {
            log('[Unlister] Clicking Save button...', 'info');
            await simulateNaturalInteraction(saveButton);
            await sleep(4000); // Give ample time for the save operation
            return true;
        }

        log('[Unlister] Save button not found or disabled.', 'error');
        // Attempt to close the dialog gracefully if save fails
        const cancelBtn = popup.querySelector('#cancel-button');
        if(cancelBtn) await simulateNaturalInteraction(cancelBtn);
        return false;
    }

    async function processUnlistCurrentPage() {
        if (unlisterState.stop) return { finished: true };
        const premiereRows = Array.from(document.querySelectorAll('ytcp-video-row')).filter(row => row.querySelector('.tablecell-visibility span')?.innerText === 'Premiere');
        if (premiereRows.length === 0) {
            log('[Unlister] No more Premiere videos found on this page.', 'info');
            return { finished: false };
        }
        log(`[Unlister] Found ${premiereRows.length} Premiere videos on this page.`, 'info');
        for (const row of premiereRows) {
            if (unlisterState.stop) break;
            log('[Unlister] --- Processing next Premiere video ---', 'info');
            const editButton = row.querySelector('div.icon-text-edit-triangle-wrap.editable');
            if (editButton) {
                await simulateNaturalInteraction(editButton);
                await sleep(2000);
                if (!await handleUnlistPopup()) {
                    log('[Unlister] Failed to process popup. Stopping script for safety.', 'error');
                    unlisterState.stop = true;
                }
                await sleep(2500);
            } else {
                log('[Unlister] Could not find edit button for a row. Skipping.', 'warn');
            }
        }
        return { finished: false };
    }

    async function processUnlistVideos() {
        try {
            let pageNum = 1;
            while (!unlisterState.stop) {
                log(`[Unlister] ===== Processing Page ${pageNum} =====`, 'info');
                const { finished } = await processUnlistCurrentPage();
                if (finished) break;
                if (!await clickNextPageButton()) break;
                await waitForVideosToLoad();
                pageNum++;
            }
        } catch (error) {
            log(`[Unlister] A critical error occurred: ${error.message}`, 'error');
            console.error(error);
        } finally {
            log(unlisterState.stop ? 'Unlister stopped.' : 'Unlister finished.', unlisterState.stop ? 'warn' : 'success');
            resetUnlisterUI();
        }
    }

  // --- MODULE 3: DRAFT PUBLISHER LOGIC ---

// Helper object for the Draft Publisher module
const draftPublisherHelpers = {
    DEBUG_MODE: true,
    TIMEOUT_STEP_MS: 20,
    DEFAULT_ELEMENT_TIMEOUT_MS: 10000,

    debugLog(...args) {
        if (!this.DEBUG_MODE) return;
        log(`[DraftPublisher-Debug] ${args.join(' ')}`, 'info');
    },

    async waitForElement(selector, baseEl, timeoutMs) {
        if (timeoutMs === undefined) timeoutMs = this.DEFAULT_ELEMENT_TIMEOUT_MS;
        if (baseEl === undefined) baseEl = document;
        let timeout = timeoutMs;
        while (timeout > 0 && !draftPublisherState.stop) {
            let element = baseEl.querySelector(selector);
            if (element) return element;
            await sleep(this.TIMEOUT_STEP_MS);
            timeout -= this.TIMEOUT_STEP_MS;
        }
        this.debugLog(`could not find ${selector}`);
        return null;
    },

    click(element) {
        if (draftPublisherState.stop || !element) {
            this.debugLog("Attempted to click a null or stopped element.");
            return;
        }
        this.debugLog("Clicking element:", element.id || element.className);
        element.click();
    }
};
// Bind 'this' to each function to preserve context
draftPublisherHelpers.debugLog = draftPublisherHelpers.debugLog.bind(draftPublisherHelpers);
draftPublisherHelpers.waitForElement = draftPublisherHelpers.waitForElement.bind(draftPublisherHelpers);
draftPublisherHelpers.click = draftPublisherHelpers.click.bind(draftPublisherHelpers);


async function processPublishDrafts() {
    const { debugLog, waitForElement, click } = draftPublisherHelpers;

    try {
        const MADE_FOR_KIDS = false;
        const VISIBILITY = 'Unlisted';
        const VISIBILITY_PUBLISH_ORDER = { 'Private': 0, 'Unlisted': 1, 'Public': 2 };

        // Selectors from the original script, now robust
        const VIDEO_ROW_SELECTOR = 'ytcp-video-row';
        const DRAFT_MODAL_SELECTOR = 'ytcp-uploads-dialog';
        const DETAILS_ICON_SELECTOR = 'ytcp-icon-button#video-details';
        const MADE_FOR_KIDS_SELECTOR = '#audience';
        const RADIO_BUTTON_SELECTOR = 'tp-yt-paper-radio-button';
        const VISIBILITY_PAPER_BUTTONS_SELECTOR = 'tp-yt-paper-radio-group';
        const SAVE_BUTTON_SELECTOR = '#done-button';
        const DIALOG_CLOSE_BUTTON_SELECTOR = 'ytcp-button#close-button';
        const MONETIZATION_ON_SELECTOR = '#radio-on';
        const MONETIZATION_DONE_SELECTOR = '#save-button';
        const AD_SUITABILITY_NONE_CHECKBOX = '.all-none-checkbox.style-scope.ytpp-self-certification-questionnaire';
        const AD_SUITABILITY_SUBMIT_BUTTON = '#submit-questionnaire-button';


        async function editableVideos() {
            let editable = [];
            for (let row of document.querySelectorAll(VIDEO_ROW_SELECTOR)) {
                if (row.querySelector(DETAILS_ICON_SELECTOR) && (row.querySelector('.tablecell-visibility span')?.innerText.trim() === 'Draft')) {
                    editable.push(row);
                }
            }
            return editable;
        }

        let hasNextPage = true;
        while (hasNextPage && !draftPublisherState.stop) {
            const videos = await editableVideos();
            log(`[DraftPublisher] Found ${videos.length} draft videos on this page.`, 'info');

            for (let index = 0; index < videos.length; index++) {
                if (draftPublisherState.stop) break;
                const videoRow = videos[index];
                log(`[DraftPublisher] --- Processing draft ${index + 1} of ${videos.length} ---`, 'info');

                click(await waitForElement(DETAILS_ICON_SELECTOR, videoRow));

                const draftModal = await waitForElement(DRAFT_MODAL_SELECTOR);
                if (!draftModal) {
                    log('[DraftPublisher] ERROR: Draft modal did not open. Skipping video.', 'error');
                    continue;
                }

                log('[DraftPublisher] Setting "Made for kids"...', 'info');
                const madeForKidsBtn = await waitForElement(`${MADE_FOR_KIDS_SELECTOR} ${RADIO_BUTTON_SELECTOR}:nth-child(${MADE_FOR_KIDS ? 1 : 2})`, draftModal);
                click(madeForKidsBtn);
                await sleep(500);

                // --- Optional Monetization Step ---
                const monetizationStepper = await waitForElement('button[test-id="MONETIZATION"]', draftModal, 2000);
                if (monetizationStepper) {
                    log('[DraftPublisher] Monetization step found. Processing...', 'info');
                    click(monetizationStepper);
                    const monetizationOnRadio = await waitForElement(MONETIZATION_ON_SELECTOR, draftModal);
                    click(monetizationOnRadio);
                    await sleep(500);
                    const monetizationDoneBtn = await waitForElement(MONETIZATION_DONE_SELECTOR, draftModal);
                    click(monetizationDoneBtn);
                    await sleep(1500);
                } else {
                    log('[DraftPublisher] No monetization step found. Skipping.', 'info');
                }

                // --- Optional Ad Suitability Step ---
                const adSuitabilityStepper = await waitForElement('button[test-id="CONTENT_RATINGS"]', draftModal, 2000);
                 if (adSuitabilityStepper) {
                    log('[DraftPublisher] Ad Suitability step found. Processing...', 'info');
                    click(adSuitabilityStepper);
                    const noneCheckbox = await waitForElement(AD_SUITABILITY_NONE_CHECKBOX, draftModal);
                    click(noneCheckbox);
                    await sleep(500);
                    const submitAdRatingBtn = await waitForElement(AD_SUITABILITY_SUBMIT_BUTTON, draftModal);
                    click(submitAdRatingBtn);
                    await sleep(1500);
                } else {
                    log('[DraftPublisher] No Ad Suitability step found. Skipping.', 'info');
                }

                // --- Wait for Checks to Complete ---
                log('[DraftPublisher] Waiting for checks to complete...', 'info');
                const visibilityFinalStepSelector = 'button[test-id="REVIEW"], button[test-id="VISIBILITY"]'; // Varies by account type
                let checksComplete = false;
                const maxWaitTime = 60000 * 5;
                let waitedTime = 0;
                while (waitedTime < maxWaitTime && !draftPublisherState.stop) {
                    const visibilityStepElement = await waitForElement(visibilityFinalStepSelector, draftModal);
                    if (visibilityStepElement && !visibilityStepElement.hasAttribute('disabled')) {
                        log('[DraftPublisher] Checks complete, visibility step is enabled.', 'info');
                        checksComplete = true;
                        break;
                    }
                    debugLog('Checks still processing...');
                    await sleep(5000);
                    waitedTime += 5000;
                }

                if (!checksComplete) {
                    log('[DraftPublisher] ERROR: Checks did not complete in time. Skipping.', 'error');
                    const closeBtn = await waitForElement('ytcp-icon-button[aria-label="Cancel"]', draftModal);
                    if (closeBtn) click(closeBtn);
                    continue;
                }

                const visibilityStepper = await waitForElement(visibilityFinalStepSelector, draftModal);
                click(visibilityStepper);

                const visibilityRadioGroup = await waitForElement(VISIBILITY_PAPER_BUTTONS_SELECTOR, draftModal, 15000);
                if (!visibilityRadioGroup) {
                    log('[DraftPublisher] ERROR: Could not find visibility options. Skipping.', 'error');
                    const closeBtn = await waitForElement('ytcp-icon-button[aria-label="Cancel"]', draftModal);
                    if (closeBtn) click(closeBtn);
                    continue;
                }

                log(`[DraftPublisher] Setting visibility to ${VISIBILITY}...`, 'info');
                const visibilityRadioButton = visibilityRadioGroup.querySelectorAll(RADIO_BUTTON_SELECTOR)[VISIBILITY_PUBLISH_ORDER[VISIBILITY]];
                click(visibilityRadioButton);
                await sleep(1000);

                log('[DraftPublisher] Saving changes...', 'info');
                const saveButton = await waitForElement(SAVE_BUTTON_SELECTOR, draftModal);
                click(saveButton);
                await sleep(5000);

                const finalDialog = document.querySelector('ytcp-dialog.ytcp-video-share-dialog');
                if (finalDialog) {
                    const finalCloseBtn = await waitForElement(DIALOG_CLOSE_BUTTON_SELECTOR, finalDialog);
                    if (finalCloseBtn) click(finalCloseBtn);
                    log('[DraftPublisher] Closed final share dialog.', 'info');
                }
                await sleep(2000);
            }

            const nextButton = document.querySelector('ytcp-icon-button#navigate-after:not([aria-disabled="true"])');
            if (nextButton && !draftPublisherState.stop) {
                log('[DraftPublisher] Navigating to next page...', 'info');
                click(nextButton);
                await waitForVideosToLoad();
            } else {
                hasNextPage = false;
            }
        }
    } catch (error) {
        log(`[DraftPublisher] A critical error occurred: ${error.message}`, 'error');
        console.error(error);
    } finally {
        log(draftPublisherState.stop ? 'Draft Publisher stopped by user.' : 'Draft Publisher finished.', draftPublisherState.stop ? 'warn' : 'success');
        resetDraftPublisherUI();
    }
}

    // =================================================================================
    //       SECTION 5: INITIALIZATION
    // =================================================================================

    function initialize() {
        if (document.getElementById('yss-panel')) return;
        console.log('Initializing YouTube Automation Panel...');
        injectCSS();
        createPanelUI();
    }
    console.log('YouTube Automation Panel Script Loaded. Waiting for page elements...');
    window.addEventListener('load', () => setTimeout(initialize, 4000));
    window.addEventListener('yt-navigate-finish', () => setTimeout(initialize, 2000));

})();