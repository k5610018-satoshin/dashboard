#Requires -Version 5.1
<#
.SYNOPSIS
    音声→記事自動生成システムの初期セットアップ

.DESCRIPTION
    必要なフォルダの作成、Pythonパッケージのインストール、
    タスクスケジューラへの登録を行います。
#>

param(
    [string]$ConfigPath = "$PSScriptRoot\..\config\settings.json"
)

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  音声→記事自動生成システム セットアップ" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# 管理者権限の確認
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole] "Administrator")

if (-not $isAdmin) {
    Write-Host "注意: 管理者権限で実行すると、スタートアップへの登録が可能です" -ForegroundColor Yellow
    Write-Host ""
}

# 設定ファイルの確認
Write-Host "[1/5] 設定ファイルの確認..." -ForegroundColor Cyan

if (-not (Test-Path $ConfigPath)) {
    Write-Host "設定ファイルが見つかりません: $ConfigPath" -ForegroundColor Red
    Write-Host "config/settings.json を編集してから再実行してください" -ForegroundColor Yellow
    exit 1
}

$config = Get-Content $ConfigPath -Raw | ConvertFrom-Json
Write-Host "  設定ファイル: OK" -ForegroundColor Green

# フォルダの作成
Write-Host ""
Write-Host "[2/5] 必要なフォルダを作成..." -ForegroundColor Cyan

$folders = @(
    $config.paths.watch_folder,
    $config.paths.transcribed_folder,
    $config.paths.article_output_folder,
    $config.paths.obsidian_vault
)

foreach ($folder in $folders) {
    if (-not [string]::IsNullOrEmpty($folder)) {
        if (-not (Test-Path $folder)) {
            New-Item -ItemType Directory -Path $folder -Force | Out-Null
            Write-Host "  作成: $folder" -ForegroundColor Green
        }
        else {
            Write-Host "  存在: $folder" -ForegroundColor Gray
        }
    }
}

# Pythonパッケージのインストール
Write-Host ""
Write-Host "[3/5] Pythonパッケージのインストール..." -ForegroundColor Cyan

$pythonCheck = Get-Command python -ErrorAction SilentlyContinue
if (-not $pythonCheck) {
    Write-Host "  警告: Pythonが見つかりません。手動でインストールしてください" -ForegroundColor Red
    Write-Host "  https://www.python.org/downloads/" -ForegroundColor Yellow
}
else {
    Write-Host "  Python: $(python --version)" -ForegroundColor Green

    # 必要なパッケージをインストール
    $packages = @("faster-whisper")

    foreach ($package in $packages) {
        Write-Host "  インストール中: $package" -ForegroundColor Gray
        pip install $package --quiet
    }
    Write-Host "  パッケージ: OK" -ForegroundColor Green
}

# CUDA確認（オプション）
Write-Host ""
Write-Host "[4/5] GPU (CUDA) の確認..." -ForegroundColor Cyan

try {
    $nvidiaSmi = Get-Command nvidia-smi -ErrorAction SilentlyContinue
    if ($nvidiaSmi) {
        $gpuInfo = nvidia-smi --query-gpu=name,memory.total --format=csv,noheader 2>$null
        if ($gpuInfo) {
            Write-Host "  GPU検出: $gpuInfo" -ForegroundColor Green
            Write-Host "  CUDA対応のGPUが見つかりました。高速な文字起こしが可能です。" -ForegroundColor Green
        }
    }
    else {
        Write-Host "  NVIDIA GPUが見つかりません。CPUモードで動作します（やや遅い）" -ForegroundColor Yellow
    }
}
catch {
    Write-Host "  GPU情報の取得に失敗しました。CPUモードで動作します" -ForegroundColor Yellow
}

# スタートアップ登録（オプション）
Write-Host ""
Write-Host "[5/5] スタートアップへの登録..." -ForegroundColor Cyan

$registerStartup = Read-Host "  Windows起動時に自動でシステムを開始しますか？ (y/n)"

if ($registerStartup -eq 'y') {
    $startupFolder = [Environment]::GetFolderPath('Startup')
    $scriptRoot = Split-Path $PSScriptRoot -Parent

    # バッチファイルを作成
    $batchContent = @"
@echo off
title Voice to Article System
cd /d "$scriptRoot"
start "Voice Watcher" powershell -ExecutionPolicy Bypass -WindowStyle Minimized -File "scripts\Watch-VoiceFolder.ps1"
start "Obsidian Delivery" powershell -ExecutionPolicy Bypass -WindowStyle Minimized -File "scripts\Deliver-ToObsidian.ps1"
"@

    $batchPath = Join-Path $startupFolder "VoiceToArticle.bat"
    $batchContent | Out-File -FilePath $batchPath -Encoding ASCII
    Write-Host "  スタートアップに登録しました: $batchPath" -ForegroundColor Green
}
else {
    Write-Host "  スタートアップ登録をスキップしました" -ForegroundColor Gray
}

# 完了
Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  セットアップ完了" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "次のステップ:" -ForegroundColor Yellow
Write-Host "1. config/settings.json のパスを環境に合わせて編集" -ForegroundColor White
Write-Host "2. dictionary.txt に置換ルールを追加" -ForegroundColor White
Write-Host "3. Google Driveデスクトップアプリをインストール・設定" -ForegroundColor White
Write-Host "4. GASコード (gas/Code.gs) をGoogle Apps Scriptにデプロイ" -ForegroundColor White
Write-Host "5. GASのスクリプトプロパティにAPIキーを設定" -ForegroundColor White
Write-Host ""
Write-Host "システム起動方法:" -ForegroundColor Yellow
Write-Host "  .\scripts\Start-System.ps1" -ForegroundColor White
Write-Host ""
