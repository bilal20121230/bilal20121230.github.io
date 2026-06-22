# Simple HTTP Server

$port = 8000
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")
$listener.Start()

Write-Host "Server started at http://localhost:$port/"
Write-Host "You can test logout functionality at:"
Write-Host "- http://localhost:$port/logout_test.html"
Write-Host "Press Ctrl+C to stop"

try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response
        
        $filePath = $request.Url.LocalPath
        if ($filePath -eq "/") {
            $filePath = "/logout_test.html"
        }
        
        $fullPath = Join-Path -Path (Get-Location).Path -ChildPath $filePath.TrimStart('/')
        
        if (Test-Path -Path $fullPath -PathType Leaf) {
            $content = Get-Content -Path $fullPath -Raw
            $extension = [System.IO.Path]::GetExtension($fullPath).ToLower()
            $contentType = "text/plain"
            
            switch ($extension) {
                ".html" { $contentType = "text/html" }
                ".css" { $contentType = "text/css" }
                ".js" { $contentType = "application/javascript" }
            }
            
            $response.ContentType = $contentType
            $buffer = [System.Text.Encoding]::UTF8.GetBytes($content)
            $response.ContentLength64 = $buffer.Length
            $response.OutputStream.Write($buffer, 0, $buffer.Length)
        } else {
            $response.StatusCode = 404
            $content = "<h1>404 Not Found</h1>"
            $buffer = [System.Text.Encoding]::UTF8.GetBytes($content)
            $response.ContentLength64 = $buffer.Length
            $response.OutputStream.Write($buffer, 0, $buffer.Length)
        }
        
        $response.Close()
    }
} finally {
    $listener.Stop()
    $listener.Close()
    Write-Host "Server stopped"
}