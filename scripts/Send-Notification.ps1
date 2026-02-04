#Requires -Version 5.1
<#
.SYNOPSIS
    Windowsトースト通知を送信する

.DESCRIPTION
    BurntToastモジュールを使用してWindows通知を表示します。
    モジュールがインストールされていない場合は、シンプルなメッセージボックスを表示します。

.PARAMETER Title
    通知のタイトル

.PARAMETER Message
    通知のメッセージ本文
#>

param(
    [Parameter(Mandatory = $true)]
    [string]$Title,

    [Parameter(Mandatory = $true)]
    [string]$Message
)

# BurntToastモジュールがあればトースト通知
if (Get-Module -ListAvailable -Name BurntToast) {
    Import-Module BurntToast
    New-BurntToastNotification -Text $Title, $Message
}
else {
    # フォールバック: PowerShellの通知機能を使用
    Add-Type -AssemblyName System.Windows.Forms

    $balloon = New-Object System.Windows.Forms.NotifyIcon
    $balloon.Icon = [System.Drawing.SystemIcons]::Information
    $balloon.BalloonTipIcon = [System.Windows.Forms.ToolTipIcon]::Info
    $balloon.BalloonTipTitle = $Title
    $balloon.BalloonTipText = $Message
    $balloon.Visible = $true
    $balloon.ShowBalloonTip(5000)

    Start-Sleep -Seconds 1
    $balloon.Dispose()
}
