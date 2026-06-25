document.addEventListener('DOMContentLoaded', function() {
    // 元素引用
    const modeBtns = document.querySelectorAll('.mode-btn');
    const modeContents = document.querySelectorAll('.mode-content');
    const loadingIndicator = document.getElementById('loadingIndicator');
    const resultCard = document.getElementById('resultCard');
    const fileInput = document.getElementById('fileInput');

    // 实时识别模式元素
    const startRealtimeBtn = document.getElementById('startRealtimeBtn');
    const stopRealtimeBtn = document.getElementById('stopRealtimeBtn');
    const switchRealtimeCameraBtn = document.getElementById('switchRealtimeCameraBtn');
    const realtimeCameraContainer = document.getElementById('realtimeCameraContainer');
    const realtimePreview = document.getElementById('realtimePreview');
    const realtimeUploadIcon = document.querySelector('#realtimeMode .upload-icon');
    const realtimeUploadText = document.querySelector('#realtimeMode .upload-text');

    // 图片识别模式元素
    const takePhotoBtn = document.getElementById('takePhotoBtn');
    const uploadImageBtn = document.getElementById('uploadImageBtn');
    const imageCameraContainer = document.getElementById('imageCameraContainer');
    const imagePreview = document.getElementById('imagePreview');
    const captureBtn = document.getElementById('captureBtn');
    const switchImageCameraBtn = document.getElementById('switchImageCameraBtn');
    const imagePreviewContainer = document.getElementById('imagePreviewContainer');
    const previewImage = document.getElementById('previewImage');
    const analyzeImageBtn = document.getElementById('analyzeImageBtn');
    const retakeBtn = document.getElementById('retakeBtn');
    const imageUploadIcon = document.querySelector('#imageMode .upload-icon');
    const imageUploadText = document.querySelector('#imageMode .upload-text');

    // 视频识别模式元素
    const uploadVideoBtn = document.getElementById('uploadVideoBtn');
    const videoPreviewContainer = document.getElementById('videoPreviewContainer');
    const previewVideo = document.getElementById('previewVideo');
    const analyzeVideoBtn = document.getElementById('analyzeVideoBtn');
    const cancelVideoBtn = document.getElementById('cancelVideoBtn');
    const videoUploadIcon = document.querySelector('#videoMode .upload-icon');
    const videoUploadText = document.querySelector('#videoMode .upload-text');

    let currentStream = null;
    let currentMode = 'realtime';
    let isRealtimeAnalyzing = false;
    let realtimeInterval = null;
    let currentVideoFile = null;
    let noHerbTimeout = null; // 未识别到草药的定时器
    let currentModeUploadIcon = null;
    let currentModeUploadText = null;

    // 初始化设置
    init();

    function init() {
        resetUploadElements();
        resetAllPreviews();
        updateModeContent();
    }

    // 模式切换
    modeBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            modeBtns.forEach(b => b.classList.remove('active'));
            this.classList.add('active');

            currentMode = this.dataset.mode;
            updateModeContent();
        });
    });

    // 更新模式内容
    function updateModeContent() {
        // 停止所有活动
        stopRealtimeAnalysis();
        stopCamera();
        resetAllPreviews();

        // 清除未识别定时器
        clearNoHerbTimeout();

        // 隐藏所有模式内容
        modeContents.forEach(content => content.classList.remove('active'));

        // 显示当前模式内容
        const currentModeContent = document.getElementById(`${currentMode}Mode`);
        if (currentModeContent) {
            currentModeContent.classList.add('active');
        }

        // 重置当前模式的图标和文本显示
        resetUploadElements();

        // 重置结果卡片
        resetResultCard();
    }

    // 重置上传图标和文本的显示状态
    function resetUploadElements() {
        // 显示所有模式的上传图标和文本
        realtimeUploadIcon.style.display = 'block';
        realtimeUploadText.style.display = 'block';
        imageUploadIcon.style.display = 'block';
        imageUploadText.style.display = 'block';
        videoUploadIcon.style.display = 'block';
        videoUploadText.style.display = 'block';

        // 根据当前模式设置引用
        if (currentMode === 'realtime') {
            currentModeUploadIcon = realtimeUploadIcon;
            currentModeUploadText = realtimeUploadText;
        } else if (currentMode === 'image') {
            currentModeUploadIcon = imageUploadIcon;
            currentModeUploadText = imageUploadText;
        } else if (currentMode === 'video') {
            currentModeUploadIcon = videoUploadIcon;
            currentModeUploadText = videoUploadText;
        }
    }

    // 隐藏当前模式的上传图标和文本
    function hideCurrentModeUploadElements() {
        if (currentModeUploadIcon) {
            currentModeUploadIcon.style.display = 'none';
        }
        if (currentModeUploadText) {
            currentModeUploadText.style.display = 'none';
        }
    }

    // 重置所有预览
    function resetAllPreviews() {
        // 重置实时识别模式
        realtimeCameraContainer.style.display = 'none';
        startRealtimeBtn.style.display = 'block';
        startRealtimeBtn.style.marginTop = '20px';

        // 重置图片识别模式
        imageCameraContainer.style.display = 'none';
        imagePreviewContainer.style.display = 'none';
        takePhotoBtn.style.display = 'block';
        uploadImageBtn.style.display = 'block';

        // 重置视频识别模式
        videoPreviewContainer.style.display = 'none';
        uploadVideoBtn.style.display = 'block';
        currentVideoFile = null;

        // 隐藏所有控制按钮
        stopRealtimeBtn.style.display = 'none';
        switchRealtimeCameraBtn.style.display = 'none';
        captureBtn.style.display = 'none';
        switchImageCameraBtn.style.display = 'none';

        // 显示所有模式的图标和文字
        resetUploadElements();
    }

    // 重置结果卡片
    function resetResultCard() {
        resultCard.innerHTML = `
            <div class="result-placeholder">
                <i class="fas fa-search"></i>
                <h3>识别结果将显示在这里</h3>
                <p>请上传或拍摄中草药图片进行识别</p>
            </div>
        `;
        resultCard.classList.remove('show');
    }

    // 清除未识别定时器
    function clearNoHerbTimeout() {
        if (noHerbTimeout) {
            clearTimeout(noHerbTimeout);
            noHerbTimeout = null;
        }
    }

    // ========== 实时识别模式 ==========
    startRealtimeBtn.addEventListener('click', startRealtimeAnalysis);
    stopRealtimeBtn.addEventListener('click', stopRealtimeAnalysis);
    switchRealtimeCameraBtn.addEventListener('click', switchRealtimeCamera);

    function startRealtimeAnalysis() {
        if (isRealtimeAnalyzing) return;

        // 隐藏上传图标和文本
        hideCurrentModeUploadElements();

        startCamera('environment').then(stream => {
            realtimePreview.srcObject = stream;
            realtimeCameraContainer.style.display = 'block';
            startRealtimeBtn.style.display = 'none';
            isRealtimeAnalyzing = true;

            // 显示控制按钮
            stopRealtimeBtn.style.display = 'block';
            switchRealtimeCameraBtn.style.display = 'block';

            // 开始实时分析
            realtimeInterval = setInterval(captureAndAnalyzeRealtime, 2000);

            // 设置未识别超时
            clearNoHerbTimeout();
            noHerbTimeout = setTimeout(() => {
                if (isRealtimeAnalyzing) {
                    showNoHerbDetected('realtime');
                }
            }, 10000);
        }).catch(error => {
            console.error('摄像头启动失败:', error);
            alert('无法访问摄像头，请检查权限设置。');
            // 失败时重新显示按钮
            startRealtimeBtn.style.display = 'block';
            resetUploadElements();
        });
    }

    function stopRealtimeAnalysis() {
        isRealtimeAnalyzing = false;
        if (realtimeInterval) {
            clearInterval(realtimeInterval);
            realtimeInterval = null;
        }
        stopCamera();
        realtimeCameraContainer.style.display = 'none';
        startRealtimeBtn.style.display = 'block';

        // 隐藏控制按钮
        stopRealtimeBtn.style.display = 'none';
        switchRealtimeCameraBtn.style.display = 'none';

        // 清除未识别定时器
        clearNoHerbTimeout();

        // 重置上传图标和文本显示
        resetUploadElements();
    }

    function switchRealtimeCamera() {
        stopRealtimeAnalysis();
        setTimeout(() => {
            startRealtimeAnalysis(); // 重新开始会切换摄像头
        }, 100);
    }

    function captureAndAnalyzeRealtime() {
        if (!isRealtimeAnalyzing || !realtimePreview.srcObject) return;

        const canvas = document.createElement('canvas');
        canvas.width = realtimePreview.videoWidth;
        canvas.height = realtimePreview.videoHeight;
        const context = canvas.getContext('2d');
        context.drawImage(realtimePreview, 0, 0, canvas.width, canvas.height);

        canvas.toBlob(function(blob) {
            sendImageToServer(blob, 'realtime');
        }, 'image/jpeg', 0.8);
    }

    // ========== 图片识别模式 ==========
    takePhotoBtn.addEventListener('click', startImageCamera);
    uploadImageBtn.addEventListener('click', () => {
        fileInput.accept = "image/*";
        fileInput.click();
    });
    captureBtn.addEventListener('click', captureImage);
    switchImageCameraBtn.addEventListener('click', switchImageCamera);
    analyzeImageBtn.addEventListener('click', analyzeImage);
    retakeBtn.addEventListener('click', retakeImage);

    function startImageCamera() {
        // 隐藏上传图标和文本
        hideCurrentModeUploadElements();

        startCamera('environment').then(stream => {
            imagePreview.srcObject = stream;
            imageCameraContainer.style.display = 'block';
            takePhotoBtn.style.display = 'none';
            uploadImageBtn.style.display = 'none';

            // 显示控制按钮
            captureBtn.style.display = 'block';
            switchImageCameraBtn.style.display = 'block';
        }).catch(error => {
            console.error('摄像头启动失败:', error);
            alert('无法访问摄像头，请检查权限设置。');
            // 失败时重新显示按钮
            takePhotoBtn.style.display = 'block';
            uploadImageBtn.style.display = 'block';
            resetUploadElements();
        });
    }

    function captureImage() {
        if (!imagePreview.srcObject) return;

        const canvas = document.createElement('canvas');
        canvas.width = imagePreview.videoWidth;
        canvas.height = imagePreview.videoHeight;
        const context = canvas.getContext('2d');
        context.drawImage(imagePreview, 0, 0, canvas.width, canvas.height);

        previewImage.src = canvas.toDataURL('image/jpeg');
        imagePreviewContainer.style.display = 'block';
        imageCameraContainer.style.display = 'none';

        // 关闭摄像头
        stopCamera();

        // 隐藏摄像头控制按钮
        captureBtn.style.display = 'none';
        switchImageCameraBtn.style.display = 'none';

        // 更新图片预览容器的按钮，添加"上传图片"按钮
        updateImagePreviewControls();
    }

    function updateImagePreviewControls() {
        const cameraControls = imagePreviewContainer.querySelector('.camera-controls');
        if (cameraControls) {
            // 检查是否已经有"上传图片"按钮
            let uploadAnotherBtn = cameraControls.querySelector('#uploadAnotherBtn');

            if (!uploadAnotherBtn) {
                // 创建"上传图片"按钮
                uploadAnotherBtn = document.createElement('button');
                uploadAnotherBtn.id = 'uploadAnotherBtn';
                uploadAnotherBtn.className = 'btn btn-outline';
                uploadAnotherBtn.innerHTML = '<i class="fas fa-upload"></i> 上传图片';

                // 插入到按钮组中，放在"重新拍摄"按钮之前
                const retakeBtn = cameraControls.querySelector('#retakeBtn');
                if (retakeBtn) {
                    retakeBtn.parentNode.insertBefore(uploadAnotherBtn, retakeBtn);
                } else {
                    cameraControls.appendChild(uploadAnotherBtn);
                }

                // 为"上传图片"按钮添加事件监听
                uploadAnotherBtn.addEventListener('click', () => {
                    fileInput.accept = "image/*";
                    fileInput.click();
                });
            }
        }
    }

    function switchImageCamera() {
        stopCamera();
        setTimeout(() => {
            startImageCamera();
        }, 100);
    }

    function analyzeImage() {
        if (!previewImage.src) return;

        // 隐藏上传图标和文本
        hideCurrentModeUploadElements();

        loadingIndicator.style.display = 'block';

        // 设置未识别超时
        clearNoHerbTimeout();
        noHerbTimeout = setTimeout(() => {
            loadingIndicator.style.display = 'none';
            showNoHerbDetected('image');
        }, 10000);

        const canvas = document.createElement('canvas');
        canvas.width = previewImage.naturalWidth;
        canvas.height = previewImage.naturalHeight;
        const context = canvas.getContext('2d');
        context.drawImage(previewImage, 0, 0);

        canvas.toBlob(function(blob) {
            sendImageToServer(blob, 'image');
        }, 'image/jpeg');
    }

    function retakeImage() {
        imagePreviewContainer.style.display = 'none';
        startImageCamera();
    }

    // ========== 视频识别模式 ==========
    uploadVideoBtn.addEventListener('click', () => {
        fileInput.accept = "video/*";
        fileInput.click();
    });
    analyzeVideoBtn.addEventListener('click', analyzeVideo);
    cancelVideoBtn.addEventListener('click', cancelVideo);

    function analyzeVideo() {
        if (!currentVideoFile) {
            alert('请先选择视频文件！');
            return;
        }

        // 隐藏上传图标和文本
        hideCurrentModeUploadElements();

        loadingIndicator.style.display = 'block';

        // 设置未识别超时
        clearNoHerbTimeout();
        noHerbTimeout = setTimeout(() => {
            loadingIndicator.style.display = 'none';
            showNoHerbDetected('video');
        }, 10000);

        sendVideoToServer(currentVideoFile);
    }

    function cancelVideo() {
        videoPreviewContainer.style.display = 'none';
        uploadVideoBtn.style.display = 'block';
        currentVideoFile = null;
        previewVideo.src = '';
        resetUploadElements();
    }

    // ========== 通用摄像头控制 ==========
    function startCamera(facingMode = 'environment') {
        stopCamera();

        const constraints = {
            video: {
                facingMode: facingMode,
                width: { ideal: 1280 },
                height: { ideal: 720 }
            }
        };

        return navigator.mediaDevices.getUserMedia(constraints)
            .then(stream => {
                currentStream = stream;
                return stream;
            });
    }

    function stopCamera() {
        if (currentStream) {
            currentStream.getTracks().forEach(track => track.stop());
            currentStream = null;
        }
    }

    // ========== 文件处理 ==========
    fileInput.addEventListener('change', function(e) {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];

            if (currentMode === 'image') {
                handleImageUpload(file);
            } else if (currentMode === 'video') {
                handleVideoUpload(file);
            }
        }
        // 重置文件输入，以便可以再次选择同一文件
        fileInput.value = '';
    });

    function handleImageUpload(file) {
        if (!file.type.match('image.*')) {
            alert('请上传图片文件！');
            return;
        }

        // 隐藏上传图标和文本
        hideCurrentModeUploadElements();

        const reader = new FileReader();
        reader.onload = function(e) {
            previewImage.src = e.target.result;
            imagePreviewContainer.style.display = 'block';

            // 隐藏拍照模式按钮，显示预览图片
            takePhotoBtn.style.display = 'none';
            uploadImageBtn.style.display = 'none';

            // 确保摄像头已关闭
            stopCamera();
            imageCameraContainer.style.display = 'none';

            // 更新图片预览容器的按钮
            updateImagePreviewControls();
        };
        reader.readAsDataURL(file);
    }

    function handleVideoUpload(file) {
        if (!file.type.match('video.*')) {
            alert('请上传视频文件！');
            return;
        }

        // 隐藏上传图标和文本
        hideCurrentModeUploadElements();

        currentVideoFile = file;
        const videoURL = URL.createObjectURL(file);
        previewVideo.src = videoURL;
        videoPreviewContainer.style.display = 'block';
        uploadVideoBtn.style.display = 'none';
    }

    // ========== API 调用 ==========
    function sendImageToServer(imageBlob, mode) {
        const formData = new FormData();
        formData.append('image', imageBlob);
        formData.append('mode', mode);

        fetch('/identify/analyze', {
            method: 'POST',
            body: formData
        })
        .then(response => {
            if (!response.ok) {
                throw new Error('网络响应不正常');
            }
            return response.json();
        })
        .then(data => {
            loadingIndicator.style.display = 'none';
            clearNoHerbTimeout(); // 清除未识别定时器

            if (data.success) {
                if (mode === 'realtime') {
                    showRealtimeRecognitionResult(data.herb, data.detected_image || data.uploaded_image);
                } else {
                    showImageRecognitionResult(data.herb, data.detected_image || data.uploaded_image);
                }
            } else {
                // 识别失败，但不弹窗，显示未识别结果
                showNoHerbDetected(mode);
            }
        })
        .catch(error => {
            console.error('识别请求失败:', error);
            loadingIndicator.style.display = 'none';
            clearNoHerbTimeout();
            // 网络错误也不弹窗，显示未识别结果
            showNoHerbDetected(mode);
        });
    }

    function sendVideoToServer(videoFile) {
        const formData = new FormData();
        formData.append('image', videoFile);
        formData.append('mode', 'video');

        fetch('/identify/analyze', {
            method: 'POST',
            body: formData
        })
        .then(response => {
            if (!response.ok) {
                throw new Error('网络响应不正常');
            }
            return response.json();
        })
        .then(data => {
            loadingIndicator.style.display = 'none';
            clearNoHerbTimeout(); // 清除未识别定时器

            if (data.success) {
                showVideoRecognitionResult(data.herb, data.uploaded_image);
            } else {
                // 识别失败，但不弹窗，显示未识别结果
                showNoHerbDetected('video');
            }
        })
        .catch(error => {
            console.error('识别请求失败:', error);
            loadingIndicator.style.display = 'none';
            clearNoHerbTimeout();
            // 网络错误也不弹窗，显示未识别结果
            showNoHerbDetected('video');
        });
    }

    // ========== 结果显示 ==========
    // 显示未识别到草药的结果
    function showNoHerbDetected(mode) {
        let message = '未识别到中草药';
        if (mode === 'realtime') {
            message = '实时识别中：暂未发现中草药';
        } else if (mode === 'video') {
            message = '视频中未识别到中草药';
        }

        resultCard.innerHTML = `
            <div class="result-placeholder">
                <i class="fas fa-search"></i>
                <h3>${message}</h3>
                <p>请调整拍摄角度或尝试其他中草药</p>
                ${mode === 'realtime' ? '<div class="realtime-tip">持续识别中...</div>' : ''}
            </div>
        `;
        resultCard.classList.add('show');
    }

    function showRealtimeRecognitionResult(herb, detectedImage) {
        if (!herb) {
            showNoHerbDetected('realtime');
            return;
        }

        detectedImage = "../" + detectedImage;

        resultCard.innerHTML = `
            <div class="herb-card">
                <img src="${detectedImage}" alt="${herb.name}" style="width: 70px; height: 70px; object-fit: cover; border-radius: 35px;">
                <div class="herb-info">
                    <h3>${herb.name}</h3>
                    <div class="realtime-status">
                        <div class="status-indicator"></div>
                        实时识别中...
                    </div>
                    <div class="confidence">置信度: ${herb.confidence || '85'}%</div>
                </div>
            </div>
            <div class="herb-details">
                <div class="detail-item">
                    <span class="detail-label">分类:</span>
                    <span class="detail-value">${herb.category || '未分类'}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">功效:</span>
                    <span class="detail-value">${herb.efficacy || '暂无功效信息'}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">详细描述:</span>
                    <span class="detail-value">${herb.description || '暂无描述信息'}</span>
                </div>
            </div>
        `;

        resultCard.classList.add('show');
    }

    function showImageRecognitionResult(herb, detectedImage) {
        if (!herb) {
            showNoHerbDetected('image');
            return;
        }

        detectedImage = "../" + detectedImage;

        resultCard.innerHTML = `
            <div class="herb-card">
                <img src="${detectedImage}" alt="${herb.name}" class="herb-image">
                <div class="herb-info">
                    <h3>${herb.name}</h3>
                    <div class="confidence">置信度: ${herb.confidence || '85'}%</div>
                </div>
            </div>
            <div class="herb-details">
                <div class="detail-item">
                    <span class="detail-label">分类:</span>
                    <span class="detail-value">${herb.category || '未分类'}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">功效:</span>
                    <span class="detail-value">${herb.efficacy || '暂无功效信息'}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">详细描述:</span>
                    <span class="detail-value">${herb.description || '暂无描述信息'}</span>
                </div>
            </div>
        `;

        resultCard.classList.add('show');
    }

    function showVideoRecognitionResult(herbs, uploadedVideo) {
        if (!herbs || herbs.length === 0) {
            showNoHerbDetected('video');
            return;
        }

        let resultsHTML = `
            <div class="video-results-header">
                <h3>视频识别结果</h3>
                <p>在视频中检测到以下中草药：</p>
            </div>
        `;

        herbs.forEach(herb => {
            resultsHTML += `
                <div class="herb-result-item">
                    <div class="herb-basic-info">
                        <h4>${herb.name}</h4>
                        <div class="confidence">最高置信度: ${herb.confidence || '0'}%</div>
                    </div>
                    <div class="herb-details">
                        <div class="detail-item">
                            <span class="detail-label">分类:</span>
                            <span class="detail-value">${herb.category || '未分类'}</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">功效:</span>
                            <span class="detail-value">${herb.efficacy || '暂无功效信息'}</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">检测次数:</span>
                            <span class="detail-value">${herb.detection_count || '0'} 次</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">首次出现:</span>
                            <span class="detail-value">第 ${herb.first_appearance || '0'} 帧</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">详细描述:</span>
                            <span class="detail-value">${herb.description || '暂无描述信息'}</span>
                        </div>
                    </div>
                </div>
            `;
        });

        resultCard.innerHTML = resultsHTML;
        resultCard.classList.add('show');
    }

    // 页面卸载时清理资源
    window.addEventListener('beforeunload', () => {
        stopRealtimeAnalysis();
        stopCamera();
        clearNoHerbTimeout();

        if (currentVideoFile) {
            URL.revokeObjectURL(previewVideo.src);
        }
    });
});