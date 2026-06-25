from aifc import Error
from turtledemo.chaos import g

import mysql
from flask import render_template, request, jsonify, current_app, Blueprint, session
import os
import torch
import cv2
from werkzeug.utils import secure_filename
from PIL import Image
import io
import base64
import uuid
from datetime import datetime
import tempfile

bp = Blueprint('identify', __name__, url_prefix='/identify')
# 获取项目根目录
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# 模型配置 - 使用基于项目根目录的绝对路径
REPO_DIR = os.path.join(BASE_DIR, 'hub', 'ultralytics_yolov5_master')
MODEL_PATH = os.path.join(BASE_DIR, 'static', 'models', 'best.pt')
UPLOAD_DIR = os.path.join(BASE_DIR, 'static', 'images', 'uploads')
SAVE_DIR = os.path.join(BASE_DIR, 'static', 'images', 'already')

# 创建必要的目录
os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(SAVE_DIR, exist_ok=True)

# 全局变量存储模型
model = None
detected_image_path = ""

# MySQL数据库配置
db_config = {
    'host': 'localhost',
    'user': 'root',
    'password': 'root',
    'database': 'herb_db',
    'charset': 'utf8mb4'
}


def get_db_connection():
    """获取数据库连接"""
    try:
        connection = mysql.connector.connect(**db_config)
        return connection
    except mysql.connector.Error as e:
        print(f"数据库连接错误: {e}")
        return None


@bp.route('/')
def index():
    """识别页面"""
    return render_template('identify.html')


@bp.route('/analyze', methods=['POST'])
def analyze_image():
    """分析上传的图片或实时摄像头截图"""
    try:
        ensure_directories()

        if 'image' not in request.files and 'image_data' not in request.form:
            return jsonify({'success': False, 'message': '没有上传图片或图片数据'})

        file_path = None
        unique_filename = None
        mode = request.form.get('mode', 'image')

        # 处理文件上传
        if 'image' in request.files:
            file = request.files['image']
            if file.filename == '':
                return jsonify({'success': False, 'message': '没有选择文件'})

            # 实时识别模式：不保存原始图片，直接处理
            if mode == 'realtime':
                # 读取文件内容到内存
                file_content = file.read()

                # 使用临时文件处理
                with tempfile.NamedTemporaryFile(delete=False, suffix='.jpg') as tmp_file:
                    tmp_file.write(file_content)
                    tmp_file_path = tmp_file.name

                # 识别中草药
                herb_result, error = recognize_herb(tmp_file_path)

                # 删除临时文件
                try:
                    os.unlink(tmp_file_path)
                except Exception as e:
                    print(f"删除临时文件失败: {e}")

                if error:
                    return jsonify({'success': False, 'message': error})

                # 构建返回数据
                response_data = {
                    'success': True,
                    'message': '识别成功',
                    'herb': herb_result,
                    'uploaded_image': '',  # 实时识别不上传原始图片
                    'detected_image': herb_result.get('detected_image', '')
                }

                return jsonify(response_data)

            else:
                # 图片和视频模式：保存文件
                filename = secure_filename(file.filename)
                name, ext = os.path.splitext(filename)
                unique_filename = f"{name}_{uuid.uuid4().hex[:8]}.jpg"
                file_path = os.path.join(UPLOAD_DIR, unique_filename)
                file.save(file_path)

        # 处理Base64数据（实时摄像头）- 此路径现在应该不会走，因为前端使用Blob上传
        elif 'image_data' in request.form and mode == 'realtime':
            image_data = request.form['image_data']
            if image_data.startswith('data:image'):
                image_data = image_data.split(',')[1]

            # 解码Base64
            image_bytes = base64.b64decode(image_data)
            image = Image.open(io.BytesIO(image_bytes))

            # 使用临时文件
            with tempfile.NamedTemporaryFile(delete=False, suffix='.jpg') as tmp_file:
                image.save(tmp_file, format='JPEG')
                tmp_file_path = tmp_file.name

            # 识别中草药
            herb_result, error = recognize_herb(tmp_file_path)

            # 删除临时文件
            try:
                os.unlink(tmp_file_path)
            except Exception as e:
                print(f"删除临时文件失败: {e}")

            if error:
                return jsonify({'success': False, 'message': error})

            # 构建返回数据
            response_data = {
                'success': True,
                'message': '识别成功',
                'herb': herb_result,
                'uploaded_image': '',  # 实时识别不上传原始图片
                'detected_image': herb_result.get('detected_image', '')
            }

            return jsonify(response_data)

        # 获取识别模式（对于图片和视频模式）
        if mode == 'video':
            herb_result, error = process_video(file_path)
        else:
            herb_result, error = recognize_herb(file_path)

        if error:
            return jsonify({'success': False, 'message': error})

        # 构建返回给前端的相对路径
        uploaded_image_url = f"static/images/uploads/{unique_filename}"
        detected_image_url = herb_result.get('detected_image', uploaded_image_url)

        response_data = {
            'success': True,
            'message': '识别成功',
            'herb': herb_result,
            'uploaded_image': uploaded_image_url,
            'detected_image': detected_image_url
        }

        # 保存上传记录到数据库（排除实时识别模式）
        if mode != 'realtime' and 'user_id' in session and unique_filename:
            conn = get_db_connection()
            mode="识别记录"
            if conn:
                try:
                    cur = conn.cursor()
                    cur.execute('''
                        INSERT INTO uploads (user_id, upload_time, image_url, detection_image,mode)
                        VALUES (%s, NOW(), %s, %s,%s)
                    ''', (session['user_id'], uploaded_image_url, detected_image_url,mode))
                    conn.commit()
                    cur.close()
                except Exception as e:
                    print(f"插入上传记录失败: {e}")
                finally:
                    conn.close()

        return jsonify(response_data)

    except Exception as e:
        return jsonify({'success': False, 'message': f'识别过程中出现错误: {str(e)}'})


@bp.route('/herbs')
def get_all_herbs():
    """获取所有中草药列表（用于调试）"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': '数据库连接失败'})

    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute('SELECT * FROM herbs')
        herbs = cursor.fetchall()

        herbs_list = []
        for herb in herbs:
            herbs_list.append({
                'herb_id': herb['herb_id'],
                'name': herb['name'],
                'efficacy': herb['efficacy'],
                'category': herb['category'],
                'description': herb['description'],
                'image_url': herb['image_url']
            })

        return jsonify(herbs_list)
    except Exception as e:
        return jsonify({'error': f'查询失败: {str(e)}'})
    finally:
        conn.close()


def load_model():
    """加载YOLOv5模型"""
    global model
    if model is None:
        try:
            # 使用绝对路径加载模型
            model = torch.hub.load(REPO_DIR, 'custom', path=MODEL_PATH, source='local')
            model.conf = 0.25
            model.iou = 0.45
            print("YOLOv5模型加载成功")
        except Exception as e:
            print(f"模型加载失败: {e}")
            model = None
    return model


def ensure_directories():
    """确保必要的目录存在"""
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    os.makedirs(SAVE_DIR, exist_ok=True)


def recognize_herb(image_path):
    """使用YOLOv5模型识别中草药"""
    try:
        # 加载模型
        model = load_model()
        if model is None:
            return None, "模型加载失败"

        # 使用模型进行预测
        results = model(image_path)

        # 解析结果
        predictions = results.pandas().xyxy[0]  # 获取预测结果

        if len(predictions) == 0:
            return None, "未识别到中草药"

        # 获取置信度最高的检测结果
        best_prediction = predictions.loc[predictions['confidence'].idxmax()]
        herb_name = best_prediction['name']
        confidence = round(best_prediction['confidence'] * 100, 2)

        # 从数据库查询中草药详细信息
        conn = get_db_connection()
        if not conn:
            return None, "数据库连接失败"

        try:
            cursor = conn.cursor(dictionary=True)
            cursor.execute('SELECT * FROM herbs WHERE pinyin = %s', (herb_name,))
            herb_data = cursor.fetchone()

            if herb_data:
                herb_info = {
                    'herb_id': herb_data['herb_id'],
                    'name': herb_data['name'],
                    'efficacy': herb_data['efficacy'],
                    'category': herb_data['category'],
                    'description': herb_data['description'],
                    'image_url': herb_data['image_url'],
                    'confidence': confidence,
                    'bbox': {
                        'xmin': int(best_prediction['xmin']),
                        'ymin': int(best_prediction['ymin']),
                        'xmax': int(best_prediction['xmax']),
                        'ymax': int(best_prediction['ymax'])
                    }
                }
            else:
                herb_info = {
                    'name': herb_name,
                    'efficacy': '未知',
                    'category': '未知',
                    'description': '数据库中没有找到该中草药的详细信息',
                    'confidence': confidence
                }

            # 保存检测结果图片（只保存带检测框的图片）
            detected_image_path = save_detection_result_enhanced(image_path, results, herb_info)
            herb_info['detected_image'] = detected_image_path

            return herb_info, None

        except Exception as e:
            return None, f"数据库查询失败: {str(e)}"
        finally:
            conn.close()

    except Exception as e:
        return None, f"识别过程中出现错误: {str(e)}"


def save_detection_result_enhanced(image_path, results, detection_info):
    """增强的保存检测结果图片方法 - 使用更粗的线框和更大的字体"""
    try:
        # 确保保存目录存在
        os.makedirs(SAVE_DIR, exist_ok=True)

        # 生成保存文件名（使用UUID，避免重复）
        random_name = str(uuid.uuid4().hex)[:8]
        save_filename = f"{random_name}_detected.jpg"
        save_path = os.path.join(SAVE_DIR, save_filename)

        # 读取原图
        img = cv2.imread(image_path)
        if img is None:
            print("无法读取原图")
            return ""

        # 获取图片尺寸，用于动态调整线粗和字体大小
        img_height, img_width = img.shape[:2]

        # 根据图片大小动态调整线粗和字体
        line_thickness = max(6, int(min(img_width, img_height) / 100))  # 最小6，根据图片大小调整
        font_scale = max(1.2, min(img_width, img_height) / 500)  # 最小1.2，根据图片大小调整
        font_thickness = max(3, int(min(img_width, img_height) / 200))  # 最小3，根据图片大小调整

        # 获取预测结果
        predictions = results.pandas().xyxy[0]

        # 绘制所有检测框
        for _, pred in predictions.iterrows():
            x1, y1, x2, y2 = int(pred['xmin']), int(pred['ymin']), int(pred['xmax']), int(pred['ymax'])
            conf = pred['confidence']
            cls_name = pred['name']

            # 绘制超粗矩形框 - 绿色
            cv2.rectangle(img, (x1, y1), (x2, y2), (0, 255, 0), line_thickness)

            # 绘制标签背景
            label = f"{cls_name} {conf:.2f}"
            (text_width, text_height), baseline = cv2.getTextSize(
                label, cv2.FONT_HERSHEY_SIMPLEX, font_scale, font_thickness)

            # 绘制标签背景矩形 - 绿色背景
            cv2.rectangle(img,
                          (x1, y1 - text_height - 15),
                          (x1 + text_width, y1),
                          (0, 255, 0), -1)  # -1 表示填充

            # 绘制特大标签文字 - 白色文字
            cv2.putText(img, label,
                        (x1, y1 - 10),
                        cv2.FONT_HERSHEY_SIMPLEX, font_scale,
                        (255, 255, 255), font_thickness)

        # 保存图片
        cv2.imwrite(save_path, img)

        # 返回相对路径给前端
        return f"static/images/already/{save_filename}"

    except Exception as e:
        print(f"保存检测结果失败: {e}")
        return ""


def process_video(video_path):
    """处理视频文件，识别其中的中草药"""
    try:
        model = load_model()
        if model is None:
            return None, "模型加载失败"

        # 打开视频文件
        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            return None, "无法打开视频文件"

        herb_detections = {}
        frame_count = 0

        # 每隔10帧处理一帧，避免处理所有帧
        while True:
            ret, frame = cap.read()
            if not ret:
                break

            frame_count += 1
            if frame_count % 10 != 0:
                continue

            # 将帧转换为RGB
            frame_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)

            # 使用模型进行预测
            results = model(frame_rgb)
            predictions = results.pandas().xyxy[0]

            # 处理检测结果
            for _, pred in predictions.iterrows():
                herb_name = pred['name']
                confidence = round(pred['confidence'] * 100, 2)

                if herb_name not in herb_detections:
                    herb_detections[herb_name] = {
                        'count': 0,
                        'max_confidence': confidence,
                        'first_detection': frame_count
                    }

                herb_detections[herb_name]['count'] += 1
                herb_detections[herb_name]['max_confidence'] = max(
                    herb_detections[herb_name]['max_confidence'], confidence
                )

        cap.release()

        if not herb_detections:
            return None, "视频中未识别到中草药"

        # 获取数据库信息
        conn = get_db_connection()
        if not conn:
            return None, "数据库连接失败"

        try:
            cursor = conn.cursor(dictionary=True)

            results_list = []
            for herb_name, detection_info in herb_detections.items():
                cursor.execute('SELECT * FROM herbs WHERE name = %s', (herb_name,))
                herb_data = cursor.fetchone()

                if herb_data:
                    results_list.append({
                        'name': herb_data['name'],
                        'efficacy': herb_data['efficacy'],
                        'category': herb_data['category'],
                        'description': herb_data['description'],
                        'confidence': detection_info['max_confidence'],
                        'detection_count': detection_info['count'],
                        'first_appearance': detection_info['first_detection']
                    })
                else:
                    results_list.append({
                        'name': herb_name,
                        'efficacy': '未知',
                        'category': '未知',
                        'description': '数据库中没有找到该中草药的详细信息',
                        'confidence': detection_info['max_confidence'],
                        'detection_count': detection_info['count'],
                        'first_appearance': detection_info['first_detection']
                    })

            return results_list, None

        except Exception as e:
            return None, f"数据库查询失败: {str(e)}"
        finally:
            conn.close()

    except Exception as e:
        return None, f"视频处理失败: {str(e)}"