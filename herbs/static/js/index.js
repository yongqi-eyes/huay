/* -------------- 1. 漂浮粒子 -------------- */
const canvas = document.getElementById('particle');
const ctx = canvas.getContext('2d');
let W, H, particles = [];

function resize() {
    W = canvas.width = innerWidth;
    H = canvas.height = innerHeight;
}
window.addEventListener('resize', resize);
resize();

class Particle {
    constructor() {
        this.x = Math.random() * W;
        this.y = Math.random() * H;
        this.size = Math.random() * 5 + 4;
        this.speedY = Math.random() * .3 - .15;
        this.speedX = Math.random() * .4 - .2;
        this.angle = 0;
    }

    update() {
        this.y += this.speedY;
        this.x += this.speedX;
        this.angle += .01;
        if (this.y < 0) this.y = H;
        if (this.x < 0) this.x = W;
        if (this.x > W) this.x = 0;
    }

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        ctx.fillStyle = 'rgba(93,140,101,.18)';
        ctx.fillRect(-this.size/2, -this.size/2, this.size, this.size);
        ctx.restore();
    }
}

function initParticles() {
    for (let i = 0; i < 60; i++) particles.push(new Particle());
}

function animateParticles() {
    ctx.clearRect(0, 0, W, H);
    particles.forEach(p => { p.update(); p.draw(); });
    requestAnimationFrame(animateParticles);
}

initParticles();
animateParticles();

/* -------------- 2. 登录交互 -------------- */
const form = document.getElementById('loginForm');
const errorTip = document.getElementById('errorTip');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const submitBtn = form.querySelector('button[type="submit"]');

// 输入框焦点效果
function setupInputEffects() {
    const inputs = document.querySelectorAll('.input-line');

    inputs.forEach(input => {
        const inputGroup = input.parentElement;

        input.addEventListener('focus', () => {
            inputGroup.classList.add('focused');
        });

        input.addEventListener('blur', () => {
            if (!input.value) {
                inputGroup.classList.remove('focused');
            }
        });

        // 检查初始值
        if (input.value) {
            inputGroup.classList.add('focused');
        }
    });
}

// 显示错误信息
function showError(msg) {
    errorTip.textContent = msg;
    errorTip.classList.add('show');

    // 3秒后自动隐藏错误信息
    setTimeout(() => {
        hideError();
    }, 5000);
}

// 隐藏错误信息
function hideError() {
    errorTip.classList.remove('show');
}

// 显示加载状态
function showLoading() {
    submitBtn.classList.add('btn-loading');
    submitBtn.disabled = true;
}

// 隐藏加载状态
function hideLoading() {
    submitBtn.classList.remove('btn-loading');
    submitBtn.disabled = false;
}

// 表单提交处理
form.addEventListener('submit', function(e) {
    e.preventDefault();

    const username = usernameInput.value.trim();
    const password = passwordInput.value.trim();

    // 客户端验证
    if (!username || !password) {
        showError('用户名和密码不能为空');
        return;
    }

    if (username.length < 3) {
        showError('用户名至少需要3个字符');
        return;
    }

    if (password.length < 6) {
        showError('密码至少需要6个字符');
        return;
    }

    // 显示加载状态
    showLoading();

    // 隐藏之前的错误信息
    hideError();

    // 提交表单到后端
    this.submit();
});

// 输入时隐藏错误信息
usernameInput.addEventListener('input', hideError);
passwordInput.addEventListener('input', hideError);

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    setupInputEffects();

    // 如果有错误信息，显示它
    if (errorTip.textContent.trim()) {
        errorTip.classList.add('show');
    }

    // 自动聚焦到用户名输入框
    usernameInput.focus();
});

// 键盘快捷键
document.addEventListener('keydown', function(e) {
    // Ctrl + Enter 提交表单
    if (e.ctrlKey && e.key === 'Enter') {
        form.dispatchEvent(new Event('submit'));
    }

    // Tab 键在表单元素间循环
    if (e.key === 'Tab') {
        const focusableElements = form.querySelectorAll('input, button, a');
        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        if (e.shiftKey) {
            if (document.activeElement === firstElement) {
                lastElement.focus();
                e.preventDefault();
            }
        } else {
            if (document.activeElement === lastElement) {
                firstElement.focus();
                e.preventDefault();
            }
        }
    }
});