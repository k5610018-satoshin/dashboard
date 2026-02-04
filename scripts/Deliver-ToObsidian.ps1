#Requires -Version 5.1
<#
.SYNOPSIS
    Google Driveの記事フォルダを監視し、Obsidian Vaultへ自動納品

.DESCRIPTION
    新しいMarkdownファイルが作成されたら、
    自動でObsidianのVault（保存庫）へ移動します。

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
$articleFolder = $config.paths.article_output_folder
$obsidianVault = $config.paths.obsidian_vault

# フォルダの存在確認
if (-not (Test-Path $articleFolder)) {
    Write-Error "記事フォルダが見つかりません: $articleFolder"
    exit 1
}

if (-not (Test-Path $obsidianVault)) {
    New-Item -ItemType Directory -Path $obsidianVault -Force | Out-Null
    Write-Host "Obsidian Vaultフォルダを作成しました: $obsidianVault" -ForegroundColor Green
}

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Obsidian自動納品システム 起動" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "監視フォルダ: $articleFolder" -ForegroundColor Yellow
Write-Host "納品先: $obsidianVault" -ForegroundColor Yellow
Write-Host ""
Write-Host "Ctrl+C で終了します" -ForegroundColor Gray
Write-Host ""

# FileSystemWatcherの設定
$watcher = New-Object System.IO.FileSystemWatcher
$watcher.Path = $articleFolder
$watcher.Filter = "*.md"
$watcher.IncludeSubdirectories = $false
$watcher.EnableRaisingEvents = $true

# 処理中のファイルを追跡
$script:processingFiles = @{}

# ファイル作成イベントのハンドラ
$action = {
    param($source, $eventArgs)

    $filePath = $eventArgs.FullPath
    $fileName = $eventArgs.Name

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
    Write-Host "[$timestamp] 新しい記事を検出: $fileName" -ForegroundColor Green

    try {
        # 納品先パス
        $destPath = Join-Path $obsidianVault $fileName

        # 同名ファイルが存在する場合は上書き確認
        if (Test-Path $destPath) {
            $baseName = [System.IO.Path]::GetFileNameWithoutExtension($fileName)
            $extension = [System.IO.Path]::GetExtension($fileName)
            $counter = 1
            while (Test-Path $destPath) {
                $newName = "${baseName}_${counter}${extension}"
                $destPath = Join-Path $obsidianVault $newName
                $counter++
            }
            Write-Host "同名ファイルが存在するため、名前を変更: $([System.IO.Path]::GetFileName($destPath))" -ForegroundColor Yellow
        }

        # ファイルを移動
        Move-Item -Path $filePath -Destination $destPath -Force
        Write-Host "Obsidianに納品完了: $([System.IO.Path]::GetFileName($destPath))" -ForegroundColor Green

        # 通知（オプション）
        $notifyScript = Join-Path $PSScriptRoot "Send-Notification.ps1"
        if (Test-Path $notifyScript) {
            & $notifyScript -Title "記事が完成しました" -Message $fileName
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
