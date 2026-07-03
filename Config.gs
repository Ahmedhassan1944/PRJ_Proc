/**
 * ============================================================
 * نظام إدارة الموردين ومتابعة صلاحية الوثائق
 * ============================================================
 * الملف: Config.gs
 * الوصف: ملف الإعدادات المركزية — يحتوي على جميع الثوابت
 *         والقوائم والإعدادات التي يستخدمها النظام بالكامل.
 *         يُعدّ هذا الملف المرجع الرئيسي لأي قيمة ثابتة.
 * الإصدار: 1.0.0
 * ============================================================
 */

'use strict';

// ============================================================
// الثوابت الرئيسية للتطبيق
// ============================================================

const CONFIG = {

  // ── معلومات التطبيق ─────────────────────────────────────
  APP: {
    NAME:            'نظام إدارة الموردين',
    NAME_EN:         'Vendor Management System',
    VERSION:         '1.0.0',
    DEFAULT_COMPANY: 'شركة المقاولات العالمية',
    PRIMARY_COLOR:   '#1E40AF',
    ACCENT_COLOR:    '#06B6D4',
    LOGO_URL:        '',
  },

  // ── أسماء أوراق البيانات (Sheets) ───────────────────────
  SHEETS: {
    SUPPLIERS:  'الموردون',
    AUDIT_LOG:  'سجل التدقيق',
    SETTINGS:   'الإعدادات',
    ALERTS:     'التنبيهات المخفية',
  },

  // ── أرقام أعمدة بيانات الموردين (1-indexed) ─────────────
  // تطابق تماماً ترتيب الأعمدة في ورقة "الموردون"
  COLUMNS: {
    SUPPLIER_ID:            1,   // رقم المورد (فريد)
    SERIAL:                 2,   // المسلسل
    SUPPLIER_NAME:          3,   // اسم المورد
    COMMERCIAL_REG_NO:      4,   // رقم السجل التجاري
    COMMERCIAL_REG_EXPIRY:  5,   // تاريخ انتهاء السجل التجاري
    TAX_CARD_NO:            6,   // رقم البطاقة الضريبية
    TAX_CARD_EXPIRY:        7,   // تاريخ انتهاء البطاقة الضريبية
    VAT_REGISTERED:         8,   // مسجل ضريبة قيمة مضافة (نعم/لا)
    BANK_ACCOUNT:           9,   // رقم الحساب البنكي
    IBAN:                   10,  // رقم IBAN
    SPECIALTY_CATEGORY:     11,  // فئة التخصص
    SPECIALTY_TYPE:         12,  // نوع التخصص
    PHONE:                  13,  // رقم الهاتف
    REGION:                 14,  // المنطقة
    ADDRESS:                15,  // العنوان
    NOTES:                  16,  // ملاحظات
    ADDED_DATE:             17,  // تاريخ الإضافة
    ADDED_BY:               18,  // أضيف بواسطة
    LAST_MODIFIED:          19,  // آخر تعديل
    STATUS:                 20,  // الحالة
    BANK_NAME:              21,  // اسم البنك
  },

  // ── أعمدة سجل التدقيق ───────────────────────────────────
  AUDIT_COLUMNS: {
    TIMESTAMP:    1,   // وقت العملية
    ACTION:       2,   // نوع العملية (ADD / UPDATE / DELETE ...)
    SUPPLIER_ID:  3,   // رقم المورد المتأثر
    DESCRIPTION:  4,   // وصف العملية
    USER_EMAIL:   5,   // البريد الإلكتروني للمستخدم
    USER_NAME:    6,   // اسم المستخدم
  },

  // ── حدود التنبيه بالأيام ────────────────────────────────
  ALERT_THRESHOLDS: {
    CRITICAL:  7,    // أحمر — ستنتهي خلال 7 أيام أو منتهية
    HIGH:      15,   // برتقالي — ستنتهي خلال 15 يومًا
    MEDIUM:    30,   // أصفر — ستنتهي خلال 30 يومًا
    // أكثر من 30 يوم = أخضر (آمن)
  },

  // ── ألوان حالة الوثيقة ──────────────────────────────────
  DOCUMENT_STATUS_COLORS: {
    EXPIRED:  { bg: '#FEE2E2', text: '#DC2626', label: 'منتهية' },
    CRITICAL: { bg: '#FFEDD5', text: '#EA580C', label: 'حرجة' },
    WARNING:  { bg: '#FEF9C3', text: '#CA8A04', label: 'تحذير' },
    SAFE:     { bg: '#DCFCE7', text: '#16A34A', label: 'سارية' },
  },

  // ── حالات المورد ────────────────────────────────────────
  SUPPLIER_STATUS: [
    { value: 'نشط',            color: '#16A34A', bg: '#DCFCE7', icon: '✅' },
    { value: 'موقوف',          color: '#DC2626', bg: '#FEE2E2', icon: '🚫' },
    { value: 'تحت المراجعة',  color: '#D97706', bg: '#FEF3C7', icon: '🔍' },
    { value: 'مستندات منتهية', color: '#7C3AED', bg: '#EDE9FE', icon: '⚠️' },
  ],

  // ── خيارات ضريبة القيمة المضافة ─────────────────────────
  VAT_OPTIONS: [
    { value: 'نعم', label: 'مسجل في ضريبة القيمة المضافة' },
    { value: 'لا',  label: 'غير مسجل في ضريبة القيمة المضافة' },
  ],

  // ── مناطق سلطنة عمان ────────────────────────────────────
  REGIONS: [
    'مسقط',
    'ظفار',
    'شمال الباطنة',
    'جنوب الباطنة',
    'شمال الشرقية',
    'جنوب الشرقية',
    'الداخلية',
    'الظاهرة',
    'البريمي',
    'مسندم',
    'الوسطى',
    'خارج سلطنة عمان',
  ],

  // ── فئات التخصص الرئيسية ────────────────────────────────
  SPECIALTY_CATEGORIES: [
    'مقاولات إنشائية',
    'مقاولات كهربائية',
    'مقاولات ميكانيكية',
    'مقاولات صحية',
    'مقاولات طرق وبنية تحتية',
    'خدمات هندسية واستشارية',
    'توريد مواد بناء',
    'توريد معدات وآليات',
    'تقنية المعلومات والاتصالات',
    'خدمات عامة وإدارية',
    'سلامة وحماية',
    'تصميم داخلي وديكور',
    'خدمات بيئية',
    'أخرى',
  ],

  // ── أنواع التخصص مرتبطة بالفئات ────────────────────────
  SPECIALTY_TYPES: {
    'مقاولات إنشائية': [
      'أعمال الخرسانة والهياكل',
      'أعمال البنية التحتية',
      'أعمال الحفر والتسوية',
      'أعمال البناء والتشييد',
      'أعمال الترميم والصيانة',
      'أعمال السقالات',
    ],
    'مقاولات كهربائية': [
      'تمديدات كهربائية داخلية',
      'محطات توليد وتوزيع',
      'أنظمة إنارة',
      'أنظمة طاقة شمسية',
      'أنظمة UPS وبطاريات',
      'لوحات كهربائية',
    ],
    'مقاولات ميكانيكية': [
      'أنظمة تكييف وتهوية (HVAC)',
      'أنظمة رفع (مصاعد وسلالم كهربائية)',
      'أنظمة إطفاء حريق',
      'أعمال التبريد الصناعي',
      'توريد وتركيب معدات ميكانيكية',
    ],
    'مقاولات صحية': [
      'تمديدات صرف صحي',
      'تمديدات مياه',
      'خزانات مياه ومضخات',
      'أعمال مياه الأمطار',
      'معالجة مياه الصرف',
    ],
    'مقاولات طرق وبنية تحتية': [
      'إنشاء الطرق والأرصفة',
      'الجسور والأنفاق',
      'أعمال الصرف الصحي الخارجي',
      'تنسيق المواقع والحدائق',
      'أعمال الإضاءة الخارجية',
    ],
    'خدمات هندسية واستشارية': [
      'استشارات هندسية',
      'إدارة مشاريع',
      'إشراف على التنفيذ',
      'دراسات جدوى',
      'تصميم معماري',
    ],
    'توريد مواد بناء': [
      'توريد حديد ومعادن',
      'توريد أسمنت ومواد بناء',
      'توريد خشب وألواح',
      'توريد دهانات وعوازل',
      'توريد بلاط وسيراميك',
      'توريد زجاج وألمنيوم',
    ],
    'توريد معدات وآليات': [
      'آليات ثقيلة (حفارات، رافعات)',
      'معدات إنشاء',
      'معدات تشطيب',
      'مولدات كهرباء',
      'سيارات ومركبات',
    ],
    'تقنية المعلومات والاتصالات': [
      'أجهزة حاسوب وشبكات',
      'أنظمة مراقبة وكاميرات',
      'أنظمة أمن وتحكم بالدخول',
      'خدمات برمجية وتطوير',
      'اتصالات وهواتف',
    ],
    'خدمات عامة وإدارية': [
      'نظافة وتعقيم',
      'حراسة وأمن',
      'خدمات بريد ولوجستيات',
      'تجهيز مكاتب وأثاث',
      'خدمات طباعة وتصميم',
      'مطبخ وتموين',
    ],
    'سلامة وحماية': [
      'معدات السلامة الشخصية (PPE)',
      'لافتات وإشارات سلامة',
      'تدريب على السلامة',
      'فحص وصيانة معدات إطفاء',
    ],
    'تصميم داخلي وديكور': [
      'تصميم داخلي',
      'أعمال جبس وديكور',
      'أعمال نجارة وأثاث',
      'ستائر وفرش',
    ],
    'خدمات بيئية': [
      'إدارة النفايات',
      'دراسات بيئية',
      'معالجة تلوث',
    ],
    'أخرى': ['أخرى'],
  },

  // ── إعدادات الجدول وعدد السجلات في الصفحة ───────────────
  PAGINATION: {
    DEFAULT_PAGE_SIZE: 20,
    PAGE_SIZE_OPTIONS: [10, 20, 50, 100],
  },

  // ── رأس أعمدة الجدول الرئيسي (بنفس ترتيب COLUMNS) ──────
  SHEET_HEADERS: [
    'رقم المورد',
    'المسلسل',
    'اسم المورد',
    'رقم السجل التجاري',
    'تاريخ انتهاء السجل التجاري',
    'رقم البطاقة الضريبية',
    'تاريخ انتهاء البطاقة الضريبية',
    'مسجل ضريبة قيمة مضافة',
    'رقم الحساب البنكي',
    'رقم IBAN',
    'فئة التخصص',
    'نوع التخصص',
    'رقم الهاتف',
    'المنطقة',
    'العنوان',
    'ملاحظات',
    'تاريخ الإضافة',
    'أضيف بواسطة',
    'آخر تعديل',
    'الحالة',
    'اسم البنك',
  ],

  // ── رأس أعمدة سجل التدقيق ──────────────────────────────
  AUDIT_HEADERS: [
    'التوقيت',
    'نوع العملية',
    'رقم المورد',
    'الوصف',
    'البريد الإلكتروني',
    'اسم المستخدم',
  ],

  // ── أنواع عمليات سجل التدقيق ────────────────────────────
  AUDIT_ACTIONS: {
    ADD_SUPPLIER:    'إضافة مورد',
    UPDATE_SUPPLIER: 'تعديل مورد',
    DELETE_SUPPLIER: 'حذف مورد',
    UPDATE_STATUS:   'تغيير الحالة',
    RENEW_DOCUMENT:  'تجديد وثيقة',
    UPDATE_SETTINGS: 'تعديل الإعدادات',
  },

};

// ============================================================
// كائن إدارة الإعدادات (Config Object)
// يتعامل مع إعدادات النظام المحفوظة في ScriptProperties
// ============================================================

const Config = {

  /**
   * الحصول على جميع إعدادات النظام
   * يدمج الإعدادات المحفوظة مع الإعدادات الافتراضية
   * @returns {Object} - كائن الإعدادات الكاملة
   */
  getSettings() {
    try {
      const props = PropertiesService.getScriptProperties();
      const saved = props.getProperty('SYSTEM_SETTINGS');
      const savedSettings = saved ? JSON.parse(saved) : {};

      // دمج الإعدادات المحفوظة مع الافتراضية
      return {
        success: true,
        settings: {
          companyName:        savedSettings.companyName        || CONFIG.APP.DEFAULT_COMPANY,
          companyLogo:        savedSettings.companyLogo        || '',
          primaryColor:       savedSettings.primaryColor       || CONFIG.APP.PRIMARY_COLOR,
          accentColor:        savedSettings.accentColor        || CONFIG.APP.ACCENT_COLOR,
          alertDays7:         savedSettings.alertDays7         !== undefined ? savedSettings.alertDays7  : CONFIG.ALERT_THRESHOLDS.CRITICAL,
          alertDays15:        savedSettings.alertDays15        !== undefined ? savedSettings.alertDays15 : CONFIG.ALERT_THRESHOLDS.HIGH,
          alertDays30:        savedSettings.alertDays30        !== undefined ? savedSettings.alertDays30 : CONFIG.ALERT_THRESHOLDS.MEDIUM,
          defaultPageSize:    savedSettings.defaultPageSize    || CONFIG.PAGINATION.DEFAULT_PAGE_SIZE,
          autoRefreshAlerts:  savedSettings.autoRefreshAlerts  !== undefined ? savedSettings.autoRefreshAlerts : true,
          showWelcomeMessage: savedSettings.showWelcomeMessage !== undefined ? savedSettings.showWelcomeMessage : true,
          dateFormat:         savedSettings.dateFormat         || 'DD/MM/YYYY',
          timezone:           savedSettings.timezone           || 'Asia/Muscat',
        }
      };
    } catch (error) {
      Logger.log('❌ Config.getSettings: ' + error.message);
      return {
        success: false,
        message: 'فشل تحميل الإعدادات: ' + error.message
      };
    }
  },

  /**
   * حفظ إعدادات النظام في ScriptProperties
   * @param {Object} newSettings - الإعدادات الجديدة
   * @returns {Object} - نتيجة العملية
   */
  saveSettings(newSettings) {
    try {
      // التحقق من صحة القيم
      if (newSettings.alertDays7 && newSettings.alertDays7 < 1) {
        return { success: false, message: 'عدد أيام التنبيه يجب أن يكون أكبر من صفر' };
      }

      const props = PropertiesService.getScriptProperties();
      props.setProperty('SYSTEM_SETTINGS', JSON.stringify(newSettings));

      // تحديث اسم الشركة بشكل مستقل لاستخدامه في doGet
      if (newSettings.companyName) {
        props.setProperty('COMPANY_NAME', newSettings.companyName);
      }

      Logger.log('✅ تم حفظ إعدادات النظام بنجاح');
      return {
        success: true,
        message: 'تم حفظ الإعدادات بنجاح'
      };
    } catch (error) {
      Logger.log('❌ Config.saveSettings: ' + error.message);
      return {
        success: false,
        message: 'فشل حفظ الإعدادات: ' + error.message
      };
    }
  },

  /**
   * تهيئة الإعدادات الافتراضية عند إعداد النظام لأول مرة
   * يُشغَّل من setupSystem() في Code.gs
   */
  initializeDefaultSettings() {
    try {
      const props = PropertiesService.getScriptProperties();

      // لا تُعيَّن إذا كانت موجودة مسبقاً
      if (!props.getProperty('SYSTEM_SETTINGS')) {
        const defaultSettings = {
          companyName:        CONFIG.APP.DEFAULT_COMPANY,
          companyLogo:        '',
          primaryColor:       CONFIG.APP.PRIMARY_COLOR,
          accentColor:        CONFIG.APP.ACCENT_COLOR,
          alertDays7:         CONFIG.ALERT_THRESHOLDS.CRITICAL,
          alertDays15:        CONFIG.ALERT_THRESHOLDS.HIGH,
          alertDays30:        CONFIG.ALERT_THRESHOLDS.MEDIUM,
          defaultPageSize:    CONFIG.PAGINATION.DEFAULT_PAGE_SIZE,
          autoRefreshAlerts:  true,
          showWelcomeMessage: true,
          dateFormat:         'DD/MM/YYYY',
          timezone:           'Asia/Muscat',
        };
        props.setProperty('SYSTEM_SETTINGS', JSON.stringify(defaultSettings));
        props.setProperty('COMPANY_NAME', CONFIG.APP.DEFAULT_COMPANY);
        Logger.log('✅ تم تهيئة الإعدادات الافتراضية');
      } else {
        Logger.log('ℹ️ الإعدادات موجودة مسبقاً — تم تجاوز التهيئة');
      }
    } catch (error) {
      Logger.log('❌ Config.initializeDefaultSettings: ' + error.message);
      throw error;
    }
  },

  _cachedThresholds: null,

  /**
   * الحصول على حدود التنبيه المخصصة من الإعدادات المحفوظة
   * @returns {Object} - حدود التنبيه بالأيام
   */
  getAlertThresholds() {
    if (this._cachedThresholds) {
      return this._cachedThresholds;
    }

    try {
      const result = this.getSettings();
      if (result.success) {
        this._cachedThresholds = {
          critical: result.settings.alertDays7  || CONFIG.ALERT_THRESHOLDS.CRITICAL,
          high:     result.settings.alertDays15 || CONFIG.ALERT_THRESHOLDS.HIGH,
          medium:   result.settings.alertDays30 || CONFIG.ALERT_THRESHOLDS.MEDIUM,
        };
        return this._cachedThresholds;
      }
    } catch (e) {
      Logger.log('⚠️ استخدام الحدود الافتراضية للتنبيهات');
    }
    
    this._cachedThresholds = {
      critical: CONFIG.ALERT_THRESHOLDS.CRITICAL,
      high:     CONFIG.ALERT_THRESHOLDS.HIGH,
      medium:   CONFIG.ALERT_THRESHOLDS.MEDIUM,
    };
    return this._cachedThresholds;
  },

};

// ============================================================
// كائن سجل التدقيق (AuditLog)
// يُسجّل جميع العمليات التي تُجرى على بيانات الموردين
// ============================================================

const AuditLog = {

  /**
   * تسجيل عملية في سجل التدقيق
   * @param {string} action - نوع العملية (من CONFIG.AUDIT_ACTIONS)
   * @param {string} supplierId - رقم المورد المتأثر
   * @param {string} description - وصف تفصيلي للعملية
   */
  log(action, supplierId, description) {
    try {
      const ss    = SpreadsheetApp.getActiveSpreadsheet();
      let sheet   = ss.getSheetByName(CONFIG.SHEETS.AUDIT_LOG);

      // إنشاء ورقة التدقيق تلقائياً إن لم تكن موجودة
      if (!sheet) {
        sheet = ss.insertSheet(CONFIG.SHEETS.AUDIT_LOG);
        this._initAuditSheet(sheet);
      }

      // بيانات المستخدم الحالي
      let userEmail = '';
      let userName  = 'النظام';
      try {
        const user = Session.getActiveUser();
        userEmail  = user.getEmail() || '';
        userName   = userEmail ? userEmail.split('@')[0] : 'النظام';
      } catch (e) { /* صامت */ }

      // إضافة سجل جديد
      sheet.appendRow([
        new Date(),                                           // التوقيت
        CONFIG.AUDIT_ACTIONS[action] || action,              // نوع العملية (مترجم)
        supplierId  || '',                                   // رقم المورد
        description || '',                                   // الوصف
        userEmail,                                           // البريد الإلكتروني
        userName,                                            // اسم المستخدم
      ]);

    } catch (error) {
      // سجل التدقيق لا يجب أن يوقف العملية الأساسية
      Logger.log('⚠️ AuditLog.log فشل: ' + error.message);
    }
  },

  /**
   * الحصول على سجلات التدقيق مع دعم الفلترة
   * @param {Object} options - خيارات الفلترة
   * @param {string} [options.supplierId] - فلترة برقم مورد محدد
   * @param {string} [options.action] - فلترة بنوع العملية
   * @param {number} [options.limit] - الحد الأقصى لعدد السجلات
   * @param {Date}   [options.fromDate] - من تاريخ
   * @param {Date}   [options.toDate] - إلى تاريخ
   * @returns {Object} - سجلات التدقيق
   */
  getLogs(options) {
    try {
      const ss    = SpreadsheetApp.getActiveSpreadsheet();
      const sheet = ss.getSheetByName(CONFIG.SHEETS.AUDIT_LOG);

      if (!sheet || sheet.getLastRow() <= 1) {
        return { success: true, logs: [], total: 0 };
      }

      const lastRow  = sheet.getLastRow();
      const dataRows = lastRow - 1; // استبعاد رأس الجدول
      const data     = sheet.getRange(2, 1, dataRows, 6).getValues();

      let logs = data.map((row, index) => {
        const tsRaw = row[CONFIG.AUDIT_COLUMNS.TIMESTAMP - 1];
        let tsStr = '';
        if (tsRaw instanceof Date) {
          try {
            tsStr = Utilities.formatDate(tsRaw, 'Asia/Muscat', 'yyyy/MM/dd HH:mm:ss');
          } catch(e) {
            tsStr = tsRaw.toLocaleString('ar-OM');
          }
        } else {
          tsStr = String(tsRaw);
        }

        return {
          id:          index + 1,
          timestamp:   tsStr,
          action:      row[CONFIG.AUDIT_COLUMNS.ACTION       - 1],
          supplierId:  row[CONFIG.AUDIT_COLUMNS.SUPPLIER_ID  - 1],
          description: row[CONFIG.AUDIT_COLUMNS.DESCRIPTION  - 1],
          userEmail:   row[CONFIG.AUDIT_COLUMNS.USER_EMAIL   - 1],
          userName:    row[CONFIG.AUDIT_COLUMNS.USER_NAME    - 1],
        };
      })
      // ترتيب تنازلي (الأحدث أولاً)
      .reverse();

      // ── تطبيق الفلاتر ──────────────────────────────────
      if (options.supplierId) {
        logs = logs.filter(l => String(l.supplierId) === String(options.supplierId));
      }
      if (options.action) {
        logs = logs.filter(l => l.action === options.action);
      }
      if (options.fromDate) {
        const from = new Date(options.fromDate);
        logs = logs.filter(l => new Date(l.timestamp) >= from);
      }
      if (options.toDate) {
        const to = new Date(options.toDate);
        logs = logs.filter(l => new Date(l.timestamp) <= to);
      }

      const total  = logs.length;
      const limit  = options.limit || 100;
      logs         = logs.slice(0, limit);

      // تنسيق التواريخ للعرض
      logs = logs.map(log => ({
        ...log,
        timestampFormatted: log.timestamp instanceof Date
          ? Utilities.formatDate(log.timestamp, 'Asia/Muscat', 'dd/MM/yyyy HH:mm:ss')
          : String(log.timestamp),
      }));

      return { success: true, logs, total };

    } catch (error) {
      Logger.log('❌ AuditLog.getLogs: ' + error.message);
      return {
        success: false,
        message: 'فشل قراءة سجل التدقيق: ' + error.message,
        logs: [],
        total: 0,
      };
    }
  },

  /**
   * تهيئة ورقة سجل التدقيق بتنسيقات احترافية
   * @param {Sheet} sheet - ورقة Google Sheets
   * @private
   */
  _initAuditSheet(sheet) {
    try {
      // إضافة رأس الجدول
      sheet.appendRow(CONFIG.AUDIT_HEADERS);

      // تنسيق رأس الجدول
      const headerRange = sheet.getRange(1, 1, 1, CONFIG.AUDIT_HEADERS.length);
      headerRange
        .setBackground('#1E3A5F')
        .setFontColor('#FFFFFF')
        .setFontWeight('bold')
        .setFontSize(11)
        .setHorizontalAlignment('center')
        .setVerticalAlignment('middle');

      // تثبيت الصف الأول
      sheet.setFrozenRows(1);

      // ضبط عرض الأعمدة
      sheet.setColumnWidth(1, 160); // التوقيت
      sheet.setColumnWidth(2, 140); // نوع العملية
      sheet.setColumnWidth(3, 120); // رقم المورد
      sheet.setColumnWidth(4, 300); // الوصف
      sheet.setColumnWidth(5, 200); // البريد الإلكتروني
      sheet.setColumnWidth(6, 130); // اسم المستخدم

      // اتجاه RTL
      sheet.setRightToLeft(true);

      Logger.log('✅ تم تهيئة ورقة سجل التدقيق');
    } catch (error) {
      Logger.log('⚠️ _initAuditSheet: ' + error.message);
    }
  },

};
