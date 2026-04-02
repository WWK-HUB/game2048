(() => {
  const shared = window.Game2048Shared;

  if (!shared) {
    return;
  }

  const {
    CUSTOM_TILE_VALUES,
    ALLOWED_IMAGE_TYPES,
    MAX_UPLOAD_SIZE_BYTES,
    loadCustomTileBackgrounds,
    saveCustomTileBackground,
    removeCustomTileBackground,
    clearAllCustomTileBackgrounds
  } = shared;

  const tileValueSelect = document.getElementById("tile-value-select");
  const tileImageInput = document.getElementById("tile-image-input");
  const cropStage = document.getElementById("crop-stage");
  const cropImage = document.getElementById("crop-image");
  const cropPlaceholder = document.getElementById("crop-placeholder");
  const zoomRange = document.getElementById("zoom-range");
  const zoomValue = document.getElementById("zoom-value");
  const previewCanvas = document.getElementById("preview-canvas");
  const previewPlaceholder = document.getElementById("preview-placeholder");
  const currentTarget = document.getElementById("current-target");
  const customizerStatusElement = document.getElementById("customizer-status");
  const applyImageButton = document.getElementById("apply-image-btn");
  const resetImageButton = document.getElementById("reset-image-btn");
  const clearAllButton = document.getElementById("clear-all-btn");

  if (
    !tileValueSelect ||
    !tileImageInput ||
    !cropStage ||
    !cropImage ||
    !cropPlaceholder ||
    !zoomRange ||
    !zoomValue ||
    !previewCanvas ||
    !previewPlaceholder ||
    !currentTarget ||
    !customizerStatusElement ||
    !applyImageButton ||
    !resetImageButton ||
    !clearAllButton
  ) {
    return;
  }

  const EXPORT_SIZE = 512;
  const editorState = {
    sourceImage: null,
    sourceDataUrl: "",
    scale: 1,
    minScale: 1,
    zoomPercent: 100,
    offsetX: 0,
    offsetY: 0,
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    dragOriginX: 0,
    dragOriginY: 0
  };

  let customTileBackgrounds = loadCustomTileBackgrounds();
  let previewRequestId = 0;

  function populateTileValueOptions() {
    tileValueSelect.innerHTML = "";

    CUSTOM_TILE_VALUES.forEach((value) => {
      const option = document.createElement("option");
      option.value = String(value);
      option.textContent = String(value);
      tileValueSelect.appendChild(option);
    });
  }

  function getSelectedTileValue() {
    return Number(tileValueSelect.value || CUSTOM_TILE_VALUES[0]);
  }

  function getCropSize() {
    return cropStage.clientWidth || 320;
  }

  function loadImageFromDataUrl(dataUrl) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("图片读取失败"));
      image.src = dataUrl;
    });
  }

  function updateCurrentTargetText() {
    currentTarget.textContent = `当前编辑：${getSelectedTileValue()} 号数字块`;
  }

  function updateZoomText() {
    zoomValue.textContent = `${Math.round(editorState.zoomPercent)}%`;
  }

  function setPreviewVisibility(hasImage) {
    previewCanvas.parentElement.classList.toggle("has-image", hasImage);
    previewPlaceholder.classList.toggle("hidden", hasImage);
  }

  function clearPreviewCanvas() {
    const context = previewCanvas.getContext("2d");

    if (!context) {
      return;
    }

    context.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
  }

  function clampOffsets() {
    if (!editorState.sourceImage) {
      editorState.offsetX = 0;
      editorState.offsetY = 0;
      return;
    }

    const stageSize = getCropSize();
    const displayWidth = editorState.sourceImage.width * editorState.scale;
    const displayHeight = editorState.sourceImage.height * editorState.scale;
    const maxOffsetX = Math.max(0, (displayWidth - stageSize) / 2);
    const maxOffsetY = Math.max(0, (displayHeight - stageSize) / 2);

    editorState.offsetX = Math.min(maxOffsetX, Math.max(-maxOffsetX, editorState.offsetX));
    editorState.offsetY = Math.min(maxOffsetY, Math.max(-maxOffsetY, editorState.offsetY));
  }

  function renderCropStage() {
    if (!editorState.sourceImage) {
      cropImage.classList.add("hidden");
      cropPlaceholder.classList.remove("hidden");
      cropStage.classList.remove("dragging");
      return;
    }

    const stageSize = getCropSize();
    const displayWidth = editorState.sourceImage.width * editorState.scale;
    const displayHeight = editorState.sourceImage.height * editorState.scale;
    const left = (stageSize - displayWidth) / 2 + editorState.offsetX;
    const top = (stageSize - displayHeight) / 2 + editorState.offsetY;

    cropPlaceholder.classList.add("hidden");
    cropImage.classList.remove("hidden");
    cropImage.src = editorState.sourceDataUrl;
    cropImage.style.width = `${displayWidth}px`;
    cropImage.style.height = `${displayHeight}px`;
    cropImage.style.left = `${left}px`;
    cropImage.style.top = `${top}px`;
  }

  function drawSavedPreview(dataUrl, requestId) {
    loadImageFromDataUrl(dataUrl)
      .then((image) => {
        if (requestId !== previewRequestId) {
          return;
        }

        const context = previewCanvas.getContext("2d");

        if (!context) {
          return;
        }

        context.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
        context.drawImage(image, 0, 0, previewCanvas.width, previewCanvas.height);
        setPreviewVisibility(true);
      })
      .catch(() => {
        clearPreviewCanvas();
        setPreviewVisibility(false);
      });
  }

  function drawCurrentCropToCanvas(canvas) {
    if (!editorState.sourceImage) {
      return false;
    }

    const context = canvas.getContext("2d");

    if (!context) {
      return false;
    }

    const stageSize = getCropSize();
    const ratio = canvas.width / stageSize;
    const drawWidth = editorState.sourceImage.width * editorState.scale * ratio;
    const drawHeight = editorState.sourceImage.height * editorState.scale * ratio;
    const offsetLeft = (
      (stageSize - editorState.sourceImage.width * editorState.scale) / 2 + editorState.offsetX
    ) * ratio;
    const offsetTop = (
      (stageSize - editorState.sourceImage.height * editorState.scale) / 2 + editorState.offsetY
    ) * ratio;

    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(
      editorState.sourceImage,
      offsetLeft,
      offsetTop,
      drawWidth,
      drawHeight
    );

    return true;
  }

  function renderPreviewCanvas() {
    previewRequestId += 1;

    if (drawCurrentCropToCanvas(previewCanvas)) {
      setPreviewVisibility(true);
      return;
    }

    const savedImage = customTileBackgrounds[getSelectedTileValue()];

    if (savedImage) {
      drawSavedPreview(savedImage, previewRequestId);
      return;
    }

    clearPreviewCanvas();
    setPreviewVisibility(false);
  }

  function updateStatusText(message) {
    if (message) {
      customizerStatusElement.textContent = message;
      return;
    }

    const selectedValue = getSelectedTileValue();
    const hasSavedImage = Boolean(customTileBackgrounds[selectedValue]);

    if (editorState.sourceImage) {
      customizerStatusElement.textContent = `${selectedValue} 号数字块正在编辑中，可继续拖拽或缩放后点击“应用替换”。`;
    } else if (hasSavedImage) {
      customizerStatusElement.textContent = `${selectedValue} 号数字块已经应用自定义背景，返回游戏即可查看效果。`;
    } else {
      customizerStatusElement.textContent = `${selectedValue} 号数字块当前使用默认背景。`;
    }
  }

  function updateActionState() {
    applyImageButton.disabled = !editorState.sourceImage;
  }

  function resetEditorState() {
    editorState.sourceImage = null;
    editorState.sourceDataUrl = "";
    editorState.scale = 1;
    editorState.minScale = 1;
    editorState.zoomPercent = 100;
    editorState.offsetX = 0;
    editorState.offsetY = 0;
    editorState.dragging = false;
    zoomRange.value = "100";
    zoomRange.disabled = true;
    updateZoomText();
    renderCropStage();
    renderPreviewCanvas();
    updateStatusText();
    updateActionState();
  }

  function fitImageToStage(image) {
    const stageSize = getCropSize();
    editorState.minScale = Math.max(stageSize / image.width, stageSize / image.height);
    editorState.scale = editorState.minScale;
    editorState.zoomPercent = 100;
    editorState.offsetX = 0;
    editorState.offsetY = 0;
    clampOffsets();
  }

  function loadImageIntoEditor(dataUrl) {
    loadImageFromDataUrl(dataUrl)
      .then((image) => {
        editorState.sourceImage = image;
        editorState.sourceDataUrl = dataUrl;
        fitImageToStage(image);
        zoomRange.value = "100";
        zoomRange.disabled = false;
        updateZoomText();
        renderCropStage();
        renderPreviewCanvas();
        updateStatusText();
        updateActionState();
      })
      .catch(() => {
        updateStatusText("图片读取失败，请重新选择。");
      });
  }

  function exportCurrentCrop() {
    const canvas = document.createElement("canvas");
    canvas.width = EXPORT_SIZE;
    canvas.height = EXPORT_SIZE;

    if (!drawCurrentCropToCanvas(canvas)) {
      return "";
    }

    return canvas.toDataURL("image/jpeg", 0.9);
  }

  function applyCurrentImage() {
    const dataUrl = exportCurrentCrop();

    if (!dataUrl) {
      updateStatusText("当前没有可保存的裁切图片。");
      return;
    }

    const selectedValue = getSelectedTileValue();
    const saved = saveCustomTileBackground(selectedValue, dataUrl);

    if (!saved) {
      updateStatusText("保存失败，可能是本地存储空间不足。");
      return;
    }

    customTileBackgrounds[selectedValue] = dataUrl;
    tileImageInput.value = "";
    updateStatusText(`${selectedValue} 号数字块背景已更新，返回游戏即可查看。`);
    renderPreviewCanvas();
  }

  function resetCurrentBackground() {
    const selectedValue = getSelectedTileValue();
    removeCustomTileBackground(selectedValue);
    delete customTileBackgrounds[selectedValue];
    tileImageInput.value = "";
    resetEditorState();
    updateStatusText(`${selectedValue} 号数字块已恢复默认背景。`);
  }

  function clearAllBackgrounds() {
    const allowClear = typeof window.confirm !== "function"
      ? true
      : window.confirm("确定要清空全部数字块的自定义背景吗？");

    if (!allowClear) {
      return;
    }

    clearAllCustomTileBackgrounds();
    customTileBackgrounds = {};
    tileImageInput.value = "";
    resetEditorState();
    updateStatusText("全部数字块背景都已恢复默认。");
  }

  function refreshSelectionView() {
    tileImageInput.value = "";
    updateCurrentTargetText();
    resetEditorState();
  }

  function validateSelectedFile(file) {
    if (!file) {
      return "请选择图片文件。";
    }

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      return "仅支持 PNG、JPEG、WebP、GIF 格式。";
    }

    if (file.size > MAX_UPLOAD_SIZE_BYTES) {
      return "图片大小不能超过 5MB。";
    }

    return "";
  }

  function handleFileSelection(file) {
    const validationMessage = validateSelectedFile(file);

    if (validationMessage) {
      tileImageInput.value = "";
      updateStatusText(validationMessage);
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      loadImageIntoEditor(String(reader.result));
    };

    reader.onerror = () => {
      updateStatusText("图片读取失败，请重新选择。");
    };

    reader.readAsDataURL(file);
  }

  function updateScaleFromSlider() {
    if (!editorState.sourceImage) {
      return;
    }

    editorState.zoomPercent = Number(zoomRange.value);
    editorState.scale = editorState.minScale * (editorState.zoomPercent / 100);
    clampOffsets();
    updateZoomText();
    renderCropStage();
    renderPreviewCanvas();
  }

  function startDrag(event) {
    if (!editorState.sourceImage) {
      return;
    }

    event.preventDefault();
    editorState.dragging = true;
    editorState.dragStartX = event.clientX;
    editorState.dragStartY = event.clientY;
    editorState.dragOriginX = editorState.offsetX;
    editorState.dragOriginY = editorState.offsetY;
    cropStage.classList.add("dragging");
  }

  function moveDrag(event) {
    if (!editorState.dragging || !editorState.sourceImage) {
      return;
    }

    editorState.offsetX = editorState.dragOriginX + (event.clientX - editorState.dragStartX);
    editorState.offsetY = editorState.dragOriginY + (event.clientY - editorState.dragStartY);
    clampOffsets();
    renderCropStage();
    renderPreviewCanvas();
  }

  function endDrag() {
    editorState.dragging = false;
    cropStage.classList.remove("dragging");
  }

  function handleResize() {
    if (!editorState.sourceImage) {
      return;
    }

    const zoomRatio = Math.max(1, editorState.zoomPercent / 100);
    fitImageToStage(editorState.sourceImage);
    editorState.zoomPercent = Math.min(320, Math.max(100, zoomRatio * 100));
    editorState.scale = editorState.minScale * zoomRatio;
    clampOffsets();
    zoomRange.value = String(Math.round(editorState.zoomPercent));
    updateZoomText();
    renderCropStage();
    renderPreviewCanvas();
  }

  tileValueSelect.addEventListener("change", refreshSelectionView);
  tileImageInput.addEventListener("change", (event) => {
    const file = event.target.files && event.target.files[0];
    handleFileSelection(file);
  });
  zoomRange.addEventListener("input", updateScaleFromSlider);
  applyImageButton.addEventListener("click", applyCurrentImage);
  resetImageButton.addEventListener("click", resetCurrentBackground);
  clearAllButton.addEventListener("click", clearAllBackgrounds);
  cropStage.addEventListener("pointerdown", startDrag);
  window.addEventListener("pointermove", moveDrag);
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);
  window.addEventListener("resize", handleResize);

  populateTileValueOptions();
  zoomRange.disabled = true;
  updateZoomText();
  refreshSelectionView();
})();
