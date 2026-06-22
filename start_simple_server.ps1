# 简单的HTTP服务器PowerShell脚本

$port = 8000
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")
$listener.Start()

Write-Host "简单HTTP服务器启动在 http://localhost:$port/"
Write-Host "可以访问以下页面测试退出登录功能："
Write-Host "- http://localhost:$port/logout_test.html （测试页面）"
Write-Host "- http://localhost:$port/static_admin.html （实际管理页面）"
Write-Host "按 Ctrl+C 停止服务器"

try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response
        
        # 获取请求的文件路径
        $filePath = $request.Url.LocalPath
        
        # 如果是根路径，重定向到测试页面
        if ($filePath -eq "/") {
            $filePath = "/logout_test.html"
        }
        
        # 构建完整的文件路径
        $fullPath = Join-Path -Path (Get-Location).Path -ChildPath $filePath.TrimStart('/')
        
        Write-Host "请求: $filePath -> $fullPath"
        
        if (Test-Path -Path $fullPath -PathType Leaf) {
            # 读取文件内容
            $content = Get-Content -Path $fullPath -Raw
            
            # 设置Content-Type
            $extension = [System.IO.Path]::GetExtension($fullPath).ToLower()
            $contentType = "text/plain"
            
            switch ($extension) {
                ".html" { $contentType = "text/html" }
                ".css" { $contentType = "text/css" }
                ".js" { $contentType = "application/javascript" }
                ".json" { $contentType = "application/json" }
                ".png" { $contentType = "image/png" }
                ".jpg" { $contentType = "image/jpeg" }
                ".gif" { $contentType = "image/gif" }
                ".svg" { $contentType = "image/svg+xml" }
            }
            
            # 发送响应
            $response.ContentType = $contentType
            $buffer = [System.Text.Encoding]::UTF8.GetBytes($content)
            $response.ContentLength64 = $buffer.Length
            $response.OutputStream.Write($buffer, 0, $buffer.Length)
        } else {
            # 文件不存在，返回404
            $response.StatusCode = 404
            $content = "<h1>404 Not Found</h1><p>请求的文件 $filePath 不存在</p>"
            $buffer = [System.Text.Encoding]::UTF8.GetBytes($content)
            $response.ContentLength64 = $buffer.Length
            $response.OutputStream.Write($buffer, 0, $buffer.Length)
        }
        
        $response.Close()
    }
} finally {
    $listener.Stop()
    $listener.Close()
    Write-Host "服务器已停止"
}