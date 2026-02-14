/**
 * 児童用ダッシュボード - Google Apps Script バックエンド
 *
 * スプレッドシートをデータベースとして使用し、
 * 時間割・宿題・連絡事項の管理と表示を行います。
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

  return '初期化が完了しました';
}

function getOrCreateSheet(ss, name) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  return sheet;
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

function getActiveHomework() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_HOMEWORK);
  if (!sheet || sheet.getLastRow() < 2) return [];

  const data = sheet.getDataRange().getValues();
  const homework = [];

  for (let i = 1; i < data.length; i++) {
    const isActive = data[i][5] === true || data[i][5] === 'TRUE' || data[i][5] === '有効';
    if (isActive) {
      homework.push({
        id: data[i][0].toString(),
        date: formatDate(data[i][1]),
        subject: data[i][2].toString(),
        content: data[i][3].toString(),
        deadline: formatDate(data[i][4])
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

// ==================== ダッシュボードデータ一括取得 ====================

function getDashboardData(studentName) {
  const timetable = getTodayTimetable();
  const homework = getActiveHomework();
  const submissions = studentName ? getSubmissionStatus(studentName) : {};
  const announcements = getActiveAnnouncements();
  const links = getAppLinks();
  const students = getStudentList();

  const dayNames = ['日', '月', '火', '水', '木', '金', '土'];
  const today = new Date();

  return {
    date: {
      year: today.getFullYear(),
      month: today.getMonth() + 1,
      day: today.getDate(),
      dayOfWeek: dayNames[today.getDay()]
    },
    timetable: timetable,
    homework: homework,
    submissions: submissions,
    announcements: announcements,
    links: links,
    students: students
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
    links: getAppLinks()
  };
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
