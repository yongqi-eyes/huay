// admin-uploads.js - 管理员上传图片审核JavaScript

document.addEventListener('DOMContentLoaded', function() {
    // 全局变量
    let currentPage = 1;
    let pageSize = 10;
    let totalPages = 1;
    let selectedItems = new Set();
    let allItems = [];

    // DOM元素
    const searchInput = document.getElementById('searchInput');
    const filterStatus = document.getElementById('filterStatus');
    const filterType = document.getElementById('filterType');
    const filterDate = document.getElementById('filterDate');
    const auditTbody = document.getElementById('auditTbody');
    const pagination = document.getElementById('pagination');
    const emptyTip = document.getElementById('emptyTip');
    const selectAll = document.getElementById('selectAll');
    const batchApprove = document.getElementById('batchApprove');
    const batchReject = document.getElementById('batchReject');
    const batchDelete = document.getElementById('batchDelete');

    // 统计元素
    const pendingCount = document.getElementById('pendingCount');
    const todayCount = document.getElementById('todayCount');
    const totalCount = document.getElementById('totalCount');
    const approvalRate = document.getElementById('approvalRate');

    // 模态框
    const auditModal = document.getElementById('auditModal');
    const batchModal = document.getElementById('batchModal');

    // 初始化
    initEventListeners();
    loadAuditData();
    updateStats();

    // 初始化事件监听
    function initEventListeners() {
        // 搜索和筛选
        searchInput.addEventListener('input', debounce(handleSearch, 300));
        filterStatus.addEventListener('change', handleFilter);
        filterType.addEventListener('change', handleFilter);
        filterDate.addEventListener('change', handleFilter);

        // 全选
        selectAll.addEventListener('change', handleSelectAll);

        // 批量操作按钮
        batchApprove.addEventListener('click', () => showBatchModal('approved'));
        batchReject.addEventListener('click', () => showBatchModal('rejected'));
        batchDelete.addEventListener('click', () => showBatchModal('deleted'));

        // 关闭按钮（使用事件委托）
        document.addEventListener('click', function(e) {
            if (e.target.matches('.close')) {
                const modal = e.target.closest('.audit-modal, .batch-modal');
                if (modal) {
                    modal.style.display = 'none';
                }
            }
            if (e.target.matches('.btn-cancel')) {
                e.preventDefault();
                const modal = e.target.closest('.audit-modal, .batch-modal');
                if (modal) {
                    modal.style.display = 'none';
                }
            }
        });

        // 点击模态框外部关闭
        window.addEventListener('click', function(e) {
            if (e.target === auditModal) auditModal.style.display = 'none';
            if (e.target === batchModal) batchModal.style.display = 'none';
        });

        // 审核状态变化
        const auditStatus = document.getElementById('auditStatus');
        if (auditStatus) {
            auditStatus.addEventListener('change', function() {
                const modifySuggestions = document.getElementById('modifySuggestions');
                if (modifySuggestions) {
                    modifySuggestions.style.display = this.value === 'need_modify' ? 'block' : 'none';
                }
            });
        }

        // 表单提交
        const auditForm = document.getElementById('auditForm');
        const batchForm = document.getElementById('batchForm');
        if (auditForm) auditForm.addEventListener('submit', handleAuditSubmit);
        if (batchForm) batchForm.addEventListener('submit', handleBatchSubmit);
    }

    // 辅助函数：获取完整图片URL
    function getFullImageUrl(url) {
        if (!url) return '';
        // 如果已经是完整URL（以http开头），直接返回
        if (url.startsWith('http')) return url;
        // 如果以/static/开头，直接返回
        if (url.startsWith('/static/')) return url;
        // 如果以static/开头，添加/
        if (url.startsWith('static/')) return '/' + url;
        // 其他情况，添加/static/
        return '/static/' + url;
    }

    // 加载审核数据
    async function loadAuditData() {
        showLoading();

        const params = new URLSearchParams({
            page: currentPage,
            page_size: pageSize,
            search: searchInput.value,
            status: filterStatus.value,
            type: filterType.value,
            date: filterDate.value
        });

        try {
            const response = await fetch(`/admin/uploads/list?${params}`);
            const data = await response.json();

            if (data.code === 0) {
                allItems = data.data.items || [];
                // 处理图片路径，转换为完整URL
                allItems.forEach(item => {
                    if (item.image_url) {
                        item.image_url = getFullImageUrl(item.image_url);
                    }
                    if (item.detection_image) {
                        item.detection_image = getFullImageUrl(item.detection_image);
                    }
                });
                renderTable(allItems);
                renderPagination(data.data.total, data.data.page, data.data.pages);
                emptyTip.style.display = allItems.length ? 'none' : 'block';
            } else {
                showError(data.message || '加载数据失败');
            }
        } catch (error) {
            console.error('加载数据错误:', error);
            showError('加载数据失败，请检查网络连接');
        } finally {
            hideLoading();
        }
    }

    // 更新统计数据
    async function updateStats() {
        try {
            const response = await fetch('/admin/uploads/stats');
            const data = await response.json();

            if (data.code === 0) {
                pendingCount.textContent = data.data.pending_count || 0;
                todayCount.textContent = data.data.today_count || 0;
                totalCount.textContent = data.data.total_count || 0;
                approvalRate.textContent = (data.data.approval_rate || 0) + '%';
            }
        } catch (error) {
            console.error('更新统计错误:', error);
        }
    }

    // 渲染表格 - 修改：图片列更小，操作按钮更小
function renderTable(items) {
    auditTbody.innerHTML = '';
    selectedItems.clear();
    updateBatchButtons();
    selectAll.checked = false;

    items.forEach(item => {
        const row = document.createElement('tr');
        row.dataset.id = item.id;

        const statusClass = item.status === 'pending' ? 'status-pending' :
                           item.status === 'approved' ? 'status-approved' : 'status-rejected';
        const statusText = item.status === 'pending' ? '未审核' :
                          item.status === 'approved' ? '已通过' : '已拒绝';

        // 修改：图片预览更小，操作按钮更小更紧凑
        row.innerHTML = `
            <td><input type="checkbox" class="item-checkbox" data-id="${item.id}" ${item.status !== 'pending' ? 'disabled' : ''}></td>
            <td>${item.id}</td>
            <td>
                <div class="user-info">
                    <strong>${item.username || '未知用户'}</strong>
                    <span class="user-id">ID: ${item.user_id}</span>
                </div>
            </td>
            <td>${formatTime(item.submit_time)}</td>
            <td>${item.remark || '-'}</td>
            <td><span class="status-badge ${statusClass}">${statusText}</span></td>
            <td><span class="type-badge type-${item.type}">${getModeText(item.type)}</span></td>
            <td class="image-cell">
    ${item.image_url ? `
        <div class="image-preview-wrapper">
            <img src="${item.image_url}" style="width: 60px; height: 60px; object-fit: cover; border-radius: 4px; cursor: pointer; border: 1px solid #ddd;" onclick="showImagePreview('${item.image_url}')"  onerror="this.style.display='none'">
            ${item.detection_image ? `<img src="${item.detection_image}" style="width: 60px; height: 60px; object-fit: cover; border-radius: 4px; cursor: pointer; border: 1px solid #28a745; margin-left: 5px;" onclick="showImagePreview('${item.detection_image}')"onerror="this.style.display='none'">` : ''}
        </div>
    ` : '-'}
</td>
            <td class="action-cell">
                <div class="action-buttons-small">
                    <button class="btn-action-small btn-view" onclick="showAuditDetail(${item.id})" title="查看">
                        <i class="fas fa-eye"></i>
                    </button>
                    ${item.status === 'pending' ? `
                        <button class="btn-action-small btn-approve" onclick="quickApprove(${item.id})" title="通过">
                            <i class="fas fa-check"></i>
                        </button>
                        <button class="btn-action-small btn-reject" onclick="quickReject(${item.id})" title="拒绝">
                            <i class="fas fa-times"></i>
                        </button>
                    ` : ''}
                </div>
            </td>
        `;

        // 绑定复选框事件
        const checkbox = row.querySelector('.item-checkbox');
        if (checkbox && !checkbox.disabled) {
            checkbox.addEventListener('change', handleItemSelect);
        }

        auditTbody.appendChild(row);
    });
}
    // 渲染分页
    function renderPagination(total, current, pages) {
        pagination.innerHTML = '';
        totalPages = pages;
        if (pages <= 1) return;

        // 上一页
        const prevBtn = createPageBtn('上一页', current > 1, () => {
            currentPage = current - 1;
            loadAuditData();
        });
        pagination.appendChild(prevBtn);

        // 页码
        let startPage = Math.max(1, current - 2);
        let endPage = Math.min(pages, startPage + 4);
        if (endPage - startPage < 4) startPage = Math.max(1, endPage - 4);

        if (startPage > 1) {
            pagination.appendChild(createPageBtn('1', true, () => { currentPage = 1; loadAuditData(); }));
            if (startPage > 2) pagination.appendChild(createEllipsis());
        }

        for (let i = startPage; i <= endPage; i++) {
            const btn = createPageBtn(i.toString(), true, () => { currentPage = i; loadAuditData(); });
            if (i === current) btn.classList.add('active');
            pagination.appendChild(btn);
        }

        if (endPage < pages) {
            if (endPage < pages - 1) pagination.appendChild(createEllipsis());
            pagination.appendChild(createPageBtn(pages.toString(), true, () => { currentPage = pages; loadAuditData(); }));
        }

        // 下一页
        const nextBtn = createPageBtn('下一页', current < pages, () => {
            currentPage = current + 1;
            loadAuditData();
        });
        pagination.appendChild(nextBtn);
    }

    function createPageBtn(text, enabled, onClick) {
        const btn = document.createElement('button');
        btn.className = 'page-btn';
        btn.textContent = text;
        btn.disabled = !enabled;
        if (enabled) btn.addEventListener('click', onClick);
        return btn;
    }

    function createEllipsis() {
        const span = document.createElement('span');
        span.textContent = '...';
        span.style.margin = '0 5px';
        return span;
    }

    // 全选处理
    function handleSelectAll(e) {
        const checkboxes = document.querySelectorAll('.item-checkbox:not(:disabled)');
        checkboxes.forEach(cb => {
            cb.checked = e.target.checked;
            const id = parseInt(cb.dataset.id);
            if (e.target.checked) selectedItems.add(id);
            else selectedItems.delete(id);
        });
        updateBatchButtons();
    }

    // 单选处理
    function handleItemSelect(e) {
        const id = parseInt(e.target.dataset.id);
        if (e.target.checked) selectedItems.add(id);
        else selectedItems.delete(id);

        // 更新全选状态
        const allEnabled = document.querySelectorAll('.item-checkbox:not(:disabled)');
        const allChecked = Array.from(allEnabled).every(cb => cb.checked);
        selectAll.checked = allChecked;

        updateBatchButtons();
    }

    function updateBatchButtons() {
        const hasSelection = selectedItems.size > 0;
        batchApprove.disabled = !hasSelection;
        batchReject.disabled = !hasSelection;
        batchDelete.disabled = !hasSelection;
    }

    // 显示审核详情
    window.showAuditDetail = async function(id) {
        showLoading();
        try {
            const response = await fetch(`/admin/uploads/${id}`);
            const data = await response.json();

            if (data.code === 0) {
                // 处理图片路径
                const item = data.data;
                if (item.image_url) {
                    item.image_url = getFullImageUrl(item.image_url);
                }
                if (item.detection_image) {
                    item.detection_image = getFullImageUrl(item.detection_image);
                }
                renderAuditDetail(item);
                auditModal.style.display = 'flex';
                auditModal.classList.add('show');
            } else {
                showError(data.message || '加载详情失败');
            }
        } catch (error) {
            console.error('加载详情错误:', error);
            showError('加载详情失败');
        } finally {
            hideLoading();
        }
    };

    // 渲染审核详情
    function renderAuditDetail(item) {
        document.getElementById('detailId').textContent = item.id;
        document.getElementById('detailType').textContent = getModeText(item.type);
        document.getElementById('detailStatus').textContent = getStatusText(item.status);
        document.getElementById('detailTime').textContent = formatTime(item.submit_time);

        document.getElementById('detailUsername').textContent = item.username || '未知用户';
        document.getElementById('detailUserId').textContent = item.user_id;
        document.getElementById('detailUserRole').textContent = item.user_role || '普通用户';
        document.getElementById('detailRegTime').textContent = formatTime(item.user_reg_time) || '-';

        // 审核内容
        const contentArea = document.getElementById('contentArea');
        let contentHtml = '';

        if (item.remark) {
            contentHtml += `<p><strong>备注：</strong>${item.remark}</p>`;
        }
        contentHtml += `<p><strong>上传模式：</strong>${getModeText(item.type)}</p>`;
        contentHtml += `<p><strong>审核人：</strong>${item.auditor || '待审核'}</p>`;
        contentHtml += `<p><strong>审核时间：</strong>${formatTime(item.audit_time) || '未审核'}</p>`;

        contentArea.innerHTML = contentHtml || '<p>无详细内容</p>';

        // 图片预览
        const mediaPreview = document.getElementById('mediaPreview');
        const previewArea = document.getElementById('previewArea');

        previewArea.innerHTML = '';

        // 原始图片
        if (item.image_url) {
            const originalSection = document.createElement('div');
            originalSection.className = 'preview-image-section';
            originalSection.innerHTML = '<h5>原始图片</h5>';
            const img = document.createElement('img');
            img.src = item.image_url;
            img.alt = '原始图片';
            img.onerror = function() { this.style.display = 'none'; };
            img.onclick = () => showImagePreview(item.image_url);
            originalSection.appendChild(img);
            previewArea.appendChild(originalSection);
        }

        // 检测后图片
        if (item.detection_image) {
            const detectionSection = document.createElement('div');
            detectionSection.className = 'preview-image-section';
            detectionSection.innerHTML = '<h5>检测后图片</h5>';
            const detImg = document.createElement('img');
            detImg.src = item.detection_image;
            detImg.alt = '检测图片';
            detImg.onerror = function() { this.style.display = 'none'; };
            detImg.onclick = () => showImagePreview(item.detection_image);
            detectionSection.appendChild(detImg);
            previewArea.appendChild(detectionSection);
        }

        mediaPreview.style.display = (item.image_url || item.detection_image) ? 'block' : 'none';

        // 训练集选项（仅待审核图片显示）
        const trainingOption = document.getElementById('trainingOption');
        if (trainingOption) {
            trainingOption.style.display = (item.status === 'pending') ? 'block' : 'none';
        }

        // 设置表单
        document.getElementById('auditItemId').value = item.id;
        document.getElementById('auditStatus').value = '';
        document.getElementById('auditReason').value = '';
        document.getElementById('suggestions').value = '';
        document.getElementById('modifySuggestions').style.display = 'none';
        document.getElementById('formError').style.display = 'none';

        // 已审核项目禁用表单
        const isPending = item.status === 'pending';
        auditModal.querySelectorAll('#auditForm input, #auditForm select, #auditForm textarea').forEach(el => {
            el.disabled = !isPending;
        });
        const submitBtn = auditModal.querySelector('.btn-submit');
        if (submitBtn) {
            submitBtn.style.display = isPending ? 'inline-flex' : 'none';
        }
    }

    // 快速审核
    window.quickApprove = async function(id) {
        if (!confirm('确定通过此项目？')) return;
        await submitAudit(id, 'approved', '审核通过');
    };

    window.quickReject = async function(id) {
        const reason = prompt('请输入拒绝原因：');
        if (!reason) return;
        await submitAudit(id, 'rejected', reason);
    };

    // 提交审核
    async function submitAudit(id, status, reason) {
        showLoading();
        try {
            const response = await fetch(`/admin/uploads/${id}/audit`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status, reason })
            });
            const data = await response.json();

            if (data.code === 0) {
                showSuccess('审核成功');
                loadAuditData();
                updateStats();
                auditModal.style.display = 'none';
            } else {
                showError(data.message || '审核失败');
            }
        } catch (error) {
            console.error('审核错误:', error);
            showError('审核失败，请检查网络');
        } finally {
            hideLoading();
        }
    }

    // 审核表单提交
    async function handleAuditSubmit(e) {
        e.preventDefault();
        const formData = new FormData(e.target);
        const data = Object.fromEntries(formData.entries());

        if (!data.status) {
            showFormError('请选择审核结果');
            return;
        }
        if (!data.reason.trim()) {
            showFormError('请填写处理原因');
            return;
        }

        await submitAudit(data.item_id, data.status, data.reason);
    }

    // 显示批量模态框
    function showBatchModal(action) {
        const actionMap = { approved: '批量通过', rejected: '批量拒绝', deleted: '批量删除' };
        document.getElementById('selectedCount').textContent = selectedItems.size;
        document.getElementById('batchStatus').value = action;
        document.getElementById('batchReason').value = '';
        document.getElementById('batchError').style.display = 'none';
        batchModal.style.display = 'flex';
        batchModal.classList.add('show');
    }

    // 批量表单提交
    async function handleBatchSubmit(e) {
        e.preventDefault();
        const formData = new FormData(e.target);
        const data = Object.fromEntries(formData.entries());

        if (!data.batch_reason.trim()) {
            showBatchError('请填写处理原因');
            return;
        }

        showLoading();
        try {
            const response = await fetch('/admin/uploads/batch', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ids: Array.from(selectedItems),
                    status: data.batch_status,
                    reason: data.batch_reason
                })
            });
            const result = await response.json();

            if (result.code === 0) {
                showSuccess('批量操作成功');
                selectedItems.clear();
                selectAll.checked = false;
                loadAuditData();
                updateStats();
                batchModal.style.display = 'none';
            } else {
                showBatchError(result.message || '操作失败');
            }
        } catch (error) {
            console.error('批量操作错误:', error);
            showBatchError('操作失败，请检查网络');
        } finally {
            hideLoading();
        }
    }

    // 图片预览
    window.showImagePreview = function(url) {
        const preview = document.createElement('div');
        preview.className = 'image-preview-modal';
        preview.innerHTML = `
            <div class="preview-content">
                <img src="${url}" alt="预览图片" onerror="this.style.display='none'">
                <span class="close-preview">&times;</span>
            </div>
        `;

        preview.querySelector('.close-preview').onclick = () => document.body.removeChild(preview);
        preview.onclick = (e) => { if (e.target === preview) document.body.removeChild(preview); };
        document.body.appendChild(preview);
    };

    // 搜索和筛选
    function handleSearch() {
        currentPage = 1;
        loadAuditData();
    }

    function handleFilter() {
        currentPage = 1;
        loadAuditData();
    }

    // 辅助函数
    function getModeText(mode) {
        const map = {
            identify: '识别记录',
            upload: '上传记录reacher',
//            quick: '快速上传',
//            batch: '批量上传'
        };
        return map[mode] || mode || '未知';
    }

    function getStatusText(status) {
        const map = { pending: '待审核', approved: '已通过', rejected: '已拒绝' };
        return map[status] || status;
    }

    function formatTime(timestamp) {
        if (!timestamp) return '-';
        if (typeof timestamp === 'string') return timestamp;
        return new Date(timestamp).toLocaleString('zh-CN');
    }

    function showFormError(msg) {
        const box = document.getElementById('formError');
        if (box) {
            box.textContent = msg;
            box.style.display = 'block';
            box.classList.add('show');
        }
    }

    function showBatchError(msg) {
        const box = document.getElementById('batchError');
        if (box) {
            box.textContent = msg;
            box.style.display = 'block';
            box.classList.add('show');
        }
    }

    function showSuccess(msg) {
        const toast = document.createElement('div');
        toast.className = 'toast toast-success';
        toast.textContent = msg;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 3000);
    }

    function showError(msg) {
        const toast = document.createElement('div');
        toast.className = 'toast toast-error';
        toast.textContent = msg;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 3000);
    }

    function showLoading() {
        let loader = document.getElementById('globalLoader');
        if (!loader) {
            loader = document.createElement('div');
            loader.id = 'globalLoader';
            loader.innerHTML = '<div class="spinner"></div>';
            loader.className = 'global-loader';
            document.body.appendChild(loader);
        }
        loader.style.display = 'flex';
    }

    function hideLoading() {
        const loader = document.getElementById('globalLoader');
        if (loader) loader.style.display = 'none';
    }

    function debounce(fn, wait) {
        let timeout;
        return function(...args) {
            clearTimeout(timeout);
            timeout = setTimeout(() => fn.apply(this, args), wait);
        };
    }
});