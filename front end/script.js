// ========== إعدادات API ========== //
const API_BASE = 'http://localhost:5000/api';

// إنشاء session ID فريد للمستخدم
const getSessionId = () => {
    let sessionId = localStorage.getItem('magicIdea_sessionId');
    if (!sessionId) {
        sessionId = 'session-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
        localStorage.setItem('magicIdea_sessionId', sessionId);
    }
    return sessionId;
};

// ========== نظام إدارة المستخدمين ========== //
let currentUser = null;
let userToken = null;


// ✅ تحديث دالة checkUserAuth
function checkUserAuth() {
    const savedToken = localStorage.getItem('userToken');
    const savedUser = localStorage.getItem('userData');
    
    if (savedToken && savedUser) {
        userToken = savedToken;
        currentUser = JSON.parse(savedUser);
        updateAuthUI();
        
        // ✅ جديد: تحميل البيانات عند تسجيل الدخول
        loadUserOrders();
        loadUserMessages();
    }
}
// تحديث واجهة المستخدم
function updateAuthUI() {
    const authButtons = document.getElementById('auth-buttons');
    const userMenu = document.getElementById('user-menu');
    const userName = document.getElementById('user-name');

    if (currentUser) {
        authButtons.classList.add('hidden');
        userMenu.classList.remove('hidden');
        userName.textContent = currentUser.name;
        updateProfileForm();
        setupCheckoutAutoFill(); // ⭐ جديد: إعداد التعبئة التلقائية
    } else {
        authButtons.classList.remove('hidden');
        userMenu.classList.add('hidden');
    }
}

// تحديث نموذج الملف الشخصي
function updateProfileForm() {
    if (document.getElementById('profile-name') && currentUser) {
        document.getElementById('profile-name').value = currentUser.name;
        document.getElementById('profile-email').value = currentUser.email;
        document.getElementById('profile-phone').value = currentUser.phone;
    }
}

// ⭐ جديد: إعداد التعبئة التلقائية لصفحة إتمام الطلب
function setupCheckoutAutoFill() {
    const checkoutPage = document.getElementById('checkout');
    if (checkoutPage && currentUser) {
        const observer = new MutationObserver(function(mutations) {
            mutations.forEach(function(mutation) {
                if (!mutation.target.classList.contains('hidden')) {
                    // تعبئة الحقول تلقائيًا
                    document.getElementById('full-name').value = currentUser.name;
                    document.getElementById('phone').value = currentUser.phone;
                    
                    // جعل الحقول للقراءة فقط
                    document.getElementById('full-name').readOnly = true;
                    document.getElementById('phone').readOnly = true;
                    
                    showNotification('تم تعبئة بياناتك تلقائيًا من حسابك', 'info');
                }
            });
        });
        
        observer.observe(checkoutPage, { attributes: true, attributeFilter: ['class'] });
    }
}

// ⭐ جديد: إعداد التعبئة التلقائية لصفحة اتصل بنا
function setupContactAutoFill() {
    const contactPage = document.getElementById('contact');
    if (contactPage && currentUser) {
        const observer = new MutationObserver(function(mutations) {
            mutations.forEach(function(mutation) {
                if (!mutation.target.classList.contains('hidden')) {
                    // تعبئة الحقول تلقائيًا
                    document.getElementById('contact-name').value = currentUser.name;
                    document.getElementById('contact-email').value = currentUser.email;
                    
                    // جعل الحقول للقراءة فقط
                    document.getElementById('contact-name').readOnly = true;
                    document.getElementById('contact-email').readOnly = true;
                    
                    showNotification('تم تعبئة بياناتك تلقائيًا', 'info');
                }
            });
        });
        
        observer.observe(contactPage, { attributes: true, attributeFilter: ['class'] });
    }
}

// ✅ تسجيل الدخول - محدث للعمل مع الباك إند
async function handleLogin(email, password) {
    try {
        const response = await fetch(`${API_BASE}/users/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (data.success) {
            currentUser = data.user;
            userToken = data.token;
            
            localStorage.setItem('userToken', userToken);
            localStorage.setItem('userData', JSON.stringify(data.user));
            
            updateAuthUI();
            showNotification('تم تسجيل الدخول بنجاح!', 'success');
            
            // ⭐ جديد: إعداد التعبئة التلقائية بعد التسجيل
            setupCheckoutAutoFill();
            setupContactAutoFill();
            
            return true;
        } else {
            showNotification(data.error || 'خطأ في تسجيل الدخول', 'error');
            return false;
        }
    } catch (error) {
        console.error('Login error:', error);
        showNotification('خطأ في الاتصال بالخادم', 'error');
        return false;
    }
}

// ✅ إنشاء حساب جديد - محدث للعمل مع الباك إند
async function handleRegister(userData) {
    try {
        const response = await fetch(`${API_BASE}/users/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(userData)
        });

        const data = await response.json();

        if (data.success) {
            showNotification('تم إنشاء الحساب بنجاح! يرجى تسجيل الدخول', 'success');
            return true;
        } else {
            showNotification(data.error || 'خطأ في إنشاء الحساب', 'error');
            return false;
        }
    } catch (error) {
        console.error('Register error:', error);
        showNotification('خطأ في الاتصال بالخادم', 'error');
        return false;
    }
}

// ✅ تحديث الملف الشخصي - محدث للعمل مع الباك إند
async function updateProfile(profileData) {
    try {
        const response = await fetch(`${API_BASE}/users/profile`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${userToken}`
            },
            body: JSON.stringify(profileData)
        });

        const data = await response.json();

        if (data.success) {
            currentUser = data.user;
            localStorage.setItem('userData', JSON.stringify(data.user));
            updateAuthUI();
            showNotification('تم تحديث الملف الشخصي بنجاح', 'success');
            return true;
        } else {
            showNotification(data.error || 'خطأ في التحديث', 'error');
            return false;
        }
    } catch (error) {
        console.error('Update profile error:', error);
        showNotification('خطأ في الاتصال بالخادم', 'error');
        return false;
    }
}

// ✅ تسجيل الخروج
function logoutUser() {
    currentUser = null;
    userToken = null;
    localStorage.removeItem('userToken');
    localStorage.removeItem('userData');
    updateAuthUI();
    showNotification('تم تسجيل الخروج بنجاح', 'success');
    showPage('home');
}

// ✅ تحميل طلبات المستخدم - محدث للعمل مع الباك إند
async function loadUserOrders() {
    if (!currentUser) return;

    try {
        const response = await fetch(`${API_BASE}/orders/my-orders`, {
            headers: { 'Authorization': `Bearer ${userToken}` }
        });

        const data = await response.json();

        if (data.success) {
            displayUserOrders(data.orders);
        } else {
            displayUserOrders([]);
        }
    } catch (error) {
        console.error('Load orders error:', error);
        displayUserOrders([]);
    }
}
// ✅ جديد: تحميل طلبات المستخدم
async function loadUserOrders() {
    if (!currentUser) return;

    try {
        const response = await fetch(`${API_BASE}/orders/my-orders`, {
            headers: { 
                'Authorization': `Bearer ${userToken}`,
                'Content-Type': 'application/json'
            }
        });

        const data = await response.json();

        if (data.success) {
            displayUserOrders(data.orders);
        } else {
            console.error('Error loading orders:', data.error);
            displayUserOrders([]);
        }
    } catch (error) {
        console.error('Error loading user orders:', error);
        displayUserOrders([]);
    }
}

// ✅ جديد: عرض طلبات المستخدم
function displayUserOrders(orders) {
    const ordersList = document.getElementById('user-orders-list');
    const allOrdersList = document.getElementById('orders-list');
    
    if (!orders || orders.length === 0) {
        const emptyMsg = `
            <div style="text-align: center; padding: 3rem; color: #6b7280;">
                <i class="fas fa-shopping-cart" style="font-size: 3rem; margin-bottom: 1rem; opacity: 0.5;"></i>
                <p style="font-size: 1.1rem;">لا توجد طلبات سابقة</p>
                <p style="font-size: 0.9rem; margin-top: 0.5rem;">سيظهر هنا تاريخ طلباتك بعد إتمام أول عملية شراء</p>
            </div>
        `;
        if (ordersList) ordersList.innerHTML = emptyMsg;
        if (allOrdersList) allOrdersList.innerHTML = emptyMsg;
        return;
    }

    const ordersHTML = orders.map(order => {
        const statusText = getOrderStatusText(order.status);
        const statusClass = getOrderStatusClass(order.status);
        const itemsCount = order.items_count || order.items?.length || 0;
        
        return `
            <div class="order-card" onclick="viewOrderDetails(${order.id})" 
                 style="background: white; padding: 1.5rem; border-radius: 12px; margin-bottom: 1rem; 
                        border-right: 4px solid var(--primary); box-shadow: 0 2px 4px rgba(0,0,0,0.1);
                        cursor: pointer; transition: all 0.3s ease;">
                <div class="order-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
                    <div>
                        <h4 style="margin: 0; color: var(--dark);">طلب #${order.order_number}</h4>
                        <p style="margin: 0.3rem 0 0 0; color: #6b7280; font-size: 0.9rem;">
                            ${itemsCount} منتج | ${new Date(order.created_at).toLocaleDateString('ar-EG')}
                        </p>
                    </div>
                    <span class="order-status ${statusClass}" 
                          style="padding: 0.4rem 1rem; border-radius: 20px; font-size: 0.85rem; font-weight: 600;">
                        ${statusText}
                    </span>
                </div>
                <div class="order-details" style="display: flex; justify-content: space-between; align-items: center;">
                    <p style="margin: 0; font-size: 1.1rem; font-weight: 600; color: var(--primary);">
                        ${order.total_amount} ر.س
                    </p>
                    <button class="btn-view-details" 
                            style="background: none; border: 1px solid var(--primary); color: var(--primary); 
                                   padding: 0.5rem 1rem; border-radius: 6px; font-size: 0.9rem; cursor: pointer;">
                        <i class="fas fa-eye"></i> عرض التفاصيل
                    </button>
                </div>
            </div>
        `;
    }).join('');

    if (ordersList) ordersList.innerHTML = ordersHTML;
    if (allOrdersList) allOrdersList.innerHTML = ordersHTML;
}

// ✅ جديد: تحميل رسائل المستخدم
async function loadUserMessages() {
    if (!currentUser) return;

    try {
        const response = await fetch(`${API_BASE}/messages/contact/user`, {
            headers: { 
                'Authorization': `Bearer ${userToken}`,
                'Content-Type': 'application/json'
            }
        });

        const data = await response.json();

        if (data.success) {
            displayUserMessages(data.messages);
        } else {
            console.error('Error loading messages:', data.error);
            displayUserMessages([]);
        }
    } catch (error) {
        console.error('Error loading user messages:', error);
        displayUserMessages([]);
    }
}

// ✅ جديد: عرض رسائل المستخدم
function displayUserMessages(messages) {
    const messagesList = document.getElementById('messages-list');
    const previousMessagesList = document.getElementById('previous-messages-list');
    
    if (!messages || messages.length === 0) {
        const emptyMsg = `
            <div style="text-align: center; padding: 3rem; color: #6b7280;">
                <i class="fas fa-envelope" style="font-size: 3rem; margin-bottom: 1rem; opacity: 0.5;"></i>
                <p style="font-size: 1.1rem;">لا توجد رسائل سابقة</p>
                <p style="font-size: 0.9rem; margin-top: 0.5rem;">سيظهر هنا تاريخ مراسلاتك مع الإدارة</p>
            </div>
        `;
        if (messagesList) messagesList.innerHTML = emptyMsg;
        if (previousMessagesList) previousMessagesList.innerHTML = emptyMsg;
        return;
    }

    const messagesHTML = messages.map(message => {
        const statusText = getMessageStatusText(message.status);
        const statusClass = getMessageStatusClass(message.status);
        
        return `
            <div class="message-card" 
                 style="background: white; padding: 1.5rem; border-radius: 12px; margin-bottom: 1rem; 
                        border: 1px solid #e5e7eb; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
                <div class="message-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
                    <div>
                        <h4 style="margin: 0; color: var(--dark);">رسالة بتاريخ ${new Date(message.created_at).toLocaleDateString('ar-EG')}</h4>
                        <p style="margin: 0.3rem 0 0 0; color: #6b7280; font-size: 0.9rem;">
                            ${message.subject || 'رسالة إلى الإدارة'}
                        </p>
                    </div>
                    <span class="message-status ${statusClass}" 
                          style="padding: 0.3rem 0.8rem; border-radius: 20px; font-size: 0.8rem; font-weight: 600;">
                        ${statusText}
                    </span>
                </div>
                
                <div class="message-content" style="margin-bottom: 1rem;">
                    <p style="margin: 0; color: #374151; line-height: 1.6;">${message.message}</p>
                </div>

                ${message.admin_reply ? `
                <div class="admin-reply" 
                     style="background: #f0f9ff; padding: 1rem; border-radius: 8px; border-right: 3px solid var(--primary); margin-top: 1rem;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
                        <strong style="color: var(--primary);">
                            <i class="fas fa-reply"></i> رد الإدارة
                        </strong>
                        <small style="color: #6b7280;">
                            ${new Date(message.replied_at).toLocaleDateString('ar-EG')}
                        </small>
                    </div>
                    <p style="margin: 0; color: #374151; line-height: 1.6;">${message.admin_reply}</p>
                </div>
                ` : ''}
            </div>
        `;
    }).join('');

    if (messagesList) messagesList.innerHTML = messagesHTML;
    if (previousMessagesList) previousMessagesList.innerHTML = messagesHTML;
}

// ✅ جديد: دوال مساعدة للحالة
function getOrderStatusText(status) {
    const statusMap = {
        'pending': 'قيد الانتظار',
        'confirmed': 'تم التأكيد',
        'shipped': 'تم الشحن',
        'delivered': 'تم التوصيل',
        'cancelled': 'ملغى'
    };
    return statusMap[status] || status;
}

function getOrderStatusClass(status) {
    const classMap = {
        'pending': 'status-pending',
        'confirmed': 'status-confirmed', 
        'shipped': 'status-shipped',
        'delivered': 'status-delivered',
        'cancelled': 'status-cancelled'
    };
    return classMap[status] || 'status-pending';
}

function getMessageStatusText(status) {
    const statusMap = {
        'new': 'جديدة',
        'replied': 'تم الرد',
        'closed': 'مغلقة'
    };
    return statusMap[status] || status;
}

function getMessageStatusClass(status) {
    const classMap = {
        'new': 'badge-warning',
        'replied': 'badge-success',
        'closed': 'badge-info'
    };
    return classMap[status] || 'badge-info';
}

// ✅ جديد: عرض تفاصيل الطلب
async function viewOrderDetails(orderId) {
    try {
        const response = await fetch(`${API_BASE}/orders/${orderId}`, {
            headers: { 
                'Authorization': `Bearer ${userToken}`,
                'Content-Type': 'application/json'
            }
        });

        const data = await response.json();

        if (data.success) {
            showOrderDetailsModal(data.order);
        } else {
            showNotification('خطأ في تحميل تفاصيل الطلب', 'error');
        }
    } catch (error) {
        console.error('Error loading order details:', error);
        showNotification('خطأ في تحميل تفاصيل الطلب', 'error');
    }
}

// ✅ جديد: عرض modal تفاصيل الطلب
function showOrderDetailsModal(order) {
    const modalHTML = `
        <div class="modal" style="position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); display: flex; justify-content: center; align-items: center; z-index: 1000;">
            <div class="modal-content" style="background: white; border-radius: 12px; width: 90%; max-width: 800px; max-height: 90vh; overflow-y: auto;">
                <div class="modal-header" style="padding: 1.5rem; border-bottom: 1px solid #e5e7eb; display: flex; justify-content: space-between; align-items: center;">
                    <h3 style="margin: 0; color: var(--dark);">
                        <i class="fas fa-shopping-cart"></i> تفاصيل الطلب #${order.order_number}
                    </h3>
                    <button onclick="closeModal()" style="background: none; border: none; font-size: 1.5rem; cursor: pointer; color: #6b7280;">×</button>
                </div>
                <div class="modal-body" style="padding: 1.5rem;">
                    ${renderOrderDetails(order)}
                </div>
            </div>
        </div>
    `;
    
    // إضافة الـ modal إلى body
    const modalContainer = document.createElement('div');
    modalContainer.innerHTML = modalHTML;
    document.body.appendChild(modalContainer);
    
    // منع التمرير خلف الـ modal
    document.body.style.overflow = 'hidden';
}

// ✅ جديد: عرض تفاصيل الطلب
function renderOrderDetails(order) {
    const itemsHTML = order.items && order.items.length > 0 
        ? order.items.map(item => `
            <tr>
                <td style="padding: 0.75rem; border-bottom: 1px solid #e5e7eb;">
                    <div style="display: flex; align-items: center; gap: 1rem;">
                        <img src="${item.image || item.product_image}" alt="${item.product_name}" 
                             style="width: 50px; height: 50px; object-fit: cover; border-radius: 6px;">
                        <span>${item.product_name}</span>
                    </div>
                </td>
                <td style="padding: 0.75rem; border-bottom: 1px solid #e5e7eb; text-align: center;">${item.quantity}</td>
                <td style="padding: 0.75rem; border-bottom: 1px solid #e5e7eb;">${item.product_price} ر.س</td>
                <td style="padding: 0.75rem; border-bottom: 1px solid #e5e7eb;">${(item.quantity * item.product_price).toFixed(2)} ر.س</td>
            </tr>
        `).join('')
        : '<tr><td colspan="4" style="text-align: center; padding: 2rem;">لا توجد عناصر</td></tr>';

    return `
        <div class="order-details-container">
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem; margin-bottom: 2rem;">
                <div class="customer-info" style="background: #f8fafc; padding: 1.5rem; border-radius: 8px;">
                    <h4 style="margin: 0 0 1rem 0; color: var(--dark);">
                        <i class="fas fa-user"></i> معلومات العميل
                    </h4>
                    <p><strong>الاسم:</strong> ${order.user_name}</p>
                    <p><strong>الهاتف:</strong> ${order.user_phone}</p>
                    <p><strong>العنوان:</strong> ${order.user_address}</p>
                    <p><strong>المدينة:</strong> ${order.city}</p>
                </div>
                
                <div class="order-info" style="background: #f8fafc; padding: 1.5rem; border-radius: 8px;">
                    <h4 style="margin: 0 0 1rem 0; color: var(--dark);">
                        <i class="fas fa-info-circle"></i> معلومات الطلب
                    </h4>
                    <p><strong>رقم الطلب:</strong> ${order.order_number}</p>
                    <p><strong>طريقة الدفع:</strong> ${getPaymentMethodText(order.payment_method)}</p>
                    <p><strong>الحالة:</strong> <span class="${getOrderStatusClass(order.status)}">${getOrderStatusText(order.status)}</span></p>
                    <p><strong>التاريخ:</strong> ${new Date(order.created_at).toLocaleString('ar-EG')}</p>
                </div>
            </div>

            <div class="order-items" style="margin-bottom: 2rem;">
                <h4 style="margin: 0 0 1rem 0; color: var(--dark);">
                    <i class="fas fa-box"></i> عناصر الطلب (${order.items ? order.items.length : 0})
                </h4>
                <table style="width: 100%; border-collapse: collapse;">
                    <thead>
                        <tr style="background: #f8fafc;">
                            <th style="padding: 0.75rem; text-align: right; border-bottom: 2px solid #e5e7eb;">المنتج</th>
                            <th style="padding: 0.75rem; text-align: center; border-bottom: 2px solid #e5e7eb;">الكمية</th>
                            <th style="padding: 0.75rem; text-align: right; border-bottom: 2px solid #e5e7eb;">سعر الوحدة</th>
                            <th style="padding: 0.75rem; text-align: right; border-bottom: 2px solid #e5e7eb;">المجموع</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${itemsHTML}
                    </tbody>
                    <tfoot>
                        <tr style="background: #f8fafc;">
                            <td colspan="3" style="padding: 0.75rem; text-align: left; border-top: 2px solid #e5e7eb;">
                                <strong>الإجمالي:</strong>
                            </td>
                            <td style="padding: 0.75rem; border-top: 2px solid #e5e7eb;">
                                <strong>${order.total_amount} ر.س</strong>
                            </td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        </div>
    `;
}

// ✅ جديد: دالة إغلاق الـ modal
function closeModal() {
    const modal = document.querySelector('.modal');
    if (modal) {
        modal.remove();
        document.body.style.overflow = 'auto';
    }
}

// ✅ جديد: الحصول على نص طريقة الدفع
function getPaymentMethodText(method) {
    const methods = {
        'cash': 'الدفع عند الاستلام',
        'card': 'البطاقة الإئتمانية', 
        'bank': 'التحويل البنكي'
    };
    return methods[method] || method;
}

// ✅ إعداد معالجات النماذج
function setupAuthEventListeners() {
    // تسجيل الدخول
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('login-email').value;
            const password = document.getElementById('login-password').value;
            
            if (await handleLogin(email, password)) {
                showPage('home');
                loadUserOrders();
            }
        });
    }

    // إنشاء حساب
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const userData = {
                name: document.getElementById('register-name').value,
                email: document.getElementById('register-email').value,
                phone: document.getElementById('register-phone').value,
                password: document.getElementById('register-password').value
            };
            const confirmPassword = document.getElementById('register-confirm-password').value;

            if (userData.password !== confirmPassword) {
                showNotification('كلمات المرور غير متطابقة', 'error');
                return;
            }

            if (await handleRegister(userData)) {
                showPage('login');
                document.getElementById('register-form').reset();
            }
        });
    }

    // تحديث الملف الشخصي
    const profileForm = document.getElementById('profile-form');
    if (profileForm) {
        profileForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const profileData = {
                name: document.getElementById('profile-name').value,
                email: document.getElementById('profile-email').value,
                phone: document.getElementById('profile-phone').value
            };
            
            await updateProfile(profileData);
        });
    }

    // ⭐ جديد: نموذج اتصل بنا المحسن
    const contactForm = document.getElementById('contact-form');
    if (contactForm) {
        contactForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            await handleContactForm();
        });
    }
}

// ⭐ جديد: معالجة نموذج اتصل بنا المحسن
async function handleContactForm() {
    try {
        const name = document.getElementById('contact-name')?.value;
        const email = document.getElementById('contact-email')?.value;
        const message = document.getElementById('contact-message')?.value;
        
        if (!name || !email || !message) {
            showNotification('يرجى ملء جميع الحقول المطلوبة', 'error');
            return;
        }

        const messageData = {
            name: name,
            email: email,
            message: message,
            user_id: currentUser?.id || null // ⭐ إرسال user_id إذا كان مسجل
        };

        const response = await fetch(`${API_BASE}/contact`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': currentUser ? `Bearer ${userToken}` : undefined
            },
            body: JSON.stringify(messageData)
        });

        const data = await response.json();

        if (data.success) {
            showNotification('شكراً لك على رسالتك! سنقوم بالرد عليك في أقرب وقت ممكن.', 'success');
            document.getElementById('contact-form').reset();
        } else {
            showNotification(data.error || 'خطأ في إرسال الرسالة', 'error');
        }
    } catch (error) {
        console.error('Contact form error:', error);
        showNotification('خطأ في إرسال الرسالة', 'error');
    }
}

// ✅ التهيئة عند تحميل الصفحة
document.addEventListener('DOMContentLoaded', function() {
    checkUserAuth();
    setupAuthEventListeners();
    
    // ⭐ جديد: إعداد التعبئة التلقائية
    setupCheckoutAutoFill();
    setupContactAutoFill();
    
    // تحميل طلبات المستخدم إذا كان مسجل الدخول
    if (currentUser) {
        loadUserOrders();
    }
});

// ========== نظام التطبيق الرئيسي ========== //
class MagicIdeaApp {
    constructor() {
        this.currentUser = null;
        this.currentPage = 'home';
        this.currentCategory = null;
        this.currentProduct = null;
        this.selectedColor = null;
        this.selectedSize = null;
        this.currentQuantity = 1;
        this.products = [];
        this.cart = [];
        this.favorites = [];
        this.sessionId = getSessionId();
        
        this.init();
    }

    async init() {
        await this.loadProducts();
        this.setupEventListeners();
        await this.loadCart();
        await this.loadFavorites();
        this.showPage('home');
    }

    // ========== الاتصال مع APIs ========== //

    // تحميل المنتجات من الخادم
    async loadProducts() {
        try {
            const response = await fetch(`${API_BASE}/products`);
            const data = await response.json();
            
            if (data.success) {
                this.products = data.products;
            } else {
                this.showNotification('خطأ في تحميل المنتجات', 'error');
                this.products = [];
            }
        } catch (error) {
            console.error('Error loading products:', error);
            this.showNotification('خطأ في الاتصال بالخادم', 'error');
            this.products = [];
        }
    }

    // تحميل العربة من الخادم
    async loadCart() {
        try {
            this.cart = this.getCartFromLocal();
            this.updateCartCount();
        } catch (error) {
            console.error('Error loading cart:', error);
            this.cart = [];
        }
    }

    // تحميل المفضلات من الخادم
    async loadFavorites() {
        try {
            const response = await fetch(`${API_BASE}/favorites`, {
                headers: {
                    'session-id': this.sessionId
                }
            });
            const data = await response.json();
            
            if (data.success) {
                this.favorites = data.favorites;
                this.updateFavoritesCount();
            } else {
                this.favorites = [];
            }
        } catch (error) {
            console.error('Error loading favorites:', error);
            this.favorites = [];
        }
    }

    // ========== إدارة التخزين المحلي (للعربة فقط) ========== //
    getCartFromLocal() {
        return JSON.parse(localStorage.getItem('magicIdea_cart') || '[]');
    }

    saveCartToLocal(cart) {
        localStorage.setItem('magicIdea_cart', JSON.stringify(cart));
        this.updateCartCount();
    }

    // ========== إدارة الواجهة ========== //
    showPage(pageId, param = null) {
        try {
            // إخفاء جميع الصفحات
            document.querySelectorAll('.page').forEach(p => {
                p.classList.add('hidden');
            });
            
            // إظهار الصفحة المطلوبة
            const targetPage = document.getElementById(pageId);
            if (!targetPage) {
                throw new Error(`الصفحة غير موجودة: ${pageId}`);
            }
            
            targetPage.classList.remove('hidden');
            this.currentPage = pageId;
            
            // التمرير إلى الأعلى
            window.scrollTo({ top: 0, behavior: 'smooth' });
            
            // معالجة الصفحات الخاصة
            this.handlePageDisplay(pageId, param);
            
            this.updateCartCount();
            this.updateFavoritesCount();
            
        } catch (error) {
            console.error('Error in showPage:', error);
            this.showNotification('حدث خطأ في تحميل الصفحة', 'error');
        }
    }

    handlePageDisplay(pageId, param) {
        switch (pageId) {
            case 'category-page':
                if (param) {
                    this.currentCategory = param;
                    document.getElementById('category-title').textContent = this.getCategoryName(param);
                    this.renderCategoryProducts(param);
                }
                break;
            case 'product-page':
                if (param) {
                    this.currentProduct = param;
                    this.renderProductDetail(param);
                }
                break;
            case 'home':
                this.renderFeaturedProducts();
                break;
            case 'cart':
                this.renderCart();
                break;
            case 'favorites':
                this.renderFavorites();
                break;
            case 'checkout':
                this.setupCheckoutPage(); // ⭐ جديد: إعداد صفحة إتمام الطلب
                break;
            case 'contact':
                setTimeout(() => this.initFAQ(), 100);
                break;
        }
    }

    // ⭐ جديد: إعداد صفحة إتمام الطلب
    setupCheckoutPage() {
        if (currentUser) {
            // تعبئة الحقول تلقائيًا للمستخدم المسجل
            document.getElementById('full-name').value = currentUser.name;
            document.getElementById('phone').value = currentUser.phone;
            
            // جعل الحقول للقراءة فقط
            document.getElementById('full-name').readOnly = true;
            document.getElementById('phone').readOnly = true;
            
            this.showNotification('تم تعبئة بياناتك تلقائيًا من حسابك', 'info');
        } else {
            // إعادة تعيين الحقول للمستخدم غير المسجل
            document.getElementById('full-name').readOnly = false;
            document.getElementById('phone').readOnly = false;
        }
    }

    getCategoryName(category) {
        const names = {
            clothing: "ملابس",
            accessories: "إكسسوارات", 
            toys: "ألعاب",
            gifts: "هدايا"
        };
        return names[category] || "المنتجات";
    }

    // ========== عرض المنتجات ========== //
    renderFeaturedProducts() {
        const featuredProducts = this.products.filter(p => p.featured).slice(0, 6);
        this.displayProducts(featuredProducts, 'featured-products');
    }

    renderCategoryProducts(category) {
        const categoryProducts = this.products.filter(p => p.category === category);
        this.displayProducts(categoryProducts, 'category-products');
    }

    displayProducts(productsArray, containerId) {
        const container = document.getElementById(containerId);
        if (!container) return;

        if (productsArray.length === 0) {
            container.innerHTML = '<p style="text-align:center; padding:2rem;">لا توجد منتجات</p>';
            return;
        }

        container.innerHTML = productsArray.map(product => {
            const imageUrl = product.image_url || product.image;
            const isInFavorites = this.favorites.some(fav => fav.id === product.id);
            
            return `
            <div class="product-card" onclick="app.showPage('product-page', ${product.id})">
                <img src="${imageUrl}" alt="${product.name}" />
                <h3>${product.name}</h3>
                <div class="rating">
                    ${'★'.repeat(Math.floor(product.rating))}${'☆'.repeat(5 - Math.floor(product.rating))}
                    <span style="color:#64748b; font-size:0.9rem;">(${product.reviews})</span>
                </div>
                <p class="price">${product.price} ر.س</p>
                <div class="product-actions">
                    <button class="btn-add-to-cart" onclick="event.stopPropagation(); app.addToCart(${product.id})">أضف إلى السلة</button>
                    <button class="btn-add-to-fav ${isInFavorites ? 'active' : ''}" onclick="event.stopPropagation(); app.toggleFavorite(${product.id})">
                        ${isInFavorites ? '❤️' : '🤍'}
                    </button>
                </div>
            </div>`;
        }).join('');
    }

    // ========== تفاصيل المنتج ========== //
    async renderProductDetail(productId) {
        try {
            const response = await fetch(`${API_BASE}/products/${productId}`);
            const data = await response.json();
            
            if (!data.success) {
                this.showNotification('المنتج غير موجود', 'error');
                return;
            }

            const product = data.product;
            const commentsResponse = await fetch(`${API_BASE}/comments/product/${productId}`);
            const commentsData = await commentsResponse.json();
            const comments = commentsData.success ? commentsData.comments : [];

            const colorOptions = product.colors.map(color => {
                const colorMap = {
                    'أزرق': '#3b82f6',
                    'أبيض': '#f1f5f9',
                    'أسود': '#000',
                    'وردي': '#ec4899',
                    'أصفر': '#eab308',
                    'ذهبي': '#f59e0b',
                    'فضي': '#94a3b8',
                    'أحمر': '#ef4444',
                    'بني': '#92400e',
                    'طبيعي': '#d97706'
                };
                const bgColor = colorMap[color] || '#64748b';
                return `<div class="color-option" style="background:${bgColor};" onclick="app.selectColor('${color}', event)"></div>`;
            }).join('');

            const sizeOptions = product.sizes.map(size => 
                `<div class="size-option" onclick="app.selectSize('${size}', event)">${size}</div>`
            ).join('');

            const isInFavorites = this.favorites.some(fav => fav.id === product.id);
            const imageUrl = product.image_url || product.image;

            document.getElementById('product-detail-content').innerHTML = 
                `<div class="product-images">
                    <img src="${imageUrl}" alt="${product.name}" />
                </div>
                <div class="product-info">
                    <h1>${product.name}</h1>
                    <div class="rating">
                        ${'★'.repeat(Math.floor(product.rating))}${'☆'.repeat(5 - Math.floor(product.rating))}
                        <span style="color:#64748b; margin-right:0.5rem;">(${product.reviews} تقييم)</span>
                    </div>
                    <p class="price">${product.price} ر.س</p>
                    <div class="product-description">
                        ${product.description}
                    </div>
                    <div class="options-section">
                        <div class="option-title">اللون</div>
                        <div class="color-options">
                            ${colorOptions}
                        </div>
                    </div>
                    <div class="options-section">
                        <div class="option-title">المقاس</div>
                        <div class="size-options">
                            ${sizeOptions}
                        </div>
                    </div>
                    <div class="quantity-control">
                        <button onclick="app.adjustQuantity(-1)">-</button>
                        <input type="number" id="product-quantity" value="${this.currentQuantity}" min="1" />
                        <button onclick="app.adjustQuantity(1)">+</button>
                    </div>
                    <button class="btn btn-add-to-cart" onclick="app.addToCart(${product.id})">
                        <i class="fas fa-shopping-cart"></i> أضف إلى السلة
                    </button>
                    <button class="btn btn-light ${isInFavorites ? 'active' : ''}" onclick="app.toggleFavorite(${product.id})" style="margin-right:0.8rem;">
                        ${isInFavorites ? '❤️' : '🤍'} ${isInFavorites ? 'مضاف للمفضلات' : 'أضف إلى المفضلات'}
                    </button>
                </div>
                <div class="comments-section">
                    <h3>التقييمات (${comments.length})</h3>
                    <div id="comments-list">
                        ${comments.map(comment => 
                            `<div class="comment">
                                <div class="comment-header">
                                    <span>${comment.user_name || 'زائر'}</span>
                                    <span>${new Date(comment.created_at).toLocaleDateString('ar-EG')}</span>
                                </div>
                                <div class="rating">
                                    ${'★'.repeat(comment.rating)}${'☆'.repeat(5 - comment.rating)}
                                </div>
                                <p>${comment.text}</p>
                            </div>`
                        ).join('')}
                    </div>
                    <h4>أضف تقييمك</h4>
                    <form class="comment-form" onsubmit="app.addComment(${product.id}); return false;">
                        <div style="margin-bottom: 1rem;">
                            <label>التقييم:</label>
                            <select id="comment-rating" style="padding: 0.5rem; margin-right: 0.5rem;">
                                <option value="5">5 نجوم</option>
                                <option value="4">4 نجوم</option>
                                <option value="3">3 نجوم</option>
                                <option value="2">2 نجوم</option>
                                <option value="1">1 نجمة</option>
                            </select>
                        </div>
                        <textarea id="comment-text" placeholder="شاركنا رأيك في المنتج..." required></textarea>
                        <button type="submit" class="btn">نشر التقييم</button>
                    </form>
                </div>`;
        } catch (error) {
            console.error('Error loading product details:', error);
            this.showNotification('خطأ في تحميل تفاصيل المنتج', 'error');
        }
    }

    selectColor(color, event) {
        this.selectedColor = color;
        document.querySelectorAll('.color-option').forEach(el => el.classList.remove('active'));
        event.target.classList.add('active');
    }

    selectSize(size, event) {
        this.selectedSize = size;
        document.querySelectorAll('.size-option').forEach(el => el.classList.remove('active'));
        event.target.classList.add('active');
    }

    adjustQuantity(delta) {
        const input = document.getElementById('product-quantity');
        if (input) {
            this.currentQuantity = Math.max(1, parseInt(input.value) + delta);
            input.value = this.currentQuantity;
        }
    }

    // ========== إدارة العربة ========== //
    addToCart(productId) {
        const product = this.products.find(p => p.id === productId);
        if (!product) {
            this.showNotification('المنتج غير موجود', 'error');
            return;
        }

        let cart = this.getCartFromLocal();
        const existingItem = cart.find(item => item.id === productId);

        if (existingItem) {
            existingItem.quantity = (existingItem.quantity || 1) + this.currentQuantity;
        } else {
            cart.push({
                id: product.id,
                name: product.name,
                price: product.price,
                image: product.image_url || product.image,
                quantity: this.currentQuantity
            });
        }

        this.saveCartToLocal(cart);
        this.showNotification('تم إضافة المنتج إلى العربة', 'success');
        this.currentQuantity = 1;
    }

    removeFromCart(productId) {
        if (confirm('هل أنت متأكد من حذف هذا المنتج؟')) {
            let cart = this.getCartFromLocal();
            cart = cart.filter(item => item.id !== productId);
            this.saveCartToLocal(cart);
            this.showNotification('تم حذف المنتج من العربة', 'success');
        }
    }

    updateCartItemQuantity(productId, newQuantity) {
        let cart = this.getCartFromLocal();
        const item = cart.find(item => item.id === productId);
        
        if (item && newQuantity > 0) {
            item.quantity = newQuantity;
            this.saveCartToLocal(cart);
        } else if (item && newQuantity <= 0) {
            this.removeFromCart(productId);
        }
    }

    renderCart() {
        const cart = this.getCartFromLocal();
        const container = document.getElementById('cart-items');
        const totalEl = document.getElementById('cart-total');
        
        if (cart.length === 0) {
            container.innerHTML = '<p style="text-align:center; padding:2.5rem; font-size:1.2rem;">سلة التسوق فارغة</p>';
            totalEl.textContent = '0 ر.س';
            return;
        }
        
        let total = 0;
        container.innerHTML = cart.map(item => {
            const itemTotal = item.price * (item.quantity || 1);
            total += itemTotal;
            
            return `<div class="cart-item">
                <button class="remove-btn" onclick="app.removeFromCart(${item.id})">×</button>
                <img src="${item.image}" alt="${item.name}" />
                <div class="item-info">
                    <h4>${item.name}</h4>
                    <p class="price">${item.price} ر.س</p>
                    <div class="item-quantity">
                        <button class="quantity-btn" onclick="app.updateCartItemQuantity(${item.id}, ${Math.max(1, (item.quantity || 1) - 1)})">-</button>
                        <span>${item.quantity || 1}</span>
                        <button class="quantity-btn" onclick="app.updateCartItemQuantity(${item.id}, ${(item.quantity || 1) + 1})">+</button>
                    </div>
                </div>
            </div>`;
        }).join('');
        
        totalEl.textContent = total + ' ر.س';
    }

    updateCartCount() {
        const cart = this.getCartFromLocal();
        const count = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);
        document.getElementById('cart-count').textContent = count;
    }

    // ========== إدارة المفضلات ========== //
    async toggleFavorite(productId) {
        try {
            const product = this.products.find(p => p.id === productId);
            if (!product) {
                this.showNotification('المنتج غير موجود', 'error');
                return;
            }

            const isInFavorites = this.favorites.some(fav => fav.id === productId);

            if (isInFavorites) {
                // إزالة من المفضلات
                const response = await fetch(`${API_BASE}/favorites/${productId}`, {
                    method: 'DELETE',
                    headers: {
                        'session-id': this.sessionId
                    }
                });
                
                const data = await response.json();
                
                if (data.success) {
                    this.favorites = this.favorites.filter(fav => fav.id !== productId);
                    this.showNotification('تمت الإزالة من المفضلات', 'success');
                }
            } else {
                // إضافة إلى المفضلات
                const response = await fetch(`${API_BASE}/favorites`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'session-id': this.sessionId
                    },
                    body: JSON.stringify({
                        product_id: productId
                    })
                });
                
                const data = await response.json();
                
                if (data.success) {
                    this.favorites.push({
                        id: product.id,
                        name: product.name,
                        price: product.price,
                        image: product.image_url || product.image
                    });
                    this.showNotification('تمت الإضافة إلى المفضلات', 'success');
                }
            }
            
            this.updateFavoritesCount();
            
            // تحديث الواجهة إذا كانت صفحة المنتج مفتوحة
            if (this.currentPage === 'product-page' && this.currentProduct === productId) {
                this.renderProductDetail(productId);
            }
            
        } catch (error) {
            console.error('Error toggling favorite:', error);
            this.showNotification('خطأ في تحديث المفضلات', 'error');
        }
    }

    renderFavorites() {
        const container = document.getElementById('favorites-items');
        
        if (this.favorites.length === 0) {
            container.innerHTML = '<p style="text-align:center; padding:2.5rem; font-size:1.2rem;">لا توجد منتجات في المفضلات</p>';
            return;
        }
        
        container.innerHTML = this.favorites.map(item => 
            `<div class="fav-item">
                <button class="remove-btn" onclick="app.toggleFavorite(${item.id})">×</button>
                <img src="${item.image}" alt="${item.name}" />
                <div class="item-info">
                    <h4>${item.name}</h4>
                    <p class="price">${item.price} ر.س</p>
                </div>
            </div>`
        ).join('');
    }

    updateFavoritesCount() {
        document.getElementById('favorites-count').textContent = this.favorites.length;
    }

    // ========== التعليقات والتقييمات ========== //
    async addComment(productId) {
        try {
            const text = document.getElementById('comment-text')?.value.trim();
            const rating = document.getElementById('comment-rating')?.value;
            
            if (!text) {
                this.showNotification('يرجى كتابة تعليق', 'error');
                return;
            }

            const response = await fetch(`${API_BASE}/comments`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    product_id: productId,
                    text: text,
                    rating: parseInt(rating) || 5,
                    user_name: currentUser?.name || 'زائر'
                })
            });

            const data = await response.json();

            if (data.success) {
                this.showNotification('شكراً لك على تقييمك!', 'success');
                document.getElementById('comment-text').value = '';
                
                // إعادة تحميل تفاصيل المنتج
                if (this.currentPage === 'product-page' && this.currentProduct === productId) {
                    this.renderProductDetail(productId);
                }
            } else {
                this.showNotification(data.error || 'خطأ في إضافة التعليق', 'error');
            }
        } catch (error) {
            console.error('Error adding comment:', error);
            this.showNotification('خطأ في إضافة التعليق', 'error');
        }
    }

    // ========== البحث والفلترة ========== //
    initSearch() {
        const searchInput = document.getElementById('global-search');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                const query = e.target.value.toLowerCase().trim();
                this.filterProducts(query);
            });
        }
    }

    filterProducts(query) {
        const selector = this.currentPage === 'home' ? 
            '#featured-products .product-card' : '#category-products .product-card';
            
        document.querySelectorAll(selector).forEach(card => {
            const name = card.querySelector('h3').textContent.toLowerCase();
            const matches = name.includes(query);
            card.style.display = matches ? '' : 'none';
        });
    }

    initFilters() {
        // فلترة السعر
        const priceSlider = document.getElementById('price-slider');
        if (priceSlider) {
            priceSlider.addEventListener('input', (e) => {
                const maxPrice = parseInt(e.target.value);
                document.getElementById('price-range').textContent = `0 - ${maxPrice} ر.س`;
                this.filterByPrice(maxPrice);
            });
        }

        // فلترة الألوان
        const colorOptions = document.querySelectorAll('#filter-colors .color-option');
        colorOptions.forEach(color => {
            color.addEventListener('click', (e) => {
                e.target.classList.toggle('active');
                const selectedColors = Array.from(document.querySelectorAll('#filter-colors .color-option.active'))
                    .map(c => c.getAttribute('data-color'));
                this.filterByColor(selectedColors);
            });
        });
    }

    filterByPrice(maxPrice) {
        const container = this.currentPage === 'home' ? 
            '#featured-products' : '#category-products';
            
        document.querySelectorAll(`${container} .product-card`).forEach(card => {
            const priceText = card.querySelector('.price').textContent;
            const price = parseInt(priceText.replace(/[^0-9]/g, ''));
            card.style.display = price <= maxPrice ? '' : 'none';
        });
    }

    filterByColor(colors) {
        if (colors.length === 0) {
            const container = this.currentPage === 'home' ? 
                '#featured-products' : '#category-products';
            document.querySelectorAll(`${container} .product-card`).forEach(card => {
                card.style.display = '';
            });
            return;
        }
        // تطبيق فلترة الألوان حسب الحاجة
    }

    // ========== الأسئلة الشائعة ========== //
    initFAQ() {
        document.querySelectorAll('.faq-question').forEach(question => {
            question.addEventListener('click', (e) => {
                const answer = e.target.nextElementSibling;
                const icon = e.target.querySelector('i');
                const isOpen = answer.classList.contains('active');
                
                // إغلاق جميع الإجابات الأخرى
                document.querySelectorAll('.faq-answer').forEach(ans => {
                    if (ans !== answer) {
                        ans.classList.remove('active');
                    }
                });
                
                document.querySelectorAll('.faq-question').forEach(q => {
                    if (q !== e.target) {
                        q.classList.remove('active');
                    }
                });
                
                // فتح/إغلاق السؤال الحالي
                if (!isOpen) {
                    answer.classList.add('active');
                    e.target.classList.add('active');
                } else {
                    answer.classList.remove('active');
                    e.target.classList.remove('active');
                }
            });
        });
    }

    // ========== إدارة النماذج ========== //
    setupFormHandlers() {
        // طرق الدفع
        document.querySelectorAll('.payment-option').forEach(option => {
            option.addEventListener('click', (e) => {
                document.querySelectorAll('.payment-option').forEach(opt => opt.classList.remove('active'));
                e.target.closest('.payment-option').classList.add('active');
            });
        });
    }

    // ========== إدارة الطلبات ========== //
    async submitOrder() {
        try {
            const name = document.getElementById('full-name')?.value;
            const phone = document.getElementById('phone')?.value;
            const address = document.getElementById('address')?.value;
            const city = document.getElementById('city')?.value;
            
            if (!name || !phone || !address || !city) {
                this.showNotification('يرجى ملء جميع الحقول المطلوبة', 'error');
                return;
            }

            if (phone.length < 9) {
                this.showNotification('رقم الهاتف يجب أن يكون 9 أرقام على الأقل', 'error');
                return;
            }

            const cart = this.getCartFromLocal();
            if (cart.length === 0) {
                this.showNotification('سلة التسوق فارغة', 'error');
                return;
            }

            const total_amount = cart.reduce((sum, item) => sum + (item.price * (item.quantity || 1)), 0);
            const paymentMethod = document.querySelector('.payment-option.active')?.getAttribute('data-method') || 'bank';

            // ⭐ محسّن: استخدام بيانات المستخدم المسجل
            const orderData = {
                user_id: currentUser?.id || null,  // ⭐ إرسال user_id إذا كان مسجل
                user_name: currentUser?.name || name,  // ⭐ استخدام بيانات الحساب أو المدخلة
                user_phone: currentUser?.phone || phone,  // ⭐ استخدام بيانات الحساب أو المدخلة
                user_address: address,
                city: city,
                items: cart,
                total_amount: total_amount,
                payment_method: paymentMethod
            };

            const headers = {
                'Content-Type': 'application/json'
            };

            // ⭐ محسّن: إضافة التوكن إذا كان المستخدم مسجل
            if (currentUser && userToken) {
                headers['Authorization'] = `Bearer ${userToken}`;
            }

            const response = await fetch(`${API_BASE}/orders`, {
                method: 'POST',
                headers: headers,
                body: JSON.stringify(orderData)
            });

            const data = await response.json();

            if (data.success) {
                // مسح العربة
                localStorage.removeItem('magicIdea_cart');
                this.updateCartCount();
                
                this.showNotification('تم تأكيد الطلب بنجاح!', 'success');
                this.showPage('delivery-confirmation');
                
                // ⭐ جديد: تحديث قائمة الطلبات إذا كان مسجل
                if (currentUser) {
                    loadUserOrders();
                }
            } else {
                this.showNotification(data.error || 'خطأ في إنشاء الطلب', 'error');
            }

        } catch (error) {
            console.error('Error submitting order:', error);
            this.showNotification('خطأ في إنشاء الطلب', 'error');
        }
    }
    

    // ========== الإشعارات ========== //
    showNotification(message, type = 'info') {
        const notification = document.getElementById('notification');
        if (!notification) return;

        notification.textContent = message;
        notification.className = `notification ${type}`;
        notification.classList.remove('hidden');

        setTimeout(() => {
            notification.classList.add('hidden');
        }, 3000);
    }

    // ========== التهيئة والإعداد ========== //
    setupEventListeners() {
        // تأثير التمرير
        window.addEventListener('scroll', () => {
            const navbar = document.querySelector('.navbar');
            if (window.scrollY > 50) {
                navbar.classList.add('scrolled');
            } else {
                navbar.classList.remove('scrolled');
            }
        });

        // إعداد النماذج
        this.setupFormHandlers();
        
        // إعداد البحث والفلترة
        this.initSearch();
        this.initFilters();
    }

    loadInitialData() {
        this.updateCartCount();
        this.updateFavoritesCount();
    }

    // ========== قائمة الجوال ========== //
    toggleMobileMenu() {
        const navLinks = document.getElementById('navLinks');
        navLinks.classList.toggle('active');
    }

    goBackToCategory() {
        if (this.currentCategory) {
            this.showPage('category-page', this.currentCategory);
        } else {
            this.showPage('home');
        }
    }
}

// ========== تهيئة التطبيق ========== //
let app;

document.addEventListener('DOMContentLoaded', function() {
    app = new MagicIdeaApp();
});

// ========== دوال عامة للاستخدام في الـ HTML ========== //
function showPage(pageId, param = null) {
    if (app) {
        app.showPage(pageId, param);
    }
}

function goBackToCategory() {
    if (app) {
        app.goBackToCategory();
    }
}

function addToCart(productId) {
    if (app) {
        app.addToCart(productId);
    }
}

function toggleFavorite(productId) {
    if (app) {
        app.toggleFavorite(productId);
    }
}

function submitOrder() {
    if (app) {
        app.submitOrder();
    }
}

function toggleMobileMenu() {
    if (app) {
        app.toggleMobileMenu();
    }
}

// ⭐ جديد: دالة عامة لعرض الإشعارات
function showNotification(message, type = 'info') {
    if (app) {
        app.showNotification(message, type);
    } else {
        // نسخة احتياطية إذا لم يكن app محملًا
        const notification = document.getElementById('notification');
        if (notification) {
            notification.textContent = message;
            notification.className = `notification ${type}`;
            notification.classList.remove('hidden');

            setTimeout(() => {
                notification.classList.add('hidden');
            }, 3000);
        }
    }
}