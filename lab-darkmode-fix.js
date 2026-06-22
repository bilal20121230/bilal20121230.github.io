// 实验室页面深色模式切换
(function() {
    var html = document.querySelector('html');
    var themeState = getCookie("themeState") || "Light";
    var Checkbox = document.getElementById('myonoffswitch');
    
    function getCookie(name) {
        var value = "; " + document.cookie;
        var parts = value.split("; " + name + "=");
        if (parts.length == 2) return parts.pop().split(";").shift();
    }
    
    function setCookie(name, value, days) {
        var expires = "";
        if (days) {
            var date = new Date();
            date.setTime(date.getTime() + (days * 24 * 60 * 60 * 1000));
            expires = "; expires=" + date.toUTCString();
        }
        document.cookie = name + "=" + (value || "") + expires + "; path=/";
    }
    
    function changeTheme(theme) {
        html.dataset.theme = theme;
        setCookie("themeState", theme, 365);
        themeState = theme;
    }
    
    if (Checkbox) {
        Checkbox.addEventListener('change', function () {
            if (themeState == "Dark") {
                changeTheme("Light");
                Checkbox.checked = true;
            } else if (themeState == "Light") {
                changeTheme("Dark");
                Checkbox.checked = false;
            } else {
                changeTheme("Dark");
                Checkbox.checked = false;
            }
        });
        
        // 初始化开关状态
        if (themeState == "Dark") {
            Checkbox.checked = false;
        } else {
            Checkbox.checked = true;
        }
    }
    
    // 初始化主题
    changeTheme(themeState);
})();
