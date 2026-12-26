console.log('%cCopyright © 2024 billy.net',
    'background-color: #ff00ff; color: white; font-size: 24px; font-weight: bold; padding: 10px;'
);
console.log('%c   /\\_/\\', 'color: #8B4513; font-size: 20px;');
console.log('%c  ( o.o )', 'color: #8B4513; font-size: 20px;');
console.log(' %c  > ^ <', 'color: #8B4513; font-size: 20px;');
console.log('  %c /  ~ \\', 'color: #8B4513; font-size: 20px;');
console.log('  %c/______\\', 'color: #8B4513; font-size: 20px;');

document.addEventListener('contextmenu', function (event) {
    event.preventDefault();
});

// 技能格：按视口宽度只加载当前那张 SVG，避免两张冗余同时下载
(function () {
    var pc = document.getElementById('skillPc');
    var wap = document.getElementById('skillWap');
    if (!pc || !wap) return;
    function loadSkill() {
        var mobile = window.innerWidth <= 800;
        var target = mobile ? wap : pc;
        if (!target.getAttribute('src')) {
            target.src = './static/img/skill' + (mobile ? 'Wap' : 'Pc') + '.svg';
        }
    }
    loadSkill();
    var rt;
    window.addEventListener('resize', function () {
        clearTimeout(rt);
        rt = setTimeout(loadSkill, 200);
    });
})();

function handlePress(event) {
    this.classList.add('pressed');
}

function handleRelease(event) {
    this.classList.remove('pressed');
}

function handleCancel(event) {
    this.classList.remove('pressed');
}

var buttons = document.querySelectorAll('.projectItem');
buttons.forEach(function (button) {
    button.addEventListener('mousedown', handlePress);
    button.addEventListener('mouseup', handleRelease);
    button.addEventListener('mouseleave', handleCancel);
    button.addEventListener('touchstart', handlePress);
    button.addEventListener('touchend', handleRelease);
    button.addEventListener('touchcancel', handleCancel);
});

function toggleClass(selector, className) {
    var elements = document.querySelectorAll(selector);
    elements.forEach(function (element) {
        element.classList.toggle(className);
    });
}

function pop(imageURL) {
    var tcMainElement = document.querySelector(".tc-img");
    if (imageURL) {
        tcMainElement.src = imageURL;
    }
    toggleClass(".tc-main", "active");
    toggleClass(".tc", "active");
}

var tc = document.getElementsByClassName('tc');
var tc_main = document.getElementsByClassName('tc-main');
if (tc[0]) {
    tc[0].addEventListener('click', function (event) {
        pop();
    });
}
if (tc_main[0]) {
    tc_main[0].addEventListener('click', function (event) {
        event.stopPropagation();
    });
}



function setCookie(name, value, days) {
    var expires = "";
    if (days) {
        var date = new Date();
        date.setTime(date.getTime() + days * 24 * 60 * 60 * 1000);
        expires = "; expires=" + date.toUTCString();
    }
    document.cookie = name + "=" + value + expires + "; path=/";
}

function getCookie(name) {
    var nameEQ = name + "=";
    var cookies = document.cookie.split(';');
    for (var i = 0; i < cookies.length; i++) {
        var cookie = cookies[i];
        while (cookie.charAt(0) == ' ') {
            cookie = cookie.substring(1, cookie.length);
        }
        if (cookie.indexOf(nameEQ) == 0) {
            return cookie.substring(nameEQ.length, cookie.length);
        }
    }
    return null;
}















document.addEventListener('DOMContentLoaded', function () {





    var html = document.querySelector('html');
    var themeState = getCookie("themeState") || "Light";
    var tanChiShe = document.getElementById("tanChiShe");





    function changeTheme(theme) {
        if (tanChiShe) {
            tanChiShe.src = "./static/img/snake-" + theme + ".svg";
        }
        html.dataset.theme = theme;
        setCookie("themeState", theme, 365);
        themeState = theme;
    }





    var Checkbox = document.getElementById('myonoffswitch')
    Checkbox.addEventListener('change', function () {
        if (themeState == "Dark") {
            changeTheme("Light");
        } else if (themeState == "Light") {
            changeTheme("Dark");
        } else {
            changeTheme("Dark");
        }
    });


    if (themeState == "Dark") {
        Checkbox.checked = false;
    }

    changeTheme(themeState);

















   

    var fpsElement = document.createElement('div');
    fpsElement.id = 'fps';
    fpsElement.style.zIndex = '10000';
    fpsElement.style.position = 'fixed';
    fpsElement.style.left = '0';
    document.body.insertBefore(fpsElement, document.body.firstChild);

    var showFPS = (function () {
        var requestAnimationFrame = window.requestAnimationFrame ||
            window.webkitRequestAnimationFrame ||
            window.mozRequestAnimationFrame ||
            window.oRequestAnimationFrame ||
            window.msRequestAnimationFrame ||
            function (callback) {
                window.setTimeout(callback, 1000 / 60);
            };

        var fps = 0,
            last = Date.now(),
            offset, step, appendFps;

        step = function () {
            offset = Date.now() - last;
            fps += 1;

            if (offset >= 1000) {
                last += offset;
                appendFps(fps);
                fps = 0;
            }

            requestAnimationFrame(step);
        };

        appendFps = function (fpsValue) {
            fpsElement.textContent = 'FPS: ' + fpsValue;
        };

        step();
    })();
    
    
    
    //pop('./static/img/tz.jpg')
    
    
    
});






var pageLoading = document.querySelector("#billy-loading");
var LOAD_MIN_FULL_MS = 500;    // 完全缓存：动画压到 0.5 秒左右
var LOAD_MIN_EMPTY_MS = 6000;  // 基本未缓存：最长 6 秒（上限）
var LOAD_MAX_MS = 6000;        // 兜底上限，避免资源卡死导致遮罩永久不消失
var startedAt = Date.now();
var resourcesReady = false;
var minMs = LOAD_MIN_EMPTY_MS; // 初始按未缓存取值，资源就绪后按命中率插值

// 统计本地静态资源缓存命中率：
// 强缓存（内存/磁盘）transferSize 为 0；304 协商缓存响应体 encodedBodySize 为 0，本体仍取自本地副本。
function cacheHitRatio() {
    try {
        var res = performance.getEntriesByType('resource');
        var local = 0, cached = 0;
        res.forEach(function (r) {
            if (/\/static\/|\.(svg|png|jpe?g|webp|ico|js|css|ttf|woff2?)(\?|#|$)/i.test(r.name)) {
                local++;
                if (r.transferSize === 0 || r.encodedBodySize === 0) cached++;
            }
        });
        return local > 0 ? cached / local : 0;
    } catch (e) {
        return 0;
    }
}

function hideLoading() {
    if (!pageLoading) return;
    if (pageLoading.dataset.gone) return;
    pageLoading.dataset.gone = "1";
    pageLoading.style.opacity = "0";
    setTimeout(function () {
        pageLoading.style.display = "none";
    }, 250);
}

// 满最短时长且资源就绪（或已到兜底上限）才淡出
function tryHide() {
    if (!pageLoading || pageLoading.dataset.gone) return;
    var elapsed = Date.now() - startedAt;
    if ((resourcesReady && elapsed >= minMs) || elapsed >= LOAD_MAX_MS) {
        hideLoading();
    }
}

// 资源就绪后按缓存命中率插值：命中率越高动画越短，全缓存 0.5 秒，零缓存 6 秒封顶
window.addEventListener('load', function () {
    resourcesReady = true;
    var ratio = cacheHitRatio();
    minMs = LOAD_MIN_EMPTY_MS - (LOAD_MIN_EMPTY_MS - LOAD_MIN_FULL_MS) * ratio;
    tryHide();
});

// 轮询检查：到点即关，无需等待某个慢事件
var loadingTimer = setInterval(function () {
    if (!pageLoading || pageLoading.dataset.gone) { clearInterval(loadingTimer); return; }
    tryHide();
}, 200);

// 兜底：到上限强制隐藏，防止遮罩卡死
setTimeout(hideLoading, LOAD_MAX_MS);


// 每日一言功能 - 自动轮询版（仅顶部展示区，无手动弹窗）
(function() {
    const quoteText = document.getElementById('quote-text');
    const quoteAuthor = document.getElementById('quote-author');
    if (!quoteText || !quoteAuthor) return;

    const API_URLS = [
        'https://api.nxvav.cn/api/yiyan/?encode=json&charset=utf-8',
        'https://v1.hitokoto.cn/?c=a&c=b&c=c&c=d&c=e&c=f&c=g&encode=json'
    ];

    let lastQuote = '';
    let currentApiIndex = 0;
    let retryCount = 0;
    const MAX_RETRIES = 3;
    const hasAbortController = typeof AbortController !== 'undefined';

    async function attemptGetQuote() {
        const currentApiUrl = API_URLS[currentApiIndex];
        const fetchOptions = { method: 'GET', headers: { 'Accept': 'application/json' }, cache: 'no-cache' };
        let controller, timeoutId;
        if (hasAbortController) {
            controller = new AbortController();
            fetchOptions.signal = controller.signal;
            timeoutId = setTimeout(() => controller.abort(), 10000);
        }
        try {
            const response = await fetch(currentApiUrl, fetchOptions);
            if (timeoutId) clearTimeout(timeoutId);
            if (!response.ok) throw new Error('HTTP错误! 状态码: ' + response.status);
            const data = await response.json();
            let quote, author;
            if (data.yiyan) { quote = data.yiyan; author = data.nick || ''; }
            else if (data.hitokoto) { quote = data.hitokoto; author = data.from || ''; }
            else throw new Error('API返回的数据格式不正确');
            if (!quote) throw new Error('未获取到有效内容');
            if (quote === lastQuote && retryCount < MAX_RETRIES) {
                retryCount++;
                currentApiIndex = (currentApiIndex + 1) % API_URLS.length;
                return attemptGetQuote();
            }
            lastQuote = quote;
            quoteText.textContent = quote;
            quoteAuthor.textContent = author ? '- ' + author : '';
        } catch (error) {
            if ((error.name === 'AbortError' || (error.message && error.message.includes('NetworkError'))) && retryCount < MAX_RETRIES) {
                retryCount++;
                currentApiIndex = (currentApiIndex + 1) % API_URLS.length;
                return attemptGetQuote();
            }
            throw error;
        }
    }

    async function getDailyQuote() {
        retryCount = 0;
        try { await attemptGetQuote(); }
        catch (error) {
            console.error('获取每日一言失败:', error);
            quoteText.textContent = '获取每日一言失败，请稍后重试';
            quoteAuthor.textContent = '';
        }
    }

    document.addEventListener('DOMContentLoaded', function() {
        getDailyQuote();
        setInterval(getDailyQuote, 5000);
    });
})();


// 点击绽放特效：在指针处生成一朵小花 / 一颗星星，短暂绽放后自然消失；
// 开关可关闭，状态记入 cookie。粒子层不拦截任何点击。
(function () {
    var toggle = document.getElementById('fxswitch');
    if (!toggle) return;

    var layer = document.getElementById('fx-layer');
    var COLORS = ['#747bff', '#ff9db1', '#ffd66b', '#8fd3a8', '#9ecbff'];

    var enabled = getCookie('fxState') !== 'off';
    toggle.checked = enabled;

    function rand(min, max) { return min + Math.random() * (max - min); }
    function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

    function flowerSVG(color) {
        var petals = '';
        for (var i = 0; i < 5; i++) {
            var ang = (i * 72) * Math.PI / 180;
            var x = 16 + Math.cos(ang) * 7;
            var y = 16 + Math.sin(ang) * 7;
            petals += '<ellipse cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) +
                '" rx="4.6" ry="7.2" fill="' + color + '" opacity="0.9" transform="rotate(' + (i * 72) + ' ' +
                x.toFixed(1) + ' ' + y.toFixed(1) + ')"/>';
        }
        return '<svg width="32" height="32" viewBox="0 0 32 32">' + petals +
            '<circle cx="16" cy="16" r="3.4" fill="#fff" opacity="0.95"/></svg>';
    }

    function starSVG(color) {
        return '<svg width="28" height="28" viewBox="0 0 32 32">' +
            '<path d="M16 3 L18.4 13.6 L29 16 L18.4 18.4 L16 29 L13.6 18.4 L3 16 L13.6 13.6 Z" fill="' + color + '"/></svg>';
    }

    function spawn(x, y) {
        if (!enabled || !layer) return;

        var color = pick(COLORS);
        var main = document.createElement('div');
        main.className = 'fx-particle fx-main';
        main.style.left = x + 'px';
        main.style.top = y + 'px';
        main.style.setProperty('--sway', rand(-18, 18) + 'px');
        main.style.setProperty('--spin', rand(20, 50) + 'deg');
        main.style.setProperty('--dur', rand(0.8, 1.15) + 's');
        main.innerHTML = Math.random() < 0.5 ? flowerSVG(color) : starSVG(color);
        layer.appendChild(main);
        main.addEventListener('animationend', function () { main.remove(); });

        var bits = 2 + Math.floor(Math.random() * 2);
        for (var i = 0; i < bits; i++) {
            var bit = document.createElement('div');
            bit.className = 'fx-particle fx-bit';
            var size = rand(4, 7);
            bit.style.width = size + 'px';
            bit.style.height = size + 'px';
            bit.style.left = x + 'px';
            bit.style.top = y + 'px';
            bit.style.background = pick(COLORS);
            bit.style.setProperty('--dx', rand(-28, 28) + 'px');
            bit.style.setProperty('--dy', rand(-24, 20) + 'px');
            bit.style.setProperty('--dur', rand(0.6, 0.9) + 's');
            layer.appendChild(bit);
            bit.addEventListener('animationend', function () { bit.remove(); });
        }
    }

    document.addEventListener('pointerdown', function (e) {
        spawn(e.clientX, e.clientY);
    });

    toggle.addEventListener('change', function () {
        enabled = toggle.checked;
        setCookie('fxState', enabled ? 'on' : 'off', 365);
        if (!enabled && layer) layer.innerHTML = '';
    });
})();


