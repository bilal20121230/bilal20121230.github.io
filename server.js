// 修改导入部分
const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');
const querystring = require('querystring');

// 导入PHP认证器替代原有的安全模块
const PHPAuthenticator = require('./.secure/php-authenticator');

// 初始化PHP认证器
const phpAuthenticator = new PHPAuthenticator();

// 服务器配置
const PORT = 8080;
const HOSTNAME = 'localhost';
const DOCUMENT_ROOT = __dirname;

// MIME类型映射
const MIME_TYPES = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.txt': 'text/plain'
};

// 创建HTTP服务器
const server = http.createServer((req, res) => {
    // 解析请求URL
    const parsedUrl = url.parse(req.url);
    let filePath = path.join(DOCUMENT_ROOT, req.url === '/' ? 'index.html' : req.url);

    // 处理管理员API请求 - 支持两种路径格式
    if (parsedUrl.pathname.startsWith('/admin/api/') || parsedUrl.pathname.startsWith('/admin-api/')) {
        // 规范化路径为/admin/api/格式
        const normalizedPath = parsedUrl.pathname.replace('/admin-api/', '/admin/api/');
        const normalizedUrl = Object.assign({}, parsedUrl, { pathname: normalizedPath });
        handleAdminApiRequest(req, res, normalizedUrl);
        return;
    }

    // 对于admin.html和static_admin.html，始终允许访问
    if (req.url === '/admin.html' || req.url === '/static_admin.html') {
        serveFile(filePath, res);
        return;
    }

    // 检查文件是否存在
    fs.exists(filePath, (exists) => {
        if (!exists) {
            // 文件不存在时返回404
            res.writeHead(404, { 'Content-Type': 'text/html' });
            res.end(`<h1>404 Not Found</h1><p>请求的文件 ${req.url} 不存在</p>`);
            return;
        }
        
        // 检查是否是目录
        fs.stat(filePath, (err, stats) => {
            if (err) {
                res.writeHead(500, { 'Content-Type': 'text/html' });
                res.end(`<h1>500 Internal Server Error</h1><p>服务器错误: ${err.message}</p>`);
                return;
            }
            
            if (stats.isDirectory()) {
                // 如果是目录，尝试访问index.html
                filePath = path.join(filePath, 'index.html');
                fs.exists(filePath, (dirIndexExists) => {
                    if (!dirIndexExists) {
                        res.writeHead(404, { 'Content-Type': 'text/html' });
                        res.end(`<h1>404 Not Found</h1><p>目录 ${req.url} 中没有index.html文件</p>`);
                        return;
                    }
                    serveFile(filePath, res);
                });
            } else {
                // 提供文件
                serveFile(filePath, res);
            }
        });
    });
});

// 提供文件的函数
function serveFile(filePath, res) {
    const extname = path.extname(filePath);
    const contentType = MIME_TYPES[extname] || 'application/octet-stream';
    
    // 读取并提供文件
    const fileStream = fs.createReadStream(filePath);
    
    fileStream.on('error', (err) => {
        res.writeHead(500, { 'Content-Type': 'text/html' });
        res.end(`<h1>500 Internal Server Error</h1><p>无法读取文件: ${err.message}</p>`);
    });
    
    res.writeHead(200, { 'Content-Type': contentType });
    fileStream.pipe(res);
}

// 启动服务器
server.listen(PORT, HOSTNAME, () => {
    console.log(`\n======================================`);
    console.log(`Billy's Personal Blog - Node.js Server`);
    console.log(`======================================`);
    console.log(`服务器运行在: http://${HOSTNAME}:${PORT}`);
    console.log(`博客首页: http://${HOSTNAME}:${PORT}/index.html`);
    console.log(`管理员登录页面: http://${HOSTNAME}:${PORT}/static_admin.html`);
    console.log(`\n按 Ctrl+C 停止服务器`);
    console.log(`======================================`);
});

// 处理服务器错误
server.on('error', (err) => {
    console.error('服务器错误:', err);
    if (err.code === 'EADDRINUSE') {
        console.error(`端口 ${PORT} 已被占用，请关闭占用该端口的程序后重试。`);
    }
});

// ==================== 管理员API处理函数 ==================== 

/**
 * 处理管理员API请求
 */
function handleAdminApiRequest(req, res, parsedUrl) {
    // 设置CORS头
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    // 处理OPTIONS请求
    if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }

    // 处理登录请求
    if (parsedUrl.pathname === '/admin/api/login' && req.method === 'POST') {
        handleLoginRequest(req, res);
        return;
    }

    // 处理登出请求
    if (parsedUrl.pathname === '/admin/api/logout' && req.method === 'POST') {
        handleLogoutRequest(req, res);
        return;
    }

    // 处理会话验证请求
    if (parsedUrl.pathname === '/admin/api/verify-session' && req.method === 'GET') {
        handleVerifySessionRequest(req, res);
        return;
    }

    // 其他未实现的API
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, message: 'API不存在' }));
}

/**
 * 处理登录请求 - PHP认证方式
 */
function handleLoginRequest(req, res) {
    let body = '';

    req.on('data', (chunk) => {
        body += chunk;
    });

    req.on('end', () => {
        try {
            const { username, password } = JSON.parse(body);

            // 验证凭证 - PHP风格
            const isValid = phpAuthenticator.validateCredentials(username, password);

            if (isValid) {
                // 生成认证特殊值
                const authToken = phpAuthenticator.generateAuthToken(username);

                // 设置Cookie
                const cookieOptions = {
                    httpOnly: true, // 防止XSS
                    secure: process.env.NODE_ENV === 'production', // 生产环境使用HTTPS
                    maxAge: 3600000, // 1小时
                    path: '/' 
                };

                res.writeHead(200, {
                    'Content-Type': 'application/json',
                    'Set-Cookie': `php_auth_token=${authToken}; ${Object.entries(cookieOptions).map(([key, value]) => 
                        key === 'maxAge' ? `Max-Age=${value}` : `${key}=${value}`
                    ).join('; ')}`
                });

                res.end(JSON.stringify({
                    success: true,
                    username: username,
                    message: '登录成功'
                }));

                console.log(`管理员登录成功: ${username} (IP: ${getClientIp(req)})`);
            } else {
                res.writeHead(401, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    message: '用户名或密码错误'
                }));

                console.warn(`管理员登录失败: ${getClientIp(req)}`);
            }
        } catch (error) {
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: false,
                message: error.message || '登录失败'
            }));

            console.warn(`管理员登录失败: ${getClientIp(req)}`);
        }
    });
}

/**
 * 处理登出请求
 */
function handleLogoutRequest(req, res) {
    try {
        const authToken = extractAuthToken(req);
        
        if (authToken) {
            phpAuthenticator.removeAuthToken(authToken);
        }

        // 清除Cookie
        res.writeHead(200, {
            'Content-Type': 'application/json',
            'Set-Cookie': 'php_auth_token=; Max-Age=0; Path=/; HttpOnly'
        });

        res.end(JSON.stringify({
            success: true,
            message: '登出成功'
        }));
    } catch (error) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            success: false,
            message: '登出失败'
        }));
    }
}

/**
 * 处理会话验证请求
 */
function handleVerifySessionRequest(req, res) {
    try {
        const authToken = extractAuthToken(req);
        const userInfo = phpAuthenticator.verifyAuthToken(authToken);

        if (userInfo) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: true,
                authenticated: true,
                userInfo: userInfo
            }));
        } else {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: true,
                authenticated: false
            }));
        }
    } catch (error) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            success: false,
            authenticated: false,
            message: '验证失败'
        }));
    }
}

/**
 * 从请求中提取认证Token
 */
function extractAuthToken(req) {
    const cookieHeader = req.headers.cookie;
    if (!cookieHeader) return null;

    const cookies = cookieHeader.split('; ');
    for (const cookie of cookies) {
        const [name, value] = cookie.split('=');
        if (name === 'php_auth_token') {
            return value;
        }
    }

    return null;
}

/**
 * 获取客户端IP地址
 */
function getClientIp(req) {
    return req.headers['x-forwarded-for'] || 
           req.connection.remoteAddress || 
           req.socket.remoteAddress || 
           (req.connection.socket ? req.connection.socket.remoteAddress : null);
}