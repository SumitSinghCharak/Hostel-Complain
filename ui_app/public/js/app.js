// Client-side interactions for Hostel Complaint Management System
document.addEventListener('DOMContentLoaded', () => {
    // 1. Alert Dismissal
    const alerts = document.querySelectorAll('.alert');
    alerts.forEach(alert => {
        // Append close button if missing
        if (!alert.querySelector('.alert-close')) {
            const closeBtn = document.createElement('button');
            closeBtn.className = 'alert-close';
            closeBtn.innerHTML = '&times;';
            closeBtn.setAttribute('aria-label', 'Close');
            closeBtn.onclick = () => fadeAndRemove(alert);
            alert.appendChild(closeBtn);
        }

        // Auto-fade after 5.5 seconds
        setTimeout(() => {
            fadeAndRemove(alert);
        }, 5500);
    });

    function fadeAndRemove(el) {
        if (!el) return;
        el.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
        el.style.opacity = '0';
        el.style.transform = 'translateY(-4px)';
        setTimeout(() => el.remove(), 300);
    }

    // 2. Escape Key Closes Any Active Modal
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const modals = document.querySelectorAll('[id$="Modal"]');
            modals.forEach(m => {
                if (m.style.display === 'flex') {
                    m.style.display = 'none';
                }
            });
        }
    });

    // 3. Prevent Double Form Submission
    const forms = document.querySelectorAll('form');
    forms.forEach(form => {
        form.addEventListener('submit', function () {
            const submitBtn = this.querySelector('button[type="submit"]');
            if (submitBtn && !submitBtn.disabled) {
                // If it's a file upload form, don't immediately disable to let multipart send
                if (!this.getAttribute('enctype')) {
                    setTimeout(() => {
                        submitBtn.disabled = true;
                    }, 50);
                }
            }
        });
    });
});
