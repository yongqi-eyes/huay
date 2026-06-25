# personal_center.py - 个人中心蓝图

import os
from datetime import datetime
from flask import Blueprint, render_template, session, redirect, url_for, current_app
import mysql.connector
from mysql.connector import Error

# 创建蓝图
bp = Blueprint('personal_center', __name__, url_prefix='/personal_center')

# 数据库配置（与 upload_user 保持一致）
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

@bp.route('/')
def index():
    """个人中心主页"""
    # 检查登录
    user_id = session.get('user_id')
    if not user_id:
        return redirect(url_for('login'))

    conn = get_db_connection()
    if not conn:
        # 如果数据库连接失败，返回错误页面或重试
        return render_template('error.html', message='数据库连接失败，请稍后重试。')

    cursor = conn.cursor(dictionary=True)  # 以字典形式返回结果

    # 1. 获取用户信息
    user_query = "SELECT user_id, username, email, role, creat_time FROM users WHERE user_id = %s"
    cursor.execute(user_query, (user_id,))
    user = cursor.fetchone()

    if not user:
        conn.close()
        return redirect(url_for('logout'))  # 用户不存在，退出登录

    # 2. 获取该用户的上传记录，按上传时间倒序
    uploads_query = """
        SELECT image_id, upload_time, status, image_url, detection_image, remark, mode, auditor, audit_time
        FROM uploads
        WHERE user_id = %s
        ORDER BY upload_time DESC
    """
    cursor.execute(uploads_query, (user_id,))
    uploads = cursor.fetchall()

    conn.close()
    return render_template('person.html', user=user, uploads=uploads)