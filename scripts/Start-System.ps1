#Requires -Version 5.1
<#
.SYNOPSIS
    音声→記事自動生成システムを起動

.DESCRIPTION
    フォルダ監視スクリプトとObsidian納品スクリプトを起動します。
#>

param(
    [switch]$Minimized
)

$scriptRoot = Split-Path $PSScriptRoot -Parent

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  音声→記事自動生成システム 起動" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# スクリプトパス
$watchScript = Join-Path $PSScriptRoot "Watch-VoiceFolder.ps1"
$deliveryScript = Join-Path $PSScriptRoot "Deliver-ToObsidian.ps1"

# 起動オプション
$windowStyle = if ($Minimized) { "Minimized" } else { "Normal" }

# 音声フォルダ監視を起動
Write-Host "音声フォルダ監視を起動中..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-ExecutionPolicy Bypass -File `"$watchScript`"" -WindowStyle $windowStyle

# Obsidian納品を起動
Write-Host "Obsidian納品システムを起動中..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-ExecutionPolicy Bypass -File `"$deliveryScript`"" -WindowStyle $windowStyle

Write-Host ""
Write-Host "システムが起動しました。" -ForegroundColor Green
Write-Host ""
Write-Host "使い方:" -ForegroundColor Yellow
Write-Host "1. 音声ファイルを監視フォルダに入れる" -ForegroundColor White
Write-Host "2. 自動で文字起こし → 辞書置換 → AI記事生成" -ForegroundColor White
Write-Host "3. 完成した記事がObsidianに自動で届く" -ForegroundColor White
Write-Host ""
Write-Host "停止するには、各PowerShellウィンドウを閉じてください。" -ForegroundColor Gray
