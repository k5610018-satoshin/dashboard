#!/bin/bash
# =============================================================
# 児童用ダッシュボード - GAS デプロイスクリプト
# =============================================================
#
# 使い方:
#   1. 初回: ./deploy.sh setup
#   2. 更新: ./deploy.sh push
#   3. 本番デプロイ: ./deploy.sh deploy
#   4. 状態確認: ./deploy.sh status
#
# 前提条件:
#   - clasp がインストール済み (npm install -g @google/clasp)
#   - clasp login が完了済み
#   - GAS API が有効 (https://script.google.com/home/usersettings)
# =============================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
CLASP_FILE="$SCRIPT_DIR/.clasp.json"

# 色付き出力
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

info()  { echo -e "${BLUE}[INFO]${NC} $1"; }
ok()    { echo -e "${GREEN}[OK]${NC} $1"; }
warn()  { echo -e "${YELLOW}[WARN]${NC} $1"; }
err()   { echo -e "${RED}[ERROR]${NC} $1"; }

# clasp の存在チェック
check_clasp() {
  if ! command -v clasp &> /dev/null; then
    err "clasp がインストールされていません"
    echo "  npm install -g @google/clasp"
    exit 1
  fi
}

# ログインチェック
check_login() {
  if ! clasp login --status 2>/dev/null | grep -q "You are logged in"; then
    warn "clasp にログインしていません。ログインを開始します..."
    clasp login
  fi
}

# ==== setup: 新しい GAS プロジェクトを作成 ====
cmd_setup() {
  info "GAS プロジェクトをセットアップします"
  check_clasp
  check_login

  if [ -f "$CLASP_FILE" ]; then
    warn ".clasp.json が既に存在します"
    read -p "既存のプロジェクトに上書きしますか？(y/N): " confirm
    if [ "$confirm" != "y" ] && [ "$confirm" != "Y" ]; then
      info "セットアップを中止しました"
      exit 0
    fi
  fi

  info "新しい GAS プロジェクトを作成中..."
  cd "$SCRIPT_DIR"
  clasp create --title "児童用ダッシュボード" --type webapp --rootDir .

  ok "プロジェクトが作成されました"

  # スプレッドシートID の設定ガイド
  echo ""
  echo "============================================"
  echo " 次のステップ"
  echo "============================================"
  echo ""
  echo "1. Google スプレッドシートを新規作成してください"
  echo "2. スプレッドシートの URL から ID をコピー:"
  echo "   https://docs.google.com/spreadsheets/d/{この部分がID}/edit"
  echo "3. Code.gs の SPREADSHEET_ID を書き換えてください:"
  echo "   const SPREADSHEET_ID = 'ここにIDを貼り付け';"
  echo ""
  echo "4. 以下のコマンドでデプロイしてください:"
  echo "   ./deploy.sh push    # コードをアップロード"
  echo "   ./deploy.sh deploy  # Web アプリとしてデプロイ"
  echo "============================================"
}

# ==== push: コードを GAS にアップロード ====
cmd_push() {
  info "コードを GAS にアップロードします"
  check_clasp
  check_login

  if [ ! -f "$CLASP_FILE" ]; then
    err ".clasp.json が見つかりません。先に setup を実行してください"
    exit 1
  fi

  cd "$SCRIPT_DIR"
  clasp push --force

  ok "コードをアップロードしました"
  echo ""
  info "Web アプリとしてデプロイするには: ./deploy.sh deploy"
}

# ==== deploy: Web アプリとしてデプロイ ====
cmd_deploy() {
  info "Web アプリとしてデプロイします"
  check_clasp
  check_login

  if [ ! -f "$CLASP_FILE" ]; then
    err ".clasp.json が見つかりません。先に setup を実行してください"
    exit 1
  fi

  cd "$SCRIPT_DIR"

  # まずコードを push
  info "コードをアップロード中..."
  clasp push --force

  # デプロイ
  info "デプロイ中..."
  DEPLOY_OUTPUT=$(clasp deploy --description "$(date '+%Y-%m-%d %H:%M') デプロイ" 2>&1)
  echo "$DEPLOY_OUTPUT"

  ok "デプロイが完了しました"
  echo ""

  # デプロイ URL を表示
  DEPLOYMENT_ID=$(echo "$DEPLOY_OUTPUT" | grep -oP '(?<=- )AKfyc[a-zA-Z0-9_-]+' | head -1)
  if [ -n "$DEPLOYMENT_ID" ]; then
    SCRIPT_ID=$(grep -oP '"scriptId"\s*:\s*"([^"]+)"' "$CLASP_FILE" | grep -oP '(?<=")[^"]+(?="$)')
    echo "============================================"
    echo " デプロイ完了"
    echo "============================================"
    echo ""
    echo " 児童用画面:"
    echo "   https://script.google.com/macros/s/$DEPLOYMENT_ID/exec"
    echo ""
    echo " 管理画面:"
    echo "   https://script.google.com/macros/s/$DEPLOYMENT_ID/exec?page=admin"
    echo ""
    echo " GAS エディタ:"
    echo "   https://script.google.com/d/$SCRIPT_ID/edit"
    echo ""
    echo "============================================"
  fi
}

# ==== status: プロジェクト状態確認 ====
cmd_status() {
  check_clasp

  echo "============================================"
  echo " プロジェクト状態"
  echo "============================================"

  # ログイン状態
  if clasp login --status 2>/dev/null | grep -q "You are logged in"; then
    ok "clasp: ログイン済み"
  else
    warn "clasp: 未ログイン"
  fi

  # .clasp.json
  if [ -f "$CLASP_FILE" ]; then
    ok ".clasp.json: 存在"
    SCRIPT_ID=$(grep -oP '"scriptId"\s*:\s*"([^"]+)"' "$CLASP_FILE" | grep -oP '(?<=")[^"]+(?="$)')
    if [ -n "$SCRIPT_ID" ]; then
      info "Script ID: $SCRIPT_ID"
    fi
  else
    warn ".clasp.json: 未作成"
  fi

  # ファイル一覧
  echo ""
  info "プロジェクトファイル:"
  ls -la "$SCRIPT_DIR"/*.gs "$SCRIPT_DIR"/*.html "$SCRIPT_DIR"/*.json 2>/dev/null | while read line; do
    echo "  $line"
  done

  # デプロイ一覧
  if [ -f "$CLASP_FILE" ]; then
    echo ""
    info "デプロイ一覧:"
    cd "$SCRIPT_DIR"
    clasp deployments 2>/dev/null || warn "デプロイ一覧の取得に失敗しました"
  fi
}

# ==== init: スプレッドシートを初期化 ====
cmd_init_sheet() {
  info "スプレッドシートのシートを初期化します"
  check_clasp
  check_login

  if [ ! -f "$CLASP_FILE" ]; then
    err ".clasp.json が見つかりません。先に setup を実行してください"
    exit 1
  fi

  cd "$SCRIPT_DIR"
  info "initializeSpreadsheet() を実行中..."
  clasp run initializeSpreadsheet

  ok "スプレッドシートの初期化が完了しました"
}

# ==== open: GAS エディタを開く ====
cmd_open() {
  check_clasp
  if [ ! -f "$CLASP_FILE" ]; then
    err ".clasp.json が見つかりません"
    exit 1
  fi
  cd "$SCRIPT_DIR"
  clasp open
}

# ==== メインロジック ====
case "${1:-help}" in
  setup)
    cmd_setup
    ;;
  push)
    cmd_push
    ;;
  deploy)
    cmd_deploy
    ;;
  status)
    cmd_status
    ;;
  init-sheet)
    cmd_init_sheet
    ;;
  open)
    cmd_open
    ;;
  help|*)
    echo ""
    echo "使い方: ./deploy.sh <command>"
    echo ""
    echo "コマンド:"
    echo "  setup       新しい GAS プロジェクトを作成"
    echo "  push        コードを GAS にアップロード"
    echo "  deploy      Web アプリとしてデプロイ（push + deploy）"
    echo "  status      プロジェクト状態を確認"
    echo "  init-sheet  スプレッドシートのシートを初期化"
    echo "  open        GAS エディタをブラウザで開く"
    echo "  help        このヘルプを表示"
    echo ""
    echo "初回セットアップ手順:"
    echo "  1. clasp login           # Googleアカウントでログイン"
    echo "  2. ./deploy.sh setup     # GASプロジェクト作成"
    echo "  3. Code.gs の SPREADSHEET_ID を設定"
    echo "  4. ./deploy.sh deploy    # デプロイ"
    echo "  5. ./deploy.sh init-sheet # スプレッドシート初期化"
    echo ""
    ;;
esac
