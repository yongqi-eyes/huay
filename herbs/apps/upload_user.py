import os
import uuid
from datetime import datetime
from flask import Blueprint, request, jsonify, session, current_app, render_template, redirect, url_for
import mysql.connector
from mysql.connector import Error

# 创建蓝图，设置 URL 前缀
bp = Blueprint('upload_user', __name__, url_prefix='/upload_user')

# 数据库配置（请根据实际情况修改）
db_config = {
    'host': 'localhost',
    'user': 'root',
    'password': 'root',
    'database': 'herb_db',
    'charset': 'utf8mb4'
}

def get_db_connection():
    """获取 MySQL 数据库连接"""
    try:
        connection = mysql.connector.connect(**db_config)
        return connection
    except Error as e:
        current_app.logger.error(f"数据库连接错误: {e}")
        return None

def allowed_file(filename):
    """检查文件扩展名是否允许"""
    ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif'}
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

@bp.route('/')
def index():
    """上传页面（需登录）"""
    if 'user_id' not in session:
        return redirect(url_for('login'))
    return render_template('upload_user.html')

@bp.route('/upload', methods=['POST'])
def upload_files():
    """处理图片上传（需登录）"""
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({'error': '未登录'}), 401

    if 'files' not in request.files:
        return jsonify({'error': '没有文件'}), 400

    files = request.files.getlist('files')
    if not files or files[0].filename == '':
        return jsonify({'error': '未选择文件'}), 400

    conn = get_db_connection()
    if not conn:
        return jsonify({'error': '数据库连接失败'}), 500

    cursor = conn.cursor()
    saved_files = []

    # 获取上传文件夹路径（如果未配置则使用默认值）
    upload_folder = current_app.config.get('UPLOAD_FOLDER')
    if not upload_folder:
        upload_folder = 'static/images/uploads/'
        current_app.logger.warning("UPLOAD_FOLDER not set in app config, using default: static/images/uploads/")

    # 确保上传目录存在
    os.makedirs(upload_folder, exist_ok=True)

    for file in files:
        if file and allowed_file(file.filename):
            # 生成唯一文件名
            ext = file.filename.rsplit('.', 1)[1].lower()
            filename = f"blob_{uuid.uuid4().hex[:8]}.{ext}"
            filepath = os.path.join(upload_folder, filename)
            file.save(filepath)

            # 构造数据库记录（只插入指定字段）
            image_url = f"static/images/uploads/{filename}"
            upload_time = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
            status = '未审核'
            mode = '上传记录'  # 固定值

            insert_sql = """
                INSERT INTO uploads 
                (user_id, upload_time, status, image_url, mode)
                VALUES (%s, %s, %s, %s, %s)
            """
            cursor.execute(insert_sql, (
                user_id, upload_time, status, image_url, mode
            ))

            saved_files.append({
                'filename': filename,
                'image_url': image_url,
                'status': status,
                'mode': mode
            })
        else:
            conn.close()
            return jsonify({'error': f'不支持的文件类型: {file.filename}'}), 400

    conn.commit()
    conn.close()
    return jsonify({'success': True, 'files': saved_files})
