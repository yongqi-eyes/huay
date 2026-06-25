// upload_user.js - 中草药图片上传页面交互逻辑

document.addEventListener('DOMContentLoaded', function() {
    // 获取页面元素
    const uploadArea = document.getElementById('uploadArea');
    const fileInput = document.getElementById('fileInput');
    const previewList = document.getElementById('previewList');
    const uploadBtn = document.getElementById('uploadBtn');
    const messageDiv = document.getElementById('message');

    // 检查预览列表容器是否存在（防止 HTML 遗漏）
    if (!previewList) {
        console.error('错误：找不到预览列表容器 (id="previewList")，请检查 HTML！');
        messageDiv.innerText = '页面初始化错误，请联系管理员。';
        return; // 终止后续执行
    }

    let selectedFiles = []; // 存储当前选择的文件列表

    // 点击上传区域触发文件选择
    uploadArea.addEventListener('click', () => fileInput.click());

    // 拖拽事件
    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.style.backgroundColor = '#e0d8c0';
    });

    uploadArea.addEventListener('dragleave', () => {
        uploadArea.style.backgroundColor = '#f3efe0';
    });

    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.style.backgroundColor = '#f3efe0';
        const files = e.dataTransfer.files;
        handleFiles(files);
    });

    // 文件选择事件
    fileInput.addEventListener('change', (e) => {
        handleFiles(e.target.files);
    });

    /**
     * 处理选择的文件列表
     * @param {FileList} files - 用户选择的文件
     */
    function handleFiles(files) {
        const newFiles = Array.from(files);
        // 简单过滤非图片类型（后台会再次验证）
        const validFiles = newFiles.filter(file => file.type.startsWith('image/'));
        if (validFiles.length !== newFiles.length) {
            messageDiv.innerText = '已过滤非图片文件';
            setTimeout(() => { messageDiv.innerText = ''; }, 3000);
        }
        selectedFiles = selectedFiles.concat(validFiles);
        updatePreview();
        uploadBtn.disabled = selectedFiles.length === 0;
    }

    /**
     * 更新图片预览区域
     */
    function updatePreview() {
        previewList.innerHTML = ''; // 清空预览区

        selectedFiles.forEach((file, index) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const item = document.createElement('div');
                item.className = 'preview-item';
                item.innerHTML = `
                    <img src="${e.target.result}" alt="预览">
                    <div class="filename">${file.name}</div>
                    <button class="remove-btn" data-index="${index}">✕</button>
                `;
                previewList.appendChild(item);

                // 绑定移除按钮事件
                item.querySelector('.remove-btn').addEventListener('click', (e) => {
                    e.stopPropagation();
                    const idx = e.target.getAttribute('data-index');
                    selectedFiles.splice(idx, 1);
                    updatePreview();
                    uploadBtn.disabled = selectedFiles.length === 0;
                });
            };
            reader.readAsDataURL(file);
        });
    }

    /**
     * 上传按钮点击事件
     */
    uploadBtn.addEventListener('click', async () => {
        if (selectedFiles.length === 0) return;

        const formData = new FormData();
        selectedFiles.forEach(file => {
            formData.append('files', file);
        });

        uploadBtn.disabled = true;
        messageDiv.innerText = '上传中...';

        try {
            const response = await fetch('/upload_user/upload', {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                let errorMsg = `请求失败 (${response.status})`;
                try {
                    const errorData = await response.json();
                    errorMsg = errorData.error || errorMsg;
                } catch (e) {
                    errorMsg = response.statusText || errorMsg;
                }

                if (response.status === 401) {
                    errorMsg = '未登录，请先登录后再上传。';
                }

                messageDiv.innerText = `上传失败：${errorMsg}`;
                uploadBtn.disabled = false;
                return;
            }

            const result = await response.json();
            if (result.success) {
                messageDiv.innerText = `上传成功！共 ${result.files.length} 张图片已保存。`;
                selectedFiles = [];
                updatePreview();
                uploadBtn.disabled = true;
            } else {
                messageDiv.innerText = '上传失败：' + (result.error || '未知错误');
                uploadBtn.disabled = false;
            }
        } catch (error) {
            console.error('上传出错：', error);
            messageDiv.innerText = '网络错误，请稍后重试。';
            uploadBtn.disabled = false;
        }
    });
});