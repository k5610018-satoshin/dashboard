# 音声→記事自動生成システム (Windows版)

音声ファイルをフォルダに入れるだけで、AIが自動で記事を執筆し、Obsidianに納品してくれるシステムです。

## システム概要

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  音声ファイル    │────▶│  Whisper        │────▶│  Google Drive   │
│  (.mp3, .wav)   │     │  文字起こし      │     │  (テキスト保存)  │
└─────────────────┘     └─────────────────┘     └─────────────────┘
                                                         │
                                                         ▼
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  Obsidian       │◀────│  AI記事生成     │◀────│  辞書置換       │
│  (自動納品)      │     │  (GAS + Gemini) │     │  (GAS)          │
└─────────────────┘     └─────────────────┘     └─────────────────┘
```

## 特徴

- **完全自動化**: 音声ファイルを置くだけで記事が完成
- **辞書機能**: 誤変換を自動修正（スマホからも編集可能）
- **高精度**: Faster Whisper (large-v3) で高精度な文字起こし
- **GPU対応**: NVIDIA GPU があれば高速処理

## 必要なもの

### ソフトウェア
- Windows 10/11
- Python 3.10以上
- [Google Driveデスクトップ](https://www.google.com/drive/download/)
- [Obsidian](https://obsidian.md/)

### APIキー（いずれか1つ）
- [Gemini API Key](https://makersuite.google.com/app/apikey)
- [OpenAI API Key](https://platform.openai.com/api-keys)

### 推奨（高速処理用）
- NVIDIA GPU + CUDA

## セットアップ手順

### 1. リポジトリのクローン

```powershell
git clone <repository-url>
cd voice-to-article
```

### 2. 設定ファイルの編集

`config/settings.json` を開いて、パスを自分の環境に合わせて編集:

```json
{
    "paths": {
        "watch_folder": "C:\\Users\\YourName\\VoiceInput",
        "transcribed_folder": "C:\\Users\\YourName\\Google Drive\\VoiceToArticle\\Transcribed",
        "article_output_folder": "C:\\Users\\YourName\\Google Drive\\VoiceToArticle\\Articles",
        "obsidian_vault": "C:\\Users\\YourName\\Documents\\Obsidian\\MyVault\\Articles",
        "dictionary_file": "C:\\Users\\YourName\\Google Drive\\VoiceToArticle\\dictionary.txt"
    }
}
```

### 3. セットアップスクリプトの実行

```powershell
.\scripts\Setup-System.ps1
```

### 4. Google Apps Script の設定

1. [Google Apps Script](https://script.google.com/) を開く
2. 新規プロジェクトを作成
3. `gas/Code.gs` の内容をコピー&ペースト
4. `CONFIG` セクションのフォルダIDを設定:
   - Google Driveでフォルダを開き、URLの末尾のIDをコピー
   - 例: `https://drive.google.com/drive/folders/XXXXX` → `XXXXX`

5. スクリプトプロパティにAPIキーを設定:
   - 「プロジェクトの設定」→「スクリプトプロパティ」
   - `GEMINI_API_KEY` または `OPENAI_API_KEY` を追加

6. トリガーを設定:
   - 「トリガー」→「トリガーを追加」
   - 関数: `processNewTranscriptions`
   - イベント: 時間主導型 → 分ベース → 5分ごと

### 5. 辞書ファイルの設置

`dictionary.txt` をGoogle Driveの同期フォルダに配置するか、GASのCONFIGで指定した場所に置く。

## 使い方

### システムの起動

```powershell
.\scripts\Start-System.ps1
```

または、最小化して起動:

```powershell
.\scripts\Start-System.ps1 -Minimized
```

### 記事の作成

1. 音声を録音（スマホ、PCなど）
2. 音声ファイルを `watch_folder` に入れる
3. 数分後、Obsidianに記事が届く

## フォルダ構成

```
voice-to-article/
├── scripts/
│   ├── Watch-VoiceFolder.ps1    # 音声フォルダ監視
│   ├── transcribe.py            # Whisper文字起こし
│   ├── Deliver-ToObsidian.ps1   # Obsidian自動納品
│   ├── Send-Notification.ps1    # Windows通知
│   ├── Setup-System.ps1         # 初期セットアップ
│   └── Start-System.ps1         # システム起動
├── gas/
│   └── Code.gs                  # Google Apps Script
├── config/
│   └── settings.json            # 設定ファイル
├── dictionary.txt               # 辞書ファイル（サンプル）
├── requirements.txt             # Python依存関係
└── README.md
```

## 辞書ファイルの書き方

`dictionary.txt` に置換ルールを記述:

```
# コメント行（#で始まる行は無視）

# 形式: 誤変換, 正しい表記
マークミスパン, MacWhisper
ガス, GAS
オブシディアン, Obsidian
チャットGPT, ChatGPT

# 自分がよく使う用語を追加
```

**ポイント**: スマホのGoogle Driveアプリから編集可能。新しい誤変換に気づいたら、その場で追加できます。

## トラブルシューティング

### 文字起こしが遅い

- GPUがない場合はCPUモードで動作（やや遅い）
- `settings.json` の `whisper.model` を `medium` や `small` に変更すると高速化

### 文字起こしでエラーが出る

```powershell
# CUDA関連のエラーの場合、CPUモードに切り替え
# settings.json を編集:
"whisper": {
    "device": "cpu",
    "compute_type": "int8"
}
```

### GASがファイルを検知しない

- Google Driveの同期が完了しているか確認
- GASのフォルダIDが正しいか確認
- トリガーが設定されているか確認

### Obsidianに記事が届かない

- Google Driveの同期が完了しているか確認
- `Deliver-ToObsidian.ps1` が実行されているか確認
- パスが正しいか確認

## カスタマイズ

### プロンプトの変更

`gas/Code.gs` の `CONFIG.ARTICLE_PROMPT` を編集して、AIの記事スタイルを変更できます。

### Whisperモデルの変更

`config/settings.json` で変更:

| モデル | 精度 | 速度 | VRAM |
|--------|------|------|------|
| tiny | 低 | 最速 | ~1GB |
| small | 中 | 速い | ~2GB |
| medium | 高 | 普通 | ~5GB |
| large-v3 | 最高 | 遅い | ~10GB |

## ライセンス

MIT License
