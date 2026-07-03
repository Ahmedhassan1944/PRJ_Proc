/**
 * ============================================================
 * نظام إدارة الموردين ومتابعة صلاحية الوثائق
 * ============================================================
 * الملف: Utilities.gs
 * الوصف: مجموعة الدوال المساعدة العامة التي يستخدمها كامل
 *         النظام. تُنظَّم في كائنات متخصصة:
 *         DateUtils / StringUtils / NumberUtils /
 *         CacheUtils / ExportUtils / SystemUtils / ColorUtils
 * الإصدار: 1.0.0
 * ============================================================
 */

'use strict';

// ============================================================
// DateUtils — دوال معالجة التواريخ
// ============================================================

const DateUtils = {

  /**
   * تنسيق تاريخ بصيغة dd/MM/yyyy (الصيغة العربية المعتادة)
   * @param {Date|string} date - التاريخ
   * @param {string} [timezone='Asia/Muscat'] - المنطقة الزمنية
   * @returns {string} - التاريخ منسّقاً أو '' إن كان فارغاً
   */
  format(date, timezone) {
    if (!date) return '';
    timezone = timezone || 'Asia/Muscat';

    const d = date instanceof Date ? date : new Date(date);
    if (isNaN(d.getTime())) return '';

    try {
      return Utilities.formatDate(d, timezone, 'dd/MM/yyyy');
    } catch (e) {
      return d.toLocaleDateString('ar-OM');
    }
  },

  /**
   * تنسيق تاريخ ووقت معاً
   * @param {Date|string} date
   * @param {string} [timezone='Asia/Muscat']
   * @returns {string}
   */
  formatDateTime(date, timezone) {
    if (!date) return '';
    timezone = timezone || 'Asia/Muscat';
    const d = date instanceof Date ? date : new Date(date);
    if (isNaN(d.getTime())) return '';
    try {
      return Utilities.formatDate(d, timezone, 'dd/MM/yyyy HH:mm');
    } catch (e) {
      return d.toLocaleString('ar-OM');
    }
  },

  /**
   * تحليل تاريخ من أي صيغة مدعومة
   * الصيغ: Date, ISO string, dd/MM/yyyy, yyyy-MM-dd
   * @param {*} val
   * @returns {Date|null}
   */
  parse(val) {
    if (!val) return null;
    if (val instanceof Date) return isNaN(val.getTime()) ? null : val;

    const str = String(val).trim();
    if (!str) return null;

    // dd/MM/yyyy
    const dmyMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (dmyMatch) {
      const d = new Date(+dmyMatch[3], +dmyMatch[2] - 1, +dmyMatch[1]);
      return isNaN(d.getTime()) ? null : d;
    }

    // yyyy-MM-dd
    const ymdMatch = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (ymdMatch) {
      const d = new Date(+ymdMatch[1], +ymdMatch[2] - 1, +ymdMatch[3]);
      return isNaN(d.getTime()) ? null : d;
    }

    const d = new Date(str);
    return isNaN(d.getTime()) ? null : d;
  },

  /**
   * حساب عدد الأيام بين تاريخين
   * @param {Date|string} from - تاريخ البداية
   * @param {Date|string} to   - تاريخ النهاية
   * @returns {number|null} - الأيام (موجب أو سالب)
   */
  daysBetween(from, to) {
    const d1 = this.parse(from);
    const d2 = this.parse(to);
    if (!d1 || !d2) return null;
    d1.setHours(0, 0, 0, 0);
    d2.setHours(0, 0, 0, 0);
    return Math.round((d2.getTime() - d1.getTime()) / 86400000);
  },

  /**
   * الحصول على بداية اليوم الحالي بتوقيت مسقط
   * @returns {Date}
   */
  today() {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return now;
  },

  /**
   * التحقق من أن تاريخاً ما في الماضي
   * @param {Date|string} date
   * @returns {boolean}
   */
  isPast(date) {
    const d = this.parse(date);
    if (!d) return false;
    return d.getTime() < this.today().getTime();
  },

  /**
   * إضافة عدد من الأيام إلى تاريخ
   * @param {Date|string} date
   * @param {number} days
   * @returns {Date|null}
   */
  addDays(date, days) {
    const d = this.parse(date);
    if (!d) return null;
    const result = new Date(d.getTime());
    result.setDate(result.getDate() + days);
    return result;
  },

  /**
   * الحصول على اسم الشهر بالعربية
   * @param {number} month - رقم الشهر (1-12)
   * @returns {string}
   */
  getArabicMonthName(month) {
    const months = [
      'يناير','فبراير','مارس','أبريل','مايو','يونيو',
      'يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر',
    ];
    return months[month - 1] || '';
  },

  /**
   * الحصول على اسم اليوم بالعربية
   * @param {Date} date
   * @returns {string}
   */
  getArabicDayName(date) {
    const days = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
    const d = this.parse(date);
    return d ? days[d.getDay()] : '';
  },

  /**
   * تحويل تاريخ إلى نص وصفي نسبي (منذ ... / بعد ...)
   * @param {Date|string} date
   * @returns {string}
   */
  toRelativeString(date) {
    const d    = this.parse(date);
    if (!d) return 'غير محدد';

    const diff = this.daysBetween(this.today(), d); // الأيام المتبقية

    if (diff === null) return 'غير محدد';
    if (diff === 0)    return 'اليوم';
    if (diff === 1)    return 'غداً';
    if (diff === -1)   return 'أمس';
    if (diff > 1 && diff <= 7)   return `بعد ${diff} أيام`;
    if (diff > 7 && diff <= 30)  return `بعد ${diff} يوماً`;
    if (diff > 30 && diff <= 365) {
      const months = Math.round(diff / 30);
      return `بعد ${months} ${months === 1 ? 'شهر' : 'أشهر'}`;
    }
    if (diff > 365) {
      const years = Math.round(diff / 365);
      return `بعد ${years} ${years === 1 ? 'سنة' : 'سنوات'}`;
    }
    if (diff < -1 && diff >= -7)  return `منذ ${Math.abs(diff)} أيام`;
    if (diff < -7 && diff >= -30) return `منذ ${Math.abs(diff)} يوماً`;
    if (diff < -30) {
      const months = Math.round(Math.abs(diff) / 30);
      return `منذ ${months} ${months === 1 ? 'شهر' : 'أشهر'}`;
    }

    return this.format(date);
  },

};

// ============================================================
// StringUtils — دوال معالجة النصوص
// ============================================================

const StringUtils = {

  /**
   * اختصار نص طويل مع إضافة "..."
   * @param {string} str - النص
   * @param {number} [maxLen=50] - الحد الأقصى للطول
   * @returns {string}
   */
  truncate(str, maxLen) {
    maxLen = maxLen || 50;
    if (!str) return '';
    str = String(str);
    return str.length > maxLen ? str.substring(0, maxLen - 3) + '...' : str;
  },

  /**
   * تنظيف نص: إزالة مسافات زائدة وتوحيد الداخلية
   * @param {*} val
   * @returns {string}
   */
  clean(val) {
    if (val === null || val === undefined) return '';
    return String(val).trim().replace(/\s+/g, ' ');
  },

  /**
   * تحويل النص إلى صيغة camelCase (للمتغيرات البرمجية)
   * @param {string} str
   * @returns {string}
   */
  toCamelCase(str) {
    if (!str) return '';
    return String(str)
      .trim()
      .replace(/\s+(.)/g, (_, char) => char.toUpperCase())
      .replace(/^(.)/, char => char.toLowerCase());
  },

  /**
   * التحقق من أن النص يحتوي على قيمة حقيقية (غير فارغ)
   * @param {*} val
   * @returns {boolean}
   */
  hasValue(val) {
    if (val === null || val === undefined) return false;
    return String(val).trim() !== '';
  },

  /**
   * استخراج الأحرف الأولى من الاسم لاستخدامها كـ Avatar
   * يعمل مع الأسماء العربية والإنجليزية
   * @param {string} name - الاسم الكامل
   * @param {number} [count=2] - عدد الأحرف
   * @returns {string}
   */
  getInitials(name, count) {
    if (!name) return '؟';
    count = count || 2;
    const parts = String(name).trim().split(/\s+/);
    return parts
      .slice(0, count)
      .map(p => p.charAt(0).toUpperCase())
      .join('');
  },

  /**
   * تمييز نص البحث داخل نص طويل (للعرض في نتائج البحث)
   * @param {string} text - النص الأصلي
   * @param {string} query - نص البحث المراد تمييزه
   * @returns {string} - النص مع <mark> حول المطابقات
   */
  highlightSearch(text, query) {
    if (!text || !query) return text || '';
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return String(text).replace(
      new RegExp('(' + escaped + ')', 'gi'),
      '<mark>$1</mark>'
    );
  },

  /**
   * توليد نص رسالة نجاح/فشل موحّد
   * @param {boolean} success
   * @param {string} successMsg
   * @param {string} errorMsg
   * @returns {string}
   */
  resultMessage(success, successMsg, errorMsg) {
    return success ? successMsg : errorMsg;
  },

};

// ============================================================
// NumberUtils — دوال معالجة الأرقام
// ============================================================

const NumberUtils = {

  /**
   * تنسيق رقم بالفواصل للقراءة السهلة
   * @param {number} num
   * @returns {string}
   */
  format(num) {
    if (num === null || num === undefined || isNaN(num)) return '0';
    return Number(num).toLocaleString('ar-OM');
  },

  /**
   * حساب نسبة مئوية مع التقريب
   * @param {number} part - الجزء
   * @param {number} total - الكل
   * @param {number} [decimals=1] - عدد الخانات العشرية
   * @returns {string} - النسبة مع علامة %
   */
  percentage(part, total, decimals) {
    decimals = decimals !== undefined ? decimals : 1;
    if (!total || total === 0) return '0%';
    return ((part / total) * 100).toFixed(decimals) + '%';
  },

  /**
   * التحقق من أن قيمة ما هي رقم صحيح موجب
   * @param {*} val
   * @returns {boolean}
   */
  isPositiveInteger(val) {
    const n = Number(val);
    return Number.isInteger(n) && n > 0;
  },

  /**
   * تقييد رقم بين حدّين (Clamp)
   * @param {number} val
   * @param {number} min
   * @param {number} max
   * @returns {number}
   */
  clamp(val, min, max) {
    return Math.min(Math.max(Number(val), min), max);
  },

};

// ============================================================
// CacheUtils — دوال التخزين المؤقت (CacheService)
// ============================================================

const CacheUtils = {

  // مدة التخزين الافتراضية (ثانية)
  DEFAULT_TTL: 300, // 5 دقائق

  /**
   * حفظ بيانات في الكاش (كـ JSON)
   * @param {string} key - المفتاح
   * @param {*} value - القيمة (قابلة للتسلسل)
   * @param {number} [ttl] - مدة البقاء بالثواني
   */
  set(key, value, ttl) {
    try {
      const cache = CacheService.getScriptCache();
      const json  = JSON.stringify(value);
      // CacheService يحدّ الحجم بـ 100KB لكل إدخال
      if (json.length > 90000) {
        Logger.log('⚠️ CacheUtils.set: القيمة كبيرة جداً للتخزين المؤقت: ' + key);
        return false;
      }
      cache.put(key, json, ttl || this.DEFAULT_TTL);
      return true;
    } catch (e) {
      Logger.log('⚠️ CacheUtils.set: ' + e.message);
      return false;
    }
  },

  /**
   * قراءة بيانات من الكاش
   * @param {string} key - المفتاح
   * @returns {*|null} - القيمة أو null إن لم توجد
   */
  get(key) {
    try {
      const cache  = CacheService.getScriptCache();
      const cached = cache.get(key);
      return cached ? JSON.parse(cached) : null;
    } catch (e) {
      Logger.log('⚠️ CacheUtils.get: ' + e.message);
      return null;
    }
  },

  /**
   * حذف مفتاح من الكاش
   * @param {string} key
   */
  remove(key) {
    try {
      CacheService.getScriptCache().remove(key);
    } catch (e) { /* صامت */ }
  },

  /**
   * حذف جميع المفاتيح المرتبطة بالموردين من الكاش
   * يُستدعى بعد أي تعديل في البيانات
   */
  invalidateAll() {
    try {
      const keys = ['dashboard_data', 'all_suppliers', 'alerts_data', 'form_options'];
      CacheService.getScriptCache().removeAll(keys);
      Logger.log('🗑️ CacheUtils: تم إبطال الكاش');
    } catch (e) { /* صامت */ }
  },

};

// ============================================================
// ExportUtils — دوال مساعدة للتصدير
// ============================================================

const ExportUtils = {

  /**
   * الحصول على رابط تنزيل ملف Google Sheets بصيغة Excel (.xlsx)
   * @param {string} fileId - معرّف ملف Google Sheets
   * @returns {string} - رابط التنزيل المباشر
   */
  getExcelDownloadUrl(fileId) {
    return `https://docs.google.com/spreadsheets/d/${fileId}/export?format=xlsx`;
  },

  /**
   * الحصول على رابط تنزيل ملف Google Sheets بصيغة PDF
   * مع إعدادات الصفحة العربية (A4، RTL، رأس وتذييل)
   * @param {string} fileId - معرّف ملف Google Sheets
   * @param {string} [sheetId='0'] - معرّف الورقة (الأولى = 0)
   * @returns {string} - رابط PDF
   */
  getPdfDownloadUrl(fileId, sheetId) {
    sheetId = sheetId || '0';
    const params = [
      'format=pdf',
      'size=A4',
      'portrait=false',          // أفقي لأن الجداول عريضة
      'fitw=true',               // ملاءمة العرض
      'top_margin=0.5',
      'bottom_margin=0.5',
      'left_margin=0.5',
      'right_margin=0.5',
      'sheetnames=false',
      'printtitle=true',
      'pagenumbers=true',
      'gridlines=false',
      'fzr=true',                // تجميد الصفوف في كل صفحة
      `gid=${sheetId}`,
    ].join('&');
    return `https://docs.google.com/spreadsheets/d/${fileId}/export?${params}`;
  },

  /**
   * تحويل بيانات المورد إلى صيغة CSV
   * @param {Array} rows - صفوف البيانات
   * @param {Array} columns - تعريف الأعمدة
   * @returns {string} - نص CSV
   */
  toCSV(rows, columns) {
    if (!rows || !columns) return '';

    // رأس الأعمدة
    const header = columns.map(c => `"${c.label}"`).join(',');

    // صفوف البيانات
    const dataRows = rows.map(row =>
      columns.map(col => {
        const val = row[col.key];
        if (val === null || val === undefined) return '""';
        if (val instanceof Date) return `"${DateUtils.format(val)}"`;
        return `"${String(val).replace(/"/g, '""')}"`;
      }).join(',')
    );

    return '\uFEFF' + [header, ...dataRows].join('\n'); // BOM للعربية
  },

};

// ============================================================
// SystemUtils — دوال معلومات النظام
// ============================================================

const SystemUtils = {

  /**
   * الحصول على معلومات شاملة عن نشر التطبيق وقاعدة البيانات
   * @returns {Object}
   */
  getSystemInfo() {
    try {
      const ss       = SpreadsheetApp.getActiveSpreadsheet();
      const dbStats  = Database.getQuickStats();
      let   userInfo = { email: '', name: 'مستخدم' };

      try {
        const user  = Session.getActiveUser();
        userInfo.email = user.getEmail() || '';
        userInfo.name  = userInfo.email.split('@')[0] || 'مستخدم';
      } catch (e) { /* صامت */ }

      return {
        success:        true,
        appName:        CONFIG.APP.NAME,
        appVersion:     CONFIG.APP.VERSION,
        spreadsheetId:  ss.getId(),
        spreadsheetUrl: ss.getUrl(),
        totalSuppliers: dbStats.totalRows,
        currentUser:    userInfo,
        timezone:       Session.getScriptTimeZone(),
        timestamp:      DateUtils.formatDateTime(new Date()),
        sheets: {
          suppliers:  CONFIG.SHEETS.SUPPLIERS,
          auditLog:   CONFIG.SHEETS.AUDIT_LOG,
          settings:   CONFIG.SHEETS.SETTINGS,
          alerts:     CONFIG.SHEETS.ALERTS,
        },
      };
    } catch (error) {
      Logger.log('❌ SystemUtils.getSystemInfo: ' + error.message);
      return { success: false, message: error.message };
    }
  },

  /**
   * فحص صحة هيكل قاعدة البيانات
   * يتحقق من وجود جميع الأوراق والأعمدة المطلوبة
   * @returns {Object} { healthy, issues[] }
   */
  checkDatabaseHealth() {
    const issues  = [];
    const ss      = SpreadsheetApp.getActiveSpreadsheet();

    // فحص وجود الأوراق الأساسية
    Object.values(CONFIG.SHEETS).forEach(sheetName => {
      if (!ss.getSheetByName(sheetName)) {
        issues.push(`ورقة البيانات مفقودة: "${sheetName}"`);
      }
    });

    // فحص رؤوس أعمدة ورقة الموردين
    const suppliersSheet = ss.getSheetByName(CONFIG.SHEETS.SUPPLIERS);
    if (suppliersSheet) {
      const firstRow   = suppliersSheet.getRange(1, 1, 1, CONFIG.SHEET_HEADERS.length).getValues()[0];
      const missingCols = CONFIG.SHEET_HEADERS.filter((h, i) => String(firstRow[i]).trim() !== h);
      if (missingCols.length > 0) {
        issues.push('أعمدة مفقودة أو بترتيب خاطئ: ' + missingCols.join('، '));
      }
    }

    return {
      healthy:      issues.length === 0,
      issues,
      checkedAt:    DateUtils.formatDateTime(new Date()),
    };
  },

  /**
   * الحصول على رابط تطبيق الويب المنشور
   * @returns {string|null}
   */
  getWebAppUrl() {
    try {
      return ScriptApp.getService().getUrl();
    } catch (e) {
      return null;
    }
  },

  /**
   * إنشاء بصمة UUID بسيطة (Pseudo-UUID)
   * @returns {string}
   */
  generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  },

  /**
   * تسجيل معلومات خطأ في Logger بشكل منظّم
   * @param {string} context - السياق (اسم الدالة أو الملف)
   * @param {Error} error - كائن الخطأ
   * @param {Object} [extra] - بيانات إضافية للتشخيص
   */
  logError(context, error, extra) {
    const msg = [
      '❌ [' + context + ']',
      'الخطأ: ' + error.message,
      extra ? 'البيانات: ' + JSON.stringify(extra) : '',
      'المكدس: ' + (error.stack || 'غير متاح'),
    ].filter(Boolean).join(' | ');

    Logger.log(msg);
  },

};

// ============================================================
// ColorUtils — دوال معالجة الألوان
// ============================================================

const ColorUtils = {

  /**
   * تحويل لون HEX إلى RGBA مع شفافية
   * @param {string} hex - اللون بصيغة #RRGGBB
   * @param {number} [alpha=1] - الشفافية (0-1)
   * @returns {string} - rgba(r, g, b, a)
   */
  hexToRgba(hex, alpha) {
    alpha = alpha !== undefined ? alpha : 1;
    if (!hex || typeof hex !== 'string') return `rgba(0,0,0,${alpha})`;

    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (!result) return `rgba(0,0,0,${alpha})`;

    return `rgba(${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}, ${alpha})`;
  },

  /**
   * تفتيح لون (إضافة أبيض إليه)
   * @param {string} hex - اللون الأصلي
   * @param {number} [amount=0.8] - نسبة التفتيح (0-1)
   * @returns {string} - اللون المفتّح بصيغة HEX
   */
  lighten(hex, amount) {
    amount = amount !== undefined ? amount : 0.8;
    const rgba = this.hexToRgba(hex, 1);
    const match = rgba.match(/\d+/g);
    if (!match) return hex;

    const r = Math.min(255, Math.round(parseInt(match[0]) + (255 - parseInt(match[0])) * amount));
    const g = Math.min(255, Math.round(parseInt(match[1]) + (255 - parseInt(match[1])) * amount));
    const b = Math.min(255, Math.round(parseInt(match[2]) + (255 - parseInt(match[2])) * amount));

    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  },

  /**
   * الحصول على لون النص المناسب (أبيض أو أسود) لخلفية معينة
   * يحسب التباين (Luminance) لاختيار اللون الأقرأ
   * @param {string} bgHex - لون الخلفية
   * @returns {string} - '#FFFFFF' أو '#1F2937'
   */
  getContrastText(bgHex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(bgHex);
    if (!result) return '#1F2937';

    const r = parseInt(result[1], 16);
    const g = parseInt(result[2], 16);
    const b = parseInt(result[3], 16);

    // حساب Luminance
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.5 ? '#1F2937' : '#FFFFFF';
  },

};
