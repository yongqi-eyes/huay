import cv2
import torch
import os
import numpy as np

os.environ['TORCH_HOME'] = r'D:\1graduation\1complete\herbs\hub'

REPO_DIR = r"D:\1graduation\1complete\herbs\hub\ultralytics_yolov5_master"
MODEL_PATH = r"D:\1graduation\1complete\herbs\static\models\best.pt"
IMG_PATH = r"D:\1graduation\1complete\herbs\static\images\uploads\baishao_6.jpg"
SAVE_DIR = r"D:\1graduation\1complete\herbs\static\images\already"

# 加载模型
model = torch.hub.load(REPO_DIR, 'custom', path=MODEL_PATH, source='local')
model.conf = 0.25  # 设置置信度阈值

# 进行预测
results = model(IMG_PATH)

# 方法1: 使用pandas接口获取检测结果
predictions = results.pandas().xyxy[0]  # 获取预测结果

# 读取原图
img = cv2.imread(IMG_PATH)

# 绘制检测框
for _, pred in predictions.iterrows():
    x1, y1, x2, y2 = int(pred['xmin']), int(pred['ymin']), int(pred['xmax']), int(pred['ymax'])
    conf = pred['confidence']
    cls_name = pred['name']

    # 绘制矩形框
    cv2.rectangle(img, (x1, y1), (x2, y2), (0, 255, 0), 5)

    # 绘制标签
    label = f"{cls_name} {conf:.2f}"
    cv2.putText(img, label, (x1, y1 - 10), cv2.FONT_HERSHEY_SIMPLEX, 4, (0, 255, 0), 5)

# 保存图片
name, ext = os.path.splitext(os.path.basename(IMG_PATH))
save_filename = f"{name}_detected{ext}"
save_path = os.path.join(SAVE_DIR, save_filename)
cv2.imwrite(save_path, img)
print(f"保存路径: {save_path}")
print(f"文件名: {save_filename}")