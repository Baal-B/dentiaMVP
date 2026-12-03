# Starts every DentIA service, each in its own PowerShell window.
# Run from the dentiaMVP folder:  .\start.ps1
$root = $PSScriptRoot
$shell = (Get-Process -Id $PID).Path   # this PowerShell, even if it is not on PATH

# Ollama (port 11434) is needed by the RAG service and the backend LLM
try { Invoke-WebRequest -UseBasicParsing http://127.0.0.1:11434 -TimeoutSec 2 | Out-Null }
catch { Write-Host "Starting Ollama..."; Start-Process ollama -ArgumentList "serve" -WindowStyle Minimized; Start-Sleep 3 }

$services = @(
  @{ name = "vision  :8002"; dir = "vision";   cmd = '$env:MAX_UPLOAD_MB="30"; .\.venv\Scripts\python.exe -m uvicorn app:app --host 127.0.0.1 --port 8002' },
  @{ name = "rag-mock:8001"; dir = "rag-mock"; cmd = '.\.venv\Scripts\python.exe -m uvicorn main:app --port 8001' },
  @{ name = "rag     :8003"; dir = "rag";      cmd = '.\.venv\Scripts\python.exe -m uvicorn service:app --port 8003' },
  @{ name = "backend :8000"; dir = "backend";  cmd = '.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000' },
  @{ name = "frontend:5173"; dir = "frontend"; cmd = 'npm run dev' }
)

foreach ($s in $services) {
  $title = "`$Host.UI.RawUI.WindowTitle = 'DentIA $($s.name)'"
  Start-Process $shell -WorkingDirectory (Join-Path $root $s.dir) `
    -ArgumentList "-NoExit", "-Command", "$title; $($s.cmd)"
}

Write-Host "All services launched. Open http://localhost:5173 in ~15 seconds."
