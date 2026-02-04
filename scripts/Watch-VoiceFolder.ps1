#Requires -Version 5.1
<#
.SYNOPSIS
    音声ファイルを監視し、自動で文字起こしを実行するスクリプト

.DESCRIPTION
    指定されたフォルダに音声ファイルが追加されると、
    自動でWhisper文字起こしスクリプトを実行します。

.NOTES
    Windows用 音声→記事自動生成システム
#>

param(
    [string]$ConfigPath = "$PSScriptRoot\..\config\settings.json"
)

# 設定ファイルの読み込み
if (-not (Test-Path $ConfigPath)) {
    Write-Error "設定ファイルが見つかりません: $ConfigPath"
    exit 1
}

$config = Get-Content $ConfigPath -Raw | ConvertFrom-Json
$watchFolder = $config.paths.watch_folder

# 監視対象の音声ファイル拡張子
$audioExtensions = @("*.mp3", "*.wav", "*.m4a", "*.flac", "*.ogg", "*.webm", "*.mp4")

# 監視フォルダが存在しない場合は作成
if (-not (Test-Path $watchFolder)) {
    New-Item -ItemType Directory -Path $watchFolder -Force | Out-Null
    Write-Host "監視フォルダを作成しました: $watchFolder" -ForegroundColor Green
}

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  音声フォルダ監視システム 起動" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "監視フォルダ: $watchFolder" -ForegroundColor Yellow
Write-Host "対象拡張子: $($audioExtensions -join ', ')" -ForegroundColor Yellow
Write-Host ""
Write-Host "Ctrl+C で終了します" -ForegroundColor Gray
Write-Host ""

# FileSystemWatcherの設定
$watcher = New-Object System.IO.FileSystemWatcher
$watcher.Path = $watchFolder
$watcher.IncludeSubdirectories = $false
$watcher.EnableRaisingEvents = $true

# 処理中のファイルを追跡
$script:processingFiles = @{}

# ファイル作成イベントのハンドラ
$action = {
    param($source, $eventArgs)

    $filePath = $eventArgs.FullPath
    $fileName = $eventArgs.Name
    $extension = [System.IO.Path]::GetExtension($fileName).ToLower()

    # 音声ファイルかチェック
    $validExtensions = @(".mp3", ".wav", ".m4a", ".flac", ".ogg", ".webm", ".mp4")
    if ($extension -notin $validExtensions) {
        return
    }

    # 既に処理中のファイルはスキップ
    if ($script:processingFiles.ContainsKey($filePath)) {
        return
    }

    # ファイルが完全に書き込まれるまで待機
    Start-Sleep -Seconds 2

    # ファイルがロックされていないかチェック
    $maxRetries = 10
    $retryCount = 0
    while ($retryCount -lt $maxRetries) {
        try {
            $fileStream = [System.IO.File]::Open($filePath, 'Open', 'Read', 'None')
            $fileStream.Close()
            break
        }
        catch {
            $retryCount++
            Start-Sleep -Seconds 1
        }
    }

    if ($retryCount -ge $maxRetries) {
        Write-Host "ファイルにアクセスできません: $fileName" -ForegroundColor Red
        return
    }

    # 処理中フラグを立てる
    $script:processingFiles[$filePath] = $true

    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    Write-Host ""
    Write-Host "[$timestamp] 新しい音声ファイルを検出: $fileName" -ForegroundColor Green

    # 文字起こしスクリプトを実行
    $transcribeScript = Join-Path $PSScriptRoot "transcribe.py"
    $configPath = Join-Path $PSScriptRoot "..\config\settings.json"

    try {
        Write-Host "文字起こしを開始します..." -ForegroundColor Cyan

        # Pythonスクリプトを実行
        $process = Start-Process -FilePath "python" -ArgumentList "`"$transcribeScript`" `"$filePath`" `"$configPath`"" -NoNewWindow -Wait -PassThru

        if ($process.ExitCode -eq 0) {
            Write-Host "文字起こし完了: $fileName" -ForegroundColor Green

            # 処理済みファイルを移動（オプション）
            $processedFolder = Join-Path (Split-Path $filePath -Parent) "processed"
            if (-not (Test-Path $processedFolder)) {
                New-Item -ItemType Directory -Path $processedFolder -Force | Out-Null
            }
            Move-Item -Path $filePath -Destination $processedFolder -Force
            Write-Host "ファイルを processed フォルダに移動しました" -ForegroundColor Gray
        }
        else {
            Write-Host "文字起こしでエラーが発生しました: $fileName" -ForegroundColor Red
        }
    }
    catch {
        Write-Host "エラー: $_" -ForegroundColor Red
    }
    finally {
        # 処理中フラグを解除
        $script:processingFiles.Remove($filePath)
    }
}

# イベントハンドラを登録
$createdHandler = Register-ObjectEvent -InputObject $watcher -EventName "Created" -Action $action

# 名前変更イベントも監視（コピー時に発生することがある）
$renamedHandler = Register-ObjectEvent -InputObject $watcher -EventName "Renamed" -Action $action

Write-Host "フォルダ監視を開始しました..." -ForegroundColor Green

try {
    # 無限ループで監視を継続
    while ($true) {
        Start-Sleep -Seconds 1
    }
}
finally {
    # クリーンアップ
    $watcher.EnableRaisingEvents = $false
    Unregister-Event -SourceIdentifier $createdHandler.Name
    Unregister-Event -SourceIdentifier $renamedHandler.Name
    $watcher.Dispose()
    Write-Host "フォルダ監視を終了しました" -ForegroundColor Yellow
}
