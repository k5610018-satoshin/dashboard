/**
 * 児童用ダッシュボード - Google Apps Script バックエンド
 *
 * スプレッドシートをデータベースとして使用し、
 * 時間割・宿題・連絡事項・持ち物・先生メッセージの管理と表示を行います。
 */

// ==================== 設定 ====================
const SPREADSHEET_ID = 'YOUR_SPREADSHEET_ID_HERE'; // スプレッドシートIDを設定

// シート名
const SHEET_TIMETABLE = '時間割';
const SHEET_HOMEWORK = '宿題';
const SHEET_SUBMISSIONS = '提出状況';
const SHEET_ANNOUNCEMENTS = '連絡事項';
const SHEET_STUDENTS = '児童名簿';
const SHEET_LINKS = 'リンク設定';
const SHEET_ITEMS = '持ち物';
const SHEET_TEACHER_MSG = '先生メッセージ';

// 外部アプリURL（リンク設定シートから読み込み、フォールバック用）
const DEFAULT_DIARY_APP_URL = 'https://example.com/diary';
const DEFAULT_REFLECTION_APP_URL = 'https://example.com/reflection';

// ==================== Web App エントリーポイント ====================

function doGet(e) {
  const page = e && e.parameter && e.parameter.page ? e.parameter.page : 'index';

  switch (page) {
    case 'admin':
      return HtmlService.createHtmlOutputFromFile('admin')
        .setTitle('ダッシュボード管理画面')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
        .addMetaTag('viewport', 'width=device-width, initial-scale=1');
    default:
      return HtmlService.createHtmlOutputFromFile('index')
        .setTitle('わたしのダッシュボード')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
        .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }
}

// ==================== スプレッドシート初期化 ====================

function initializeSpreadsheet() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);

  // 時間割シート
  let sheet = getOrCreateSheet(ss, SHEET_TIMETABLE);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['曜日', '1時間目', '2時間目', '3時間目', '4時間目', '5時間目', '6時間目']);
    sheet.appendRow(['月', '', '', '', '', '', '']);
    sheet.appendRow(['火', '', '', '', '', '', '']);
    sheet.appendRow(['水', '', '', '', '', '', '']);
    sheet.appendRow(['木', '', '', '', '', '', '']);
    sheet.appendRow(['金', '', '', '', '', '', '']);
    sheet.getRange('A1:G1').setFontWeight('bold').setBackground('#4A90D9').setFontColor('white');
    sheet.setColumnWidths(1, 7, 120);
  }

  // 宿題シート
  sheet = getOrCreateSheet(ss, SHEET_HOMEWORK);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['ID', '日付', '教科', '内容', '提出期限', '有効']);
    sheet.getRange('A1:F1').setFontWeight('bold').setBackground('#E8734A').setFontColor('white');
  }

  // 提出状況シート
  sheet = getOrCreateSheet(ss, SHEET_SUBMISSIONS);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['宿題ID', '児童名', '提出日時']);
    sheet.getRange('A1:C1').setFontWeight('bold').setBackground('#4ECDC4').setFontColor('white');
  }

  // 連絡事項シート
  sheet = getOrCreateSheet(ss, SHEET_ANNOUNCEMENTS);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['ID', '日付', 'カテゴリ', 'タイトル', '内容', '有効']);
    sheet.getRange('A1:F1').setFontWeight('bold').setBackground('#9B59B6').setFontColor('white');
  }

  // 児童名簿シート
  sheet = getOrCreateSheet(ss, SHEET_STUDENTS);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['出席番号', '名前']);
    sheet.getRange('A1:B1').setFontWeight('bold').setBackground('#2ECC71').setFontColor('white');
  }

  // リンク設定シート
  sheet = getOrCreateSheet(ss, SHEET_LINKS);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['リンク名', 'URL', 'アイコン', '説明']);
    sheet.appendRow(['日記アプリ', DEFAULT_DIARY_APP_URL, 'edit_note', '日記を書く']);
    sheet.appendRow(['振り返りアプリ', DEFAULT_REFLECTION_APP_URL, 'psychology', '教科の振り返り']);
    sheet.getRange('A1:D1').setFontWeight('bold').setBackground('#F39C12').setFontColor('white');
  }

  // 持ち物シート
  sheet = getOrCreateSheet(ss, SHEET_ITEMS);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['曜日', '1時間目', '2時間目', '3時間目', '4時間目', '5時間目', '6時間目']);
    sheet.appendRow(['月', '', '', '', '', '', '']);
    sheet.appendRow(['火', '', '', '', '', '', '']);
    sheet.appendRow(['水', '', '', '', '', '', '']);
    sheet.appendRow(['木', '', '', '', '', '', '']);
    sheet.appendRow(['金', '', '', '', '', '', '']);
    sheet.getRange('A1:G1').setFontWeight('bold').setBackground('#1ABC9C').setFontColor('white');
    sheet.setColumnWidths(1, 7, 150);
  }

  // 先生メッセージシート
  sheet = getOrCreateSheet(ss, SHEET_TEACHER_MSG);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['日付', 'メッセージ']);
    sheet.getRange('A1:B1').setFontWeight('bold').setBackground('#E74C3C').setFontColor('white');
    sheet.setColumnWidth(2, 400);
  }

  return '初期化が完了しました';
}

function getOrCreateSheet(ss, name) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  return sheet;
}

// ==================== ユーティリティ ====================

function formatDate(date) {
  if (!date) return '';
  try {
    const d = new Date(date);
    if (isNaN(d.getTime())) return date.toString();
    return (d.getMonth() + 1) + '/' + d.getDate();
  } catch (e) {
    return date.toString();
  }
}

function formatDateFull(date) {
  if (!date) return '';
  try {
    const d = new Date(date);
    if (isNaN(d.getTime())) return date.toString();
    return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate();
  } catch (e) {
    return date.toString();
  }
}

/**
 * 今日の日付を時刻なしで取得（比較用）
 */
function getTodayDateOnly() {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth(), today.getDate());
}

/**
 * 明日の日付を取得
 */
function getTomorrowDate() {
  const today = new Date();
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  return tomorrow;
}

/**
 * 明日の曜日名を取得（金曜なら月曜を返す）
 */
function getTomorrowDayName() {
  const dayNames = ['日', '月', '火', '水', '木', '金', '土'];
  const today = new Date();
  const todayDow = today.getDay();

  // 金曜(5) → 月曜, 土曜(6) → 月曜, 日曜(0) → 月曜
  if (todayDow === 5) return '月';
  if (todayDow === 6) return '月';
  if (todayDow === 0) return '月';

  return dayNames[todayDow + 1];
}

// ==================== 時間割関連 ====================

function getTodayTimetable() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_TIMETABLE);
  if (!sheet || sheet.getLastRow() < 2) return [];

  const dayNames = ['日', '月', '火', '水', '木', '金', '土'];
  const today = new Date();
  const todayDay = dayNames[today.getDay()];

  const data = sheet.getDataRange().getValues();
  const headers = data[0];

  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === todayDay) {
      const timetable = [];
      for (let j = 1; j < headers.length; j++) {
        if (data[i][j] && data[i][j].toString().trim() !== '') {
          timetable.push({
            period: j,
            subject: data[i][j].toString().trim()
          });
        }
      }
      return timetable;
    }
  }

  return [];
}

/**
 * 明日の時間割を返す（金曜日なら月曜を返す）
 */
function getTomorrowTimetable() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_TIMETABLE);
  if (!sheet || sheet.getLastRow() < 2) return [];

  const tomorrowDay = getTomorrowDayName();
  const data = sheet.getDataRange().getValues();
  const headers = data[0];

  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === tomorrowDay) {
      const timetable = [];
      for (let j = 1; j < headers.length; j++) {
        if (data[i][j] && data[i][j].toString().trim() !== '') {
          timetable.push({
            period: j,
            subject: data[i][j].toString().trim()
          });
        }
      }
      return timetable;
    }
  }

  return [];
}

function getAllTimetable() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_TIMETABLE);
  if (!sheet || sheet.getLastRow() < 2) return {};

  const data = sheet.getDataRange().getValues();
  const result = {};

  for (let i = 1; i < data.length; i++) {
    const day = data[i][0];
    result[day] = [];
    for (let j = 1; j <= 6; j++) {
      result[day].push(data[i][j] ? data[i][j].toString().trim() : '');
    }
  }

  return result;
}

function saveTimetable(timetableData) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_TIMETABLE);
  if (!sheet) return { success: false, message: 'シートが見つかりません' };

  const days = ['月', '火', '水', '木', '金'];

  // ヘッダー行を除いてデータをクリア
  if (sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, 7).clearContent();
  }

  for (let i = 0; i < days.length; i++) {
    const day = days[i];
    const subjects = timetableData[day] || ['', '', '', '', '', ''];
    sheet.getRange(i + 2, 1).setValue(day);
    for (let j = 0; j < 6; j++) {
      sheet.getRange(i + 2, j + 2).setValue(subjects[j] || '');
    }
  }

  return { success: true, message: '時間割を保存しました' };
}

// ==================== 宿題関連 ====================

/**
 * 有効な宿題を取得（期限ハイライト付き）
 * isUrgent: 期限が今日か明日
 * isOverdue: 期限が過ぎた
 */
function getActiveHomework() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_HOMEWORK);
  if (!sheet || sheet.getLastRow() < 2) return [];

  const data = sheet.getDataRange().getValues();
  const homework = [];
  const todayDate = getTodayDateOnly();
  const tomorrowDate = getTomorrowDate();

  for (let i = 1; i < data.length; i++) {
    const isActive = data[i][5] === true || data[i][5] === 'TRUE' || data[i][5] === '有効';
    if (isActive) {
      const deadlineRaw = data[i][4];
      let isUrgent = false;
      let isOverdue = false;

      if (deadlineRaw) {
        try {
          const deadlineDate = new Date(deadlineRaw);
          if (!isNaN(deadlineDate.getTime())) {
            const deadlineDateOnly = new Date(deadlineDate.getFullYear(), deadlineDate.getMonth(), deadlineDate.getDate());
            // 期限切れ: 期限日が今日より前
            if (deadlineDateOnly.getTime() < todayDate.getTime()) {
              isOverdue = true;
            }
            // 緊急: 期限が今日か明日
            if (deadlineDateOnly.getTime() === todayDate.getTime() ||
                deadlineDateOnly.getTime() === tomorrowDate.getTime()) {
              isUrgent = true;
            }
          }
        } catch (e) {
          // 日付解析エラーは無視
        }
      }

      homework.push({
        id: data[i][0].toString(),
        date: formatDate(data[i][1]),
        subject: data[i][2].toString(),
        content: data[i][3].toString(),
        deadline: formatDate(data[i][4]),
        isUrgent: isUrgent,
        isOverdue: isOverdue
      });
    }
  }

  return homework;
}

function getAllHomework() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_HOMEWORK);
  if (!sheet || sheet.getLastRow() < 2) return [];

  const data = sheet.getDataRange().getValues();
  const homework = [];

  for (let i = 1; i < data.length; i++) {
    homework.push({
      id: data[i][0].toString(),
      date: formatDate(data[i][1]),
      subject: data[i][2].toString(),
      content: data[i][3].toString(),
      deadline: formatDate(data[i][4]),
      active: data[i][5] === true || data[i][5] === 'TRUE' || data[i][5] === '有効'
    });
  }

  return homework;
}

function addHomework(subject, content, deadline) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_HOMEWORK);
  if (!sheet) return { success: false, message: 'シートが見つかりません' };

  const id = 'HW' + new Date().getTime();
  const today = new Date();

  sheet.appendRow([id, today, subject, content, new Date(deadline), true]);

  return { success: true, message: '宿題を追加しました', id: id };
}

function deleteHomework(homeworkId) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_HOMEWORK);
  if (!sheet) return { success: false, message: 'シートが見つかりません' };

  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (data[i][0].toString() === homeworkId) {
      sheet.getRange(i + 1, 6).setValue(false);
      return { success: true, message: '宿題を無効にしました' };
    }
  }

  return { success: false, message: '宿題が見つかりません' };
}

// ==================== 提出状況関連 ====================

function submitHomework(homeworkId, studentName) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_SUBMISSIONS);
  if (!sheet) return { success: false, message: 'シートが見つかりません' };

  // 重複チェック
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (data[i][0].toString() === homeworkId && data[i][1].toString() === studentName) {
      return { success: false, message: 'すでに提出済みです' };
    }
  }

  const now = new Date();
  sheet.appendRow([homeworkId, studentName, now]);

  return { success: true, message: '提出を記録しました', timestamp: now.toLocaleString('ja-JP') };
}

function getSubmissionStatus(studentName) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_SUBMISSIONS);
  if (!sheet || sheet.getLastRow() < 2) return {};

  const data = sheet.getDataRange().getValues();
  const submissions = {};

  for (let i = 1; i < data.length; i++) {
    if (data[i][1].toString() === studentName) {
      submissions[data[i][0].toString()] = {
        timestamp: data[i][2] ? new Date(data[i][2]).toLocaleString('ja-JP') : ''
      };
    }
  }

  return submissions;
}

function getAllSubmissions() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_SUBMISSIONS);
  if (!sheet || sheet.getLastRow() < 2) return [];

  const data = sheet.getDataRange().getValues();
  const submissions = [];

  for (let i = 1; i < data.length; i++) {
    submissions.push({
      homeworkId: data[i][0].toString(),
      studentName: data[i][1].toString(),
      timestamp: data[i][2] ? new Date(data[i][2]).toLocaleString('ja-JP') : ''
    });
  }

  return submissions;
}

/**
 * 提出マトリックス: 有効な宿題ごとに全児童の提出/未提出を一覧で返す
 * 返り値: { homeworkList: [{id, subject, content}], students: [{name}], matrix: { hwId: { studentName: true/false } } }
 */
function getSubmissionMatrix() {
  const activeHomework = getActiveHomework();
  const students = getStudentList();
  const allSubmissions = getAllSubmissions();

  // 提出済みセットを構築: "hwId:studentName" -> true
  const submittedSet = {};
  for (let i = 0; i < allSubmissions.length; i++) {
    const key = allSubmissions[i].homeworkId + ':' + allSubmissions[i].studentName;
    submittedSet[key] = true;
  }

  const homeworkList = [];
  const matrix = {};

  for (let h = 0; h < activeHomework.length; h++) {
    const hw = activeHomework[h];
    homeworkList.push({
      id: hw.id,
      subject: hw.subject,
      content: hw.content
    });

    matrix[hw.id] = {};
    for (let s = 0; s < students.length; s++) {
      const studentName = students[s].name;
      const key = hw.id + ':' + studentName;
      matrix[hw.id][studentName] = submittedSet[key] === true;
    }
  }

  const studentList = [];
  for (let s = 0; s < students.length; s++) {
    studentList.push({ name: students[s].name });
  }

  return {
    homeworkList: homeworkList,
    students: studentList,
    matrix: matrix
  };
}

// ==================== 連絡事項関連 ====================

function getActiveAnnouncements() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_ANNOUNCEMENTS);
  if (!sheet || sheet.getLastRow() < 2) return [];

  const data = sheet.getDataRange().getValues();
  const announcements = [];

  for (let i = 1; i < data.length; i++) {
    const isActive = data[i][5] === true || data[i][5] === 'TRUE' || data[i][5] === '有効';
    if (isActive) {
      announcements.push({
        id: data[i][0].toString(),
        date: formatDate(data[i][1]),
        category: data[i][2].toString(),
        title: data[i][3].toString(),
        content: data[i][4].toString()
      });
    }
  }

  return announcements;
}

function addAnnouncement(category, title, content) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_ANNOUNCEMENTS);
  if (!sheet) return { success: false, message: 'シートが見つかりません' };

  const id = 'AN' + new Date().getTime();
  const today = new Date();

  sheet.appendRow([id, today, category, title, content, true]);

  return { success: true, message: '連絡を追加しました', id: id };
}

function deleteAnnouncement(announcementId) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_ANNOUNCEMENTS);
  if (!sheet) return { success: false, message: 'シートが見つかりません' };

  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (data[i][0].toString() === announcementId) {
      sheet.getRange(i + 1, 6).setValue(false);
      return { success: true, message: '連絡を無効にしました' };
    }
  }

  return { success: false, message: '連絡が見つかりません' };
}

// ==================== 児童名簿関連 ====================

function getStudentList() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_STUDENTS);
  if (!sheet || sheet.getLastRow() < 2) return [];

  const data = sheet.getDataRange().getValues();
  const students = [];

  for (let i = 1; i < data.length; i++) {
    students.push({
      number: data[i][0],
      name: data[i][1].toString()
    });
  }

  return students;
}

function addStudent(number, name) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_STUDENTS);
  if (!sheet) return { success: false, message: 'シートが見つかりません' };

  sheet.appendRow([number, name]);
  return { success: true, message: '児童を追加しました' };
}

/**
 * 児童を名簿から削除する
 */
function deleteStudent(studentName) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_STUDENTS);
  if (!sheet) return { success: false, message: 'シートが見つかりません' };

  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (data[i][1].toString() === studentName) {
      sheet.deleteRow(i + 1);
      return { success: true, message: '児童を削除しました: ' + studentName };
    }
  }

  return { success: false, message: '児童が見つかりません: ' + studentName };
}

// ==================== リンク設定関連 ====================

function getAppLinks() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_LINKS);
  if (!sheet || sheet.getLastRow() < 2) {
    return [
      { name: '日記アプリ', url: DEFAULT_DIARY_APP_URL, icon: 'edit_note', description: '日記を書く' },
      { name: '振り返りアプリ', url: DEFAULT_REFLECTION_APP_URL, icon: 'psychology', description: '教科の振り返り' }
    ];
  }

  const data = sheet.getDataRange().getValues();
  const links = [];

  for (let i = 1; i < data.length; i++) {
    links.push({
      name: data[i][0].toString(),
      url: data[i][1].toString(),
      icon: data[i][2] ? data[i][2].toString() : 'link',
      description: data[i][3] ? data[i][3].toString() : ''
    });
  }

  return links;
}

function saveAppLinks(links) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_LINKS);
  if (!sheet) return { success: false, message: 'シートが見つかりません' };

  // ヘッダー行を除いてデータをクリア
  if (sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, 4).clearContent();
  }

  for (let i = 0; i < links.length; i++) {
    sheet.getRange(i + 2, 1, 1, 4).setValues([
      [links[i].name, links[i].url, links[i].icon, links[i].description]
    ]);
  }

  return { success: true, message: 'リンク設定を保存しました' };
}

// ==================== 持ち物関連 ====================

/**
 * 指定した曜日の持ち物を取得するヘルパー
 */
function getItemsByDay_(dayName) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_ITEMS);
  if (!sheet || sheet.getLastRow() < 2) return [];

  const data = sheet.getDataRange().getValues();
  const headers = data[0];

  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === dayName) {
      const items = [];
      for (let j = 1; j < headers.length; j++) {
        const cellValue = data[i][j] ? data[i][j].toString().trim() : '';
        if (cellValue !== '') {
          // カンマ区切りの持ち物を分解
          const itemList = cellValue.split(',').map(function(item) {
            return item.trim();
          }).filter(function(item) {
            return item !== '';
          });
          items.push({
            period: j,
            items: itemList
          });
        }
      }
      return items;
    }
  }

  return [];
}

/**
 * 今日の持ち物を返す
 */
function getTodayItems() {
  const dayNames = ['日', '月', '火', '水', '木', '金', '土'];
  const today = new Date();
  const todayDay = dayNames[today.getDay()];
  return getItemsByDay_(todayDay);
}

/**
 * 明日の持ち物を返す（金曜なら月曜を返す）
 */
function getTomorrowItems() {
  const tomorrowDay = getTomorrowDayName();
  return getItemsByDay_(tomorrowDay);
}

/**
 * 全曜日の持ち物を返す
 */
function getAllItems() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_ITEMS);
  if (!sheet || sheet.getLastRow() < 2) return {};

  const data = sheet.getDataRange().getValues();
  const result = {};

  for (let i = 1; i < data.length; i++) {
    const day = data[i][0];
    result[day] = [];
    for (let j = 1; j <= 6; j++) {
      result[day].push(data[i][j] ? data[i][j].toString().trim() : '');
    }
  }

  return result;
}

/**
 * 持ち物を保存する
 * itemsData: { '月': ['水筒', '体操着', '', '', '', ''], '火': [...], ... }
 */
function saveItems(itemsData) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_ITEMS);
  if (!sheet) return { success: false, message: 'シートが見つかりません' };

  const days = ['月', '火', '水', '木', '金'];

  // ヘッダー行を除いてデータをクリア
  if (sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, 7).clearContent();
  }

  for (let i = 0; i < days.length; i++) {
    const day = days[i];
    const items = itemsData[day] || ['', '', '', '', '', ''];
    sheet.getRange(i + 2, 1).setValue(day);
    for (let j = 0; j < 6; j++) {
      sheet.getRange(i + 2, j + 2).setValue(items[j] || '');
    }
  }

  return { success: true, message: '持ち物を保存しました' };
}

// ==================== 先生メッセージ関連 ====================

/**
 * 今日のメッセージを返す。今日のメッセージが無ければ最新のメッセージを返す。
 */
function getTeacherMessage() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_TEACHER_MSG);
  if (!sheet || sheet.getLastRow() < 2) return { date: '', message: '' };

  const data = sheet.getDataRange().getValues();
  const todayDate = getTodayDateOnly();

  // 今日のメッセージを探す
  for (let i = 1; i < data.length; i++) {
    if (data[i][0]) {
      try {
        const msgDate = new Date(data[i][0]);
        const msgDateOnly = new Date(msgDate.getFullYear(), msgDate.getMonth(), msgDate.getDate());
        if (msgDateOnly.getTime() === todayDate.getTime()) {
          return {
            date: formatDate(data[i][0]),
            message: data[i][1] ? data[i][1].toString() : ''
          };
        }
      } catch (e) {
        // 日付解析エラーは無視
      }
    }
  }

  // 今日のメッセージが無ければ最新のメッセージを返す
  let latestDate = null;
  let latestMessage = { date: '', message: '' };

  for (let i = 1; i < data.length; i++) {
    if (data[i][0]) {
      try {
        const msgDate = new Date(data[i][0]);
        if (!isNaN(msgDate.getTime())) {
          if (latestDate === null || msgDate.getTime() > latestDate.getTime()) {
            latestDate = msgDate;
            latestMessage = {
              date: formatDate(data[i][0]),
              message: data[i][1] ? data[i][1].toString() : ''
            };
          }
        }
      } catch (e) {
        // 日付解析エラーは無視
      }
    }
  }

  return latestMessage;
}

/**
 * 今日のメッセージを保存する（既存なら上書き）
 */
function saveTeacherMessage(message) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_TEACHER_MSG);
  if (!sheet) return { success: false, message: 'シートが見つかりません' };

  const todayDate = getTodayDateOnly();
  const data = sheet.getDataRange().getValues();

  // 今日の行が既にあるか探す
  for (let i = 1; i < data.length; i++) {
    if (data[i][0]) {
      try {
        const msgDate = new Date(data[i][0]);
        const msgDateOnly = new Date(msgDate.getFullYear(), msgDate.getMonth(), msgDate.getDate());
        if (msgDateOnly.getTime() === todayDate.getTime()) {
          // 既存の行を上書き
          sheet.getRange(i + 1, 2).setValue(message);
          return { success: true, message: 'メッセージを更新しました' };
        }
      } catch (e) {
        // 日付解析エラーは無視
      }
    }
  }

  // 今日の行が無ければ新規追加
  sheet.appendRow([todayDate, message]);
  return { success: true, message: 'メッセージを保存しました' };
}

// ==================== ダッシュボードデータ一括取得 ====================

function getDashboardData(studentName) {
  const timetable = getTodayTimetable();
  const tomorrowTimetable = getTomorrowTimetable();
  const homework = getActiveHomework();
  const submissions = studentName ? getSubmissionStatus(studentName) : {};
  const announcements = getActiveAnnouncements();
  const links = getAppLinks();
  const students = getStudentList();
  const todayItems = getTodayItems();
  const tomorrowItems = getTomorrowItems();
  const teacherMessage = getTeacherMessage();

  const dayNames = ['日', '月', '火', '水', '木', '金', '土'];
  const today = new Date();
  const tomorrowDayOfWeek = getTomorrowDayName();

  return {
    date: {
      year: today.getFullYear(),
      month: today.getMonth() + 1,
      day: today.getDate(),
      dayOfWeek: dayNames[today.getDay()]
    },
    timetable: timetable,
    tomorrowTimetable: tomorrowTimetable,
    tomorrowDayOfWeek: tomorrowDayOfWeek,
    homework: homework,
    submissions: submissions,
    announcements: announcements,
    links: links,
    students: students,
    todayItems: todayItems,
    tomorrowItems: tomorrowItems,
    teacherMessage: teacherMessage
  };
}

// ==================== 管理画面データ一括取得 ====================

function getAdminData() {
  return {
    timetable: getAllTimetable(),
    homework: getAllHomework(),
    announcements: getActiveAnnouncements(),
    students: getStudentList(),
    submissions: getAllSubmissions(),
    links: getAppLinks(),
    items: getAllItems(),
    submissionMatrix: getSubmissionMatrix(),
    teacherMessage: getTeacherMessage()
  };
}
