# Synapse Microservices - Local Orchestration Script (Windows PowerShell)

Clear-Host
$host.ui.RawUI.WindowTitle = "Synapse Microservices Controller"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "     ⚡ SYNAPSE: MICROSERVICES LOCAL ORCHESTRATOR ⚡" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""

# 1. Dependency Validation
if (!(Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "[ERROR] Node.js runtime not detected in your PATH environment variable." -ForegroundColor Red
    Write-Host "        Please download and install Node.js from https://nodejs.org/" -ForegroundColor Yellow
    Exit
}

Write-Host "[1/3] Validating service dependencies..." -ForegroundColor Yellow

$needsInstall = $false
if (!(Test-Path "auth-service/node_modules")) { $needsInstall = $true }
if (!(Test-Path "catalog-service/node_modules")) { $needsInstall = $true }
if (!(Test-Path "order-service/node_modules")) { $needsInstall = $true }

if ($needsInstall) {
    Write-Host "Dependencies are missing. Triggering parallel bootstrapping..." -ForegroundColor Magenta
    Write-Host "Installing Auth Service libraries..." -ForegroundColor Green
    Start-Job -Name AuthInstall -ScriptBlock { npm install --prefix auth-service } | Out-Null
    
    Write-Host "Installing Catalog Service libraries..." -ForegroundColor Cyan
    Start-Job -Name CatalogInstall -ScriptBlock { npm install --prefix catalog-service } | Out-Null
    
    Write-Host "Installing Order Service libraries..." -ForegroundColor DarkMagenta
    Start-Job -Name OrderInstall -ScriptBlock { npm install --prefix order-service } | Out-Null

    Write-Host "Waiting for NPM installers to finalize..." -ForegroundColor Yellow
    Get-Job | Wait-Job | Out-Null
    Get-Job | Remove-Job
    Write-Host "✅ Installation complete!" -ForegroundColor Green
} else {
    Write-Host "✅ All dependencies present. Skipping npm install." -ForegroundColor Green
}

# 2. Spawn Background Services
Write-Host ""
Write-Host "[2/3] Launching backend microservices in separate terminals..." -ForegroundColor Yellow

Write-Host " -> Launching Auth-Service (Port 5001)..." -ForegroundColor Green
Start-Process cmd -ArgumentList "/k title AUTH-SERVICE && cd auth-service && npm start"

Write-Host " -> Launching Catalog-Service (Port 5002)..." -ForegroundColor Cyan
Start-Process cmd -ArgumentList "/k title CATALOG-SERVICE && cd catalog-service && npm start"

Write-Host " -> Launching Order-Service (Port 5003)..." -ForegroundColor Magenta
Start-Process cmd -ArgumentList "/k title ORDER-SERVICE && cd order-service && npm start"

# 3. Open UI
Write-Host ""
Write-Host "[3/3] Opening Synapse Control Dashboard..." -ForegroundColor Yellow
Start-Sleep -Seconds 2

$frontendPath = Resolve-Path "frontend/index.html"
Start-Process $frontendPath.Path

Write-Host ""
Write-Host "🚀 Synapse Engine is now fully operational!" -ForegroundColor Green
Write-Host "   - Access Backend Logs: View the three newly spawned command windows." -ForegroundColor Gray
Write-Host "   - Stop Services: Simply close the three microservice consoles." -ForegroundColor Yellow
Write-Host "==========================================================" -ForegroundColor Cyan
