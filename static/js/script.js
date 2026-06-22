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
tc[0].addEventListener('click', function (event) {
    pop();
});
tc_main[0].addEventListener('click', function (event) {
    event.stopPropagation();
});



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
window.addEventListener('load', function() {
    setTimeout(function () {
        pageLoading.style.opacity = '0';
    }, 100);
});

// 每日一言功能实现 - 增强版
(function() {
    // 检查必要的DOM元素是否存在
    const dailyQuoteItem = document.getElementById('daily-quote-item');
    const quoteModal = document.getElementById('quote-modal');
    const modalQuoteText = document.getElementById('modal-quote-text');
    const modalQuoteSource = document.getElementById('modal-quote-source');
    const modalGetQuoteBtn = document.getElementById('modal-get-quote-btn');
    const modalCloseBtn = document.getElementById('modal-close-btn');
    const quoteText = document.getElementById('quote-text');
    const quoteAuthor = document.getElementById('quote-author');
    
    // 检查是否所有必要的元素都已加载
    if (!dailyQuoteItem || !quoteModal || !modalQuoteText || !modalQuoteSource || !modalGetQuoteBtn || !modalCloseBtn || !quoteText || !quoteAuthor) {
        console.error('每日一言功能所需的DOM元素不完整，功能可能无法正常使用。');
        return; // 如果元素不完整，不继续执行
    }
    
    // API地址列表 - 提供多个备用地址以提高兼容性
    const API_URLS = [
        'https://api.nxvav.cn/api/yiyan/?encode=json&charset=utf-8',
        'https://v1.hitokoto.cn/?c=a&c=b&c=c&c=d&c=e&c=f&c=g&encode=json'
    ];
    
    // 上一次获取的内容，用于去重
    let lastQuote = '';
    
    // 当前使用的API索引
    let currentApiIndex = 0;
    
    // 重试次数
    let retryCount = 0;
    const MAX_RETRIES = 3;
    
    // 检查AbortController兼容性
    const hasAbortController = typeof AbortController !== 'undefined';
    
    // 获取每日一言的函数
    async function getDailyQuote() {
        try {
            // 重置重试计数
            retryCount = 0;
            
            // 尝试获取数据
            await attemptGetQuote();
            
        } catch (error) {
            console.error('获取每日一言失败:', error);
            
            // 显示错误信息
            const errorMessage = '获取每日一言失败，请稍后重试';
            quoteText.textContent = errorMessage;
            quoteAuthor.textContent = '';
            modalQuoteText.textContent = errorMessage;
            modalQuoteSource.textContent = '';
        }
    }
    
    // 尝试获取每日一言，带重试机制
    async function attemptGetQuote() {
        try {
            // 使用当前索引的API地址
            const currentApiUrl = API_URLS[currentApiIndex];
            
            // 准备fetch选项
            const fetchOptions = {
                method: 'GET',
                headers: {
                    'Accept': 'application/json'
                },
                cache: 'no-cache'
            };
            
            // 设置超时（如果浏览器支持）
            let controller, timeoutId;
            if (hasAbortController) {
                controller = new AbortController();
                fetchOptions.signal = controller.signal;
                timeoutId = setTimeout(() => controller.abort(), 10000); // 延长超时时间到10秒
            }
            
            // 发起请求
            const response = await fetch(currentApiUrl, fetchOptions);
            
            // 清除超时定时器
            if (timeoutId) clearTimeout(timeoutId);
            
            if (!response.ok) {
                throw new Error(`HTTP错误! 状态码: ${response.status}`);
            }
            
            const data = await response.json();
            
            // 处理不同API返回的不同数据格式
            let quote, author;
            if (data.yiyan) {
                // 第一个API的格式
                quote = data.yiyan;
                author = data.nick || '';
            } else if (data.hitokoto) {
                // 第二个API的格式
                quote = data.hitokoto;
                author = data.from || '';
            } else {
                throw new Error('API返回的数据格式不正确');
            }
            
            // 数据验证
            if (!quote) {
                throw new Error('未获取到有效内容');
            }
            
            // 去重处理
            if (quote === lastQuote && retryCount < MAX_RETRIES) {
                // 如果和上次相同且重试次数未达上限，增加重试计数并重新获取
                retryCount++;
                // 切换到下一个API
                currentApiIndex = (currentApiIndex + 1) % API_URLS.length;
                return attemptGetQuote();
            }
            
            lastQuote = quote;
            
            // 更新页面显示
            quoteText.textContent = quote;
            quoteAuthor.textContent = author ? `- ${author}` : '';
            
            // 更新弹窗显示
            modalQuoteText.textContent = quote;
            modalQuoteSource.textContent = author ? `- ${author}` : '';
            
        } catch (error) {
            // 如果是超时或网络错误，尝试切换到备用API
            if ((error.name === 'AbortError' || error.message.includes('NetworkError')) && retryCount < MAX_RETRIES) {
                retryCount++;
                // 切换到下一个API
                currentApiIndex = (currentApiIndex + 1) % API_URLS.length;
                console.log(`尝试使用备用API (${retryCount}/${MAX_RETRIES})`);
                return attemptGetQuote();
            }
            
            // 如果达到最大重试次数或其他错误，抛出异常
            throw error;
        }
    }
    
    // 打开弹窗
    function openQuoteModal() {
        quoteModal.classList.add('active');
        // 防止页面滚动
        document.body.style.overflow = 'hidden';
    }
    
    // 关闭弹窗
    function closeQuoteModal() {
        quoteModal.classList.remove('active');
        // 恢复页面滚动
        document.body.style.overflow = '';
    }
    
    // 点击项目项打开弹窗
    dailyQuoteItem.addEventListener('click', openQuoteModal);
    
    // 点击按钮获取新的每日一言
    modalGetQuoteBtn.addEventListener('click', getDailyQuote);
    
    // 点击关闭按钮关闭弹窗
    modalCloseBtn.addEventListener('click', closeQuoteModal);
    
    // 点击弹窗外部区域关闭弹窗
    quoteModal.addEventListener('click', function(event) {
        if (event.target === quoteModal) {
            closeQuoteModal();
        }
    });
    
    // 按ESC键关闭弹窗
    document.addEventListener('keydown', function(event) {
        if (event.key === 'Escape' && quoteModal.classList.contains('active')) {
            closeQuoteModal();
        }
    });
    
    // 页面加载时获取每日一言
    document.addEventListener('DOMContentLoaded', function() {
        // 初始获取
        getDailyQuote();
        
        // 设置定时器，每5秒更新一次
        setInterval(getDailyQuote, 5000);
    });
})();

