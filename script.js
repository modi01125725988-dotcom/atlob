// Initialize Database
let db;
let currentFilter = 'all';
let currentStep = 1;

// Initialize on page load
window.addEventListener('DOMContentLoaded', function() {
    initDB();
    initLoader();
    initScrollEffects();
    updateHeroStats();
});

// Loader
function initLoader() {
    setTimeout(function() {
        document.getElementById('loader').classList.add('hidden');
    }, 1500);
}

// Initialize Database
function initDB() {
    const request = indexedDB.open('OtlobYaFandmDB', 2);
    
    request.onerror = function() {
        console.error('Database failed to open');
        initLocalStorageFallback();
    };
    
    request.onsuccess = function() {
        db = request.result;
        loadOrders();
        loadComments();
        updateStats();
    };
    
    request.onupgradeneeded = function(e) {
        db = e.target.result;
        
        if (!db.objectStoreNames.contains('orders')) {
            const ordersStore = db.createObjectStore('orders', { keyPath: 'id', autoIncrement: true });
            ordersStore.createIndex('phone', 'primaryPhone', { unique: false });
            ordersStore.createIndex('status', 'status', { unique: false });
            ordersStore.createIndex('date', 'timestamp', { unique: false });
        }
        
        if (!db.objectStoreNames.contains('customers')) {
            const customersStore = db.createObjectStore('customers', { keyPath: 'id', autoIncrement: true });
            customersStore.createIndex('phone', 'primaryPhone', { unique: false });
        }
        
        if (!db.objectStoreNames.contains('comments')) {
            const commentsStore = db.createObjectStore('comments', { keyPath: 'id', autoIncrement: true });
            commentsStore.createIndex('timestamp', 'timestamp', { unique: false });
        }
    };
}

// LocalStorage Fallback
function initLocalStorageFallback() {
    if (!localStorage.getItem('orders')) {
        localStorage.setItem('orders', JSON.stringify([]));
    }
    if (!localStorage.getItem('customers')) {
        localStorage.setItem('customers', JSON.stringify([]));
    }
    if (!localStorage.getItem('comments')) {
        localStorage.setItem('comments', JSON.stringify([]));
    }
    loadOrders();
    loadComments();
    updateStats();
}

// Save Order
function saveOrder(orderData) {
    if (db) {
        const transaction = db.transaction(['orders'], 'readwrite');
        const objectStore = transaction.objectStore('orders');
        objectStore.add(orderData);
        
        transaction.oncomplete = function() {
            console.log('Order saved successfully');
            updateStats();
            updateHeroStats();
        };
    } else {
        const orders = JSON.parse(localStorage.getItem('orders') || '[]');
        orderData.id = Date.now();
        orders.push(orderData);
        localStorage.setItem('orders', JSON.stringify(orders));
        updateStats();
        updateHeroStats();
    }
}

// Get All Orders
function getAllOrders(callback) {
    if (db) {
        const transaction = db.transaction(['orders'], 'readonly');
        const objectStore = transaction.objectStore('orders');
        const request = objectStore.getAll();
        
        request.onsuccess = function() {
            callback(request.result);
        };
    } else {
        const orders = JSON.parse(localStorage.getItem('orders') || '[]');
        callback(orders);
    }
}

// Save Comment
function saveComment(commentData) {
    if (db) {
        const transaction = db.transaction(['comments'], 'readwrite');
        const objectStore = transaction.objectStore('comments');
        objectStore.add(commentData);
        
        transaction.oncomplete = function() {
            loadComments();
        };
    } else {
        const comments = JSON.parse(localStorage.getItem('comments') || '[]');
        commentData.id = Date.now();
        comments.push(commentData);
        localStorage.setItem('comments', JSON.stringify(comments));
        loadComments();
    }
}

// Get All Comments
function getAllComments(callback) {
    if (db) {
        const transaction = db.transaction(['comments'], 'readonly');
        const objectStore = transaction.objectStore('comments');
        const request = objectStore.getAll();
        
        request.onsuccess = function() {
            callback(request.result);
        };
    } else {
        const comments = JSON.parse(localStorage.getItem('comments') || '[]');
        callback(comments);
    }
}

// Update Order Status
function updateOrderStatus(orderId, newStatus) {
    if (db) {
        const transaction = db.transaction(['orders'], 'readwrite');
        const objectStore = transaction.objectStore('orders');
        const request = objectStore.get(orderId);
        
        request.onsuccess = function() {
            const order = request.result;
            if (order) {
                order.status = newStatus;
                objectStore.put(order);
                
                transaction.oncomplete = function() {
                    loadAdminOrders(currentFilter);
                    updateStats();
                    showNotification('تم تحديث حالة الطلب بنجاح', 'success');
                };
            }
        };
    } else {
        const orders = JSON.parse(localStorage.getItem('orders') || '[]');
        const order = orders.find(o => o.id === orderId);
        if (order) {
            order.status = newStatus;
            localStorage.setItem('orders', JSON.stringify(orders));
            loadAdminOrders(currentFilter);
            updateStats();
            showNotification('تم تحديث حالة الطلب بنجاح', 'success');
        }
    }
}

// Delete Order
function deleteOrder(orderId) {
    if (!confirm('⚠️ هل أنت متأكد من حذف هذا الطلب؟')) {
        return;
    }
    
    if (db) {
        const transaction = db.transaction(['orders'], 'readwrite');
        const objectStore = transaction.objectStore('orders');
        objectStore.delete(orderId);
        
        transaction.oncomplete = function() {
            loadAdminOrders(currentFilter);
            updateStats();
            showNotification('تم حذف الطلب بنجاح', 'success');
        };
    } else {
        let orders = JSON.parse(localStorage.getItem('orders') || '[]');
        orders = orders.filter(o => o.id !== orderId);
        localStorage.setItem('orders', JSON.stringify(orders));
        loadAdminOrders(currentFilter);
        updateStats();
        showNotification('تم حذف الطلب بنجاح', 'success');
    }
}

// Form Steps Navigation
function nextStep(step) {
    if (step === 2) {
        if (!validateStep1()) return;
    } else if (step === 3) {
        if (!validateStep2()) return;
        showReview();
    }
    
    currentStep = step;
    updateFormStep(step);
}

function prevStep(step) {
    currentStep = step;
    updateFormStep(step);
}

function updateFormStep(step) {
    // Update steps
    document.querySelectorAll('.form-step').forEach(function(el) {
        el.classList.remove('active');
    });
    document.querySelector(`.form-step[data-step="${step}"]`).classList.add('active');
    
    // Update progress
    document.querySelectorAll('.progress-step').forEach(function(el) {
        el.classList.remove('active', 'completed');
    });
    
    for (let i = 1; i <= step; i++) {
        const progressStep = document.querySelector(`.progress-step[data-step="${i}"]`);
        if (i < step) {
            progressStep.classList.add('completed');
        } else if (i === step) {
            progressStep.classList.add('active');
        }
    }
    
    // Scroll to top of form
    document.getElementById('order').scrollIntoView({ behavior: 'smooth' });
}

// Validation
function validateStep1() {
    const name = document.getElementById('customerName').value;
    const phone = document.getElementById('primaryPhone').value;
    const address = document.getElementById('address').value;
    
    if (!name || !phone || !address) {
        showNotification('⚠️ الرجاء ملء جميع الحقول المطلوبة', 'warning');
        return false;
    }
    
    if (phone.length !== 11) {
        showNotification('⚠️ رقم الهاتف يجب أن يكون 11 رقم', 'warning');
        return false;
    }
    
    return true;
}

function validateStep2() {
    const orderDetails = document.getElementById('orderDetails').value;
    const paymentMethod = document.getElementById('paymentMethod').value;
    
    if (!orderDetails || !paymentMethod) {
        showNotification('⚠️ الرجاء ملء جميع الحقول المطلوبة', 'warning');
        return false;
    }
    
    return true;
}

// Show Review
function showReview() {
    const reviewPersonal = document.getElementById('reviewPersonal');
    const reviewOrder = document.getElementById('reviewOrder');
    
    const personalData = `
        <p><strong>الاسم:</strong> ${document.getElementById('customerName').value}</p>
        <p><strong>الهاتف الأساسي:</strong> ${document.getElementById('primaryPhone').value}</p>
        <p><strong>الهاتف الاحتياطي:</strong> ${document.getElementById('secondaryPhone').value || 'غير متوفر'}</p>
        <p><strong>العنوان:</strong> ${document.getElementById('address').value}</p>
        <p><strong>الموقع:</strong> ${document.getElementById('locationLink').value || 'غير متوفر'}</p>
    `;
    
    const orderData = `
        <p><strong>تفاصيل الطلب:</strong> ${document.getElementById('orderDetails').value}</p>
        <p><strong>القيمة التقريبية:</strong> ${document.getElementById('orderValue').value || 'غير محدد'} جنيه</p>
        <p><strong>طريقة الدفع:</strong> ${document.getElementById('paymentMethod').value}</p>
        <p><strong>وقت التوصيل:</strong> ${document.getElementById('deliveryTime').value}</p>
        <p><strong>ملاحظات:</strong> ${document.getElementById('additionalNotes').value || 'لا توجد'}</p>
    `;
    
    reviewPersonal.innerHTML = personalData;
    reviewOrder.innerHTML = orderData;
}

// Form Submission
document.getElementById('customerForm').addEventListener('submit', function(e) {
    e.preventDefault();
    
    if (!document.getElementById('agreeTerms').checked) {
        showNotification('⚠️ يجب الموافقة على الشروط والأحكام', 'warning');
        return;
    }
    
    const orderData = {
        customerName: document.getElementById('customerName').value,
        primaryPhone: document.getElementById('primaryPhone').value,
        secondaryPhone: document.getElementById('secondaryPhone').value,
        address: document.getElementById('address').value,
        locationLink: document.getElementById('locationLink').value,
        orderDetails: document.getElementById('orderDetails').value,
        orderValue: document.getElementById('orderValue').value,
        paymentMethod: document.getElementById('paymentMethod').value,
        deliveryTime: document.getElementById('deliveryTime').value,
        additionalNotes: document.getElementById('additionalNotes').value,
        date: new Date().toLocaleDateString('ar-EG'),
        time: new Date().toLocaleTimeString('ar-EG'),
        timestamp: new Date().getTime(),
        status: 'جديد'
    };
    
    // Save to database
    saveOrder(orderData);
    
    // Send to WhatsApp
    sendToWhatsApp(orderData);
    
    // Show success modal
    showSuccessModal();
    
    // Reset form
    resetForm();
});

// Send to WhatsApp
function sendToWhatsApp(order) {
    let message = `
🛒 *طلب جديد - اطلب يا فندم*

👤 *اسم العميل:* ${order.customerName}
📱 *الهاتف الأساسي:* ${order.primaryPhone}
📞 *الهاتف الاحتياطي:* ${order.secondaryPhone || 'غير متوفر'}
📍 *العنوان:* ${order.address}`;

    if (order.locationLink) {
        message += `\n🗺️ *الموقع:* ${order.locationLink}`;
    }

    message += `

📦 *تفاصيل الطلب:*
${order.orderDetails}`;

    if (order.orderValue) {
        message += `\n💵 *القيمة:* ${order.orderValue} جنيه`;
    }

    message += `

💳 *طريقة الدفع:* ${order.paymentMethod}
⏰ *وقت التوصيل:* ${order.deliveryTime}`;

    if (order.additionalNotes) {
        message += `\n📝 *ملاحظات:* ${order.additionalNotes}`;
    }

    message += `

📅 *التاريخ:* ${order.date}
⏰ *الوقت:* ${order.time}

---
_تم الإرسال من موقع اطلب يا فندم_
    `.trim();
    
    const whatsappNumber = '201102130543';
    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodedMessage}`;
    
    window.open(whatsappUrl, '_blank');
}

// Reset Form
function resetForm() {
    document.getElementById('customerForm').reset();
    currentStep = 1;
    updateFormStep(1);
    document.getElementById('agreeTerms').checked = false;
}

// Success Modal
function showSuccessModal() {
    document.getElementById('successModal').classList.add('active');
}

function closeSuccessModal() {
    document.getElementById('successModal').classList.remove('active');
}

// Open Google Maps
function openGoogleMaps() {
    window.open('https://www.google.com/maps', '_blank');
}

// Get Current Location
function getCurrentLocation() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(function(position) {
            const lat = position.coords.latitude;
            const lng = position.coords.longitude;
            const locationUrl = `https://www.google.com/maps?q=${lat},${lng}`;
            document.getElementById('locationLink').value = locationUrl;
            showNotification('✅ تم تحديد موقعك الحالي', 'success');
        }, function() {
            showNotification('⚠️ لم نتمكن من الوصول إلى موقعك', 'warning');
        });
    } else {
        showNotification('⚠️ المتصفح لا يدعم تحديد الموقع', 'warning');
    }
}

// Search Orders
function searchOrders() {
    const phone = document.getElementById('searchPhone').value;
    
    if (!phone) {
        showNotification('⚠️ الرجاء إدخال رقم الهاتف', 'warning');
        return;
    }
    
    getAllOrders(function(orders) {
        const customerOrders = orders.filter(order => 
            order.primaryPhone === phone || order.secondaryPhone === phone
        );
        
        if (customerOrders.length === 0) {
            showNotification('⚠️ لا توجد طلبات لهذا الرقم', 'warning');
        }
        
        displayOrders(customerOrders);
    });
}

// Show All Orders
function showAllOrders() {
    document.getElementById('searchPhone').value = '';
    loadOrders();
}

// Filter Orders View
function filterOrdersView(status) {
    // Update active tab
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    event.target.classList.add('active');
    
    getAllOrders(function(orders) {
        let filtered = orders;
        if (status !== 'all') {
            filtered = orders.filter(order => order.status === status);
        }
        displayOrders(filtered);
    });
}

// Load Orders
function loadOrders() {
    getAllOrders(function(orders) {
        if (orders.length > 0) {
            displayOrders(orders.slice(-20).reverse());
        } else {
            displayOrders([]);
        }
    });
}

// Display Orders
function displayOrders(orders) {
    const container = document.getElementById('ordersContainer');
    
    if (orders.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-inbox"></i>
                <p>لا توجد طلبات</p>
                <button class="btn btn-primary" onclick="scrollToSection('order')">
                    <i class="fas fa-plus"></i> إضافة طلب جديد
                </button>
            </div>
        `;
        return;
    }
    
    container.innerHTML = orders.map(order => `
        <div class="order-card">
            <div class="order-header">
                <span class="order-id"><i class="fas fa-hashtag"></i> طلب ${order.id || order.timestamp}</span>
                <span class="order-status status-${getStatusClass(order.status)}">${order.status}</span>
            </div>
            <div class="order-info">
                <div class="info-row">
                    <i class="fas fa-user"></i>
                    <span class="info-label">العميل:</span>
                    <span>${order.customerName}</span>
                </div>
                <div class="info-row">
                    <i class="fas fa-phone"></i>
                    <span class="info-label">الهاتف:</span>
                    <span>${order.primaryPhone}</span>
                </div>
                <div class="info-row">
                    <i class="fas fa-map-marker-alt"></i>
                    <span class="info-label">العنوان:</span>
                    <span>${order.address}</span>
                </div>
                <div class="info-row">
                    <i class="fas fa-box"></i>
                    <span class="info-label">الطلب:</span>
                    <span>${order.orderDetails}</span>
                </div>
                <div class="info-row">
                    <i class="fas fa-credit-card"></i>
                    <span class="info-label">الدفع:</span>
                    <span>${order.paymentMethod}</span>
                </div>
                <div class="info-row">
                    <i class="fas fa-calendar"></i>
                    <span class="info-label">التاريخ:</span>
                    <span>${order.date} - ${order.time}</span>
                </div>
            </div>
            <div class="order-actions">
                <button class="btn btn-primary" onclick='sendToWhatsApp(${JSON.stringify(order).replace(/'/g, "\\'")})'}>
                    <i class="fab fa-whatsapp"></i> واتساب
                </button>
            </div>
        </div>
    `).join('');
}

function getStatusClass(status) {
    if (status === 'جديد') return 'new';
    if (status === 'قيد التنفيذ') return 'progress';
    if (status === 'مكتمل') return 'completed';
    return 'new';
}

// Comment Form
document.getElementById('commentForm').addEventListener('submit', function(e) {
    e.preventDefault();
    
    const rating = document.querySelector('input[name="rating"]:checked');
    if (!rating) {
        showNotification('⚠️ الرجاء اختيار التقييم', 'warning');
        return;
    }
    
    const commentData = {
        name: document.getElementById('commentName').value,
        text: document.getElementById('commentText').value,
        rating: rating.value,
        date: new Date().toLocaleDateString('ar-EG'),
        time: new Date().toLocaleTimeString('ar-EG'),
        timestamp: new Date().getTime()
    };
    
    saveComment(commentData);
    
    document.getElementById('commentForm').reset();
    showNotification('✅ تم إضافة تعليقك بنجاح!', 'success');
});

// Load Comments
function loadComments() {
    getAllComments(function(comments) {
        const container = document.getElementById('commentsContainer');
        
        if (comments.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-comment-slash"></i>
                    <p>كن أول من يضيف تعليق</p>
                </div>
            `;
            return;
        }
        
        container.innerHTML = comments.reverse().map(comment => `
            <div class="comment-card">
                <div class="comment-header">
                    <span class="comment-author">
                        <i class="fas fa-user-circle"></i> ${comment.name}
                    </span>
                    <span class="comment-rating">${'⭐'.repeat(parseInt(comment.rating))}</span>
                    <span class="comment-date">${comment.date}</span>
                </div>
                <p class="comment-text">${comment.text}</p>
            </div>
        `).join('');
    });
}

// Quick Contact Form
document.getElementById('quickContactForm').addEventListener('submit', function(e) {
    e.preventDefault();
    showNotification('✅ تم إرسال رسالتك بنجاح!', 'success');
    this.reset();
});

// Admin Panel
function openAdminPanel() {
    document.getElementById('adminModal').classList.add('active');
    loadAdminOrders('all');
}

function closeAdminPanel() {
    document.getElementById('adminModal').classList.remove('active');
}

// Load Admin Orders
function loadAdminOrders(filter = 'all') {
    currentFilter = filter;
    
    getAllOrders(function(orders) {
        let filteredOrders = orders;
        
        if (filter !== 'all') {
            filteredOrders = orders.filter(order => order.status === filter);
        }
        
        updateStats();
        displayAdminOrders(filteredOrders.reverse());
    });
}

// Update Stats
function updateStats() {
    getAllOrders(function(orders) {
        const newOrders = orders.filter(o => o.status === 'جديد').length;
        const inProgress = orders.filter(o => o.status === 'قيد التنفيذ').length;
        const completed = orders.filter(o => o.status === 'مكتمل').length;
        
        document.getElementById('newOrdersCount').textContent = newOrders;
        document.getElementById('inProgressCount').textContent = inProgress;
        document.getElementById('completedCount').textContent = completed;
        document.getElementById('totalOrdersCount').textContent = orders.length;
        
        // Update public stats
        document.getElementById('statTotalOrders').textContent = orders.length;
        document.getElementById('statPendingOrders').textContent = newOrders;
        document.getElementById('statInProgressOrders').textContent = inProgress;
        document.getElementById('statCompletedOrders').textContent = completed;
    });
}

// Update Hero Stats
function updateHeroStats() {
    getAllOrders(function(orders) {
        const completed = orders.filter(o => o.status === 'مكتمل').length;
        const uniqueCustomers = new Set(orders.map(o => o.primaryPhone)).size;
        
        animateCounter('heroCustomers', uniqueCustomers);
        animateCounter('heroOrders', completed);
    });
}

// Animate Counter
function animateCounter(elementId, target) {
    const element = document.getElementById(elementId);
    let current = 0;
    const increment = target / 50;
    const timer = setInterval(function() {
        current += increment;
        if (current >= target) {
            element.textContent = target;
            clearInterval(timer);
        } else {
            element.textContent = Math.floor(current);
        }
    }, 20);
}

// Display Admin Orders
function displayAdminOrders(orders) {
    const container = document.getElementById('adminOrdersContainer');
    
    if (orders.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-inbox"></i>
                <p>لا توجد طلبات</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = orders.map(order => `
        <div class="admin-order-card">
            <div class="order-header">
                <span class="order-id"><i class="fas fa-hashtag"></i> ${order.id || order.timestamp}</span>
                <span class="order-status status-${getStatusClass(order.status)}">${order.status}</span>
            </div>
            <div class="order-info">
                <div class="info-row">
                    <i class="fas fa-user"></i>
                    <span><strong>${order.customerName}</strong> - ${order.primaryPhone}</span>
                </div>
                <div class="info-row">
                    <i class="fas fa-map-marker-alt"></i>
                    <span>${order.address}</span>
                </div>
                <div class="info-row">
                    <i class="fas fa-box"></i>
                    <span>${order.orderDetails}</span>
                </div>
                <div class="info-row">
                    <i class="fas fa-credit-card"></i>
                    <span>${order.paymentMethod}</span>
                </div>
                <div class="info-row">
                    <i class="fas fa-calendar"></i>
                    <span>${order.date} - ${order.time}</span>
                </div>
            </div>
            <div class="order-actions">
                ${order.status !== 'قيد التنفيذ' ? `
                <button class="btn btn-warning" onclick="updateOrderStatus(${order.id || order.timestamp}, 'قيد التنفيذ')">
                    <i class="fas fa-spinner"></i> قيد التنفيذ
                </button>` : ''}
                ${order.status !== 'مكتمل' ? `
                <button class="btn btn-success" onclick="updateOrderStatus(${order.id || order.timestamp}, 'مكتمل')">
                    <i class="fas fa-check"></i> مكتمل
                </button>` : ''}
                <button class="btn btn-primary" onclick='sendToWhatsApp(${JSON.stringify(order).replace(/'/g, "\\'")})'>
                    <i class="fab fa-whatsapp"></i> واتساب
                </button>
                <button class="btn btn-danger" onclick="deleteOrder(${order.id || order.timestamp})">
                    <i class="fas fa-trash"></i> حذف
                </button>
            </div>
        </div>
    `).join('');
}

// Filter Orders
function filterOrders(status) {
    // Update active filter button
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    event.target.classList.add('active');
    
    loadAdminOrders(status);
}

// Search Admin Orders
function searchAdminOrders() {
    const query = document.getElementById('adminSearch').value.toLowerCase();
    
    getAllOrders(function(orders) {
        let filtered = orders;
        
        if (currentFilter !== 'all') {
            filtered = orders.filter(order => order.status === currentFilter);
        }
        
        if (query) {
            filtered = filtered.filter(order => 
                order.customerName.toLowerCase().includes(query) ||
                order.primaryPhone.includes(query) ||
                order.orderDetails.toLowerCase().includes(query) ||
                order.address.toLowerCase().includes(query)
            );
        }
        
        displayAdminOrders(filtered.reverse());
    });
}

// Export to Excel
function exportToExcel() {
    getAllOrders(function(orders) {
        if (orders.length === 0) {
            showNotification('⚠️ لا توجد طلبات للتصدير', 'warning');
            return;
        }
        
        let csv = '\uFEFF';
        csv += 'رقم الطلب,اسم العميل,الهاتف الأساسي,الهاتف الاحتياطي,العنوان,الموقع,تفاصيل الطلب,القيمة,طريقة الدفع,وقت التوصيل,ملاحظات,الحالة,التاريخ,الوقت\n';
        
        orders.forEach(order => {
            csv += `"${order.id || order.timestamp}","${order.customerName}","${order.primaryPhone}","${order.secondaryPhone || ''}","${order.address}","${order.locationLink || ''}","${order.orderDetails}","${order.orderValue || ''}","${order.paymentMethod}","${order.deliveryTime}","${order.additionalNotes || ''}","${order.status}","${order.date}","${order.time}"\n`;
        });
        
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `طلبات_اطلب_يا_فندم_${new Date().toLocaleDateString('ar-EG').replace(/\//g, '-')}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showNotification('✅ تم تصدير الطلبات بنجاح!', 'success');
    });
}

// Print Orders
function printOrders() {
    getAllOrders(function(orders) {
        if (orders.length === 0) {
            showNotification('⚠️ لا توجد طلبات للطباعة', 'warning');
            return;
        }
        
        const printWindow = window.open('', '_blank');
        let html = `
            <html dir="rtl">
            <head>
                <title>طلبات اطلب يا فندم</title>
                <style>
                    body { font-family: Arial; padding: 20px; }
                    h1 { text-align: center; color: #2563eb; }
                    table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                    th, td { border: 1px solid #ddd; padding: 8px; text-align: right; }
                    th { background-color: #2563eb; color: white; }
                    .status-new { background-color: #dbeafe; }
                    .status-progress { background-color: #fef3c7; }
                    .status-completed { background-color: #d1fae5; }
                    @media print { button { display: none; } }
                </style>
            </head>
            <body>
                <h1>طلبات اطلب يا فندم</h1>
                <p>تاريخ الطباعة: ${new Date().toLocaleDateString('ar-EG')} - ${new Date().toLocaleTimeString('ar-EG')}</p>
                <table>
                    <thead>
                        <tr>
                            <th>رقم الطلب</th>
                            <th>العميل</th>
                            <th>الهاتف</th>
                            <th>العنوان</th>
                            <th>الطلب</th>
                            <th>الدفع</th>
                            <th>الحالة</th>
                            <th>التاريخ</th>
                        </tr>
                    </thead>
                    <tbody>
        `;
        
        orders.forEach(order => {
            html += `
                <tr>
                    <td>${order.id || order.timestamp}</td>
                    <td>${order.customerName}</td>
                    <td>${order.primaryPhone}</td>
                    <td>${order.address}</td>
                    <td>${order.orderDetails}</td>
                    <td>${order.paymentMethod}</td>
                    <td class="status-${getStatusClass(order.status)}">${order.status}</td>
                    <td>${order.date}</td>
                </tr>
            `;
        });
        
        html += `
                    </tbody>
                </table>
                <button onclick="window.print()" style="margin-top: 20px; padding: 10px 20px; background: #2563eb; color: white; border: none; cursor: pointer; border-radius: 5px;">طباعة</button>
            </body>
            </html>
        `;
        
        printWindow.document.write(html);
        printWindow.document.close();
    });
}

// Clear Completed Orders
function clearCompletedOrders() {
    if (!confirm('⚠️ هل أنت متأكد من حذف جميع الطلبات المكتملة؟')) {
        return;
    }
    
    if (db) {
        const transaction = db.transaction(['orders'], 'readwrite');
        const objectStore = transaction.objectStore('orders');
        const request = objectStore.openCursor();
        
        request.onsuccess = function(event) {
            const cursor = event.target.result;
            if (cursor) {
                if (cursor.value.status === 'مكتمل') {
                    cursor.delete();
                }
                cursor.continue();
            }
        };
        
        transaction.oncomplete = function() {
            showNotification('✅ تم حذف الطلبات المكتملة بنجاح!', 'success');
            loadAdminOrders(currentFilter);
            updateStats();
        };
    } else {
        let orders = JSON.parse(localStorage.getItem('orders') || '[]');
        orders = orders.filter(order => order.status !== 'مكتمل');
        localStorage.setItem('orders', JSON.stringify(orders));
        showNotification('✅ تم حذف الطلبات المكتملة بنجاح!', 'success');
        loadAdminOrders(currentFilter);
        updateStats();
    }
}

// Clear Daily Orders
function clearDailyOrders() {
    if (!confirm('⚠️ هل أنت متأكد من حذف جميع طلبات اليوم؟')) {
        return;
    }
    
    const today = new Date().toLocaleDateString('ar-EG');
    
    if (db) {
        const transaction = db.transaction(['orders'], 'readwrite');
        const objectStore = transaction.objectStore('orders');
        const request = objectStore.openCursor();
        
        request.onsuccess = function(event) {
            const cursor = event.target.result;
            if (cursor) {
                if (cursor.value.date === today) {
                    cursor.delete();
                }
                cursor.continue();
            }
        };
        
        transaction.oncomplete = function() {
            showNotification('✅ تم حذف طلبات اليوم بنجاح!', 'success');
            loadAdminOrders(currentFilter);
            updateStats();
        };
    } else {
        let orders = JSON.parse(localStorage.getItem('orders') || '[]');
        orders = orders.filter(order => order.date !== today);
        localStorage.setItem('orders', JSON.stringify(orders));
        showNotification('✅ تم حذف طلبات اليوم بنجاح!', 'success');
        loadAdminOrders(currentFilter);
        updateStats();
    }
}

// Backup Data
function backupData() {
    getAllOrders(function(orders) {
        getAllComments(function(comments) {
            const backup = {
                orders: orders,
                comments: comments,
                date: new Date().toISOString()
            };
            
            const dataStr = JSON.stringify(backup, null, 2);
            const blob = new Blob([dataStr], { type: 'application/json' });
            const link = document.createElement('a');
            const url = URL.createObjectURL(blob);
            link.setAttribute('href', url);
            link.setAttribute('download', `backup_اطلب_يا_فندم_${Date.now()}.json`);
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            showNotification('✅ تم إنشاء نسخة احتياطية بنجاح!', 'success');
        });
    });
}

// Show Terms
function showTerms() {
    alert(`
الشروط والأحكام:

1. جميع البيانات المدخلة صحيحة ودقيقة
2. الموافقة على سياسة الخصوصية
3. الالتزام بطريقة الدفع المحددة
4. التواصل عند أي استفسار

شكراً لثقتكم في اطلب يا فندم
    `);
}

// Notification System
function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.style.cssText = `
        position: fixed;
        top: 80px;
        right: 20px;
        background: white;
        padding: 1rem 1.5rem;
        border-radius: 12px;
        box-shadow: 0 10px 25px rgba(0,0,0,0.2);
        z-index: 9999;
        min-width: 300px;
        animation: slideInRight 0.3s;
    `;
    
    let icon = 'fa-info-circle';
    let color = '#2563eb';
    
    if (type === 'success') {
        icon = 'fa-check-circle';
        color = '#22c55e';
    } else if (type === 'warning') {
        icon = 'fa-exclamation-triangle';
        color = '#f59e0b';
    } else if (type === 'error') {
        icon = 'fa-times-circle';
        color = '#ef4444';
    }
    
    notification.innerHTML = `
        <div style="display: flex; align-items: center; gap: 1rem;">
            <i class="fas ${icon}" style="font-size: 1.5rem; color: ${color};"></i>
            <span style="flex: 1;">${message}</span>
            <button onclick="this.parentElement.parentElement.remove()" style="background: none; border: none; font-size: 1.2rem; cursor: pointer; color: #64748b;">&times;</button>
        </div>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOutRight 0.3s';
        setTimeout(() => notification.remove(), 300);
    }, 5000);
}

// Scroll Effects
function initScrollEffects() {
    // Scroll to top button
    const scrollTopBtn = document.getElementById('scrollTopBtn');
    
    window.addEventListener('scroll', function() {
        if (window.pageYOffset > 300) {
            scrollTopBtn.classList.add('visible');
        } else {
            scrollTopBtn.classList.remove('visible');
        }
    });
    
    // Active navigation
    const sections = document.querySelectorAll('section[id]');
    
    window.addEventListener('scroll', function() {
        const scrollY = window.pageYOffset;
        
        sections.forEach(section => {
            const sectionHeight = section.offsetHeight;
            const sectionTop = section.offsetTop - 100;
            const sectionId = section.getAttribute('id');
            
            if (scrollY > sectionTop && scrollY <= sectionTop + sectionHeight) {
                document.querySelectorAll('.nav-link').forEach(link => {
                    link.classList.remove('active');
                    if (link.getAttribute('href') === '#' + sectionId) {
                        link.classList.add('active');
                    }
                });
            }
        });
    });
}

// Scroll to Section
function scrollToSection(sectionId) {
    document.getElementById(sectionId).scrollIntoView({ behavior: 'smooth' });
}

// Scroll to Top
function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Toggle Mobile Menu
function toggleMobileMenu() {
    document.getElementById('mainNav').classList.toggle('active');
}

// Close modal on outside click
window.onclick = function(event) {
    const adminModal = document.getElementById('adminModal');
    const successModal = document.getElementById('successModal');
    
    if (event.target === adminModal) {
        closeAdminPanel();
    }
    
    if (event.target === successModal) {
        closeSuccessModal();
    }
};

// Smooth scroll for all anchor links
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function(e) {
        const href = this.getAttribute('href');
        if (href !== '#') {
            e.preventDefault();
            const target = document.querySelector(href);
            if (target) {
                target.scrollIntoView({ behavior: 'smooth' });
            }
        }
    });
});

// Add animation styles
const style = document.createElement('style');
style.textContent = `
    @keyframes slideInRight {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOutRight {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);