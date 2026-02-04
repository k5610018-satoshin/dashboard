#!/usr/bin/env python3
"""
音声ファイルをWhisperで文字起こしし、辞書で置換後、
Google Driveフォルダに出力するスクリプト

Windows用 音声→記事自動生成システム
"""

import sys
import os
import json
import re
from pathlib import Path
from datetime import datetime

try:
    from faster_whisper import WhisperModel
except ImportError:
    print("Error: faster-whisper がインストールされていません")
    print("以下のコマンドでインストールしてください:")
    print("  pip install faster-whisper")
    sys.exit(1)


def load_config(config_path: str) -> dict:
    """設定ファイルを読み込む"""
    with open(config_path, 'r', encoding='utf-8') as f:
        return json.load(f)


def load_dictionary(dict_path: str) -> list[tuple[str, str]]:
    """辞書ファイルを読み込み、置換ルールのリストを返す"""
    rules = []

    if not os.path.exists(dict_path):
        print(f"辞書ファイルが見つかりません: {dict_path}")
        return rules

    with open(dict_path, 'r', encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            # コメント行と空行をスキップ
            if not line or line.startswith('#'):
                continue

            # カンマで分割
            parts = line.split(',', 1)
            if len(parts) == 2:
                wrong = parts[0].strip()
                correct = parts[1].strip()
                if wrong and correct:
                    rules.append((wrong, correct))

    print(f"辞書から {len(rules)} 個の置換ルールを読み込みました")
    return rules


def apply_dictionary(text: str, rules: list[tuple[str, str]]) -> str:
    """辞書の置換ルールを適用する"""
    for wrong, correct in rules:
        # 大文字小文字を区別しない置換
        pattern = re.compile(re.escape(wrong), re.IGNORECASE)
        text = pattern.sub(correct, text)
    return text


def transcribe_audio(audio_path: str, config: dict) -> str:
    """音声ファイルを文字起こしする"""
    whisper_config = config.get('whisper', {})

    model_size = whisper_config.get('model', 'large-v3')
    device = whisper_config.get('device', 'cuda')
    compute_type = whisper_config.get('compute_type', 'float16')
    language = whisper_config.get('language', 'ja')

    print(f"Whisperモデルを読み込み中: {model_size}")
    print(f"デバイス: {device}, 計算タイプ: {compute_type}")

    # CPUの場合はcompute_typeを調整
    if device == 'cpu':
        compute_type = 'int8'

    try:
        model = WhisperModel(model_size, device=device, compute_type=compute_type)
    except Exception as e:
        print(f"GPUの初期化に失敗しました。CPUモードで再試行します: {e}")
        model = WhisperModel(model_size, device='cpu', compute_type='int8')

    print(f"音声ファイルを文字起こし中: {audio_path}")

    segments, info = model.transcribe(
        audio_path,
        language=language,
        beam_size=5,
        vad_filter=True,
        vad_parameters=dict(min_silence_duration_ms=500)
    )

    print(f"検出された言語: {info.language} (確率: {info.language_probability:.2%})")

    # セグメントを結合
    full_text = ""
    for segment in segments:
        full_text += segment.text

    return full_text.strip()


def save_transcription(text: str, original_path: str, output_folder: str) -> str:
    """文字起こし結果を保存する"""
    # 出力フォルダが存在しない場合は作成
    os.makedirs(output_folder, exist_ok=True)

    # ファイル名を生成（元のファイル名 + タイムスタンプ）
    original_name = Path(original_path).stem
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    output_filename = f"{original_name}_{timestamp}.txt"
    output_path = os.path.join(output_folder, output_filename)

    with open(output_path, 'w', encoding='utf-8') as f:
        f.write(text)

    print(f"文字起こし結果を保存しました: {output_path}")
    return output_path


def main():
    if len(sys.argv) < 3:
        print("使用方法: python transcribe.py <音声ファイル> <設定ファイル>")
        sys.exit(1)

    audio_path = sys.argv[1]
    config_path = sys.argv[2]

    # ファイルの存在確認
    if not os.path.exists(audio_path):
        print(f"音声ファイルが見つかりません: {audio_path}")
        sys.exit(1)

    if not os.path.exists(config_path):
        print(f"設定ファイルが見つかりません: {config_path}")
        sys.exit(1)

    print("=" * 50)
    print("  音声文字起こしシステム")
    print("=" * 50)
    print()

    # 設定読み込み
    config = load_config(config_path)
    paths = config.get('paths', {})

    # 辞書読み込み
    dict_path = paths.get('dictionary_file', '')
    rules = load_dictionary(dict_path) if dict_path else []

    # 文字起こし実行
    print()
    raw_text = transcribe_audio(audio_path, config)

    print()
    print(f"文字起こし結果（置換前）: {len(raw_text)} 文字")

    # 辞書置換を適用
    if rules:
        corrected_text = apply_dictionary(raw_text, rules)
        print(f"辞書置換後: {len(corrected_text)} 文字")
    else:
        corrected_text = raw_text

    # 結果を保存
    output_folder = paths.get('transcribed_folder', './output')
    output_path = save_transcription(corrected_text, audio_path, output_folder)

    print()
    print("=" * 50)
    print("  処理完了")
    print("=" * 50)

    return 0


if __name__ == "__main__":
    sys.exit(main())
