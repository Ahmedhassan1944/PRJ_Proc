/**
 * ============================================================
 * نظام إدارة الموردين ومتابعة صلاحية الوثائق
 * ============================================================
 * الملف: Database.gs
 * الوصف: طبقة الوصول إلى البيانات (Data Access Layer).
 *         يتعامل مباشرة مع Google Sheets: قراءة، كتابة،
 *         تحديث، حذف، وتهيئة الأوراق بتنسيقات احترافية.
 *         لا يحتوي على منطق أعمال — هذا دور SupplierService.
 * الإصدار: 1.0.0
 * ============================================================
 */

'use strict';

// ============================================================
// كائن قاعدة البيانات الرئيسي
// ============================================================

const Database = {

  // ── مرجع Spreadsheet مُخزَّن مؤقتاً (Lazy Cache) ─────────
  _ss: null,

  // ── مخزن مؤقت للأوراق (تُجلَب مرة واحدة لكل استدعاء) ───
  _sheets: {},

  // ============================================================
  // دوال الوصول للـ Spreadsheet والأوراق
  // ============================================================

  /**
   * الحصول على الـ Spreadsheet الرئيسي
   * يُخزَّن مؤقتاً بعد أول استدعاء لتحسين الأداء
   * @returns {Spreadsheet}
   */
  getSpreadsheet() {
    if (!this._ss) {
      this._ss = SpreadsheetApp.getActiveSpreadsheet();
    }
    return this._ss;
  },

  /**
   * الحصول على ورقة بيانات بالاسم
   * ينشئها تلقائياً إن لم تكن موجودة
   * @param {string} sheetName - اسم الورقة
   * @param {boolean} [createIfMissing=true] - إنشاء إن لم توجد
   * @returns {Sheet|null}
   */
  getSheet(sheetName, createIfMissing) {
    createIfMissing = (createIfMissing !== false); // افتراضي: true

    const ss    = this.getSpreadsheet();
    let   sheet = ss.getSheetByName(sheetName);

    if (!sheet && createIfMissing) {
      Logger.log('📋 إنشاء ورقة جديدة: ' + sheetName);
      sheet = ss.insertSheet(sheetName);
    }

    return sheet || null;
  },

  /**
   * الحصول على ورقة الموردين (الورقة الرئيسية)
   * @returns {Sheet}
   */
  getSuppliersSheet() {
    return this.getSheet(CONFIG.SHEETS.SUPPLIERS);
  },

  // ============================================================
  // تهيئة قاعدة البيانات
  // ============================================================

  /**
   * تهيئة قاعدة البيانات كاملة عند النشر لأول مرة
   * ينشئ جميع الأوراق المطلوبة ويضبط تنسيقاتها
   */
  initializeDatabase() {
    Logger.log('🗄️ بدء تهيئة قاعدة البيانات...');

    // إنشاء وتهيئة ورقة الموردين
    this._initSuppliersSheet();

    // إنشاء وتهيئة ورقة التنبيهات المخفية
    this._initAlertsSheet();

    Logger.log('✅ تمت تهيئة قاعدة البيانات بنجاح');
  },

  /**
   * تهيئة ورقة الموردين الرئيسية بتنسيقات احترافية
   * @private
   */
  _initSuppliersSheet() {
    const sheetName = CONFIG.SHEETS.SUPPLIERS;
    const ss        = this.getSpreadsheet();
    let   sheet     = ss.getSheetByName(sheetName);

    // إنشاء الورقة إن لم تكن موجودة
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      Logger.log('📋 تم إنشاء ورقة الموردين');
    }

    // إضافة رأس الجدول فقط إذا كانت الورقة فارغة
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(CONFIG.SHEET_HEADERS);
      Logger.log('📊 تم إضافة رؤوس الأعمدة');
    }

    // تنسيق رأس الجدول
    const totalCols   = CONFIG.SHEET_HEADERS.length;
    const headerRange = sheet.getRange(1, 1, 1, totalCols);

    headerRange
      .setBackground('#1E3A5F')
      .setFontColor('#FFFFFF')
      .setFontWeight('bold')
      .setFontSize(11)
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle')
      .setWrap(true);

    // ضبط ارتفاع صف الرأس
    sheet.setRowHeight(1, 45);

    // تثبيت الصف الأول والعمود الأول
    sheet.setFrozenRows(1);
    sheet.setFrozenColumns(1);

    // ضبط عرض الأعمدة بدقة
    const colWidths = {
      [CONFIG.COLUMNS.SUPPLIER_ID]:           100,
      [CONFIG.COLUMNS.SERIAL]:                70,
      [CONFIG.COLUMNS.SUPPLIER_NAME]:         220,
      [CONFIG.COLUMNS.COMMERCIAL_REG_NO]:     160,
      [CONFIG.COLUMNS.COMMERCIAL_REG_EXPIRY]: 170,
      [CONFIG.COLUMNS.TAX_CARD_NO]:           160,
      [CONFIG.COLUMNS.TAX_CARD_EXPIRY]:       170,
      [CONFIG.COLUMNS.VAT_REGISTERED]:        150,
      [CONFIG.COLUMNS.BANK_ACCOUNT]:          160,
      [CONFIG.COLUMNS.IBAN]:                  200,
      [CONFIG.COLUMNS.SPECIALTY_CATEGORY]:    170,
      [CONFIG.COLUMNS.SPECIALTY_TYPE]:        170,
      [CONFIG.COLUMNS.PHONE]:                 130,
      [CONFIG.COLUMNS.REGION]:                130,
      [CONFIG.COLUMNS.ADDRESS]:               200,
      [CONFIG.COLUMNS.NOTES]:                 250,
      [CONFIG.COLUMNS.ADDED_DATE]:            140,
      [CONFIG.COLUMNS.ADDED_BY]:              160,
      [CONFIG.COLUMNS.LAST_MODIFIED]:         160,
      [CONFIG.COLUMNS.STATUS]:                130,
    };

    Object.entries(colWidths).forEach(([col, width]) => {
      sheet.setColumnWidth(Number(col), width);
    });

    // اتجاه RTL
    sheet.setRightToLeft(true);

    // حماية رأس الجدول من الحذف العرضي
    try {
      const protection = headerRange.protect().setDescription('رأس جدول الموردين - محمي');
      protection.setWarningOnly(true);
    } catch (e) { /* الحماية اختيارية */ }

    Logger.log('✅ اكتملت تهيئة ورقة الموردين');
  },

  /**
   * تهيئة ورقة التنبيهات المخفية
   * تُخزّن التنبيهات التي قام المستخدم بإخفائها
   * @private
   */
  _initAlertsSheet() {
    const sheetName = CONFIG.SHEETS.ALERTS;
    const ss        = this.getSpreadsheet();
    let   sheet     = ss.getSheetByName(sheetName);

    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      sheet.appendRow(['معرّف التنبيه', 'تاريخ الإخفاء', 'أُخفي بواسطة']);

      const hdr = sheet.getRange(1, 1, 1, 3);
      hdr.setBackground('#374151')
         .setFontColor('#FFFFFF')
         .setFontWeight('bold')
         .setFontSize(10);

      sheet.setFrozenRows(1);
      sheet.setRightToLeft(true);

      // إخفاء الورقة عن المستخدم العادي
      sheet.hideSheet();
      Logger.log('📋 تم إنشاء ورقة التنبيهات المخفية');
    }
  },

  /**
   * حذف جميع بيانات الموردين (تُستخدم للاختبار فقط)
   */
  clearAllData() {
    const sheet = this.getSuppliersSheet();
    if (sheet && sheet.getLastRow() > 1) {
      sheet.deleteRows(2, sheet.getLastRow() - 1);
      Logger.log('🗑️ تم حذف جميع بيانات الموردين');
    }
  },

  // ============================================================
  // عمليات القراءة (Read Operations)
  // ============================================================

  getAllSuppliers() {
    try {
      const cache = CacheService.getScriptCache();
      const cached = cache.get('ALL_SUPPLIERS');
      if (cached) {
        return JSON.parse(cached);
      }

      const sheet   = this.getSuppliersSheet();
      const lastRow = sheet.getLastRow();

      if (lastRow <= 1) return [];

      const dataRows = lastRow - 1;
      const lastCol  = CONFIG.SHEET_HEADERS.length;

      const rawData = sheet.getRange(2, 1, dataRows, lastCol).getValues();

      const result = rawData
        .filter(row => row[CONFIG.COLUMNS.SUPPLIER_ID - 1] !== '')
        .map((row, index) => this.rowToObject(row, index + 2));

      cache.put('ALL_SUPPLIERS', JSON.stringify(result), 900); // 15 mins
      return result;

    } catch (error) {
      Logger.log('❌ Database.getAllSuppliers: ' + error.message);
      throw new Error('فشل قراءة بيانات الموردين: ' + error.message);
    }
  },

  _invalidateCache() {
    try {
      CacheService.getScriptCache().remove('ALL_SUPPLIERS');
    } catch (e) {}
  },

  /**
   * الحصول على مورد واحد بواسطة رقمه الفريد
   * @param {string} supplierId - رقم المورد
   * @returns {Object|null} - كائن المورد أو null
   */
  getSupplierById(supplierId) {
    try {
      const result = this.getSupplierRowById(supplierId);
      if (!result) return null;
      return result.supplier;
    } catch (error) {
      Logger.log('❌ Database.getSupplierById: ' + error.message);
      throw error;
    }
  },

  /**
   * الحصول على مورد ورقم صفه في الشيت معاً
   * يُستخدم داخلياً للتعديل والحذف
   * @param {string} supplierId - رقم المورد
   * @returns {Object|null} - { supplier, rowIndex } أو null
   */
  getSupplierRowById(supplierId) {
    try {
      const sheet   = this.getSuppliersSheet();
      const lastRow = sheet.getLastRow();
      if (lastRow <= 1) return null;

      const dataRows = lastRow - 1;
      const lastCol  = CONFIG.SHEET_HEADERS.length;
      const rawData  = sheet.getRange(2, 1, dataRows, lastCol).getValues();

      for (let i = 0; i < rawData.length; i++) {
        const rowId = String(rawData[i][CONFIG.COLUMNS.SUPPLIER_ID - 1]).trim();
        if (rowId === String(supplierId).trim()) {
          return {
            supplier: this.rowToObject(rawData[i], i + 2),
            rowIndex: i + 2,  // رقم الصف الفعلي في الشيت (يبدأ من 2)
          };
        }
      }

      return null; // لم يُعثر على المورد

    } catch (error) {
      Logger.log('❌ Database.getSupplierRowById: ' + error.message);
      throw error;
    }
  },

  /**
   * البحث عن قيمة فريدة في عمود محدد
   * يُستخدم للتحقق من عدم التكرار
   * @param {number} colIndex - رقم العمود (1-indexed)
   * @param {string} value - القيمة المراد البحث عنها
   * @param {string} [excludeId] - رقم مورد يُستبعد من البحث (للتعديل)
   * @returns {boolean} - true إذا كانت القيمة موجودة مسبقاً
   */
  isDuplicateValue(colIndex, value, excludeId) {
    try {
      if (!value || String(value).trim() === '') return false;

      const allSuppliers = this.getAllSuppliers();
      const normalizedValue = String(value).trim().toLowerCase();
      const C = CONFIG.COLUMNS;

      let fieldName = '';
      if (colIndex === C.SUPPLIER_NAME) fieldName = 'supplierName';
      else if (colIndex === C.COMMERCIAL_REG_NO) fieldName = 'commercialRegNo';
      else if (colIndex === C.TAX_CARD_NO) fieldName = 'taxCardNo';
      else if (colIndex === C.IBAN) fieldName = 'iban';
      else if (colIndex === C.PHONE) fieldName = 'phone';
      else {
        // Fallback
        for (const s of allSuppliers) {
          if (excludeId && String(s.supplierId).trim() === String(excludeId).trim()) continue;
          // In fallback, we don't have the field mapping, so this is risky. 
          // But Validation._validateDuplicates only uses the mapped columns.
        }
        return false;
      }

      for (const s of allSuppliers) {
        if (excludeId && String(s.supplierId).trim() === String(excludeId).trim()) continue;
        if (String(s[fieldName] || '').trim().toLowerCase() === normalizedValue) return true;
      }

      return false;

    } catch (error) {
      Logger.log('⚠️ Database.isDuplicateValue: ' + error.message);
      return false;
    }
  },

  // ============================================================
  // عمليات الكتابة (Write Operations)
  // ============================================================

  /**
   * إدراج مورد جديد في نهاية الجدول
   * @param {Object} supplierObj - كائن بيانات المورد
   * @returns {Object} - { rowIndex, supplierId }
   */
  insertSupplier(supplierObj) {
    const lock = LockService.getScriptLock();
    try {
      lock.waitLock(5000);
      const sheet = this.getSuppliersSheet();

      const supplierId = this.generateSupplierId();
      supplierObj.supplierId = supplierId;

      const lastRow = sheet.getLastRow();
      const serial  = lastRow;
      supplierObj.serial = serial;

      const row      = this.objectToRow(supplierObj);
      const rowIndex = lastRow + 1;

      sheet.appendRow(row);

      SpreadsheetApp.flush();
      this._invalidateCache();

      Logger.log('✅ تم إدراج مورد جديد: ' + supplierId + ' في الصف ' + rowIndex);
      return { rowIndex, supplierId, serial };

    } catch (error) {
      Logger.log('❌ Database.insertSupplier: ' + error.message);
      throw new Error('فشل إدراج المورد في قاعدة البيانات: ' + error.message);
    } finally {
      lock.releaseLock();
    }
  },

  /**
   * تحديث بيانات مورد موجود في صف محدد
   * @param {number} rowIndex - رقم الصف في الشيت
   * @param {Object} supplierObj - الكائن المحدّث
   */
  updateSupplierRow(rowIndex, supplierObj) {
    const lock = LockService.getScriptLock();
    try {
      lock.waitLock(5000);
      const sheet  = this.getSuppliersSheet();
      const row    = this.objectToRow(supplierObj);
      const lastCol = row.length;

      sheet.getRange(rowIndex, 1, 1, lastCol).setValues([row]);
      SpreadsheetApp.flush();
      this._invalidateCache();

      Logger.log('✅ تم تحديث الصف ' + rowIndex + ' للمورد: ' + supplierObj.supplierId);

    } catch (error) {
      Logger.log('❌ Database.updateSupplierRow: ' + error.message);
      throw new Error('فشل تحديث بيانات المورد: ' + error.message);
    } finally {
      lock.releaseLock();
    }
  },

  /**
   * تحديث قيمة عمود واحد فقط في صف محدد
   * يُستخدم لتجديد الوثيقة وتغيير الحالة بكفاءة
   * @param {number} rowIndex - رقم الصف
   * @param {number} colIndex - رقم العمود
   * @param {*} value - القيمة الجديدة
   */
  updateCell(rowIndex, colIndex, value) {
    const lock = LockService.getScriptLock();
    try {
      lock.waitLock(5000);
      const sheet = this.getSuppliersSheet();
      sheet.getRange(rowIndex, colIndex).setValue(value);
      sheet.getRange(rowIndex, CONFIG.COLUMNS.LAST_MODIFIED).setValue(Utilities.formatDate(new Date(), 'Asia/Muscat', 'dd/MM/yyyy'));
      
      SpreadsheetApp.flush();
      this._invalidateCache();

      Logger.log('✅ تم تحديث الخلية [' + rowIndex + ',' + colIndex + ']');

    } catch (error) {
      Logger.log('❌ Database.updateCell: ' + error.message);
      throw new Error('فشل تحديث الخلية: ' + error.message);
    } finally {
      lock.releaseLock();
    }
  },

  /**
   * تحديث عدة خلايا في صف واحد بكفاءة
   * @param {number} rowIndex - رقم الصف
   * @param {Object} updates - { colIndex: value, ... }
   */
  updateCells(rowIndex, updates) {
    const lock = LockService.getScriptLock();
    try {
      lock.waitLock(5000);
      const sheet = this.getSuppliersSheet();
      Object.entries(updates).forEach(([col, val]) => {
        sheet.getRange(rowIndex, Number(col)).setValue(val);
      });
      sheet.getRange(rowIndex, CONFIG.COLUMNS.LAST_MODIFIED).setValue(Utilities.formatDate(new Date(), 'Asia/Muscat', 'dd/MM/yyyy'));
      
      SpreadsheetApp.flush();
      this._invalidateCache();
    } catch (error) {
      Logger.log('❌ Database.updateCells: ' + error.message);
      throw new Error('فشل تحديث الخلايا: ' + error.message);
    } finally {
      lock.releaseLock();
    }
  },

  /**
   * حذف صف مورد من الشيت
   * @param {number} rowIndex - رقم الصف المراد حذفه
   */
  deleteSupplierRow(rowIndex) {
    const lock = LockService.getScriptLock();
    try {
      lock.waitLock(5000);
      const sheet = this.getSuppliersSheet();
      sheet.deleteRow(rowIndex);

      this._reSequenceSerials(sheet, rowIndex - 1);
      
      SpreadsheetApp.flush();
      this._invalidateCache();

      Logger.log('✅ تم حذف الصف ' + rowIndex);

    } catch (error) {
      Logger.log('❌ Database.deleteSupplierRow: ' + error.message);
      throw new Error('فشل حذف المورد من قاعدة البيانات: ' + error.message);
    } finally {
      lock.releaseLock();
    }
  },

  // ============================================================
  // عمليات التنبيهات المخفية
  // ============================================================

  /**
   * إضافة تنبيه إلى قائمة التنبيهات المخفية
   * @param {string} alertId - معرّف التنبيه
   */
  dismissAlert(alertId) {
    try {
      const sheet = this.getSheet(CONFIG.SHEETS.ALERTS);
      let   email = '';
      try { email = Session.getActiveUser().getEmail(); } catch (e) { /* صامت */ }

      sheet.appendRow([alertId, new Date(), email]);

    } catch (error) {
      Logger.log('⚠️ Database.dismissAlert: ' + error.message);
    }
  },

  /**
   * الحصول على قائمة معرّفات التنبيهات المخفية
   * @returns {Set<string>} - مجموعة المعرّفات المخفية
   */
  getDismissedAlertIds() {
    try {
      const sheet   = this.getSheet(CONFIG.SHEETS.ALERTS, false);
      if (!sheet || sheet.getLastRow() <= 1) return new Set();

      const dataRows = sheet.getLastRow() - 1;
      const ids      = sheet.getRange(2, 1, dataRows, 1).getValues();

      return new Set(ids.map(row => String(row[0]).trim()).filter(id => id !== ''));

    } catch (error) {
      Logger.log('⚠️ Database.getDismissedAlertIds: ' + error.message);
      return new Set();
    }
  },

  // ============================================================
  // دوال التحويل بين الصفوف والكائنات
  // ============================================================

  /**
   * تحويل صف بيانات خام من الشيت إلى كائن JavaScript منظّم
   * @param {Array} row - صف البيانات الخام
   * @param {number} rowIndex - رقم الصف في الشيت (للمرجع)
   * @returns {Object} - كائن المورد المنظّم
   */
  rowToObject(row, rowIndex) {
    const C = CONFIG.COLUMNS;

    // دالة مساعدة لتحويل التاريخ
    const parseDate = (val) => {
      if (!val || val === '') return null;
      if (val instanceof Date) return val;
      const d = new Date(val);
      return isNaN(d.getTime()) ? null : d;
    };

    // دالة مساعدة لتنسيق التاريخ للعرض
    const formatDate = (val) => {
      const d = parseDate(val);
      if (!d) return '';
      try {
        return Utilities.formatDate(d, 'Asia/Muscat', 'dd/MM/yyyy');
      } catch (e) {
        return d.toLocaleDateString('ar-OM');
      }
    };

    return {
      _rowIndex:             rowIndex || null,
      supplierId:            String(row[C.SUPPLIER_ID - 1] || '').trim(),
      serial:                row[C.SERIAL - 1] || '',
      supplierName:          String(row[C.SUPPLIER_NAME - 1] || '').trim(),
      commercialRegNo:       String(row[C.COMMERCIAL_REG_NO - 1] || '').trim(),
      commercialRegExpiry:   formatDate(row[C.COMMERCIAL_REG_EXPIRY - 1]),
      commercialRegExpiryFmt:formatDate(row[C.COMMERCIAL_REG_EXPIRY - 1]),
      taxCardNo:             String(row[C.TAX_CARD_NO - 1] || '').trim(),
      taxCardExpiry:         formatDate(row[C.TAX_CARD_EXPIRY - 1]),
      taxCardExpiryFmt:      formatDate(row[C.TAX_CARD_EXPIRY - 1]),
      vatRegistered:         String(row[C.VAT_REGISTERED - 1] || 'لا').trim(),
      bankAccount:           String(row[C.BANK_ACCOUNT - 1] || '').trim(),
      iban:                  String(row[C.IBAN - 1] || '').trim(),
      specialtyCategory:     String(row[C.SPECIALTY_CATEGORY - 1] || '').trim(),
      specialtyType:         String(row[C.SPECIALTY_TYPE - 1] || '').trim(),
      phone:                 String(row[C.PHONE - 1] || '').trim(),
      region:                String(row[C.REGION - 1] || '').trim(),
      address:               String(row[C.ADDRESS - 1] || '').trim(),
      notes:                 String(row[C.NOTES - 1] || '').trim(),
      addedDate:             formatDate(row[C.ADDED_DATE - 1]),
      addedDateFmt:          formatDate(row[C.ADDED_DATE - 1]),
      addedBy:               String(row[C.ADDED_BY - 1] || '').trim(),
      lastModified:          formatDate(row[C.LAST_MODIFIED - 1]),
      lastModifiedFmt:       formatDate(row[C.LAST_MODIFIED - 1]),
      status:                String(row[C.STATUS - 1] || 'نشط').trim(),
      bankName:              String(row[C.BANK_NAME - 1] || '').trim(),
    };
  },

  /**
   * تحويل كائن المورد إلى صف خام جاهز للحفظ في الشيت
   * يجب أن يتطابق ترتيب القيم مع CONFIG.COLUMNS
   * @param {Object} obj - كائن المورد
   * @returns {Array} - صف بيانات خام
   */
  objectToRow(obj) {
    const C = CONFIG.COLUMNS;
    const row = new Array(C.STATUS); // مصفوفة بطول عدد الأعمدة

    row[C.SUPPLIER_ID - 1]            = obj.supplierId            || '';
    row[C.SERIAL - 1]                 = obj.serial                || '';
    row[C.SUPPLIER_NAME - 1]          = obj.supplierName          || '';
    row[C.COMMERCIAL_REG_NO - 1]      = obj.commercialRegNo       || '';
    row[C.COMMERCIAL_REG_EXPIRY - 1]  = obj.commercialRegExpiry   || '';
    row[C.TAX_CARD_NO - 1]            = obj.taxCardNo             || '';
    row[C.TAX_CARD_EXPIRY - 1]        = obj.taxCardExpiry         || '';
    row[C.VAT_REGISTERED - 1]         = obj.vatRegistered         || 'لا';
    row[C.BANK_ACCOUNT - 1]           = obj.bankAccount           || '';
    row[C.IBAN - 1]                   = obj.iban                  || '';
    row[C.SPECIALTY_CATEGORY - 1]     = obj.specialtyCategory     || '';
    row[C.SPECIALTY_TYPE - 1]         = obj.specialtyType         || '';
    row[C.PHONE - 1]                  = obj.phone                 || '';
    row[C.REGION - 1]                 = obj.region                || '';
    row[C.ADDRESS - 1]                = obj.address               || '';
    row[C.NOTES - 1]                  = obj.notes                 || '';
    row[C.ADDED_DATE - 1]             = obj.addedDate             || Utilities.formatDate(new Date(), 'Asia/Muscat', 'dd/MM/yyyy');
    row[C.ADDED_BY - 1]               = obj.addedBy               || '';
    row[C.LAST_MODIFIED - 1]          = obj.lastModified          || Utilities.formatDate(new Date(), 'Asia/Muscat', 'dd/MM/yyyy');
    row[C.STATUS - 1]                 = obj.status                || 'نشط';
    row[C.BANK_NAME - 1]              = obj.bankName              || '';

    return row;
  },

  // ============================================================
  // دوال مساعدة داخلية
  // ============================================================

  /**
   * توليد رقم مورد فريد بصيغة: VMS-YYYYMMDD-XXXX
   * مثال: VMS-20260626-0042
   * @returns {string} - رقم المورد الفريد
   */
  generateSupplierId() {
    const now  = new Date();
    const ts   = now.getTime().toString().slice(-6); // last 6 digits of timestamp
    const rnd  = Math.floor(1000 + Math.random() * 9000);
    const yyyy = now.getFullYear();
    const mm   = String(now.getMonth() + 1).padStart(2, '0');
    const dd   = String(now.getDate()).padStart(2, '0');

    return `VMS-${yyyy}${mm}${dd}-${ts}-${rnd}`;
  },

  /**
   * تنسيق صف بيانات في الشيت بعد الإضافة أو التحديث
   * @param {Sheet} sheet - ورقة البيانات
   * @param {number} rowIndex - رقم الصف
   * @param {number} numCols - عدد الأعمدة
   * @private
   */
  _formatDataRow(sheet, rowIndex, numCols) {
    // Disabled individual row formatting to improve performance.
    // Recommended to use column-level formatting in Google Sheets instead.
  },

  /**
   * إعادة ترقيم حقل المسلسل لجميع الصفوف
   * يُستدعى بعد كل حذف للحفاظ على تسلسل صحيح
   * @param {Sheet} sheet - ورقة الموردين
   * @private
   */
  _reSequenceSerials(sheet, startIndex) {
    try {
      const lastRow = sheet.getLastRow();
      if (lastRow <= 1) return;
      startIndex = Math.max(1, startIndex || 1);
      if (startIndex > lastRow - 1) return;

      const numRowsToUpdate = (lastRow - 1) - startIndex + 1;
      const serials  = [];

      for (let i = startIndex; i <= lastRow - 1; i++) {
        serials.push([i]);
      }

      sheet.getRange(startIndex + 1, CONFIG.COLUMNS.SERIAL, numRowsToUpdate, 1).setValues(serials);

    } catch (error) {
      Logger.log('⚠️ _reSequenceSerials: ' + error.message);
    }
  },

  /**
   * الحصول على إحصائيات سريعة من الشيت بدون قراءة كل البيانات
   * @returns {Object} - { totalRows, lastSupplierId }
   */
  getQuickStats() {
    try {
      const sheet   = this.getSuppliersSheet();
      const lastRow = sheet.getLastRow();

      return {
        totalRows:      Math.max(0, lastRow - 1),
        sheetName:      CONFIG.SHEETS.SUPPLIERS,
        lastRow:        lastRow,
      };
    } catch (error) {
      Logger.log('⚠️ Database.getQuickStats: ' + error.message);
      return { totalRows: 0, sheetName: CONFIG.SHEETS.SUPPLIERS, lastRow: 1 };
    }
  },

};
