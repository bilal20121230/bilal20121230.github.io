const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

// 服务器配置
const PORT = 8081;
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

console.log('测试模块导入成功！');
console.log('http模块:', typeof http.createServer === 'function' ? '✓ 正常' : '✗ 异常');
console.log('fs模块:', typeof fs.readFile === 'function' ? '✓ 正常' : '✗ 异常');
console.log('path模块:', typeof path.join === 'function' ? '✓ 正常' : '✗ 异常');
console.log('url模块:', typeof url.parse === 'function' ? '✓ 正常' : '✗ 异常');

// 创建HTTP服务器
const server = http.createServer((req, res) => {
    // 解析请求URL
    const parsedUrl = url.parse(req.url);
    let filePath = path.join(DOCUMENT_ROOT, req.url === '/' ? 'index.html' : req.url);
    
    console.log(`接收到请求: ${req.url}`);
    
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
    
    console.log(`提供文件: ${filePath}`);
    
    // 读取并提供文件
    const fileStream = fs.createReadStream(filePath);
    
    fileStream.on('error', (err) => {
        console.error('文件读取错误:', err);
        res.writeHead(500, { 'Content-Type': 'text/html' });
        res.end(`<h1>500 Internal Server Error</h1><p>无法读取文件: ${err.message}</p>`);
    });
    
    res.writeHead(200, { 'Content-Type': contentType });
    fileStream.pipe(res);
}

// 启动服务器
server.listen(PORT, HOSTNAME, () => {
    console.log(`\n======================================`);
    console.log(`Billy's Personal Blog - 简易服务器`);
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