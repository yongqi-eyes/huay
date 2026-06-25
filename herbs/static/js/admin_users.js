// 获取全部用户 + 渲染
let allUsers = [];

async function fetchUsers(){
  const res = await fetch('/admin/users/list');   // ← 统一路径
  allUsers = await res.json();
  renderTable(allUsers);
  updateStats();
}
fetchUsers();

// 实时搜索
document.getElementById('searchInput').addEventListener('input', e => {
  const kw = e.target.value.trim().toLowerCase();
  const filtered = allUsers.filter(u =>
    u.username.toLowerCase().includes(kw) ||
    u.email.toLowerCase().includes(kw)
  );
  renderTable(filtered);
});

// 渲染表格
function renderTable(list){
  const tbody = document.querySelector('#userTable tbody');
  const empty = document.getElementById('emptyTip');

  if(!list.length){ tbody.innerHTML = ''; empty.style.display='block'; return; }
  empty.style.display='none';
  tbody.innerHTML = list.map(u => `
    <tr>
      <td>${u.user_id}</td>
      <td>${u.username}</td>
      <td>${u.email}</td>
      <td><span class="role-badge role-${u.role}">${u.role_name}</span></td>
      <td>${u.creat_time}</td>
      <td>
        <button class="btn-detail" onclick="showUserDetail(${u.user_id})">详情</button>
      </td>
    </tr>`).join('');
}

// 统计卡片
function updateStats(){
  document.getElementById('totalUsers').textContent = allUsers.length;
  document.getElementById('adminCount').textContent = allUsers.filter(u => u.role === 'admin').length;
  document.getElementById('normalCount').textContent = allUsers.filter(u => u.role !== 'admin').length;
}

// 添加管理员模态框
const addModal = document.getElementById('addModal');
document.getElementById('addAdminBtn') && (document.getElementById('addAdminBtn').onclick = () => { addModal.style.display = 'block'; });
document.querySelector('#addModal .close').onclick = () => { addModal.style.display = 'none'; };
window.onclick = e => { if(e.target === addModal) addModal.style.display = 'none'; };

// 提交新管理员
document.getElementById('addForm').addEventListener('submit', async e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  if(data.password !== data.confirm_password){ document.getElementById('formError').textContent = '两次密码不一致'; return; }
  const res = await fetch('/admin/users/add', {   // ← 统一路径
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(data)
  }).then(r => r.json());
  if(res.success){ alert('管理员创建成功'); addModal.style.display = 'none'; e.target.reset(); fetchUsers(); }
  else{ document.getElementById('formError').textContent = res.message || '创建失败'; }
});

// 查看用户详情
async function showUserDetail(id){
  const res = await fetch(`/admin/users/${id}/detail`).then(r => r.json());   // ← 统一路径
  if(!res.success){ alert(res.message); return; }
  const u = res.user;
  document.getElementById('detailBody').innerHTML = `
    <div class="row"><span>用户ID</span><span>${u.user_id}</span></div>
    <div class="row"><span>用户名</span><span>${u.username}</span></div>
    <div class="row"><span>邮箱</span><span>${u.email}</span></div>
    <div class="row"><span>角色</span><span>${u.role_name}</span></div>
    <div class="row"><span>注册时间</span><span>${u.creat_time}</span></div>
    <div class="row"><span>最后登录</span><span>${u.last_login || '从未登录'}</span></div>
    <div class="row"><span>上传总数</span><span>${u.upload_count}</span></div>
    <div class="row"><span>通过审核</span><span>${u.approved_count}</span></div>
    <div class="row"><span>待审核</span><span>${u.pending_count}</span></div>
    <div class="row"><span>通过率</span><span>${u.approval_rate}%</span></div>
  `;
  document.getElementById('detailModal').style.display = 'block';
}
document.querySelector('#detailModal .close').onclick = () => {
  document.getElementById('detailModal').style.display = 'none';
};

// ========== 新增：取消按钮事件绑定 ==========
// addModal 的取消按钮
document.querySelector('#addModal .btn-cancel') && (document.querySelector('#addModal .btn-cancel').onclick = (e) => {
  e.preventDefault();
  addModal.style.display = 'none';
});

// detailModal 的取消按钮（如果存在）
document.querySelector('#detailModal .btn-cancel') && (document.querySelector('#detailModal .btn-cancel').onclick = (e) => {
  e.preventDefault();
  document.getElementById('detailModal').style.display = 'none';
});