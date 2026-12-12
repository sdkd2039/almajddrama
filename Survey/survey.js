// survey.js — يرسل ردود الاستبيان إلى الإيميل عبر FormSubmit (بدون نماذج قوقل وبدون سيرفر)
// الإيميل يُضبط في ملف config.js
(function () {
    var form = document.getElementById('survey');
    if (!form) return;

    var btn = form.querySelector('.submit-btn');
    var status = document.getElementById('status');
    var thanks = document.getElementById('thanks');
    var surveyName = form.getAttribute('data-survey') || 'استبيان';

    // إزالة علامة الخطأ عند الإجابة
    form.addEventListener('change', function (e) {
        var q = e.target.closest('.q');
        if (q) q.classList.remove('invalid');
    });
    form.addEventListener('input', function (e) {
        var q = e.target.closest('.q');
        if (q) q.classList.remove('invalid');
    });

    function questionValue(q) {
        var vals = [];
        q.querySelectorAll('input, textarea').forEach(function (el) {
            if (el.type === 'radio' || el.type === 'checkbox') {
                if (el.checked) vals.push(el.value);
            } else if (el.value.trim()) {
                vals.push(el.value.trim());
            }
        });
        return vals;
    }

    function validate() {
        var firstBad = null;
        form.querySelectorAll('.q[data-required]').forEach(function (q) {
            var em = q.querySelector('input[type="email"]');
            var badEmail = em && em.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em.value.trim());
            if (questionValue(q).length === 0 || badEmail) {
                q.classList.add('invalid');
                if (!firstBad) firstBad = q;
            }
        });
        if (firstBad) firstBad.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return !firstBad;
    }

    function showError(msg) {
        status.textContent = msg;
        status.className = 'status err';
        btn.disabled = false;
        btn.textContent = 'إرسال';
    }

    form.addEventListener('submit', function (e) {
        e.preventDefault();
        status.className = 'status';

        // حماية من البوتات
        if (form.querySelector('[name="_honey"]').value) return;
        if (!validate()) return;

        var target = (window.SURVEY_EMAIL || '').trim();
        if (!target || target.indexOf('YOUR_') === 0) {
            showError('الاستبيان لم يُفعّل بعد (لم يُضبط إيميل الاستقبال).');
            return;
        }

        var data = {
            _subject: 'رد جديد: ' + surveyName + ' — دراما المجد',
            _template: 'table',
            _captcha: 'false',
            'الاستبيان': surveyName
        };

        form.querySelectorAll('.q').forEach(function (q) {
            var vals = questionValue(q);
            data[q.getAttribute('data-label')] = vals.length ? vals.join('، ') : '—';
        });

        // إيميل المشارك يصير "رد على" في الإيميل اللي يوصلك
        var userEmail = form.querySelector('input[type="email"]');
        if (userEmail && userEmail.value.trim()) data._replyto = userEmail.value.trim();

        data['وقت الإرسال'] = new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' });
        data['الجهاز'] = navigator.userAgent;

        btn.disabled = true;
        btn.textContent = 'جاري الإرسال...';

        // إرسال سريع: نعرض الشكر خلال ثانية ونص، والطلب يكمل بالخلفية (keepalive)
        var settled = false;
        function showThanks() {
            if (settled) return;
            settled = true;
            form.style.display = 'none';
            thanks.style.display = 'block';
            document.body.classList.add('survey-done');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        function fail(msg) {
            if (settled) { console.warn('survey:', msg); return; }
            settled = true;
            showError(msg);
        }
        var timer = setTimeout(showThanks, 1500);

        fetch('https://formsubmit.co/ajax/' + encodeURIComponent(target), {
            method: 'POST',
            keepalive: true,
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify(data)
        })
            .then(function (r) {
                return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; });
            })
            .then(function (res) {
                var msg = String(res.j.message || '');
                if (/activat/i.test(msg)) {
                    clearTimeout(timer);
                    fail('الاستبيان يحتاج تفعيل من صاحبه: وصلته رسالة تفعيل على الإيميل (شيّك على السبام)، وبعد ما يضغط Activate جرّب الإرسال مرة ثانية.');
                    return;
                }
                if (!res.ok || String(res.j.success) === 'false') {
                    clearTimeout(timer);
                    fail('تعذّر الإرسال: ' + (msg || 'خطأ غير معروف'));
                    return;
                }
                clearTimeout(timer);
                showThanks();
            })
            .catch(function () {
                clearTimeout(timer);
                fail('تعذّر الوصول لخدمة الإرسال، تأكد من اتصالك بالإنترنت وحاول مرة ثانية.');
            });
    });
})();
