$ErrorActionPreference = "Stop"

$Root = $PSScriptRoot
$Mobile = Join-Path $Root "apps\mobile"

Write-Host "Starting Bubilo API..." -ForegroundColor Green

Start-Process powershell.exe -ArgumentList @(
    "-NoExit",
    "-Command",
    "Set-Location '$Root'; npm run dev --workspace=@bubilo/api"
)

Start-Sleep -Seconds 2

Write-Host "Starting Bubilo Mobile..." -ForegroundColor Green

Start-Process powershell.exe -ArgumentList @(
    "-NoExit",
    "-Command",
    "Set-Location '$Mobile'; npx expo start"
)

Write-Host ""
Write-Host "Bubilo startup commands launched!" -ForegroundColor Green
