// home.js - 修复版本
// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    console.log('页面加载完成，开始初始化...');

    // 从DOM获取草药数据
    const herbCards = document.querySelectorAll('.herb-card');
    const herbsData = [];
    herbCards.forEach(card => {
        const herb = {
            herb_id: card.getAttribute('data-id'),
            name: card.querySelector('.herb-name').textContent,
            efficacy: card.querySelector('.herb-efficacy').textContent,
            description: card.querySelector('.herb-desc').textContent,
            category: card.getAttribute('data-category'),
            image_url: card.querySelector('.herb-image img')?.src || ''
        };
        herbsData.push(herb);
    });

    // 从DOM获取分类数据
    const categoryItems = document.querySelectorAll('.category-item');
    const categoriesData = [];
    categoryItems.forEach(item => {
        const category = {
            category_code: item.getAttribute('data-category'),
            name: item.textContent
        };
        categoriesData.push(category);
    });

    // 创建分类映射
    const categoryMap = {};
    categoriesData.forEach(category => {
        if (category.category_code !== 'all') {
            categoryMap[category.category_code] = category;
        }
    });

    console.log('草药数据:', herbsData.length);
    console.log('分类数据:', categoriesData.length);

    // 绑定分类点击事件
    categoryItems.forEach(item => {
        item.addEventListener('click', function(e) {
            console.log('分类被点击:', this.textContent, this.getAttribute('data-category'));

            // 移除所有active类
            categoryItems.forEach(i => i.classList.remove('active'));
            // 添加当前active类
            this.classList.add('active');

            // 更新内容
            const category = this.getAttribute('data-category');
            updateContentByCategory(category);
        });
    });

    // 绑定搜索功能
    document.getElementById('search-btn').addEventListener('click', performSearch);
    document.getElementById('search-input').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            performSearch();
        }
    });

    // 绑定草药卡片点击事件
    document.addEventListener('click', function(e) {
        const herbCard = e.target.closest('.herb-card');
        if (herbCard) {
            const herbId = herbCard.getAttribute('data-id');
            const herb = herbsData.find(h => h.herb_id == herbId);
            if (herb) {
                showHerbDetail(herb, categoryMap);
            }
        }
    });

    // 绑定模态框关闭功能
    const modal = document.getElementById('herb-modal');
    const closeButton = document.querySelector('.close');

    if (closeButton) {
        closeButton.addEventListener('click', function() {
            modal.style.display = 'none';
        });
    }

    // 点击模态框外部关闭
    window.addEventListener('click', function(event) {
        if (event.target === modal) {
            modal.style.display = 'none';
        }
    });

    // 初始化显示所有草药
    updateContentByCategory('all');
});

// 根据分类更新内容
function updateContentByCategory(category) {
    console.log('更新分类内容:', category);
    const herbCards = document.querySelectorAll('.herb-card');

    if (category === 'all') {
        // 显示所有草药
        herbCards.forEach(card => {
            card.style.display = 'block';
        });
        document.getElementById('category-title').textContent = '全部草药';
        document.getElementById('category-desc').textContent = '中医草药是中华民族几千年来的智慧结晶，具有独特的理论体系和丰富的临床应用经验。';
    } else {
        // 根据分类筛选
        let visibleCount = 0;
        herbCards.forEach(card => {
            const cardCategory = card.getAttribute('data-category');
            if (cardCategory === category) {
                card.style.display = 'block';
                visibleCount++;
            } else {
                card.style.display = 'none';
            }
        });

        // 更新标题和描述
        const categoryName = document.querySelector(`.category-item[data-category="${category}"]`)?.textContent;
        if (categoryName) {
            document.getElementById('category-title').textContent = categoryName;
            document.getElementById('category-desc').textContent = `共 ${visibleCount} 种草药`;
        }
    }
}

// 执行搜索
function performSearch() {
    const searchTerm = document.getElementById('search-input').value.toLowerCase().trim();
    const herbCards = document.querySelectorAll('.herb-card');
    let visibleCount = 0;

    if (searchTerm === '') {
        // 如果搜索为空，显示所有卡片
        herbCards.forEach(card => {
            card.style.display = 'block';
            visibleCount++;
        });
        document.getElementById('category-title').textContent = '全部草药';
        document.getElementById('category-desc').textContent = `共找到 ${visibleCount} 种草药`;
        return;
    }

    // 根据搜索词筛选
    herbCards.forEach(card => {
        const herbName = card.querySelector('.herb-name').textContent.toLowerCase();
        const herbEfficacy = card.querySelector('.herb-efficacy').textContent.toLowerCase();
        const herbDesc = card.querySelector('.herb-desc').textContent.toLowerCase();

        if (herbName.includes(searchTerm) || herbEfficacy.includes(searchTerm) || herbDesc.includes(searchTerm)) {
            card.style.display = 'block';
            visibleCount++;
        } else {
            card.style.display = 'none';
        }
    });

    document.getElementById('category-title').textContent = `搜索: ${searchTerm}`;
    document.getElementById('category-desc').textContent = `找到 ${visibleCount} 个与"${searchTerm}"相关的草药`;
}

// 显示草药详情 - 修改参数接收
function showHerbDetail(herb, categoryMap) {
    const modal = document.getElementById('herb-modal');
    const content = document.getElementById('herb-detail-content');

    // 获取分类名称
    let categoryName = herb.category;
    if (categoryMap && categoryMap[herb.category]) {
        categoryName = categoryMap[herb.category].name;
    }

    // 构建详情HTML
    content.innerHTML = `
        <div class="herb-detail-header">
            <div class="herb-detail-image">
                ${herb.image_url ? `<img src="${herb.image_url}" alt="${herb.name}" style="max-width: 100%; height: auto;">` :
                '<div class="no-image">暂无图片</div>'}
            </div>
            <div class="herb-detail-basic">
                <h2 class="herb-detail-name">${herb.name}</h2>
                <p class="herb-detail-efficacy"><strong>功效:</strong> ${herb.efficacy}</p>
                <span class="herb-detail-category"><strong>分类:</strong> ${categoryName}</span>
            </div>
        </div>

        <div class="herb-detail-section">
            <h3>详细描述</h3>
            <p>${herb.description || '暂无详细描述'}</p>
        </div>
    `;

    // 显示模态框
    modal.style.display = 'flex';

    // 确保模态框在最上层
    modal.style.zIndex = '9999';
}