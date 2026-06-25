ALTER TABLE uploads MODIFY image_url VARCHAR(255);
ALTER TABLE herbs MODIFY image_url VARCHAR(255);
ALTER TABLE uploads ADD COLUMN detection_image VARCHAR(255) AFTER image_url;
ALTER TABLE uploads ADD COLUMN remark TEXT NULL COMMENT '用户反馈或审核备注' AFTER detection_image;
ALTER TABLE uploads
  ADD COLUMN mode VARCHAR(20) NULL COMMENT '图片上传模式' AFTER remark,
  ADD COLUMN auditor VARCHAR(50) NULL COMMENT '审核人账号' AFTER mode,
  ADD COLUMN audit_time datetime NULL COMMENT '审核时间' AFTER auditor;
ALTER TABLE users
MODIFY COLUMN role VARCHAR(50) NOT NULL;