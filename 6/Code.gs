const ADMIN_EMAIL = "10358011@gm.ptivs.tn.edu.tw";
const BOOKING_SHEET_NAME = "預約紀錄";
const BOOKING_SPREADSHEET_PROPERTY = "BOOKING_SPREADSHEET_ID";
const TIME_ZONE = "Asia/Taipei";

const BOOKING_START_HOURS = [10, 11, 13, 14, 15, 16, 17, 18, 19, 20, 21];
const TIME_SLOTS = {};

BOOKING_START_HOURS.forEach(function (hour) {
  const start = String(hour).padStart(2, "0") + ":00";
  const end = String(hour + 1).padStart(2, "0") + ":00";
  TIME_SLOTS[start] = {
    label: start + "–" + end,
    hours: "1 小時",
    startTime: start
  };
});

function doGet(e) {
  const parameters = e && e.parameter;
  if (!parameters || parameters.action !== "getWeekAvailability") {
    return ContentService.createTextOutput("Appointment API is ready.")
      .setMimeType(ContentService.MimeType.TEXT);
  }
  return handleAvailabilityRequest_(parameters);
}

function doPost(e) {
  let result;
  try {
    const parameters = e && e.parameter ? e.parameter : {};
    result = bookAppointment(parameters);
  } catch (error) {
    result = {
      success: false,
      message: error && error.message ? error.message : "預約失敗，請稍後再試。"
    };
  }

  const message = JSON.stringify({ type: "appointment-result", result: result })
    .replace(/</g, "\\u003c");
  return HtmlService.createHtmlOutput(
    "<!doctype html><meta charset=\"utf-8\"><script>" +
    "window.parent.postMessage(" + message + ", \"*\");" +
    "</script>"
  ).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function setupBookingSystem() {
  getBookingSheet_();
  MailApp.getRemainingDailyQuota();
  return "預約資料表已建立，並已完成試算表及寄信權限授權。";
}

function handleAvailabilityRequest_(parameters) {
  const callback = parameters.callback || "";
  if (!/^bookingCallback_[A-Za-z0-9_]+$/.test(callback)) {
    return ContentService.createTextOutput("Invalid callback")
      .setMimeType(ContentService.MimeType.TEXT);
  }

  let response;
  try {
    response = { value: getWeekAvailability(parameters.weekStart) };
  } catch (error) {
    response = {
      error: error && error.message ? error.message : "無法讀取預約時段。"
    };
  }

  return ContentService.createTextOutput(
    callback + "(" + JSON.stringify(response) + ");"
  ).setMimeType(ContentService.MimeType.JAVASCRIPT);
}

function getWeekAvailability(weekStart) {
  if (!isDateKey_(weekStart) || getWeekday_(weekStart) !== 1) {
    throw new Error("週日期格式錯誤，請重新載入頁面。");
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getBookingSheet_();
    const booked = getBookedSlots_(sheet);
    const now = Utilities.formatDate(new Date(), TIME_ZONE, "yyyy-MM-dd HH:mm");
    const days = [];

    for (let offset = 0; offset < 7; offset += 1) {
      const date = addDays_(weekStart, offset);
      const slots = Object.keys(TIME_SLOTS).map(function (key) {
        const slot = TIME_SLOTS[key];
        const start = date + " " + slot.startTime;
        const status = start <= now
          ? "past"
          : booked[date + "|" + key] ? "booked" : "available";
        return {
          key: key,
          label: slot.label,
          hours: slot.hours,
          status: status
        };
      });
      days.push({ date: date, slots: slots });
    }

    return { weekStart: weekStart, days: days };
  } finally {
    lock.releaseLock();
  }
}

function bookAppointment(booking) {
  const details = validateBooking_(booking);
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  let reservation;
  try {
    const now = Utilities.formatDate(new Date(), TIME_ZONE, "yyyy-MM-dd HH:mm");
    const start = details.date + " " + TIME_SLOTS[details.slot].startTime;
    if (start <= now) {
      throw new Error("這個時段已過期，請重新選擇。");
    }

    const sheet = getBookingSheet_();
    const booked = getBookedSlots_(sheet);
    if (booked[details.date + "|" + details.slot]) {
      throw new Error("這個時段剛被預約，請重新選擇其他時段。");
    }

    sheet.appendRow([
      details.date,
      details.slot,
      details.name,
      details.phone,
      details.email,
      details.notes,
      new Date()
    ]);
    reservation = details;
  } finally {
    lock.releaseLock();
  }

  const slot = TIME_SLOTS[reservation.slot];
  const subject = "新預約：" + reservation.date + " " + slot.label;
  const body = [
    "收到一筆新的預約。",
    "",
    "日期：" + reservation.date,
    "時段：" + slot.label + "（" + slot.hours + "）",
    "姓名：" + reservation.name,
    "電話：" + reservation.phone,
    "Email：" + reservation.email,
    "備註：" + (reservation.notes || "（無）")
  ].join("\n");

  try {
    MailApp.sendEmail(ADMIN_EMAIL, subject, body);
    return { success: true, notificationSent: true };
  } catch (error) {
    console.error("Admin notification failed: " + error.message);
    return {
      success: true,
      notificationSent: false,
      message: "預約已成立，但寄送管理者通知失敗；請直接聯絡管理者確認。"
    };
  }
}

function validateBooking_(booking) {
  if (!booking || typeof booking !== "object") {
    throw new Error("預約資料不完整，請重新填寫。");
  }

  const details = {
    date: String(booking.date || "").trim(),
    slot: String(booking.slot || "").trim(),
    name: String(booking.name || "").trim(),
    phone: String(booking.phone || "").trim(),
    email: String(booking.email || "").trim(),
    notes: String(booking.notes || "").trim()
  };

  if (!isDateKey_(details.date)) {
    throw new Error("預約日期格式錯誤。");
  }
  if (!Object.prototype.hasOwnProperty.call(TIME_SLOTS, details.slot)) {
    throw new Error("請選擇有效的預約時段。");
  }
  if (!details.name || details.name.length > 100) {
    throw new Error("請填寫姓名（最多 100 字）。");
  }
  if (!/^[0-9+()\-\s]{7,25}$/.test(details.phone)) {
    throw new Error("請填寫有效的電話號碼。");
  }
  if (details.email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email)) {
    throw new Error("請填寫有效的 Email。");
  }
  if (details.notes.length > 1000) {
    throw new Error("備註不可超過 1000 字。");
  }
  return details;
}

function getBookingSheet_() {
  const properties = PropertiesService.getScriptProperties();
  const spreadsheetId = properties.getProperty(BOOKING_SPREADSHEET_PROPERTY);
  let spreadsheet;

  if (spreadsheetId) {
    spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  } else {
    spreadsheet = SpreadsheetApp.create("線上預約資料");
    properties.setProperty(BOOKING_SPREADSHEET_PROPERTY, spreadsheet.getId());
  }

  let sheet = spreadsheet.getSheetByName(BOOKING_SHEET_NAME);
  if (!sheet) {
    sheet = spreadsheet.getSheets()[0];
    sheet.setName(BOOKING_SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(["日期", "時段", "姓名", "電話", "Email", "備註", "建立時間"]);
    sheet.setFrozenRows(1);
  }
  sheet.getRange("A:F").setNumberFormat("@");
  return sheet;
}

function getBookedSlots_(sheet) {
  const lastRow = sheet.getLastRow();
  const booked = Object.create(null);
  if (lastRow < 2) return booked;

  sheet.getRange(2, 1, lastRow - 1, 2).getValues().forEach(function (row) {
    const date = row[0] instanceof Date
      ? Utilities.formatDate(row[0], TIME_ZONE, "yyyy-MM-dd")
      : String(row[0]);
    const slot = String(row[1]);
    if (isDateKey_(date) && Object.prototype.hasOwnProperty.call(TIME_SLOTS, slot)) {
      booked[date + "|" + slot] = true;
    }
  });
  return booked;
}

function isDateKey_(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parts = value.split("-").map(Number);
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return date.getUTCFullYear() === parts[0] &&
    date.getUTCMonth() === parts[1] - 1 &&
    date.getUTCDate() === parts[2];
}

function getWeekday_(dateKey) {
  const parts = dateKey.split("-").map(Number);
  return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2])).getUTCDay();
}

function addDays_(dateKey, days) {
  const parts = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + days));
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0")
  ].join("-");
}
