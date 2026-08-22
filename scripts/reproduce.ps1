$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

Write-Host "Installing locked dependencies..."
npm ci

Write-Host "Running rules-engine tests..."
npm test

Write-Host "Building production bundle..."
npm run build

Write-Host "Implementation reproduction passed."
