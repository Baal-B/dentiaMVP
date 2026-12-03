# Rebuilds the Python environments (.venv) of every DentIA service with THIS laptop's Python.
# The old .venv folders were made on another PC and point to a Python that does not exist here.
# Run once from the dentiaMVP folder:  .\setup.ps1     (takes a while: torch is a big download)
$ErrorActionPreference = "Stop"
$root = $PSScriptRoot

# 1. Find a Python 3.10-3.12 on this laptop (3.10 is what the project was built with)
$py = $null; $pyArgs = @()
foreach ($v in "3.10", "3.11", "3.12") {
  try { if (-not (Get-Command py -ErrorAction SilentlyContinue)) { break }; & py "-$v" --version *> $null; if ($LASTEXITCODE -eq 0) { $py = "py"; $pyArgs = @("-$v"); break } } catch {}
}
if (-not $py) {
  # look in the usual install folders directly (works even without the py launcher or a clean PATH)
  foreach ($v in "310", "311", "312") {
    foreach ($c in "$env:LOCALAPPDATA\Programs\Python\Python$v\python.exe", "C:\Program Files\Python$v\python.exe") {
      if (-not $py -and (Test-Path $c)) { $py = $c }
    }
  }
}
if (-not $py) {
  try { $ver = & python --version 2>&1; if ($ver -match "3\.(10|11|12)\.") { $py = "python" } } catch {}
}
if (-not $py) {
  Write-Host "No Python 3.10-3.12 found. Install Python 3.10 from python.org (tick 'Add to PATH'), then run again." -ForegroundColor Red
  exit 1
}
Write-Host "Using: $(& $py @pyArgs --version)" -ForegroundColor Green

# 2. Packages per service. chromadb is pinned: the existing vector databases were built with 1.5.9
$services = [ordered]@{
  "backend"  = @("-r", "requirements.txt")
  "vision"   = @("-r", "requirements.txt")
  "rag"      = @("-r", "requirements.txt", "chromadb==1.5.9", "httpx", "python-dotenv")
  "rag-mock" = @("-r", "requirements.txt", "chromadb==1.5.9")
}

foreach ($name in $services.Keys) {
  $dir = Join-Path $root $name
  Write-Host "`n=== $name ===" -ForegroundColor Cyan
  if (Test-Path "$dir\.venv") { Remove-Item -Recurse -Force "$dir\.venv" }
  & $py @pyArgs -m venv "$dir\.venv"
  $pip = "$dir\.venv\Scripts\python.exe"
  & $pip -m pip install --upgrade pip
  Push-Location $dir
  & $pip -m pip install @($services[$name])
  Pop-Location
  if ($LASTEXITCODE -ne 0) { Write-Host "Install failed for $name" -ForegroundColor Red; exit 1 }
}

Write-Host "`nDone. Now run .\start.ps1" -ForegroundColor Green
