// 全局数据
let allHerbs = [];

// 1. 初始加载
async function fetchHerbs(){
  const res = await fetch('/admin/herbs/list');
  allHerbs = await res.json();
  renderTable(allHerbs);
  updateStats();
}
fetchHerbs();

// 2. 实时搜索
document.getElementById('searchInput').addEventListener('input', e => {
  const kw = e.target.value.trim().toLowerCase();
  const filtered = allHerbs.filter(h =>
    h.name.toLowerCase().includes(kw) ||
    h.efficacy.toLowerCase().includes(kw) ||
    h.category.toLowerCase().includes(kw)
  );
  renderTable(filtered);
});

// 3. 渲染表格
function renderTable(list){
  const tbody = document.querySelector('#herbTable tbody');
  const empty = document.getElementById('emptyTip');
  if(!list.length){ tbody.innerHTML = ''; empty.style.display='block'; return; }
  empty.style.display='none';
  tbody.innerHTML = list.map(h => `
    <tr>
      <td>${h.herb_id}</td>
      <td><img src="${h.image_url}" width="60" height="60" style="object-fit:cover;border-radius:6px;"></td>
      <td>${h.name}</td>
      <td>${h.efficacy}</td>
      <td>${h.category}</td>
      <td>
        <button class="btn-detail" onclick="editHerb(${h.herb_id})">编辑</button>
        <button class="btn-delete" onclick="deleteHerb(${h.herb_id})">删除</button>
      </td>
    </tr>`).join('');
}

// 4. 统计卡片
function updateStats(){
  document.getElementById('totalHerbs').textContent = allHerbs.length;
  const cats = new Set(allHerbs.map(h => h.category));
  document.getElementById('cateCount').textContent = cats.size;
}

// 5. 模态框控制
const modal = document.getElementById('herbModal');

// 打开模态框（添加）
document.getElementById('addHerbBtn') && (document.getElementById('addHerbBtn').onclick = () => {
  document.getElementById('modalTitle').textContent = '添加草药';
  document.getElementById('herbId').value = '';
  document.getElementById('herbForm').reset();
  modal.style.display = 'block';
});

// 关闭按钮（×）
document.querySelector('#herbModal .close').onclick = () => {
  modal.style.display = 'none';
};

// ========== 修复：取消按钮事件绑定 ==========
document.querySelector('#herbModal .btn-cancel').onclick = (e) => {
  e.preventDefault();  // 阻止默认行为（防止表单提交）
  modal.style.display = 'none';
};

// 点击模态框外部关闭
window.onclick = e => {
  if(e.target === modal) modal.style.display = 'none';
};

// 6. 编辑 → 回填
async function editHerb(id){
  const res = await fetch(`/admin/herbs/${id}`).then(r => r.json());
  if(!res.success){ alert(res.message); return; }
  const h = res.herb;
  document.getElementById('modalTitle').textContent = '编辑草药';
  document.getElementById('herbId').value = id;
  document.getElementById('name').value = h.name;
  document.getElementById('efficacy').value = h.efficacy;
  document.getElementById('category').value = h.category;
  document.getElementById('description').value = h.description;
  modal.style.display = 'block';
}

// 7. 提交（新增/编辑共用）
document.getElementById('herbForm').addEventListener('submit', async e => {
  e.preventDefault();
  const id = document.getElementById('herbId').value;
  const url = id ? `/admin/herbs/${id}/update` : '/admin/herbs/add';
  const formData = new FormData(e.target);
  const res = await fetch(url, { method: 'POST', body: formData }).then(r => r.json());
  if(res.success){ alert('保存成功'); modal.style.display='none'; fetchHerbs(); }
  else{ document.getElementById('formError').textContent = res.message || '保存失败'; }
});

// 8. 删除
async function deleteHerb(id){
  if(!confirm('确定删除该草药？')) return;
  const res = await fetch(`/admin/herbs/${id}/delete`, {method:'DELETE'}).then(r => r.json());
  if(res.success){ alert('已删除'); fetchHerbs(); }
  else{ alert(res.message || '删除失败'); }
}