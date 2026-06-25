import hashlib
import os
from aifc import Error
from datetime import datetime

from flask import Blueprint, render_template, request, jsonify, session, redirect, url_for
from functools import wraps
import mysql.connector

UPLOAD_FOLDER = os.path.join(os.getcwd(), 'static', 'images', 'herbs')
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
ALLOWED_EXT = {'png', 'jpg', 'jpeg', 'gif'}
def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXT

# 创建管理员蓝图
bp = Blueprint('admin', __name__, url_prefix='/admin')

@bp.before_request
def require_login():
    if 'username' not in session:
        return redirect(url_for('login'))
# 数据库配置
db_config = {
    'host': 'localhost',
    'user': 'root',
    'password': 'root',
    'database': 'herb_db',
    'charset': 'utf8mb4'
}

def get_db_connection():
    try:
        connection = mysql.connector.connect(**db_config)
        return connection
    except Error as e:
        print(f"数据库连接错误: {e}")
        return None


# 管理员权限检查装饰器
def admin_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'username' not in session:
            return redirect(url_for('login'))

        conn = get_db_connection()
        if conn:
            try:
                cursor = conn.cursor(dictionary=True)
                cursor.execute('SELECT role FROM users WHERE username = %s', (session['username'],))
                user = cursor.fetchone()
                cursor.close()

                if user and user['role'] != 'admin':
                    return jsonify({'success': False, 'message': '没有管理员权限'}), 403
            except Error as e:
                print(f"权限检查错误: {e}")
                return jsonify({'success': False, 'message': '权限检查失败'}), 500
            finally:
                if conn.is_connected():
                    conn.close()
        else:
            return jsonify({'success': False, 'message': '数据库连接失败'}), 500

        return f(*args, **kwargs)

    return decorated_function


@bp.route('/')
@bp.route('/index')
@admin_required
def index():
    conn = get_db_connection()

    try:
        cursor = conn.cursor(dictionary=True)

        # 获取统计信息
        cursor.execute('SELECT COUNT(*) as user_count FROM users')
        user_count = cursor.fetchone()['user_count']

        cursor.execute('SELECT COUNT(*) as herb_count FROM herbs')
        herb_count = cursor.fetchone()['herb_count']

        cursor.execute('SELECT COUNT(*) as category_count FROM categories')
        category_count = cursor.fetchone()['category_count']

        cursor.execute('SELECT COUNT(*) as upload_count FROM uploads')
        upload_count = cursor.fetchone()['upload_count']

        cursor.execute('SELECT COUNT(*) as pending_upload_count FROM uploads WHERE status = "未审核"')
        pending_upload_count = cursor.fetchone()['pending_upload_count']

        # 获取用户统计
        cursor.execute('SELECT role, COUNT(*) as count FROM users GROUP BY role')
        user_stats = cursor.fetchall()

        # 获取最新用户
        cursor.execute('SELECT username, email, creat_time FROM users ORDER BY creat_time DESC LIMIT 5')
        recent_users = cursor.fetchall()

        # 获取最新上传
        cursor.execute('''
            SELECT u.*, us.username 
            FROM uploads u 
            LEFT JOIN users us ON u.user_id = us.user_id 
            ORDER BY u.upload_time DESC 
            LIMIT 5
        ''')
        recent_uploads = cursor.fetchall()

        cursor.close()

        return render_template('admin/index.html',
                               username=session['username'],
                               user_count=user_count,
                               herb_count=herb_count,
                               category_count=category_count,
                               upload_count=upload_count,
                               pending_upload_count=pending_upload_count,
                               user_stats=user_stats,
                               recent_users=recent_users,
                               recent_uploads=recent_uploads)

    except Error as e:
        print(f"管理员面板错误: {e}")
        return "数据获取失败", 500
    finally:
        if conn.is_connected():
            conn.close()

# 用户管理主页
@bp.route('/users')
@admin_required
def users():
    # 你的登录/session判断自行加
    return render_template('admin/users.html', username=session['username'])

# 用户列表
@bp.route('/users/list')
def api_users():
    conn = get_db_connection()
    if not conn:
        return jsonify([])
    cur = conn.cursor(dictionary=True)
    cur.execute('SELECT user_id,username,email,role,creat_time FROM users ORDER BY user_id DESC')
    rows = cur.fetchall()
    cur.close()
    conn.close()
    for r in rows:
        r['role_name'] = {'user': '普通用户', 'student': '学生', 'professional': '专业人士', 'admin': '管理员'}.get(r['role'], r['role'])
    return jsonify(rows)
#用户详细信息
@bp.route('/users/<int:user_id>/detail')
def api_user_detail(user_id):
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'DB error'})
    cur = conn.cursor(dictionary=True)
    cur.execute('SELECT * FROM users WHERE user_id=%s', (user_id,))
    user = cur.fetchone()
    if not user:
        return jsonify({'success': False, 'message': '用户不存在'})
    # 统计
    cur.execute('SELECT COUNT(*) AS upload_count FROM uploads WHERE user_id=%s', (user_id,))
    uc = cur.fetchone()['upload_count']
    cur.execute('SELECT COUNT(*) AS approved_count FROM uploads WHERE user_id=%s AND status="已通过"', (user_id,))
    ac = cur.fetchone()['approved_count']
    cur.execute('SELECT COUNT(*) AS pending_count FROM uploads WHERE user_id=%s AND status="未审核"', (user_id,))
    pc = cur.fetchone()['pending_count']
    cur.close()
    conn.close()
    user['upload_count'] = uc
    user['approved_count'] = ac
    user['pending_count'] = pc
    user['approval_rate'] = round(ac / uc * 100, 2) if uc else 0
    user['role_name'] = {'user': '普通用户', 'student': '学生', 'professional': '专业人士', 'admin': '管理员'}.get(user['role'], user['role'])
    return jsonify({'success': True, 'user': user})
#管理员添加
@bp.route('/users/add', methods=['POST'])
def api_add_admin():
    if session.get('username') != 'admin':
        return jsonify({'success': False, 'message': '无权操作'})
    data = request.get_json()
    username = data.get('username', '').strip()
    email = data.get('email', '').strip()
    pwd = data.get('password', '')
    if not username or not email or len(pwd) < 6:
        return jsonify({'success': False, 'message': '参数不完整或密码太短'})
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'DB error'})
    cur = conn.cursor()
    # 重名检查
    cur.execute('SELECT 1 FROM users WHERE username=%s OR email=%s', (username, email))
    if cur.fetchone():
        return jsonify({'success': False, 'message': '用户名或邮箱已存在'})
    cur.execute('INSERT INTO users (username,email,password,role,creat_time) VALUES (%s,%s,%s,%s,NOW())',
                (username, email, hashlib.sha256(pwd.encode()).hexdigest(), 'admin'))
    conn.commit()
    cur.close()
    conn.close()
    return jsonify({'success': True, 'message': '管理员创建成功'})

#中草药管理
@bp.route('/herbs')
@admin_required
def herbs():
    return render_template('admin/herbs.html', username=session['username'])
@bp.route('/herbs/list')
def api_herbs():
    conn = get_db_connection()
    if not conn:
        return jsonify([])
    cur = conn.cursor(dictionary=True)
    # 联表：用 category_code 匹配 categories 表里的 name
    cur.execute('''
        SELECT h.herb_id, h.name, h.efficacy, c.name AS category, h.description, h.image_url
        FROM herbs h
        LEFT JOIN categories c ON h.category = c.category_code
        ORDER BY h.herb_id
    ''')
    rows = cur.fetchall()
    cur.close()
    conn.close()
    return jsonify(rows)

# 3. 单条详情
@bp.route('/herbs/<int:herb_id>')
def api_herb_one(herb_id):
    conn = get_db_connection()
    if not conn: return jsonify({'success':False,'message':'DB error'})
    cur = conn.cursor(dictionary=True)
    cur.execute('SELECT * FROM herbs WHERE herb_id=%s',(herb_id,))
    row = cur.fetchone()
    cur.close(); conn.close()
    if not row: return jsonify({'success':False,'message':'草药不存在'})
    return jsonify({'success':True,'herb':row})

CATE_MAP = {
    '补气药': '1', '补血药': '2', '补阳药': '3', '补阴药': '4',
    '清热药': '5', '祛湿药': '6', '活血药': '7',
    '解表药': '8', '温里药': '9','消食药': '10','其他': '11'
}
# 4. 添加（含图片）
@bp.route('/herbs/add', methods=['POST'])
@admin_required
def api_herb_add():
    name  = request.form.get('name','').strip()
    eff   = request.form.get('efficacy','').strip()
    cate_code  = request.form.get('category','').strip()
    desc  = request.form.get('description','').strip()
    if not name or not eff or not cate_code :
        return jsonify({'success':False,'message':'名称、功效、分类必填'})
    file = request.files.get('image')
    cate = CATE_MAP.get(cate_code , cate_code )
    filename = ''
    if file and allowed_file(file.filename):
        ext = file.filename.rsplit('.',1)[1].lower()
        # 先插入拿 id，再命名
        conn = get_db_connection()
        if not conn: return jsonify({'success':False,'message':'DB error'})
        cur = conn.cursor()
        cur.execute('INSERT INTO herbs (name,efficacy,category,description,image_url) VALUES (%s,%s,%s,%s,%s)',
                    (name, eff, cate, desc, ''))
        herb_id = cur.lastrowid

        filename = f'{herb_id}.{ext}'
        print(filename)
        url = os.path.join("/static/images/herbs/", f'{herb_id}.{ext}')
        print(url)
        cur.execute('UPDATE herbs SET image_url=%s WHERE herb_id=%s', (url, herb_id))
        conn.commit()
        file.save(os.path.join(UPLOAD_FOLDER, filename))
        cur.close(); conn.close()
        return jsonify({'success':True,'message':'草药创建成功'})
    else:
        # 无图也允许
        conn = get_db_connection()
        if not conn: return jsonify({'success':False,'message':'DB error'})
        cur = conn.cursor()
        cur.execute('INSERT INTO herbs (name,efficacy,category,description,image_url) VALUES (%s,%s,%s,%s,%s)',
                    (name, eff, cate, desc, ''))
        conn.commit()
        cur.close(); conn.close()
        return jsonify({'success':True,'message':'草药创建成功'})

# 5. 修改（含换图）
@bp.route('/herbs/<int:herb_id>/update', methods=['POST'])
@admin_required
def api_herb_update(herb_id):
    name = request.form.get('name','').strip()
    eff  = request.form.get('efficacy','').strip()
    cate = request.form.get('category','').strip()
    desc = request.form.get('description','').strip()
    if not name or not eff or not cate:
        return jsonify({'success':False,'message':'名称、功效、分类必填'})

    file = request.files.get('image')
    conn = get_db_connection()
    if not conn: return jsonify({'success':False,'message':'DB error'})
    cur = conn.cursor(dictionary=True)

    # 如果上传新图 → 删除旧图 + 更新文件名
    if file and allowed_file(file.filename):
        ext = file.filename.rsplit('.',1)[1].lower()
        new_name = f'{herb_id}.{ext}'
        # 删旧
        cur.execute('SELECT image_url FROM herbs WHERE herb_id=%s',(herb_id,))
        old = cur.fetchone()
        if old and old['image_url']:
            try: os.remove(os.path.join(UPLOAD_FOLDER, old['image_url']))
            except: pass
        # 更新
        cur.execute('UPDATE herbs SET name=%s,efficacy=%s,category=%s,description=%s,image_url=%s WHERE herb_id=%s',
                    (name, eff, cate, desc, new_name, herb_id))
        conn.commit()
        file.save(os.path.join(UPLOAD_FOLDER, new_name))
    else:
        # 仅改字段
        cur.execute('UPDATE herbs SET name=%s,efficacy=%s,category=%s,description=%s WHERE herb_id=%s',
                    (name, eff, cate, desc, herb_id))
        conn.commit()
    cur.close(); conn.close()
    return jsonify({'success':True,'message':'草药已更新'})

# 6. 删除（同时删图）
@bp.route('/herbs/<int:herb_id>/delete', methods=['DELETE'])
@admin_required
def api_herb_delete(herb_id):
    conn = get_db_connection()
    if not conn: return jsonify({'success':False,'message':'DB error'})
    cur = conn.cursor(dictionary=True)
    cur.execute('SELECT image_url FROM herbs WHERE herb_id=%s',(herb_id,))
    row = cur.fetchone()
    if row and row['image_url']:
        try: os.remove(os.path.join(UPLOAD_FOLDER, row['image_url']))
        except: pass
    cur.execute('DELETE FROM herbs WHERE herb_id=%s',(herb_id,))
    conn.commit()
    cur.close(); conn.close()
    return jsonify({'success':True,'message':'草药已删除'})


# 上传图片审核
@bp.route('/uploads')
@admin_required
def uploads():
    return render_template('admin/uploads.html', username=session['username'])

@bp.route('/uploads/list')
@admin_required
def upload_list():
    """获取上传图片审核列表API"""
    try:
        page = request.args.get('page', 1, type=int)
        page_size = request.args.get('page_size', 10, type=int)
        search = request.args.get('search', '')
        status = request.args.get('status', 'all')
        mode = request.args.get('type', 'all')  # 前端参数名是type，对应mode字段
        date_str = request.args.get('date', '')

        conn = get_db_connection()
        if not conn:
            return jsonify({'code': 500, 'message': '数据库连接失败'}), 500

        cur = conn.cursor(dictionary=True)

        # 构建基础查询
        where_clauses = []
        params = []

        # 状态筛选 - 根据status字段判断
        if status == 'pending':
            where_clauses.append("u.status = '未审核'")
        elif status == 'approved':
            where_clauses.append("u.status = '已通过'")
        elif status == 'rejected':
            where_clauses.append("u.status = '已拒绝'")

        # 类型筛选（mode字段）
        if mode != 'all':
            mode_map = {
                'identify': '识别记录',
                'upload': '上传记录',
            }
            db_mode = mode_map.get(mode)
            where_clauses.append('u.mode = %s')
            params.append(db_mode)

        # 搜索（用户名或备注）
        if search:
            where_clauses.append('(us.username LIKE %s )')
            params.extend([f'%{search}%'])

        # 日期筛选（upload_time是Varchar，使用LIKE匹配）
        if date_str:
            where_clauses.append('u.upload_time LIKE %s')
            params.append(f'{date_str}%')

        # 组装WHERE子句
        where_sql = ''
        if where_clauses:
            where_sql = 'WHERE ' + ' AND '.join(where_clauses)

        # 统计总数
        count_sql = f'''
            SELECT COUNT(*) as total 
            FROM uploads u 
            LEFT JOIN users us ON u.user_id = us.user_id 
            {where_sql}
        '''
        cur.execute(count_sql, params)
        total = cur.fetchone()['total']

        # 分页查询
        offset = (page - 1) * page_size
        query_sql = f'''
            SELECT 
                u.image_id as id,
                u.user_id,
                us.username,
                u.mode as type,
                u.image_url,
                u.detection_image,
                u.remark,
                u.auditor,
                u.audit_time,
                u.upload_time as submit_time,
                u.status          -- 数据库中的中文状态
            FROM uploads u 
            LEFT JOIN users us ON u.user_id = us.user_id 
            {where_sql}
            ORDER BY u.image_id DESC
            LIMIT %s OFFSET %s
        '''
        cur.execute(query_sql, params + [page_size, offset])
        items = cur.fetchall()

        # ===== 新增：状态映射（中文 -> 英文）=====
        status_map = {'未审核': 'pending', '已通过': 'approved', '已拒绝': 'rejected'}
        for item in items:
            item['status'] = status_map.get(item['status'], 'pending')   # 默认pending
        # =====================================

        # 处理数据格式
        for item in items:
            # 格式化时间（upload_time是Varchar）
            if item['submit_time']:
                item['submit_time'] = str(item['submit_time'])
            if item['audit_time']:
                try:
                    if isinstance(item['audit_time'], datetime):
                        item['audit_time'] = item['audit_time'].strftime('%Y-%m-%d %H:%M:%S')
                    else:
                        item['audit_time'] = str(item['audit_time'])
                except:
                    item['audit_time'] = '-'

        cur.close()
        conn.close()

        return jsonify({
            'code': 0,
            'message': 'success',
            'data': {
                'items': items,
                'total': total,
                'page': page,
                'pages': (total + page_size - 1) // page_size
            }
        })

    except Exception as e:
        print(f"获取上传列表错误: {e}")
        return jsonify({'code': 500, 'message': f'服务器错误: {str(e)}'}), 500


@bp.route('/uploads/stats')
@admin_required
def upload_stats():
    """获取上传图片统计数据"""
    try:
        conn = get_db_connection()
        if not conn:
            return jsonify({'code': 500, 'message': '数据库连接失败'}), 500

        cur = conn.cursor(dictionary=True)

        # 待审核数量（status = '未审核'）
        cur.execute("SELECT COUNT(*) as count FROM uploads WHERE status = '未审核'")
        pending_count = cur.fetchone()['count']

        # 今日新增（upload_time是Varchar，使用LIKE匹配）
        today = datetime.now().strftime('%Y-%m-%d')
        cur.execute('SELECT COUNT(*) as count FROM uploads WHERE upload_time LIKE %s', (f'{today}%',))
        today_count = cur.fetchone()['count']

        # 总数
        cur.execute('SELECT COUNT(*) as count FROM uploads')
        total_count = cur.fetchone()['count']

        # 通过数量（status = '已通过'）
        cur.execute("SELECT COUNT(*) as count FROM uploads WHERE status = '已通过'")
        approved_count = cur.fetchone()['count'] or 0

        approval_rate = round((approved_count / total_count) * 100, 1) if total_count > 0 else 0

        cur.close()
        conn.close()

        return jsonify({
            'code': 0,
            'data': {
                'pending_count': pending_count,
                'today_count': today_count,
                'total_count': total_count,
                'approval_rate': approval_rate
            }
        })

    except Exception as e:
        print(f"获取统计数据错误: {e}")
        return jsonify({'code': 500, 'message': '服务器错误'}), 500


@bp.route('/uploads/<int:image_id>')
@admin_required
def upload_detail(image_id):
    """获取单张上传图片详情"""
    try:
        conn = get_db_connection()
        if not conn:
            return jsonify({'code': 500, 'message': '数据库连接失败'}), 500

        cur = conn.cursor(dictionary=True)

        # 查询uploads表记录
        cur.execute('''
            SELECT 
                u.image_id as id,
                u.user_id,
                u.image_url,
                u.detection_image,
                u.remark,
                u.mode as type,
                u.auditor,
                u.audit_time,
                u.upload_time as submit_time,
                u.status,          -- 数据库中的中文状态
                us.username,
                us.role as user_role,
                us.creat_time as user_reg_time
            FROM uploads u 
            LEFT JOIN users us ON u.user_id = us.user_id 
            WHERE u.image_id = %s
        ''', (image_id,))

        item = cur.fetchone()
        if not item:
            return jsonify({'code': 404, 'message': '记录不存在'}), 404

        # ===== 新增：状态映射（中文 -> 英文）=====
        status_map = {'未审核': 'pending', '已通过': 'approved', '已拒绝': 'rejected'}
        item['status'] = status_map.get(item['status'], 'pending')
        # =====================================

        # 格式化时间
        for key in ['submit_time', 'audit_time', 'user_reg_time']:
            if item.get(key):
                try:
                    if isinstance(item[key], datetime):
                        item[key] = item[key].strftime('%Y-%m-%d %H:%M:%S')
                    else:
                        item[key] = str(item[key])
                except:
                    item[key] = '-'

        # 查询用户上传统计（基于status字段）
        user_id = item['user_id']
        if user_id:
            cur.execute('SELECT COUNT(*) as count FROM uploads WHERE user_id = %s', (user_id,))
            item['upload_count'] = cur.fetchone()['count'] or 0

            cur.execute("SELECT COUNT(*) as count FROM uploads WHERE user_id = %s AND status = '已通过'", (user_id,))
            item['approved_count'] = cur.fetchone()['count'] or 0

            cur.execute("SELECT COUNT(*) as count FROM uploads WHERE user_id = %s AND status = '未审核'", (user_id,))
            item['pending_count'] = cur.fetchone()['count'] or 0

            item['approval_rate'] = round(item['approved_count'] / item['upload_count'] * 100, 2) if item[
                'upload_count'] else 0
        else:
            item['upload_count'] = 0
            item['approved_count'] = 0
            item['pending_count'] = 0
            item['approval_rate'] = 0

        cur.close()
        conn.close()

        return jsonify({'code': 0, 'data': item})

    except Exception as e:
        print(f"获取详情错误: {e}")
        return jsonify({'code': 500, 'message': '服务器错误'}), 500
# 以下三个接口无需修改，但为保持完整性一并列出（实际未变动）
@bp.route('/uploads/<int:image_id>/audit', methods=['POST'])
@admin_required
def do_upload_audit(image_id):
    """执行单张图片审核"""
    try:
        data = request.get_json()
        status = data.get('status')  # approved, rejected
        reason = data.get('reason', '')

        if not status:
            return jsonify({'code': 400, 'message': '请选择审核结果'}), 400

        conn = get_db_connection()
        if not conn:
            return jsonify({'code': 500, 'message': '数据库连接失败'}), 500

        cur = conn.cursor(dictionary=True)

        # 检查记录是否存在
        cur.execute('SELECT image_id, user_id FROM uploads WHERE image_id = %s', (image_id,))
        upload = cur.fetchone()
        if not upload:
            return jsonify({'code': 404, 'message': '图片不存在'}), 404

        # 更新审核状态和status字段
        if status == 'approved':
            # 通过：设置审核人、时间和status状态为"已通过"
            cur.execute('''
                UPDATE uploads 
                SET auditor = %s, 
                    audit_time = NOW(),
                    status = '已通过'
                WHERE image_id = %s
            ''', (session.get('username'), image_id))
        elif status == 'rejected':
            # 拒绝：设置审核人、时间、status状态为"已拒绝"，并在备注中添加拒绝标记
            cur.execute('''
                UPDATE uploads 
                SET auditor = %s, 
                    audit_time = NOW(),
                    status = '已拒绝',
                    remark = CONCAT(IFNULL(remark, ''), ' [审核拒绝：', %s, ']')
                WHERE image_id = %s
            ''', (session.get('username'), reason, image_id))

        conn.commit()
        cur.close()
        conn.close()

        return jsonify({'code': 0, 'message': '审核成功'})

    except Exception as e:
        print(f"审核操作错误: {e}")
        if 'conn' in locals() and conn.is_connected():
            conn.rollback()
        return jsonify({'code': 500, 'message': f'审核失败: {str(e)}'}), 500


@bp.route('/uploads/batch', methods=['POST'])
@admin_required
def batch_upload_audit():
    """批量审核上传图片"""
    try:
        data = request.get_json()
        image_ids = data.get('ids', [])
        status = data.get('status')
        reason = data.get('reason', '')

        if not image_ids or not status:
            return jsonify({'code': 400, 'message': '参数错误'}), 400

        conn = get_db_connection()
        if not conn:
            return jsonify({'code': 500, 'message': '数据库连接失败'}), 500

        cur = conn.cursor()

        success_count = 0
        fail_count = 0

        for image_id in image_ids:
            try:
                # 检查是否存在
                cur.execute('SELECT image_id FROM uploads WHERE image_id = %s', (image_id,))
                if not cur.fetchone():
                    fail_count += 1
                    continue

                if status == 'approved':
                    # 批量通过：更新status字段为"已通过"
                    cur.execute('''
                        UPDATE uploads 
                        SET auditor = %s, 
                            audit_time = NOW(),
                            status = '已通过'
                        WHERE image_id = %s
                    ''', (session.get('username'), image_id))
                elif status == 'rejected':
                    # 批量拒绝：更新status字段为"已拒绝"
                    cur.execute('''
                        UPDATE uploads 
                        SET auditor = %s, 
                            audit_time = NOW(),
                            status = '已拒绝',
                            remark = CONCAT(IFNULL(remark, ''), ' [批量拒绝]')
                        WHERE image_id = %s
                    ''', (session.get('username'), image_id))
                elif status == 'deleted':
                    # 批量删除
                    cur.execute('DELETE FROM uploads WHERE image_id = %s', (image_id,))

                success_count += 1

            except Exception as e:
                print(f"批量审核单条错误: {e}")
                fail_count += 1

        conn.commit()
        cur.close()
        conn.close()

        return jsonify({
            'code': 0,
            'message': f'操作完成，成功{success_count}条，失败{fail_count}条',
            'data': {'success': success_count, 'fail': fail_count}
        })

    except Exception as e:
        print(f"批量审核错误: {e}")
        if 'conn' in locals() and conn.is_connected():
            conn.rollback()
        return jsonify({'code': 500, 'message': '批量审核失败'}), 500


@bp.route('/uploads/<int:image_id>/delete', methods=['DELETE'])
@admin_required
def delete_upload(image_id):
    """删除单张上传图片"""
    try:
        conn = get_db_connection()
        if not conn:
            return jsonify({'code': 500, 'message': '数据库连接失败'}), 500

        cur = conn.cursor(dictionary=True)

        # 查询图片路径
        cur.execute('SELECT image_url, detection_image FROM uploads WHERE image_id = %s', (image_id,))
        image = cur.fetchone()

        if not image:
            return jsonify({'code': 404, 'message': '图片不存在'}), 404

        # 删除物理文件
        try:
            if image['image_url']:
                file_path = image['image_url'].replace('/static/', 'static/')
                full_path = os.path.join(os.getcwd(), file_path)
                if os.path.exists(full_path):
                    os.remove(full_path)

            if image['detection_image']:
                det_path = image['detection_image'].replace('/static/', 'static/')
                full_det_path = os.path.join(os.getcwd(), det_path)
                if os.path.exists(full_det_path):
                    os.remove(full_det_path)
        except Exception as e:
            print(f"删除物理文件错误: {e}")

        # 删除数据库记录
        cur.execute('DELETE FROM uploads WHERE image_id = %s', (image_id,))
        conn.commit()

        cur.close()
        conn.close()

        return jsonify({'code': 0, 'message': '删除成功'})

    except Exception as e:
        print(f"删除图片错误: {e}")
        if 'conn' in locals() and conn.is_connected():
            conn.rollback()
        return jsonify({'code': 500, 'message': '删除失败'}), 500