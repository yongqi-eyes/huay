// 个人中心交互

document.addEventListener('DOMContentLoaded', function() {
    // 筛选标签
    const filterTabs = document.querySelectorAll('.filter-tab');
    const uploadCards = document.querySelectorAll('.upload-card');
    const uploadsGrid = document.getElementById('uploadsGrid');

    filterTabs.forEach(tab => {
        tab.addEventListener('click', function() {
            // 切换激活状态
            filterTabs.forEach(t => t.classList.remove('active'));
            this.classList.add('active');

            const filter = this.dataset.filter;

            if (uploadsGrid) {
                uploadCards.forEach(card => {
                    const status = card.dataset.status;
                    if (filter === 'all' || status === filter ||
                        (filter === 'pending' && status === '未审核') ||
                        (filter === 'approved' && status === '已通过') ||
                        (filter === 'rejected' && status === '已拒绝')) {
                        card.style.display = 'block';
                    } else {
                        card.style.display = 'none';
                    }
                });
            }
        });
    });

    // 模态框预览
    window.showImageModal = function(src) {
        const modal = document.getElementById('imageModal');
        const modalImg = document.getElementById('modalImage');
        modal.style.display = 'flex';
        modalImg.src = src;
    };

    window.closeModal = function() {
        document.getElementById('imageModal').style.display = 'none';
    };

    // 点击模态框外部关闭
    window.onclick = function(event) {
        const modal = document.getElementById('imageModal');
        if (event.target === modal) {
            modal.style.display = 'none';
        }
    };
});