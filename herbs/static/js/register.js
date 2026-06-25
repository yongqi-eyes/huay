const regForm = document.getElementById('regForm');
const errorTip = document.getElementById('errorTip');
const passwordInput = document.getElementById('password');
const password2Input = document.getElementById('password2');
const submitBtn = regForm.querySelector('button[type="submit"]');


// 密码强度检查
function checkPasswordStrength(password) {
    let strength = 0;

    if (password.length >= 8) strength++;
    if (/[a-z]/.test(password)) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[^a-zA-Z0-9]/.test(password)) strength++;

    return strength;
}

// 显示密码强度
function showPasswordStrength(password) {
    const strength = checkPasswordStrength(password);
    let strengthText = '';
    let strengthClass = '';

    if (password.length === 0) {
        strengthText = '';
    } else if (strength < 3) {
        strengthText = '密码强度：弱';
        strengthClass = 'strength-weak';
    } else if (strength < 5) {
        strengthText = '密码强度：中';
        strengthClass = 'strength-medium';
    } else {
        strengthText = '密码强度：强';
        strengthClass = 'strength-strong';
    }

    // 创建或更新强度提示
    let strengthElement = document.getElementById('passwordStrength');
    if (!strengthElement) {
        strengthElement = document.createElement('div');
        strengthElement.id = 'passwordStrength';
        strengthElement.className = 'password-strength';
        passwordInput.parentNode.appendChild(strengthElement);
    }

    strengthElement.textContent = strengthText;
    strengthElement.className = `password-strength ${strengthClass}`;
}

// 显示错误信息
function showError(msg) {
    errorTip.textContent = msg;
    errorTip.classList.add('show');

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
    submitBtn.textContent = '注册中...';
}

// 隐藏加载状态
function hideLoading() {
    submitBtn.classList.remove('btn-loading');
    submitBtn.disabled = false;
    submitBtn.textContent = '注册';
}

// 表单验证
function validateForm() {
    const username = regForm.username.value.trim();
    const email = regForm.email.value.trim();
    const password = regForm.password.value;
    const password2 = regForm.password2.value;
    const role = regForm.role.value;

    // 基本验证
    if (!username || !email || !password || !password2 || !role) {
        showError('请填写所有必填字段');
        return false;
    }

    // 用户名验证
    if (username.length < 3 || username.length > 20) {
        showError('用户名长度应在3-20个字符之间');
        return false;
    }

    if (!/^[a-zA-Z0-9_\u4e00-\u9fa5]+$/.test(username)) {
        showError('用户名只能包含中文、英文、数字和下划线');
        return false;
    }

    // 邮箱验证
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        showError('请输入有效的邮箱地址');
        return false;
    }

    // 密码验证
    if (password.length < 6) {
        showError('密码长度至少6位');
        return false;
    }

    if (password !== password2) {
        showError('两次输入的密码不一致');
        return false;
    }

    // 密码强度验证
    if (checkPasswordStrength(password) < 2) {
        showError('密码强度太弱，请包含字母和数字');
        return false;
    }

    return true;
}

// 实时密码强度显示
passwordInput.addEventListener('input', function() {
    showPasswordStrength(this.value);
    hideError();

    // 实时密码匹配检查
    if (password2Input.value && this.value !== password2Input.value) {
        password2Input.parentNode.classList.add('invalid');
    } else {
        password2Input.parentNode.classList.remove('invalid');
    }
});

password2Input.addEventListener('input', function() {
    if (passwordInput.value && this.value !== passwordInput.value) {
        this.parentNode.classList.add('invalid');
    } else {
        this.parentNode.classList.remove('invalid');
    }
    hideError();
});

// 输入时隐藏错误信息
regForm.username.addEventListener('input', hideError);
regForm.email.addEventListener('input', hideError);
regForm.role.addEventListener('change', hideError);

// 表单提交处理
regForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (!validateForm()) {
        return;
    }

    const formData = {
        username: regForm.username.value.trim(),
        email: regForm.email.value.trim(),
        password: regForm.password.value,
        role: regForm.role.value
    };

    showLoading();

    try {
        const response = await fetch('{{ url_for("register") }}', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(formData)
        });

        const result = await response.json();

        if (result.success) {
            alert('注册成功！即将跳转到登录页面');
            window.location.href = '{{ url_for("login") }}';
        } else {
            showError(result.message || '注册失败');
        }
    } catch (error) {
        console.error('注册错误:', error);
        showError('网络错误，请稍后重试');
    } finally {
        hideLoading();
    }
});

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    // 自动聚焦到用户名输入框
    regForm.username.focus();

    // 如果有错误信息，显示它
    if (errorTip.textContent.trim()) {
        errorTip.classList.add('show');
    }
});