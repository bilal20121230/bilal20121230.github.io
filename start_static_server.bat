@echo off
chcp 65001 > nul

rem 显示欢迎信息
cls
echo ============================================================================
echo            Billy's Personal Blog - 静态管理员页面测试工具                    
echo ============================================================================
echo 

rem 检查是否安装了Node.js
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo 未检测到Node.js环境，正在使用PowerShell的静态文件服务器...
    echo 
    rem 使用PowerShell的HTTP服务器功能
    PowerShell -Command "
        $port = 8080
        $listener = New-Object System.Net.HttpListener
        $listener.Prefixes.Add('http://localhost:' + $port + '/')
        $listener.Start()
        Write-Host '静态文件服务器已启动在 http://localhost:'$port
        Write-Host '管理员登录页面: http://localhost:'$port'/static_admin.html'
        Write-Host '按 Ctrl+C 停止服务器...'
        
        while ($listener.IsListening) {
            $context = $listener.GetContext()
            $requestUrl = $context.Request.Url
            $response = $context.Response
            
            try {
                $localPath = $requestUrl.LocalPath
                if ($localPath -eq '/') {
                    $localPath = '/index.html'
                }
                
                $filePath = Join-Path -Path '.' -ChildPath ($localPath -replace '^/','')
                
                if (Test-Path -Path $filePath -PathType Leaf) {
                    $contentType = 'application/octet-stream'
                    $extension = [System.IO.Path]::GetExtension($filePath).ToLower()
                    
                    switch ($extension) {
                        '.html' { $contentType = 'text/html' }
                        '.css' { $contentType = 'text/css' }
                        '.js' { $contentType = 'application/javascript' }
                        '.json' { $contentType = 'application/json' }
                        '.png' { $contentType = 'image/png' }
                        '.jpg' { $contentType = 'image/jpeg' }
                        '.gif' { $contentType = 'image/gif' }
                        '.svg' { $contentType = 'image/svg+xml' }
                        '.ico' { $contentType = 'image/x-icon' }
                        '.txt' { $contentType = 'text/plain' }
                    }
                    
                    $response.ContentType = $contentType
                    $content = [System.IO.File]::ReadAllBytes($filePath)
                    $response.OutputStream.Write($content, 0, $content.Length)
                } else {
                    $response.StatusCode = 404
                    $buffer = [System.Text.Encoding]::UTF8.GetBytes('<h1>404 Not Found</h1><p>请求的文件不存在</p>')
                    $response.OutputStream.Write($buffer, 0, $buffer.Length)
                }
            } catch {
                $response.StatusCode = 500
                $errorMsg = $_.Exception.Message
                $buffer = [System.Text.Encoding]::UTF8.GetBytes("<h1>500 Internal Server Error</h1><p>$errorMsg</p>")
                $response.OutputStream.Write($buffer, 0, $buffer.Length)
            } finally {
                $response.Close()
            }
        }
    "
    goto :exit
)

rem 如果安装了Node.js，使用http-server模块或内置的http服务器

echo 检测到Node.js环境，正在启动静态文件服务器...
echo 

rem 检查是否安装了http-server模块
where http-server >nul 2>nul
if %errorlevel% equ 0 (
    rem 使用http-server模块（如果已安装）
    http-server -p 8080 -o /static_admin.html
    goto :exit
) else (
    rem 创建一个临时的Node.js静态服务器脚本
    echo Creating temporary Node.js static server script...
    echo const http = require('http'); > static_server.js
    echo const fs = require('fs'); >> static_server.js
    echo const path = require('path'); >> static_server.js
    echo const url = require('url'); >> static_server.js
    echo. >> static_server.js
    echo const PORT = 8080; >> static_server.js
    echo const HOSTNAME = 'localhost'; >> static_server.js
    echo const DOCUMENT_ROOT = process.cwd(); >> static_server.js
    echo. >> static_server.js
    echo const MIME_TYPES = { >> static_server.js
    echo     '.html': 'text/html', >> static_server.js
    echo     '.css': 'text/css', >> static_server.js
    echo     '.js': 'application/javascript', >> static_server.js
    echo     '.json': 'application/json', >> static_server.js
    echo     '.png': 'image/png', >> static_server.js
    echo     '.jpg': 'image/jpeg', >> static_server.js
    echo     '.gif': 'image/gif', >> static_server.js
    echo     '.svg': 'image/svg+xml', >> static_server.js
    echo     '.ico': 'image/x-icon', >> static_server.js
    echo     '.txt': 'text/plain' >> static_server.js
    echo }; >> static_server.js
    echo. >> static_server.js
    echo const server = http.createServer((req, res) =^> { >> static_server.js
    echo     const parsedUrl = url.parse(req.url); >> static_server.js
    echo     let filePath = path.join(DOCUMENT_ROOT, parsedUrl.pathname === '/' ? 'static_admin.html' : parsedUrl.pathname); >> static_server.js
    echo. >> static_server.js
    echo     fs.exists(filePath, (exists) =^> { >> static_server.js
    echo         if (!exists) { >> static_server.js
    echo             res.writeHead(404, { 'Content-Type': 'text/html' }); >> static_server.js
    echo             res.end(`^<h1^>404 Not Found^</h1^>^<p^>请求的文件 ${parsedUrl.pathname} 不存在^</p^>`); >> static_server.js
    echo             return; >> static_server.js
    echo         } >> static_server.js
    echo. >> static_server.js
    echo         fs.stat(filePath, (err, stats) =^> { >> static_server.js
    echo             if (err) { >> static_server.js
    echo                 res.writeHead(500, { 'Content-Type': 'text/html' }); >> static_server.js
    echo                 res.end(`^<h1^>500 Internal Server Error^</h1^>^<p^>服务器错误: ${err.message}^</p^>`); >> static_server.js
    echo                 return; >> static_server.js
    echo             } >> static_server.js
    echo. >> static_server.js
    echo             if (stats.isDirectory()) { >> static_server.js
    echo                 filePath = path.join(filePath, 'index.html'); >> static_server.js
    echo                 fs.exists(filePath, (dirIndexExists) =^> { >> static_server.js
    echo                     if (!dirIndexExists) { >> static_server.js
    echo                         res.writeHead(404, { 'Content-Type': 'text/html' }); >> static_server.js
    echo                         res.end(`^<h1^>404 Not Found^</h1^>^<p^>目录 ${parsedUrl.pathname} 中没有index.html文件^</p^>`); >> static_server.js
    echo                         return; >> static_server.js
    echo                     } >> static_server.js
    echo                     serveFile(filePath, res); >> static_server.js
    echo                 }); >> static_server.js
    echo             } else { >> static_server.js
    echo                 serveFile(filePath, res); >> static_server.js
    echo             } >> static_server.js
    echo         }); >> static_server.js
    echo     }); >> static_server.js
    echo }); >> static_server.js
    echo. >> static_server.js
    echo function serveFile(filePath, res) { >> static_server.js
    echo     const extname = path.extname(filePath); >> static_server.js
    echo     const contentType = MIME_TYPES[extname] || 'application/octet-stream'; >> static_server.js
    echo. >> static_server.js
    echo     const fileStream = fs.createReadStream(filePath); >> static_server.js
    echo     fileStream.on('error', (err) =^> { >> static_server.js
    echo         res.writeHead(500, { 'Content-Type': 'text/html' }); >> static_server.js
    echo         res.end(`^<h1^>500 Internal Server Error^</h1^>^<p^>无法读取文件: ${err.message}^</p^>`); >> static_server.js
    echo     }); >> static_server.js
    echo. >> static_server.js
    echo     res.writeHead(200, { 'Content-Type': contentType }); >> static_server.js
    echo     fileStream.pipe(res); >> static_server.js
    echo } >> static_server.js
    echo. >> static_server.js
    echo server.listen(PORT, HOSTNAME, () =^> { >> static_server.js
    echo     console.log('\n======================================'); >> static_server.js
    echo     console.log('Billy\'s Personal Blog - 静态文件服务器'); >> static_server.js
    echo     console.log('======================================'); >> static_server.js
    echo     console.log('服务器运行在: http://' + HOSTNAME + ':' + PORT); >> static_server.js
    echo     console.log('管理员登录页面: http://' + HOSTNAME + ':' + PORT + '/static_admin.html'); >> static_server.js
    echo     console.log('\n按 Ctrl+C 停止服务器'); >> static_server.js
    echo     console.log('======================================'); >> static_server.js
    echo }); >> static_server.js
    echo. >> static_server.js
    echo server.on('error', (err) =^> { >> static_server.js
    echo     console.error('服务器错误:', err); >> static_server.js
    echo     if (err.code === 'EADDRINUSE') { >> static_server.js
    echo         console.error('端口 ' + PORT + ' 已被占用，请关闭占用该端口的程序后重试。'); >> static_server.js
    echo     } >> static_server.js
    echo }); >> static_server.js
    
    rem 运行临时Node.js服务器脚本
    start http://localhost:8080/static_admin.html
    node static_server.js
    
    rem 清理临时脚本
    del static_server.js
)

:exit
echo 
echo 服务器已停止。
pause > nul