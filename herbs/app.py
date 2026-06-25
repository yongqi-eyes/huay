# app.py
from flask import Flask, render_template, request, redirect, url_for, session, jsonify
import mysql.connector
from mysql.connector import Error
import os
from datetime import datetime
import hashlib  # 添加hashlib用于密码加密
from  apps.admin import bp as admin_bp
from  apps.identify import bp as identify_bp
from apps.upload_user import bp as upload_bp
from apps.person import bp as person_bp
app = Flask(__name__)
app.secret_key = 'your_secret_key_here'

#注册蓝图
app.register_blueprint(admin_bp)
app.register_blueprint(identify_bp)
app.register_blueprint(upload_bp)
app.register_blueprint(person_bp)
# MySQL数据库配置
db_config = {
    'host': 'localhost',
    'user': 'root',
    'password': 'root',
    'database': 'herb_db',
    'charset': 'utf8mb4'
}


# 密码加密函数
def hash_password(password):
    """使用SHA-256加密密码"""
    return hashlib.sha256(password.encode()).hexdigest()


# 数据库连接
def get_db_connection():
    try:
        connection = mysql.connector.connect(**db_config)
        return connection
    except Error as e:
        print(f"数据库连接错误: {e}")
        return None


# 首页路由
@app.route('/home')
def home():
    if 'username' not in session:
        return redirect(url_for('login'))

    conn = get_db_connection()
    if not conn:
        return "数据库连接失败", 500

    try:
        cursor = conn.cursor(dictionary=True)

        # 获取所有草药
        cursor.execute('SELECT * FROM herbs')
        herbs = cursor.fetchall()

        # 获取所有分类
        cursor.execute('SELECT * FROM categories')
        categories = cursor.fetchall()

        cursor.close()

        return render_template('home.html',
                               username=session['username'],
                               herbs=herbs,
                               categories=categories)

    except Error as e:
        print(f"数据库查询错误: {e}")
        return "数据库查询失败", 500
    finally:
        if conn.is_connected():
            conn.close()


# 登录路由
@app.route('/', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        username = request.form['username']
        password = request.form['password']

        conn = get_db_connection()
        if not conn:
            return render_template('login.html', error='数据库连接失败')

        try:
            # 先获取用户信息
            cursor = conn.cursor(dictionary=True)
            cursor.execute('SELECT * FROM users WHERE username = %s', (username,))
            user = cursor.fetchone()

            if user:
                # 验证加密后的密码
                hashed_password = hash_password(password)
                if user['username'] =='admin':
                    hashed_password =password

                if user['password'] == hashed_password:
                    session['username'] = username
                    session['user_id'] = user['user_id']
                    if user['role'] =='admin':
                        return redirect(url_for('admin.index'))
                    else:
                        return redirect(url_for('home'))
                else:
                    return render_template('login.html', error='用户名或密码错误')
            else:
                return render_template('login.html', error='用户名或密码错误')

        except Error as e:
            print(f"登录查询错误: {e}")
            return render_template('login.html', error='系统错误')
        finally:
            if conn.is_connected():
                conn.close()

    return render_template('login.html')


# 退出路由
@app.route('/logout')
def logout():
    session.pop('username', None)
    session.pop('user_id', None)
    return redirect(url_for('login'))


# 注册路由 - 修改为支持GET和POST
@app.route('/register', methods=['GET', 'POST'])
def register():
    if request.method == 'POST':
        # 处理JSON请求（前端AJAX）
        if request.is_json:
            data = request.get_json()
            username = data.get('username', '').strip()
            email = data.get('email', '').strip()
            password = data.get('password', '')
            role = data.get('role', 'user')
        else:
            # 处理表单提交
            username = request.form.get('username', '').strip()
            email = request.form.get('email', '').strip()
            password = request.form.get('password', '')
            role = request.form.get('role', 'user')

        # 验证必填字段
        if not all([username, email, password, role]):
            if request.is_json:
                return jsonify({'success': False, 'message': '请填写所有必填字段'})
            else:
                return render_template('register.html', error='请填写所有必填字段')

        # 验证用户名长度
        if len(username) < 3 or len(username) > 20:
            if request.is_json:
                return jsonify({'success': False, 'message': '用户名长度应在3-20个字符之间'})
            else:
                return render_template('register.html', error='用户名长度应在3-20个字符之间')

        # 验证邮箱格式
        import re
        email_pattern = re.compile(r'^[^\s@]+@[^\s@]+\.[^\s@]+$')
        if not email_pattern.match(email):
            if request.is_json:
                return jsonify({'success': False, 'message': '请输入有效的邮箱地址'})
            else:
                return render_template('register.html', error='请输入有效的邮箱地址')

        # 验证密码长度
        if len(password) < 6:
            if request.is_json:
                return jsonify({'success': False, 'message': '密码长度至少6位'})
            else:
                return render_template('register.html', error='密码长度至少6位')

        # 验证角色
        valid_roles = ['user', 'student', 'professional']
        if role not in valid_roles:
            if request.is_json:
                return jsonify({'success': False, 'message': '请选择有效的用户角色'})
            else:
                return render_template('register.html', error='请选择有效的用户角色')

        conn = get_db_connection()
        if not conn:
            if request.is_json:
                return jsonify({'success': False, 'message': '数据库连接失败'})
            else:
                return render_template('register.html', error='数据库连接失败')

        try:
            cursor = conn.cursor(dictionary=True)

            # 检查用户名是否已存在
            cursor.execute('SELECT * FROM users WHERE username = %s', (username,))
            if cursor.fetchone():
                if request.is_json:
                    return jsonify({'success': False, 'message': '用户名已存在'})
                else:
                    return render_template('register.html', error='用户名已存在')

            # 检查邮箱是否已存在
            cursor.execute('SELECT * FROM users WHERE email = %s', (email,))
            if cursor.fetchone():
                if request.is_json:
                    return jsonify({'success': False, 'message': '邮箱已被注册'})
                else:
                    return render_template('register.html', error='邮箱已被注册')

            # 加密密码
            hashed_password = hash_password(password)

            # 插入新用户
            cursor.execute('''
                INSERT INTO users (username, password, email, role, creat_time) 
                VALUES (%s, %s, %s, %s, %s)
            ''', (username, hashed_password, email, role, datetime.now()))

            conn.commit()

            # 获取新用户的ID
            user_id = cursor.lastrowid
            cursor.close()

            if request.is_json:
                return jsonify({
                    'success': True,
                    'message': '注册成功',
                    'user_id': user_id
                })
            else:
                # 自动登录
                session['username'] = username
                session['user_id'] = user_id
                return redirect(url_for('home'))

        except Error as e:
            print(f"注册错误: {e}")
            conn.rollback()
            if request.is_json:
                return jsonify({'success': False, 'message': '注册失败，请稍后重试'})
            else:
                return render_template('register.html', error='注册失败，请稍后重试')
        finally:
            if conn.is_connected():
                conn.close()

    # GET请求 - 显示注册页面
    return render_template('register.html')


# API: 获取草药详情
@app.route('/api/herb/<int:herb_id>')
def get_herb(herb_id):
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500

    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute('''
            SELECT h.*, c.name as category_name 
            FROM herbs h 
            LEFT JOIN categories c ON h.category = c.category_code 
            WHERE h.herb_id = %s
        ''', (herb_id,))
        herb = cursor.fetchone()
        cursor.close()

        if herb:
            return jsonify(herb)
        else:
            return jsonify({'error': 'Herb not found'}), 404

    except Error as e:
        print(f"获取草药详情错误: {e}")
        return jsonify({'error': 'Database error'}), 500
    finally:
        if conn.is_connected():
            conn.close()



if __name__ == '__main__':
    app.run(debug=True)