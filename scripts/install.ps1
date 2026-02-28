# Open Ponds Installation Script for Windows
# PowerShell

Write-Host "🌊 Open Ponds Installation Script" -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan

# Check Node.js
$nodeVersion = node --version 2>$null
if (-not $nodeVersion) {
    Write-Host "❌ Node.js not found. Please install Node.js v18+ first." -ForegroundColor Red
    Write-Host "   Download: https://nodejs.org" -ForegroundColor Yellow
    exit 1
}

Write-Host "✅ Node.js version: $nodeVersion" -ForegroundColor Green

# Check npm
$npmVersion = npm --version 2>$null
Write-Host "✅ npm version: $npmVersion" -ForegroundColor Green

# Install dependencies
Write-Host "`n📦 Installing dependencies..." -ForegroundColor Cyan
npm install

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ npm install failed" -ForegroundColor Red
    exit 1
}

# Build
Write-Host "`n🔨 Building TypeScript..." -ForegroundColor Cyan
npm run build

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Build failed" -ForegroundColor Red
    exit 1
}

# Create data directory
$dataDir = "$env:USERPROFILE\.openponds"
if (-not (Test-Path $dataDir)) {
    New-Item -ItemType Directory -Path $dataDir -Force | Out-Null
    Write-Host "✅ Created data directory: $dataDir" -ForegroundColor Green
}

# Generate README
Write-Host "`n📝 Creating OpenClaw configuration..." -ForegroundColor Cyan

$configDir = "$env:USERPROFILE\.openclaw\skills\openponds"
if (-not (Test-Path $configDir)) {
    New-Item -ItemType Directory -Path $configDir -Force | Out-Null
}

# Copy SKILL.md
Copy-Item -Path "..\SKILL.md" -Destination $configDir -Force
Write-Host "✅ SKILL.md installed to OpenClaw" -ForegroundColor Green

Write-Host "`n✨ Installation complete!" -ForegroundColor Green
Write-Host "`n🚀 Quick Start:" -ForegroundColor Cyan
Write-Host "   Start bootstrap: npm run bootstrap" -ForegroundColor White
Write-Host "   Start node:      npm start" -ForegroundColor White
Write-Host "   API endpoint:    http://localhost:3000" -ForegroundColor White
Write-Host "   Dashboard:       http://localhost:3000" -ForegroundColor White
