const workspace = document.querySelector(".workspace");
const mainLayout = document.querySelector(".main-layout");
const timelinePanel = document.querySelector(".timeline-panel");
const libraryPanel = document.querySelector(".library-panel");
const editorPanel = document.querySelector(".editor-panel");
const verticalResizer = document.querySelector(".vertical-resizer");
const horizontalResizer = document.querySelector(".horizontal-resizer");

const MIN_TIMELINE_WIDTH = 420;
const MIN_LIBRARY_WIDTH = 260;
const MIN_MAIN_HEIGHT = 180;
const MIN_EDITOR_HEIGHT = 260;

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function startResize(axis, resizer, onMove) {
  document.body.classList.add("resizing", `${axis}-resizing`);
  resizer.classList.add("is-active");

  function stopResize() {
    document.body.classList.remove("resizing", `${axis}-resizing`);
    resizer.classList.remove("is-active");
    document.removeEventListener("mousemove", onMove);
    document.removeEventListener("mouseup", stopResize);
    window.removeEventListener("blur", stopResize);
  }

  document.addEventListener("mousemove", onMove);
  document.addEventListener("mouseup", stopResize);
  window.addEventListener("blur", stopResize);
}

if (mainLayout && timelinePanel && libraryPanel && verticalResizer) {
  verticalResizer.addEventListener("mousedown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();

    const startX = event.clientX;
    const startTimelineWidth = timelinePanel.getBoundingClientRect().width;
    const startLibraryWidth = libraryPanel.getBoundingClientRect().width;
    const resizerWidth = verticalResizer.getBoundingClientRect().width || 6;
    const availableWidth = startTimelineWidth + startLibraryWidth;

    function resizeColumns(moveEvent) {
      moveEvent.preventDefault();
      const deltaX = moveEvent.clientX - startX;
      const maxTimelineWidth = Math.max(
        MIN_TIMELINE_WIDTH,
        availableWidth - MIN_LIBRARY_WIDTH
      );
      const timelineWidth = clamp(
        startTimelineWidth + deltaX,
        MIN_TIMELINE_WIDTH,
        maxTimelineWidth
      );
      const libraryWidth = Math.max(
        MIN_LIBRARY_WIDTH,
        availableWidth - timelineWidth
      );

      mainLayout.style.gridTemplateColumns =
        `${timelineWidth}px ${resizerWidth}px ${libraryWidth}px`;
    }

    startResize("vertical", verticalResizer, resizeColumns);
  });
}

if (workspace && mainLayout && editorPanel && horizontalResizer) {
  horizontalResizer.addEventListener("mousedown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();

    const startY = event.clientY;
    const startMainHeight = mainLayout.getBoundingClientRect().height;
    const startEditorHeight = editorPanel.getBoundingClientRect().height;
    const resizerHeight = horizontalResizer.getBoundingClientRect().height || 6;
    const availableHeight = startMainHeight + startEditorHeight;

    function resizeRows(moveEvent) {
      moveEvent.preventDefault();
      const deltaY = moveEvent.clientY - startY;
      const maxMainHeight = Math.max(
        MIN_MAIN_HEIGHT,
        availableHeight - MIN_EDITOR_HEIGHT
      );
      const mainHeight = clamp(
        startMainHeight + deltaY,
        MIN_MAIN_HEIGHT,
        maxMainHeight
      );
      const editorHeight = Math.max(
        MIN_EDITOR_HEIGHT,
        availableHeight - mainHeight
      );

      workspace.style.gridTemplateRows =
        `${mainHeight}px ${resizerHeight}px ${editorHeight}px`;
    }

    startResize("horizontal", horizontalResizer, resizeRows);
  });
}

const timelineElement = document.querySelector(".timeline");
const timelineViewportElement = document.querySelector(".timeline-viewport");
const assetListElement = document.querySelector(".asset-list");
const timelineStatsElement = document.querySelector(".timeline-panel .panel-header p");
const editorPanelElement = document.querySelector(".editor-panel");
const editorTitleElement = document.querySelector(".editor-title");
const editorMetaElement = document.querySelector(".editor-meta");
const libraryTabButtons = Array.from(document.querySelectorAll(".tabs .tab"));
const transportControlsElement = document.querySelector(".transport-controls");
const editorActionButtons = Array.from(document.querySelectorAll(".transport-controls button"));
const playClipButton = document.querySelector("[data-transport='play-toggle']");
const stopClipButton = document.querySelector("[data-transport='stop']");
const waveformRulerElement = document.querySelector(".waveform-ruler");
const waveformElement = document.querySelector(".waveform");
const waveformSelectionElement = document.querySelector(".selection");
const waveformPlayheadElement = document.querySelector(".waveform-playhead");
const waveformEmptyStateElement = document.querySelector(".waveform-empty-state");
const editorControlsElement = document.querySelector(".time-controls");
const editorPlaybackTimeElement = createElement("div", "editor-playback-time", "播放位置：--");
const previewAudio = new Audio();
let editorErrorMessage = "";
let projectName = "Untitled";
let isPreviewPlaying = false;
let previewStopTime = 0;
let currentPreviewClipId = null;
let currentPreviewTime = null;
let isDraggingPlayhead = false;
let wasPlayingBeforeSeekDrag = false;
let waveformSeekEventsBound = false;
let clipContextMenuElement = null;
let contextMenuClipId = null;

const libraryItems = [
  {
    id: "countdown-321",
    type: "countdown",
    title: "321",
    filePath: "assets/countdown/321.wav",
    sourceStart: 0,
    sourceEnd: 3.5,
    defaultStart: 0,
    defaultEnd: 3.5,
    duration: 3.5
  },
  {
    id: "demo-kawaikute",
    type: "audio",
    title: "可愛くてごめん",
    filePath: "demo://kawaikute-gomen",
    ext: "DEMO",
    artist: "HoneyWorks",
    bpm: 160,
    sourceStart: 52,
    sourceEnd: 83,
    defaultStart: 52,
    defaultEnd: 83,
    duration: 31
  },
  {
    id: "demo-internet-yamero",
    type: "audio",
    title: "INTERNET YAMERO",
    filePath: "demo://internet-yamero",
    ext: "DEMO",
    artist: "Aiobahn",
    bpm: 185,
    sourceStart: 70,
    sourceEnd: 102,
    defaultStart: 70,
    defaultEnd: 102,
    duration: 32
  },
  {
    id: "demo-snow-halation",
    type: "audio",
    title: "Snow halation",
    filePath: "demo://snow-halation",
    ext: "DEMO",
    artist: "μ's",
    bpm: 173,
    sourceStart: 58,
    sourceEnd: 96,
    defaultStart: 58,
    defaultEnd: 96,
    duration: 38
  }
];

const librarySongs = [];
syncLibrarySongs();
const timelineClips = [
  createTimelineClip(libraryItems[0]),
  createTimelineClip(libraryItems[1]),
  createTimelineClip(libraryItems[2]),
  createTimelineClip(libraryItems[3])
];

let selectedClipId = timelineClips[0]?.id || null;
let activeLibraryTab = "songs";
let draggedClipId = null;

window.libraryItems = libraryItems;
window.librarySongs = librarySongs;
window.timelineClips = timelineClips;

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function isDemoFilePath(filePath) {
  return typeof filePath === "string" && filePath.startsWith("demo://");
}

function isRealAudioFilePath(filePath) {
  return typeof filePath === "string" && filePath.length > 0 && !isDemoFilePath(filePath);
}

function createTimelineClip(item) {
  const sourceStart = item.type === "audio" ? getDefaultClipStart(item) : 0;
  const sourceEnd = item.type === "audio" ? getDefaultClipEnd(item) : item.duration || 3.5;
  const sourceDuration =
    item.type === "audio" && isRealAudioFilePath(item.filePath)
      ? toFiniteNumber(item.duration, null)
      : null;

  return {
    id: createId("clip"),
    type: item.type,
    title: item.title,
    filePath: item.filePath,
    ext: item.ext,
    sourceDuration,
    sourceStart,
    sourceEnd,
    duration: item.type === "audio" ? sourceEnd - sourceStart : item.duration || sourceEnd - sourceStart
  };
}

function createElement(tagName, className, text) {
  const element = document.createElement(tagName);

  if (className) {
    element.className = className;
  }

  if (text !== undefined) {
    element.textContent = text;
  }

  return element;
}

function hasTransferType(dataTransfer, type) {
  return Array.from(dataTransfer.types || []).includes(type);
}

function syncLibrarySongs() {
  librarySongs.splice(
    0,
    librarySongs.length,
    ...libraryItems.filter((item) => item.type === "audio")
  );
}

function formatTime(seconds) {
  const safeSeconds = Math.max(0, Number(seconds) || 0);
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = Math.floor(safeSeconds - minutes * 60);
  const secondsText = String(remainingSeconds).padStart(2, "0");

  return `${String(minutes).padStart(2, "0")}:${secondsText}`;
}

function formatPreciseTime(seconds) {
  const safeSeconds = Math.max(0, Number(seconds) || 0);
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds - minutes * 60;

  return `${String(minutes).padStart(2, "0")}:${remainingSeconds.toFixed(1).padStart(4, "0")}`;
}

function formatDuration(seconds) {
  return Number.isInteger(seconds) ? `${seconds}s` : `${seconds.toFixed(1)}s`;
}

function formatClipLength(seconds) {
  const duration = Number(seconds);

  if (!Number.isFinite(duration)) {
    return "--";
  }

  return duration >= 60 ? formatTime(duration) : formatDuration(duration);
}

function getAudioMetaText(item) {
  if (item.artist || item.bpm) {
    return `${item.artist || "未知艺人"}${item.bpm ? ` · BPM ${item.bpm}` : ""}`;
  }

  return `本地音频 · ${item.ext || "AUDIO"}`;
}

function getLibraryDefaultStart(item) {
  return Number(item.defaultStart ?? item.sourceStart ?? 0);
}

function getLibraryDefaultEnd(item) {
  return Number(item.defaultEnd ?? item.sourceEnd ?? item.duration ?? 30);
}

function getDefaultClipEnd(item) {
  if (item.type !== "audio") {
    return toFiniteNumber(item.duration, 3.5);
  }

  const sourceStart = getDefaultClipStart(item);
  const fileDuration = toFiniteNumber(item.duration, null);
  const fallbackEnd = toFiniteNumber(item.defaultEnd ?? item.sourceEnd, sourceStart + 30);

  if (fileDuration !== null && fileDuration > 0 && sourceStart === 0) {
    return Math.min(fallbackEnd, fileDuration);
  }

  return Math.max(fallbackEnd, sourceStart + 0.1);
}

function getDefaultClipStart(item) {
  return Math.max(0, toFiniteNumber(item.defaultStart ?? item.sourceStart, 0));
}

function getAudioDurationLabel(item) {
  const duration = toFiniteNumber(item.duration, null);

  if (duration === null || duration <= 0) {
    return "时长未知";
  }

  return `时长 ${formatTime(duration)}`;
}

function createAssetCard(item) {
  const card = createElement("div", "asset-card");
  const title = createElement("h3", "", item.title);
  const fileType = createElement(
    "p",
    "",
    item.type === "countdown" ? "倒计时素材 · WAV" : getAudioMetaText(item)
  );
  const range = createElement(
    "p",
    "",
    item.type === "countdown"
      ? `时长：${formatDuration(item.duration)}`
      : getAudioDurationLabel(item)
  );
  const actions = createElement("div", "card-actions");
  const previewButton = createElement("button", "", "预览");
  const addButton = createElement("button", "", "添加");

  card.draggable = true;
  card.dataset.assetId = item.id;
  card.addEventListener("dragstart", (event) => {
    draggedClipId = null;
    event.dataTransfer.effectAllowed = "copy";
    event.dataTransfer.setData("text/plain", item.id);
    event.dataTransfer.setData("application/x-dokicue-asset-id", item.id);
    card.classList.add("is-dragging");
  });
  card.addEventListener("dragend", () => {
    card.classList.remove("is-dragging");
    timelineViewportElement?.classList.remove("drag-over");
  });

  previewButton.addEventListener("click", () => {
    console.log("预览", item);
  });

  addButton.addEventListener("click", () => {
    addLibraryItemToTimeline(item);
  });

  actions.append(previewButton, addButton);
  card.append(title, fileType, range, actions);

  return card;
}

function renderLibrary() {
  if (!assetListElement) return;

  assetListElement.innerHTML = "";
  getVisibleLibraryItems().forEach((item) => {
    assetListElement.appendChild(createAssetCard(item));
  });
}

function getVisibleLibraryItems() {
  if (activeLibraryTab === "clips") {
    return libraryItems.filter((item) => item.type === "countdown");
  }

  if (activeLibraryTab === "links") {
    return [];
  }

  return libraryItems.filter((item) => item.type === "audio");
}

async function appendSongsToLibrary(songs) {
  if (!Array.isArray(songs)) return;

  const knownFilePaths = new Set(librarySongs.map((song) => song.filePath));
  const newSongs = songs.filter((song) => {
    if (knownFilePaths.has(song.filePath)) {
      return false;
    }

    knownFilePaths.add(song.filePath);
    return true;
  });

  if (newSongs.length === 0 && songs.length > 0) {
    console.info("选择的音频文件已在素材库中，已忽略重复导入。");
    return;
  }

  const loadedSongs = await Promise.all(
    newSongs.map(async (song) => {
      const duration = await loadAudioDuration(song.filePath);
      const defaultEnd = Math.min(30, duration || 30);

      return {
        ...song,
        duration,
        defaultEnd
      };
    })
  );

  loadedSongs.forEach((song) => {
    const librarySong = {
      id: createId("song"),
      type: "audio",
      title: song.title,
      filePath: song.filePath,
      ext: song.ext,
      sourceStart: 0,
      sourceEnd: song.defaultEnd,
      defaultStart: 0,
      defaultEnd: song.defaultEnd,
      duration: song.duration
    };

    librarySongs.push(librarySong);
    libraryItems.push(librarySong);
  });

  syncLibrarySongs();

  activeLibraryTab = "songs";
  libraryTabButtons.forEach((tab) => {
    tab.classList.toggle("active", tab.textContent.trim() === "曲库");
  });
  renderLibrary();
}

async function loadAudioDuration(filePath) {
  if (!isRealAudioFilePath(filePath)) {
    return null;
  }

  if (!window.dokiCueAPI?.getAudioDuration) {
    console.warn("当前环境没有可用的音频时长读取 API。");
    return null;
  }

  try {
    const result = await window.dokiCueAPI.getAudioDuration(filePath);

    if (!result?.ok || !Number.isFinite(Number(result.duration))) {
      console.warn("读取音频时长失败", filePath, result?.error || "Unknown error");
      return null;
    }

    return Number(result.duration);
  } catch (error) {
    console.warn("读取音频时长失败", filePath, error);
    return null;
  }
}

function addLibraryItemToTimeline(item) {
  const clip = createTimelineClip(item);

  timelineClips.push(clip);
  selectedClipId = clip.id;
  editorErrorMessage = "";
  renderTimeline();
  renderEditor();
}

function findLibraryItemById(itemId) {
  return libraryItems.find((item) => item.id === itemId) || null;
}

function addLibraryItemToTimelineById(itemId) {
  const item = findLibraryItemById(itemId);

  if (!item) return;

  addLibraryItemToTimeline(item);
}

function moveTimelineClipBefore(draggedId, targetId) {
  if (!draggedId || draggedId === targetId) return;

  const draggedIndex = timelineClips.findIndex((clip) => clip.id === draggedId);
  const targetIndex = timelineClips.findIndex((clip) => clip.id === targetId);

  if (draggedIndex === -1 || targetIndex === -1) return;

  const [draggedClip] = timelineClips.splice(draggedIndex, 1);
  const nextTargetIndex = timelineClips.findIndex((clip) => clip.id === targetId);

  timelineClips.splice(nextTargetIndex, 0, draggedClip);
  selectedClipId = draggedId;
  editorErrorMessage = "";
  clearTimelineDragState();
  renderTimeline();
  renderEditor();
}

function moveTimelineClipToEnd(draggedId) {
  const draggedIndex = timelineClips.findIndex((clip) => clip.id === draggedId);

  if (draggedIndex === -1 || draggedIndex === timelineClips.length - 1) {
    clearTimelineDragState();
    return;
  }

  const [draggedClip] = timelineClips.splice(draggedIndex, 1);

  timelineClips.push(draggedClip);
  selectedClipId = draggedId;
  editorErrorMessage = "";
  clearTimelineDragState();
  renderTimeline();
  renderEditor();
}

function clearTimelineDragState() {
  draggedClipId = null;
  timelineViewportElement?.classList.remove("drag-over", "reorder-over");
  document.querySelectorAll(".timeline-drop-target, .clip-dragging").forEach((element) => {
    element.classList.remove("timeline-drop-target", "clip-dragging");
  });
}

function clearPreviewState() {
  previewAudio.pause();
  removePreviewListeners();
  isPreviewPlaying = false;
  currentPreviewClipId = null;
  currentPreviewTime = null;
  previewStopTime = 0;
  updateTransportButtons();
}

function selectTimelineClip(clipId) {
  hideClipContextMenu();

  if (clipId !== selectedClipId) {
    clearPreviewState();
  }

  selectedClipId = clipId;
  editorErrorMessage = "";
  renderTimeline();
  renderEditor();
}

function selectNeighborAfterDelete(deletedIndex) {
  const nextClip = timelineClips[deletedIndex] || timelineClips[deletedIndex - 1] || null;

  selectedClipId = nextClip?.id || null;
}

function deleteClip(clipId) {
  const deletedIndex = timelineClips.findIndex((clip) => clip.id === clipId);

  if (deletedIndex === -1) return false;

  if (isPreviewPlaying || currentPreviewClipId === clipId) {
    clearPreviewState();
  }

  hideClipContextMenu();
  timelineClips.splice(deletedIndex, 1);

  if (selectedClipId === clipId || !timelineClips.some((clip) => clip.id === selectedClipId)) {
    selectNeighborAfterDelete(deletedIndex);
  }

  editorErrorMessage = "";
  clearTimelineDragState();
  renderTimeline();
  renderEditor();

  return true;
}

function duplicateClip(clipId) {
  const clipIndex = timelineClips.findIndex((clip) => clip.id === clipId);

  if (clipIndex === -1) return false;

  if (isPreviewPlaying || currentPreviewClipId === clipId) {
    clearPreviewState();
  }

  const sourceClip = timelineClips[clipIndex];
  const duplicatedClip = {
    ...sourceClip,
    id: createId("clip")
  };

  hideClipContextMenu();
  timelineClips.splice(clipIndex + 1, 0, duplicatedClip);
  selectedClipId = duplicatedClip.id;
  editorErrorMessage = "";
  clearTimelineDragState();
  renderTimeline();
  renderEditor();

  return true;
}

function renderContextMenu() {
  if (clipContextMenuElement) {
    return clipContextMenuElement;
  }

  const menu = createElement("div", "clip-context-menu");
  const duplicateButton = createElement("button", "", "复制");
  const deleteButton = createElement("button", "", "删除");
  const locateButton = createElement("button", "", "在素材库中定位");

  locateButton.disabled = true;

  duplicateButton.addEventListener("click", () => {
    const clipId = contextMenuClipId;

    if (clipId) {
      duplicateClip(clipId);
    }
  });

  deleteButton.addEventListener("click", () => {
    const clipId = contextMenuClipId;

    if (clipId) {
      deleteClip(clipId);
    }
  });

  menu.addEventListener("mousedown", (event) => {
    event.stopPropagation();
  });

  menu.append(duplicateButton, deleteButton, locateButton);
  document.body.appendChild(menu);
  clipContextMenuElement = menu;

  return menu;
}

function showClipContextMenu(event, clipId) {
  event.preventDefault();
  event.stopPropagation();

  if (!timelineClips.some((clip) => clip.id === clipId)) return;

  selectTimelineClip(clipId);
  contextMenuClipId = clipId;

  const menu = renderContextMenu();
  menu.classList.add("is-open");
  menu.style.left = `${event.clientX}px`;
  menu.style.top = `${event.clientY}px`;

  requestAnimationFrame(() => {
    const rect = menu.getBoundingClientRect();
    const left = clamp(event.clientX, 4, window.innerWidth - rect.width - 4);
    const top = clamp(event.clientY, 4, window.innerHeight - rect.height - 4);

    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
  });
}

function hideClipContextMenu() {
  if (!clipContextMenuElement) return;

  clipContextMenuElement.classList.remove("is-open");
  contextMenuClipId = null;
}

function isTextInputTarget(target) {
  if (!(target instanceof Element)) return false;

  const tagName = target.tagName.toLowerCase();

  return (
    tagName === "input" ||
    tagName === "textarea" ||
    tagName === "select" ||
    target.isContentEditable ||
    Boolean(target.closest("[contenteditable='true']"))
  );
}

function bindGlobalShortcuts() {
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      hideClipContextMenu();
      return;
    }

    if (isTextInputTarget(event.target) || event.repeat) {
      return;
    }

    if ((event.key === "Delete" || event.key === "Backspace") && selectedClipId) {
      event.preventDefault();
      deleteClip(selectedClipId);
      return;
    }

    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "d" && selectedClipId) {
      event.preventDefault();
      duplicateClip(selectedClipId);
    }
  });

  document.addEventListener("mousedown", (event) => {
    if (clipContextMenuElement?.contains(event.target)) return;

    hideClipContextMenu();
  });

  timelineViewportElement?.addEventListener("scroll", hideClipContextMenu);
  window.addEventListener("blur", hideClipContextMenu);
}

function getSelectedClip() {
  return timelineClips.find((clip) => clip.id === selectedClipId) || null;
}

function getAudioClipNumber(clipId) {
  let audioIndex = 0;

  for (const clip of timelineClips) {
    if (clip.type !== "audio") continue;

    audioIndex += 1;

    if (clip.id === clipId) {
      return audioIndex;
    }
  }

  return null;
}

function updateSelectedClipTimes(start, end) {
  const selectedClip = getSelectedClip();
  const nextStart = Number(start);
  const nextEnd = Number(end);

  if (!selectedClip || selectedClip.type !== "audio") {
    return false;
  }

  if (!Number.isFinite(nextStart) || !Number.isFinite(nextEnd)) {
    setEditorError("请输入有效的开始和结束秒数。");
    return false;
  }

  if (nextStart < 0) {
    setEditorError("开始时间不能小于 0。");
    return false;
  }

  if (nextEnd <= nextStart) {
    setEditorError("结束时间必须大于开始时间。");
    return false;
  }

  if (selectedClip.sourceDuration && nextEnd > selectedClip.sourceDuration) {
    setEditorError(`结束时间不能超过音频时长 ${formatTime(selectedClip.sourceDuration)}。`);
    return false;
  }

  selectedClip.sourceStart = nextStart;
  selectedClip.sourceEnd = nextEnd;
  selectedClip.duration = Number((nextEnd - nextStart).toFixed(3));
  setEditorError("");

  if (isPreviewPlaying || currentPreviewClipId === selectedClip.id) {
    clearPreviewState();
  }

  updateEditorSummary(selectedClip);
  updateEditorDuration(selectedClip);
  renderWaveformRuler(selectedClip);
  resetEditorPlaybackView();
  renderTimeline();

  return true;
}

function createAudioTimelineClip(clip, index) {
  const element = createElement("div", "song-clip");
  const clipIndex = createElement("div", "clip-index", String(index + 1).padStart(2, "0"));
  const title = createElement("div", "clip-title", clip.title);
  const meta = createElement(
    "div",
    "clip-meta",
    `${formatTime(clip.sourceStart)} - ${formatTime(clip.sourceEnd)} · ${formatDuration(clip.duration)}`
  );
  const width = clamp(clip.duration * 8 + 40, 220, 340);

  element.style.width = `${width}px`;
  element.classList.toggle("active", clip.id === selectedClipId);
  element.addEventListener("click", () => selectTimelineClip(clip.id));
  element.append(clipIndex, title, meta);
  enableTimelineClipDrag(element, clip);

  return element;
}

function createCountdownTimelineClip(clip) {
  const element = createElement("div", "countdown-clip");
  const title = document.createTextNode(clip.title);
  const duration = createElement("span", "", formatDuration(clip.duration));

  element.classList.toggle("active", clip.id === selectedClipId);
  element.addEventListener("click", () => selectTimelineClip(clip.id));
  element.append(title, document.createElement("br"), duration);
  enableTimelineClipDrag(element, clip);

  return element;
}

function enableTimelineClipDrag(element, clip) {
  element.draggable = true;
  element.dataset.clipId = clip.id;

  element.addEventListener("dragstart", (event) => {
    hideClipContextMenu();
    draggedClipId = clip.id;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", clip.id);
    event.dataTransfer.setData("application/x-dokicue-timeline-clip-id", clip.id);
    element.classList.add("clip-dragging");
  });

  element.addEventListener("dragover", (event) => {
    if (!hasTransferType(event.dataTransfer, "application/x-dokicue-timeline-clip-id")) {
      return;
    }

    const incomingClipId =
      event.dataTransfer.getData("application/x-dokicue-timeline-clip-id") || draggedClipId;

    if (!incomingClipId || incomingClipId === clip.id) return;

    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "move";
    timelineViewportElement?.classList.add("reorder-over");
    document.querySelectorAll(".timeline-drop-target").forEach((target) => {
      if (target !== element) target.classList.remove("timeline-drop-target");
    });
    element.classList.add("timeline-drop-target");
  });

  element.addEventListener("dragleave", () => {
    element.classList.remove("timeline-drop-target");
  });

  element.addEventListener("drop", (event) => {
    if (!hasTransferType(event.dataTransfer, "application/x-dokicue-timeline-clip-id")) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const incomingClipId =
      event.dataTransfer.getData("application/x-dokicue-timeline-clip-id") || draggedClipId;

    moveTimelineClipBefore(incomingClipId, clip.id);
  });

  element.addEventListener("dragend", () => {
    clearTimelineDragState();
  });

  element.addEventListener("contextmenu", (event) => {
    showClipContextMenu(event, clip.id);
  });
}

function renderTimeline() {
  if (!timelineElement) return;

  timelineElement.innerHTML = "";
  let audioIndex = 0;

  timelineClips.forEach((clip) => {
    const element =
      clip.type === "countdown"
        ? createCountdownTimelineClip(clip)
        : createAudioTimelineClip(clip, audioIndex++);

    timelineElement.appendChild(element);
  });

  renderTimelineStats();
}

function renderTimelineStats() {
  if (!timelineStatsElement) return;

  const totalDuration = timelineClips.reduce((total, clip) => total + clip.duration, 0);
  const audioCount = timelineClips.filter((clip) => clip.type === "audio").length;

  timelineStatsElement.textContent =
    `总时长 ${formatTime(totalDuration)} · 歌曲 ${audioCount} 首 · Clip ${timelineClips.length} 个`;
}

function renderEditor() {
  const selectedClip = getSelectedClip();

  if (!editorTitleElement || !editorMetaElement || !editorControlsElement) return;

  bindWaveformSeekEvents();

  if (!selectedClip) {
    renderEmptyEditor();
    return;
  }

  if (selectedClip.type === "audio") {
    renderAudioEditor(selectedClip, getAudioClipNumber(selectedClip.id));
    return;
  }

  renderCountdownEditor(selectedClip, null);
}

function renderAudioEditor(clip, _index) {
  editorPanelElement?.classList.remove("is-empty", "is-countdown");
  editorPanelElement?.classList.add("is-audio");
  updateEditorSummary(clip);
  renderEditorControls(clip);
  renderWaveformRuler(clip);
  setWaveformEmptyState("");
  updateTransportButtons();

  if (!isPreviewPlaying || currentPreviewClipId !== clip.id) {
    resetEditorPlaybackView();
  }
}

function renderCountdownEditor(clip, _index) {
  editorPanelElement?.classList.remove("is-empty", "is-audio");
  editorPanelElement?.classList.add("is-countdown");
  updateEditorSummary(clip);
  renderEditorControls(clip);
  renderWaveformRuler(clip);
  setWaveformEmptyState("倒计时片段");
  updateTransportButtons();
  resetEditorPlaybackView();
}

function renderEmptyEditor() {
  editorPanelElement?.classList.remove("is-audio", "is-countdown");
  editorPanelElement?.classList.add("is-empty");
  editorTitleElement.textContent = "未选择片段";
  editorMetaElement.textContent = "请选择时间线中的片段。";
  renderEditorControls(null);
  renderWaveformRuler(null);
  setWaveformEmptyState("请选择时间线中的片段");
  updateTransportButtons();
  resetEditorPlaybackView();
}

function updateEditorSummary(selectedClip) {
  if (!editorTitleElement || !editorMetaElement || !selectedClip) return;

  if (selectedClip.type === "audio") {
    const audioNumber = getAudioClipNumber(selectedClip.id);
    const prefix = audioNumber ? `${String(audioNumber).padStart(2, "0")} ` : "";
    const format = selectedClip.ext || "AUDIO";
    const sourceDuration = toFiniteNumber(selectedClip.sourceDuration, null);
    const sourceDurationText =
      sourceDuration && sourceDuration > 0 ? ` · 原始时长 ${formatTime(sourceDuration)}` : "";

    editorTitleElement.textContent = `当前选中：${prefix}${selectedClip.title}`;
    editorMetaElement.textContent =
      `音频片段 · ${format}${sourceDurationText} · ` +
      `片段范围 ${formatTime(selectedClip.sourceStart)} - ${formatTime(selectedClip.sourceEnd)}`;
    return;
  }

  editorTitleElement.textContent = `当前选中：${selectedClip.title}`;

  if (selectedClip.type === "countdown") {
    editorMetaElement.textContent =
      `类型：倒计时 · 时长：${formatDuration(selectedClip.duration)}`;
  }
}

function updateEditorDuration(clip) {
  const durationElement = editorControlsElement?.querySelector(".editor-duration");

  if (!durationElement || !clip) return;

  durationElement.textContent = `片段时长 ${formatClipLength(clip.duration)}`;
}

function setTransportControlsDisabled(isDisabled) {
  editorActionButtons.forEach((button) => {
    button.disabled = isDisabled;
  });
}

function setWaveformEmptyState(message) {
  if (!waveformEmptyStateElement) return;

  waveformEmptyStateElement.textContent = message;
  waveformEmptyStateElement.classList.toggle("is-visible", Boolean(message));
}

function renderWaveformRuler(clip) {
  if (!waveformRulerElement) return;

  waveformRulerElement.innerHTML = "";

  const isAudioClip = clip?.type === "audio";
  const sourceStart = toFiniteNumber(clip?.sourceStart, 0);
  const sourceEnd = toFiniteNumber(clip?.sourceEnd, sourceStart);
  const hasValidRange = isAudioClip && sourceEnd > sourceStart;
  const tickCount = 6;

  for (let index = 0; index < tickCount; index += 1) {
    const tick = createElement("span");

    if (hasValidRange) {
      const progress = tickCount === 1 ? 0 : index / (tickCount - 1);
      const rawTickSeconds = sourceStart + (sourceEnd - sourceStart) * progress;
      const tickSeconds =
        index === 0 || index === tickCount - 1 ? rawTickSeconds : Math.ceil(rawTickSeconds);

      tick.textContent = formatTime(tickSeconds);
    }

    waveformRulerElement.appendChild(tick);
  }

  if (!waveformSelectionElement) return;

  waveformSelectionElement.classList.toggle("is-hidden", !hasValidRange);
  waveformSelectionElement.style.left = hasValidRange ? "0%" : "";
  waveformSelectionElement.style.right = hasValidRange ? "0%" : "";
}

function updateEditorPlayhead(progress) {
  if (!waveformPlayheadElement) return;

  const safeProgress = clamp(Number(progress) || 0, 0, 1);
  waveformPlayheadElement.style.left = `${safeProgress * 100}%`;
}

function updatePlaybackTime(seconds) {
  if (!editorPlaybackTimeElement) return;

  const time = toFiniteNumber(seconds, null);
  editorPlaybackTimeElement.textContent =
    time === null ? "播放位置：--" : `播放位置：${formatPreciseTime(time)}`;
}

function resetEditorPlaybackView() {
  updateEditorPlayhead(0);
  updatePlaybackTime(null);
}

function renderEditorControls(selectedClip) {
  if (!editorControlsElement) return;

  editorControlsElement.innerHTML = "";

  if (!selectedClip) {
    const emptyState = createElement("span", "editor-empty", "未选择片段");

    editorPlaybackTimeElement.textContent = "播放位置：--";
    editorControlsElement.append(emptyState, editorPlaybackTimeElement);
    return;
  }

  if (selectedClip.type !== "audio") {
    const duration = createElement(
      "div",
      "editor-duration",
      `片段时长 ${formatClipLength(selectedClip.duration)}`
    );
    const lockedState = createElement("span", "editor-empty", "倒计时片段暂不支持裁剪");

    editorPlaybackTimeElement.textContent = "播放位置：--";
    editorControlsElement.append(duration, editorPlaybackTimeElement, lockedState);
    return;
  }

  const startField = createEditorNumberField("开始时间", selectedClip.sourceStart);
  const endField = createEditorNumberField("结束时间", selectedClip.sourceEnd);
  const duration = createElement(
    "div",
    "editor-duration",
    `片段时长 ${formatClipLength(selectedClip.duration)}`
  );
  const error = createElement("span", "editor-error", editorErrorMessage);

  function handleInput() {
    if (updateSelectedClipTimes(startField.input.value, endField.input.value)) {
      duration.textContent = `片段时长 ${formatClipLength(selectedClip.duration)}`;
    }
  }

  startField.input.addEventListener("input", handleInput);
  endField.input.addEventListener("input", handleInput);

  if (!isPreviewPlaying || currentPreviewClipId !== selectedClip.id) {
    editorPlaybackTimeElement.textContent = "播放位置：--";
  }

  editorControlsElement.append(
    startField.field,
    endField.field,
    duration,
    editorPlaybackTimeElement,
    error
  );
}

function createEditorNumberField(labelText, value) {
  const field = createElement("label", "editor-field");
  const label = createElement("span", "", labelText);
  const input = createElement("input");

  input.type = "number";
  input.min = "0";
  input.step = "0.1";
  input.value = String(value);

  field.append(label, input);

  return { field, input };
}

function setEditorError(message) {
  editorErrorMessage = message;

  const errorElement = editorControlsElement?.querySelector(".editor-error");

  if (errorElement) {
    errorElement.textContent = message;
  }
}

function filePathToFileUrl(filePath) {
  if (!filePath || filePath.startsWith("demo://")) {
    return "";
  }

  if (filePath.startsWith("file://")) {
    return filePath;
  }

  const normalizedPath = filePath.replace(/\\/g, "/");
  const encodedPath = normalizedPath
    .split("/")
    .map((part, index) => (index === 0 && part === "" ? "" : encodeURIComponent(part)))
    .join("/");

  if (/^[A-Za-z]:\//.test(normalizedPath)) {
    return `file:///${encodedPath}`;
  }

  return `file://${encodedPath}`;
}

function getClipRange(clip) {
  if (!clip || clip.type !== "audio") return null;

  const sourceStart = toFiniteNumber(clip.sourceStart, 0);
  const sourceEnd = toFiniteNumber(clip.sourceEnd, sourceStart);

  if (sourceEnd <= sourceStart) return null;

  return {
    sourceStart,
    sourceEnd,
    duration: sourceEnd - sourceStart
  };
}

function getActivePreviewClip() {
  return timelineClips.find((clip) => clip.id === currentPreviewClipId) || null;
}

function getCurrentPreviewTime(clip = getSelectedClip()) {
  const range = getClipRange(clip);

  if (!range) return null;

  if (currentPreviewClipId === clip.id && Number.isFinite(currentPreviewTime)) {
    return clamp(currentPreviewTime, range.sourceStart, range.sourceEnd);
  }

  return range.sourceStart;
}

function setPreviewTime(seconds, options = {}) {
  const clip = options.clip || getSelectedClip();
  const range = getClipRange(clip);

  if (!range) return false;

  const requestedTime = Number(seconds);
  const nextTime = Number.isFinite(requestedTime)
    ? clamp(requestedTime, range.sourceStart, range.sourceEnd)
    : range.sourceStart;
  const progress = range.duration > 0
    ? (nextTime - range.sourceStart) / range.duration
    : 0;

  currentPreviewClipId = clip.id;
  currentPreviewTime = nextTime;
  previewStopTime = range.sourceEnd;
  updateEditorPlayhead(progress);
  updatePlaybackTime(nextTime);

  if (options.updateAudio !== false && previewAudio.src) {
    try {
      previewAudio.currentTime = nextTime;
    } catch (error) {
      console.warn("设置播放位置失败", error);
    }
  }

  return true;
}

function removePreviewListeners() {
  previewAudio.removeEventListener("timeupdate", handlePreviewTimeUpdate);
  previewAudio.removeEventListener("ended", handlePreviewEnded);
}

async function playPreviewFromCurrentPosition() {
  if (isPreviewPlaying) {
    pausePreview();
    return;
  }

  const selectedClip = getSelectedClip();
  const range = getClipRange(selectedClip);

  if (!selectedClip || selectedClip.type !== "audio") {
    alert("当前选中的片段不能播放。");
    return;
  }

  if (!range) {
    console.warn("片段时间无效，无法播放。", selectedClip);
    alert("片段时间无效，无法播放。");
    return;
  }

  const sourceUrl = filePathToFileUrl(selectedClip.filePath);

  if (!sourceUrl) {
    console.warn("无法播放：本地文件路径无效", selectedClip.filePath);
    alert("当前片段没有可播放的本地音频文件。");
    return;
  }

  let startTime = getCurrentPreviewTime(selectedClip);

  if (startTime === null || startTime >= range.sourceEnd) {
    startTime = range.sourceStart;
  }

  try {
    removePreviewListeners();
    previewAudio.src = sourceUrl;
    previewAudio.currentTime = startTime;
    setPreviewTime(startTime, {
      clip: selectedClip,
      updateAudio: false
    });
    previewAudio.addEventListener("timeupdate", handlePreviewTimeUpdate);
    previewAudio.addEventListener("ended", handlePreviewEnded);
    isPreviewPlaying = true;
    updateTransportButtons();
    await previewAudio.play();
  } catch (error) {
    stopPreview(true);
    console.warn("播放片段失败", error);
    alert(`播放片段失败：${error.message}`);
  }
}

function pausePreview() {
  const clip = getActivePreviewClip() || getSelectedClip();

  if (previewAudio.src && getClipRange(clip)) {
    setPreviewTime(previewAudio.currentTime, {
      clip,
      updateAudio: false
    });
  }

  previewAudio.pause();
  removePreviewListeners();
  isPreviewPlaying = false;
  updateTransportButtons();
}

function stopPreview(resetToStart = true) {
  const clip = getActivePreviewClip() || getSelectedClip();
  const range = getClipRange(clip);

  previewAudio.pause();
  removePreviewListeners();
  isPreviewPlaying = false;

  if (range && resetToStart) {
    setPreviewTime(range.sourceStart, { clip });
  } else if (range && Number.isFinite(currentPreviewTime)) {
    setPreviewTime(currentPreviewTime, {
      clip,
      updateAudio: false
    });
  } else if (!range) {
    currentPreviewClipId = null;
    currentPreviewTime = null;
    previewStopTime = 0;
    resetEditorPlaybackView();
  }

  updateTransportButtons();
}

function seekPreviewBy(deltaSeconds) {
  const selectedClip = getSelectedClip();
  const currentTime = getCurrentPreviewTime(selectedClip);

  if (currentTime === null) return false;

  return setPreviewTime(currentTime + deltaSeconds, { clip: selectedClip });
}

function seekPreviewToProgress(progress) {
  const selectedClip = getSelectedClip();
  const range = getClipRange(selectedClip);

  if (!range) return false;

  const safeProgress = clamp(Number(progress) || 0, 0, 1);
  const targetTime = range.sourceStart + range.duration * safeProgress;

  return setPreviewTime(targetTime, { clip: selectedClip });
}

function jumpPreviewToStart() {
  const selectedClip = getSelectedClip();
  const range = getClipRange(selectedClip);

  if (!range) return;

  setPreviewTime(range.sourceStart, { clip: selectedClip });
}

function jumpPreviewToEnd() {
  const selectedClip = getSelectedClip();
  const range = getClipRange(selectedClip);

  if (!range) return;

  pausePreview();
  setPreviewTime(range.sourceEnd, { clip: selectedClip });
}

function updateTransportButtons() {
  const selectedClip = getSelectedClip();
  const canUseAudioTransport = Boolean(getClipRange(selectedClip));

  editorActionButtons.forEach((button) => {
    const action = button.dataset.transport;
    const isFeatureButton = action === "countdown-play" || action === "transition-play";

    button.disabled = isFeatureButton ? !selectedClip : !canUseAudioTransport;
  });

  if (playClipButton) {
    playClipButton.textContent = isPreviewPlaying ? "⏸" : "▶";
    playClipButton.title = "播放/暂停";
  }

  if (stopClipButton) {
    stopClipButton.disabled = !canUseAudioTransport;
  }
}

function handleTransportAction(action) {
  if (action === "jump-start") {
    jumpPreviewToStart();
    return;
  }

  if (action === "step-back") {
    seekPreviewBy(-1);
    return;
  }

  if (action === "play-toggle") {
    playPreviewFromCurrentPosition();
    return;
  }

  if (action === "stop") {
    stopPreview(true);
    return;
  }

  if (action === "step-forward") {
    seekPreviewBy(1);
    return;
  }

  if (action === "jump-end") {
    jumpPreviewToEnd();
    return;
  }

  if (action === "countdown-play" || action === "transition-play") {
    console.log(`${action === "countdown-play" ? "从 321 播放" : "播放衔接"} 暂未实现`);
  }
}

function bindTransportControls() {
  if (!transportControlsElement) return;

  transportControlsElement.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-transport]");

    if (!button || button.disabled) return;

    handleTransportAction(button.dataset.transport);
  });
}

function getWaveformSeekProgress(event) {
  if (!waveformElement) return null;

  const selectedClip = getSelectedClip();

  if (!getClipRange(selectedClip)) {
    return null;
  }

  const rect = waveformElement.getBoundingClientRect();

  if (rect.width <= 0) {
    return null;
  }

  return clamp((event.clientX - rect.left) / rect.width, 0, 1);
}

function applyWaveformSeek(event) {
  const progress = getWaveformSeekProgress(event);

  if (progress === null) return false;

  return seekPreviewToProgress(progress);
}

function beginWaveformSeek(event) {
  if (event.button !== 0) return;

  const selectedClip = getSelectedClip();

  if (!getClipRange(selectedClip)) {
    console.warn("当前片段不能定位播放头。");
    return;
  }

  event.preventDefault();
  isDraggingPlayhead = true;
  wasPlayingBeforeSeekDrag = isPreviewPlaying;
  document.body.classList.add("dragging-playhead");

  if (wasPlayingBeforeSeekDrag) {
    pausePreview();
  }

  applyWaveformSeek(event);
}

function handleWaveformSeekMove(event) {
  if (!isDraggingPlayhead) return;

  event.preventDefault();
  applyWaveformSeek(event);
}

function endWaveformSeekDrag() {
  if (!isDraggingPlayhead) return;

  isDraggingPlayhead = false;
  document.body.classList.remove("dragging-playhead");

  if (wasPlayingBeforeSeekDrag) {
    wasPlayingBeforeSeekDrag = false;
    playPreviewFromCurrentPosition();
    return;
  }

  wasPlayingBeforeSeekDrag = false;
}

function bindWaveformSeekEvents() {
  if (waveformSeekEventsBound || !waveformElement) return;

  waveformElement.addEventListener("mousedown", beginWaveformSeek);
  document.addEventListener("mousemove", handleWaveformSeekMove);
  document.addEventListener("mouseup", endWaveformSeekDrag);
  window.addEventListener("blur", endWaveformSeekDrag);
  waveformSeekEventsBound = true;
}

function handlePreviewTimeUpdate() {
  if (!isPreviewPlaying) return;

  const clip = getActivePreviewClip();
  const range = getClipRange(clip);

  if (!clip || !range) {
    stopPreview(true);
    return;
  }

  const currentTime = Math.min(previewAudio.currentTime, range.sourceEnd);

  setPreviewTime(currentTime, {
    clip,
    updateAudio: false
  });

  if (previewAudio.currentTime >= range.sourceEnd) {
    setPreviewTime(range.sourceEnd, {
      clip,
      updateAudio: false
    });
    pausePreview();
  }
}

function handlePreviewEnded() {
  if (!isPreviewPlaying) return;

  const clip = getActivePreviewClip();
  const range = getClipRange(clip);

  if (clip && range) {
    setPreviewTime(range.sourceEnd, {
      clip,
      updateAudio: false
    });
  }

  pausePreview();
}

function playSelectedClipPreview() {
  return playPreviewFromCurrentPosition();
}

function toFiniteNumber(value, fallback) {
  const number = Number(value);

  return Number.isFinite(number) ? number : fallback;
}

function serializeLibraryItem(item) {
  const defaultStart = toFiniteNumber(item.defaultStart ?? item.sourceStart, 0);
  const defaultEnd = toFiniteNumber(
    item.defaultEnd ?? item.sourceEnd,
    item.type === "countdown" ? item.duration || 3.5 : 30
  );

  return {
    id: item.id,
    type: item.type,
    title: item.title,
    filePath: item.filePath,
    ext: item.ext || (item.type === "countdown" ? "WAV" : ""),
    duration: toFiniteNumber(item.duration, Math.max(defaultEnd - defaultStart, 0)),
    defaultStart,
    defaultEnd,
    artist: item.artist,
    bpm: item.bpm
  };
}

function serializeTimelineClip(clip) {
  return {
    id: clip.id,
    type: clip.type,
    title: clip.title,
    filePath: clip.filePath,
    ext: clip.ext || "",
    sourceDuration: toFiniteNumber(clip.sourceDuration, null),
    sourceStart: toFiniteNumber(clip.sourceStart, 0),
    sourceEnd: toFiniteNumber(clip.sourceEnd, clip.duration || 0),
    duration: toFiniteNumber(clip.duration, 0)
  };
}

function createProjectData() {
  return {
    app: "DokiCue",
    version: "0.1.0",
    projectName,
    libraryItems: libraryItems.map(serializeLibraryItem),
    timelineClips: timelineClips.map(serializeTimelineClip),
    selectedClipId,
    savedAt: new Date().toISOString()
  };
}

function normalizeLibraryItem(item) {
  if (!item || typeof item !== "object") return null;

  const type = item.type === "countdown" ? "countdown" : "audio";
  const defaultStart = toFiniteNumber(item.defaultStart ?? item.sourceStart, 0);
  const fallbackEnd = type === "countdown" ? item.duration || 3.5 : 30;
  const defaultEnd = toFiniteNumber(item.defaultEnd ?? item.sourceEnd, fallbackEnd);
  const duration = toFiniteNumber(item.duration, Math.max(defaultEnd - defaultStart, 0));

  return {
    id: item.id || createId(type === "countdown" ? "countdown" : "song"),
    type,
    title: item.title || (type === "countdown" ? "321" : "未命名音频"),
    filePath: item.filePath || "",
    ext: item.ext || (type === "countdown" ? "WAV" : ""),
    sourceStart: defaultStart,
    sourceEnd: defaultEnd,
    defaultStart,
    defaultEnd,
    duration,
    artist: item.artist,
    bpm: item.bpm
  };
}

function normalizeTimelineClip(clip) {
  if (!clip || typeof clip !== "object") return null;

  const type = clip.type === "countdown" ? "countdown" : "audio";
  const sourceStart = toFiniteNumber(clip.sourceStart, 0);
  const sourceEnd = toFiniteNumber(
    clip.sourceEnd,
    type === "countdown" ? clip.duration || 3.5 : sourceStart + 30
  );
  const duration = toFiniteNumber(
    clip.duration,
    Math.max(sourceEnd - sourceStart, type === "countdown" ? 3.5 : 30)
  );

  return {
    id: clip.id || createId("clip"),
    type,
    title: clip.title || (type === "countdown" ? "321" : "未命名音频"),
    filePath: clip.filePath || "",
    ext: clip.ext || "",
    sourceDuration: toFiniteNumber(clip.sourceDuration, null),
    sourceStart,
    sourceEnd,
    duration
  };
}

function restoreProjectData(projectData) {
  if (!projectData || projectData.app !== "DokiCue") {
    throw new Error("这不是有效的 DokiCue 工程文件。");
  }

  if (!Array.isArray(projectData.libraryItems) || !Array.isArray(projectData.timelineClips)) {
    throw new Error("工程文件缺少素材库或时间线数据。");
  }

  const nextLibraryItems = projectData.libraryItems.map(normalizeLibraryItem).filter(Boolean);
  const nextTimelineClips = projectData.timelineClips.map(normalizeTimelineClip).filter(Boolean);

  projectName = projectData.projectName || "Untitled";
  libraryItems.splice(0, libraryItems.length, ...nextLibraryItems);
  syncLibrarySongs();
  timelineClips.splice(0, timelineClips.length, ...nextTimelineClips);
  selectedClipId = timelineClips.some((clip) => clip.id === projectData.selectedClipId)
    ? projectData.selectedClipId
    : timelineClips[0]?.id || null;
  activeLibraryTab = "songs";
  editorErrorMessage = "";

  libraryTabButtons.forEach((tab) => {
    tab.classList.toggle("active", tab.textContent.trim() === "曲库");
  });
  clearTimelineDragState();
  renderLibrary();
  renderTimeline();
  renderEditor();
}

async function saveProject() {
  if (!window.dokiCueAPI?.saveProject) {
    alert("当前环境不支持保存工程。");
    return;
  }

  try {
    const result = await window.dokiCueAPI.saveProject(createProjectData());

    if (!result?.canceled) {
      console.log("工程已保存", result.filePath);
    }
  } catch (error) {
    console.error("保存工程失败", error);
    alert(`保存工程失败：${error.message}`);
  }
}

async function openProject() {
  if (!window.dokiCueAPI?.openProject) {
    alert("当前环境不支持打开工程。");
    return;
  }

  try {
    const result = await window.dokiCueAPI.openProject();

    if (result?.canceled) return;

    restoreProjectData(result.projectData);
    console.log("工程已打开", result.filePath);
  } catch (error) {
    console.error("打开工程失败", error);
    alert(`打开工程失败：${error.message}`);
  }
}

function getPlaylistText() {
  return timelineClips
    .filter((clip) => clip.type === "audio")
    .map((clip, index) => `${String(index + 1).padStart(2, "0")}. ${clip.title}`)
    .join("\n");
}

async function handleExportPlaylist() {
  const playlistText = getPlaylistText();

  if (!playlistText) {
    alert("当前时间线没有歌曲");
    return;
  }

  if (!window.dokiCueAPI?.exportPlaylist) {
    alert("当前环境不支持导出歌单。");
    return;
  }

  try {
    const result = await window.dokiCueAPI.exportPlaylist(playlistText);

    if (!result?.canceled) {
      console.log("歌单已导出", result.filePath);
    }
  } catch (error) {
    console.error("导出歌单失败", error);
    alert(`导出歌单失败：${error.message}`);
  }
}

function findToolbarButton(label) {
  return Array.from(document.querySelectorAll(".toolbar button")).find((button) => {
    return button.textContent.trim() === label;
  });
}

const addSongButton = findToolbarButton("+ 添加歌曲");
const saveProjectButton = findToolbarButton("保存工程");
const openProjectButton = findToolbarButton("打开工程");
const exportPlaylistButton = findToolbarButton("导出歌单");

libraryTabButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const label = button.textContent.trim();

    if (label === "片段库") {
      activeLibraryTab = "clips";
    } else if (label === "链接导入") {
      activeLibraryTab = "links";
    } else {
      activeLibraryTab = "songs";
    }

    libraryTabButtons.forEach((tab) => tab.classList.toggle("active", tab === button));
    renderLibrary();
  });
});

if (saveProjectButton) {
  saveProjectButton.addEventListener("click", saveProject);
}

if (openProjectButton) {
  openProjectButton.addEventListener("click", openProject);
}

if (exportPlaylistButton) {
  exportPlaylistButton.addEventListener("click", handleExportPlaylist);
}

bindTransportControls();

if (timelineViewportElement) {
  timelineViewportElement.addEventListener("dragover", (event) => {
    const isTimelineClip = hasTransferType(
      event.dataTransfer,
      "application/x-dokicue-timeline-clip-id"
    );
    const isLibraryAsset = hasTransferType(
      event.dataTransfer,
      "application/x-dokicue-asset-id"
    );

    if (!isTimelineClip && !isLibraryAsset) return;

    event.preventDefault();
    event.dataTransfer.dropEffect = isTimelineClip ? "move" : "copy";
    timelineViewportElement.classList.toggle("reorder-over", isTimelineClip);
    timelineViewportElement.classList.toggle("drag-over", isLibraryAsset);
  });

  timelineViewportElement.addEventListener("dragleave", (event) => {
    if (timelineViewportElement.contains(event.relatedTarget)) return;

    timelineViewportElement.classList.remove("drag-over", "reorder-over");
  });

  timelineViewportElement.addEventListener("drop", (event) => {
    event.preventDefault();
    timelineViewportElement.classList.remove("drag-over", "reorder-over");

    const isTimelineClip = hasTransferType(
      event.dataTransfer,
      "application/x-dokicue-timeline-clip-id"
    );
    const clipId = isTimelineClip
      ? event.dataTransfer.getData("application/x-dokicue-timeline-clip-id") || draggedClipId
      : "";

    if (clipId) {
      moveTimelineClipToEnd(clipId);
      return;
    }

    const assetId =
      event.dataTransfer.getData("application/x-dokicue-asset-id") ||
      event.dataTransfer.getData("text/plain");

    addLibraryItemToTimelineById(assetId);
  });
}

if (addSongButton) {
  addSongButton.addEventListener("click", async () => {
    if (!window.dokiCueAPI?.openAudioFiles) {
      console.warn("当前环境没有可用的 Electron 文件选择 API。");
      return;
    }

    try {
      const songs = await window.dokiCueAPI.openAudioFiles();
      await appendSongsToLibrary(songs);
    } catch (error) {
      console.error("导入音频文件失败", error);
    }
  });
}

bindGlobalShortcuts();

async function logFfprobeCheck() {
  if (!window.dokiCueAPI?.checkFfprobe) {
    console.log("ffprobe 检查 API 不可用");
    return;
  }

  try {
    const result = await window.dokiCueAPI.checkFfprobe();
    console.log("ffprobe 检查结果", result);
  } catch (error) {
    console.log("ffprobe 检查失败", {
      ok: false,
      error: error.message
    });
  }
}

renderLibrary();
renderTimeline();
renderEditor();
logFfprobeCheck();
