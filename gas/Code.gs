/**
 * 音声→記事自動生成システム
 * Google Apps Script (GAS) コード
 *
 * このスクリプトは以下の処理を行います:
 * 1. 文字起こしフォルダの新規ファイルを検知
 * 2. 辞書ファイルを読み込み、誤変換を修正
 * 3. AIで記事を生成
 * 4. Markdownファイルとして保存
 *
 * セットアップ:
 * 1. このコードをGoogle Apps Scriptにコピー
 * 2. スクリプトプロパティにAPIキーを設定
 * 3. トリガーを設定（時間主導型、5分ごと推奨）
 */

// ==================== 設定 ====================
const CONFIG = {
  // フォルダID（Google DriveのURLから取得）
  TRANSCRIBED_FOLDER_ID: 'YOUR_TRANSCRIBED_FOLDER_ID',  // 文字起こしテキストが入るフォルダ
  ARTICLES_FOLDER_ID: 'YOUR_ARTICLES_FOLDER_ID',        // 記事出力先フォルダ
  PROCESSED_FOLDER_ID: 'YOUR_PROCESSED_FOLDER_ID',      // 処理済みファイル移動先
  DICTIONARY_FILE_ID: 'YOUR_DICTIONARY_FILE_ID',        // 辞書ファイルのID

  // AI設定
  AI_PROVIDER: 'gemini',  // 'gemini' または 'openai'

  // 記事生成プロンプト
  ARTICLE_PROMPT: `あなたは優秀なブログライターです。
以下の文字起こしテキストを、読みやすいブログ記事に整形してください。

【指示】
- Markdown形式で出力
- 適切な見出し（##, ###）を付ける
- 読みやすい段落に分ける
- 口語的な表現は書き言葉に直す
- 誤字脱字があれば修正
- 内容は変えずに、構成を整える

【文字起こしテキスト】
`,
};

// ==================== メイン処理 ====================

/**
 * メイン関数（トリガーから呼び出される）
 */
function processNewTranscriptions() {
  console.log('=== 文字起こしファイル処理開始 ===');

  const transcribedFolder = DriveApp.getFolderById(CONFIG.TRANSCRIBED_FOLDER_ID);
  const files = transcribedFolder.getFiles();

  let processedCount = 0;

  while (files.hasNext()) {
    const file = files.next();
    const fileName = file.getName();

    // .txt ファイルのみ処理
    if (!fileName.endsWith('.txt')) {
      continue;
    }

    console.log(`処理中: ${fileName}`);

    try {
      // 文字起こしテキストを読み込み
      const rawText = file.getBlob().getDataAsString('UTF-8');

      // 辞書で置換
      const correctedText = applyDictionary(rawText);

      // AIで記事生成
      const article = generateArticle(correctedText);

      if (article) {
        // 記事を保存
        saveArticle(article, fileName);

        // 処理済みフォルダに移動
        moveToProcessed(file);

        processedCount++;
        console.log(`完了: ${fileName}`);
      }
    } catch (error) {
      console.error(`エラー (${fileName}): ${error.message}`);
    }
  }

  console.log(`=== 処理完了: ${processedCount}件 ===`);
}

// ==================== 辞書処理 ====================

/**
 * 辞書ファイルを読み込む
 */
function loadDictionary() {
  try {
    const dictFile = DriveApp.getFileById(CONFIG.DICTIONARY_FILE_ID);
    const content = dictFile.getBlob().getDataAsString('UTF-8');

    const rules = [];
    const lines = content.split('\n');

    for (const line of lines) {
      const trimmed = line.trim();

      // コメント行と空行をスキップ
      if (!trimmed || trimmed.startsWith('#')) {
        continue;
      }

      // カンマで分割
      const parts = trimmed.split(',');
      if (parts.length >= 2) {
        const wrong = parts[0].trim();
        const correct = parts[1].trim();
        if (wrong && correct) {
          rules.push({ wrong, correct });
        }
      }
    }

    console.log(`辞書ルール読み込み: ${rules.length}件`);
    return rules;
  } catch (error) {
    console.error(`辞書読み込みエラー: ${error.message}`);
    return [];
  }
}

/**
 * 辞書の置換ルールを適用
 */
function applyDictionary(text) {
  const rules = loadDictionary();
  let result = text;

  for (const rule of rules) {
    // 大文字小文字を区別しない正規表現で置換
    const regex = new RegExp(escapeRegExp(rule.wrong), 'gi');
    result = result.replace(regex, rule.correct);
  }

  return result;
}

/**
 * 正規表現のメタ文字をエスケープ
 */
function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ==================== AI記事生成 ====================

/**
 * AIで記事を生成
 */
function generateArticle(transcribedText) {
  if (CONFIG.AI_PROVIDER === 'gemini') {
    return generateWithGemini(transcribedText);
  } else if (CONFIG.AI_PROVIDER === 'openai') {
    return generateWithOpenAI(transcribedText);
  }

  throw new Error(`Unknown AI provider: ${CONFIG.AI_PROVIDER}`);
}

/**
 * Gemini APIで記事生成
 */
function generateWithGemini(text) {
  const apiKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY がスクリプトプロパティに設定されていません');
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro:generateContent?key=${apiKey}`;

  const prompt = CONFIG.ARTICLE_PROMPT + text;

  const payload = {
    contents: [{
      parts: [{
        text: prompt
      }]
    }],
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 8192
    }
  };

  const options = {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };

  const response = UrlFetchApp.fetch(url, options);
  const responseCode = response.getResponseCode();

  if (responseCode !== 200) {
    throw new Error(`Gemini API error: ${responseCode} - ${response.getContentText()}`);
  }

  const result = JSON.parse(response.getContentText());

  if (result.candidates && result.candidates[0] && result.candidates[0].content) {
    return result.candidates[0].content.parts[0].text;
  }

  throw new Error('Gemini APIから有効なレスポンスがありません');
}

/**
 * OpenAI APIで記事生成
 */
function generateWithOpenAI(text) {
  const apiKey = PropertiesService.getScriptProperties().getProperty('OPENAI_API_KEY');
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY がスクリプトプロパティに設定されていません');
  }

  const url = 'https://api.openai.com/v1/chat/completions';

  const payload = {
    model: 'gpt-4-turbo-preview',
    messages: [
      {
        role: 'system',
        content: 'あなたは優秀なブログライターです。文字起こしテキストを読みやすい記事に整形します。'
      },
      {
        role: 'user',
        content: CONFIG.ARTICLE_PROMPT + text
      }
    ],
    temperature: 0.7,
    max_tokens: 4096
  };

  const options = {
    method: 'post',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };

  const response = UrlFetchApp.fetch(url, options);
  const responseCode = response.getResponseCode();

  if (responseCode !== 200) {
    throw new Error(`OpenAI API error: ${responseCode} - ${response.getContentText()}`);
  }

  const result = JSON.parse(response.getContentText());

  if (result.choices && result.choices[0] && result.choices[0].message) {
    return result.choices[0].message.content;
  }

  throw new Error('OpenAI APIから有効なレスポンスがありません');
}

// ==================== ファイル操作 ====================

/**
 * 記事をMarkdownファイルとして保存
 */
function saveArticle(article, originalFileName) {
  const articlesFolder = DriveApp.getFolderById(CONFIG.ARTICLES_FOLDER_ID);

  // ファイル名を .txt から .md に変更
  const baseName = originalFileName.replace('.txt', '');
  const mdFileName = `${baseName}.md`;

  // 記事の先頭にフロントマターを追加（Obsidian用）
  const now = new Date();
  const dateStr = Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const timeStr = Utilities.formatDate(now, Session.getScriptTimeZone(), 'HH:mm');

  const frontMatter = `---
created: ${dateStr} ${timeStr}
source: voice-transcription
status: draft
---

`;

  const content = frontMatter + article;

  // ファイルを作成
  articlesFolder.createFile(mdFileName, content, MimeType.PLAIN_TEXT);
  console.log(`記事保存: ${mdFileName}`);
}

/**
 * 処理済みファイルを移動
 */
function moveToProcessed(file) {
  const processedFolder = DriveApp.getFolderById(CONFIG.PROCESSED_FOLDER_ID);
  file.moveTo(processedFolder);
}

// ==================== ユーティリティ ====================

/**
 * 初期セットアップ確認用関数
 */
function testSetup() {
  console.log('=== セットアップ確認 ===');

  // フォルダ確認
  try {
    const transcribed = DriveApp.getFolderById(CONFIG.TRANSCRIBED_FOLDER_ID);
    console.log(`✓ 文字起こしフォルダ: ${transcribed.getName()}`);
  } catch (e) {
    console.log(`✗ 文字起こしフォルダ: ${e.message}`);
  }

  try {
    const articles = DriveApp.getFolderById(CONFIG.ARTICLES_FOLDER_ID);
    console.log(`✓ 記事フォルダ: ${articles.getName()}`);
  } catch (e) {
    console.log(`✗ 記事フォルダ: ${e.message}`);
  }

  try {
    const processed = DriveApp.getFolderById(CONFIG.PROCESSED_FOLDER_ID);
    console.log(`✓ 処理済みフォルダ: ${processed.getName()}`);
  } catch (e) {
    console.log(`✗ 処理済みフォルダ: ${e.message}`);
  }

  // 辞書確認
  try {
    const dict = DriveApp.getFileById(CONFIG.DICTIONARY_FILE_ID);
    console.log(`✓ 辞書ファイル: ${dict.getName()}`);
    const rules = loadDictionary();
    console.log(`  └ ルール数: ${rules.length}件`);
  } catch (e) {
    console.log(`✗ 辞書ファイル: ${e.message}`);
  }

  // API確認
  const geminiKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  const openaiKey = PropertiesService.getScriptProperties().getProperty('OPENAI_API_KEY');

  console.log(`✓ GEMINI_API_KEY: ${geminiKey ? '設定済み' : '未設定'}`);
  console.log(`✓ OPENAI_API_KEY: ${openaiKey ? '設定済み' : '未設定'}`);

  console.log('=== 確認完了 ===');
}

/**
 * 手動実行用（テスト）
 */
function manualRun() {
  processNewTranscriptions();
}
