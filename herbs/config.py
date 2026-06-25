import os
from datetime import timedelta


class Config:
    """基础配置类"""
    # 安全密钥
    SECRET_KEY = os.environ.get('SECRET_KEY') or 'herb-identification-secret-key-2024'

    # 文件上传配置
    UPLOAD_FOLDER = 'static/images/uploads'
    MAX_CONTENT_LENGTH = 16 * 1024 * 1024  # 16MB
    ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif'}

    # 模型配置
    MODEL_PATH = 'static/models/best.pt'

    # 数据库配置 (SQLite for development)
    SQLALCHEMY_DATABASE_URI = os.environ.get('DATABASE_URL') or 'sqlite:///herb_system.db'
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # 会话配置
    PERMANENT_SESSION_LIFETIME = timedelta(days=7)


class DevelopmentConfig(Config):
    """开发环境配置"""
    DEBUG = True
    TESTING = False


class ProductionConfig(Config):
    """生产环境配置"""
    DEBUG = False
    TESTING = False


# 配置映射
config = {
    'development': DevelopmentConfig,
    'production': ProductionConfig,
    'default': DevelopmentConfig
}
# # 数据库配置
# SQLALCHEMY_DATABASE_URI = (
#     "mysql+pymysql://{user}:{pwd}@{host}:{port}/{db}?charset=utf8mb4"
# ).format(
#     user=os.getenv("DB_USER", "root"),
#     pwd=os.getenv("DB_PWD", "root"),
#     host=os.getenv("DB_HOST", "127.0.0.1"),
#     port=os.getenv("DB_PORT", "3306"),
#     db=os.getenv("DB_NAME", "herb_db")
# )
# SQLALCHEMY_TRACK_MODIFICATIONS = False
# SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True}   # 官方推荐的「心跳」