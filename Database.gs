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

  /**
   * قراءة جميع بيانات الموردين دفعة واحدة
   * أسرع بكثير من القراءة سطراً سطراً
   * @returns {Array<Object>} - مصفوفة كائنات الموردين
   */
  getAllSuppliers() {
    try {
      const sheet   = this.getSuppliersSheet();
      const lastRow = sheet.getLastRow();

      // لا توجد بيانات
      if (lastRow <= 1) return [];

      const dataRows = lastRow - 1;
      const lastCol  = CONFIG.SHEET_HEADERS.length;

      // قراءة جميع البيانات دفعة واحدة (batch read)
      const rawData = sheet.getRange(2, 1, dataRows, lastCol).getValues();

      // تحويل كل صف إلى كائن مورد
      return rawData
        .filter(row => row[CONFIG.COLUMNS.SUPPLIER_ID - 1] !== '') // تجاهل الصفوف الفارغة
        .map((row, index) => this.rowToObject(row, index + 2));     // index+2 لأن الصف 1 رأس

    } catch (error) {
      Logger.log('❌ Database.getAllSuppliers: ' + error.message);
      throw new Error('فشل قراءة بيانات الموردين: ' + error.message);
    }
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

      const sheet   = this.getSuppliersSheet();
      const lastRow = sheet.getLastRow();
      if (lastRow <= 1) return false;

      const dataRows = lastRow - 1;
      // قراءة عمودين فقط: رقم المورد + العمود المراد فحصه
      const idCol   = sheet.getRange(2, CONFIG.COLUMNS.SUPPLIER_ID, dataRows, 1).getValues();
      const valCol  = sheet.getRange(2, colIndex, dataRows, 1).getValues();

      const normalizedValue = String(value).trim().toLowerCase();

      for (let i = 0; i < valCol.length; i++) {
        const existingVal = String(valCol[i][0]).trim().toLowerCase();
        const existingId  = String(idCol[i][0]).trim();

        // تجاهل المورد الحالي عند التعديل
        if (excludeId && existingId === String(excludeId).trim()) continue;

        if (existingVal === normalizedValue && existingVal !== '') {
          return true; // تكرار موجود
        }
      }

      return false;

    } catch (error) {
      Logger.log('⚠️ Database.isDuplicateValue: ' + error.message);
      return false; // في حالة الخطأ نسمح بالإضافة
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
    try {
      const sheet = this.getSuppliersSheet();

      // توليد رقم مورد فريد
      const supplierId = this.generateSupplierId();
      supplierObj.supplierId = supplierId;

      // حساب المسلسل
      const lastRow = sheet.getLastRow();
      const serial  = lastRow; // الصف الحالي - 1 (بدون الرأس)
      supplierObj.serial = serial;

      // تحويل الكائن إلى صف
      const row      = this.objectToRow(supplierObj);
      const rowIndex = lastRow + 1;

      // إضافة الصف
      sheet.appendRow(row);

      // تنسيق الصف الجديد
      this._formatDataRow(sheet, rowIndex, row.length);

      Logger.log('✅ تم إدراج مورد جديد: ' + supplierId + ' في الصف ' + rowIndex);

      return { rowIndex, supplierId, serial };

    } catch (error) {
      Logger.log('❌ Database.insertSupplier: ' + error.message);
      throw new Error('فشل إدراج المورد في قاعدة البيانات: ' + error.message);
    }
  },

  /**
   * تحديث بيانات مورد موجود في صف محدد
   * @param {number} rowIndex - رقم الصف في الشيت
   * @param {Object} supplierObj - الكائن المحدّث
   */
  updateSupplierRow(rowIndex, supplierObj) {
    try {
      const sheet  = this.getSuppliersSheet();
      const row    = this.objectToRow(supplierObj);
      const lastCol = row.length;

      // تحديث الصف كله دفعة واحدة (batch write)
      sheet.getRange(rowIndex, 1, 1, lastCol).setValues([row]);

      // إعادة تنسيق الصف بعد التحديث
      this._formatDataRow(sheet, rowIndex, lastCol);

      Logger.log('✅ تم تحديث الصف ' + rowIndex + ' للمورد: ' + supplierObj.supplierId);

    } catch (error) {
      Logger.log('❌ Database.updateSupplierRow: ' + error.message);
      throw new Error('فشل تحديث بيانات المورد: ' + error.message);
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
    try {
      const sheet = this.getSuppliersSheet();
      sheet.getRange(rowIndex, colIndex).setValue(value);

      // تحديث تاريخ آخر تعديل تلقائياً
      sheet.getRange(rowIndex, CONFIG.COLUMNS.LAST_MODIFIED).setValue(new Date());

      Logger.log('✅ تم تحديث الخلية [' + rowIndex + ',' + colIndex + ']');

    } catch (error) {
      Logger.log('❌ Database.updateCell: ' + error.message);
      throw new Error('فشل تحديث الخلية: ' + error.message);
    }
  },

  /**
   * تحديث عدة خلايا في صف واحد بكفاءة
   * @param {number} rowIndex - رقم الصف
   * @param {Object} updates - { colIndex: value, ... }
   */
  updateCells(rowIndex, updates) {
    try {
      const sheet = this.getSuppliersSheet();
      Object.entries(updates).forEach(([col, val]) => {
        sheet.getRange(rowIndex, Number(col)).setValue(val);
      });
      // تحديث آخر تعديل
      sheet.getRange(rowIndex, CONFIG.COLUMNS.LAST_MODIFIED).setValue(new Date());
    } catch (error) {
      Logger.log('❌ Database.updateCells: ' + error.message);
      throw new Error('فشل تحديث الخلايا: ' + error.message);
    }
  },

  /**
   * حذف صف مورد من الشيت
   * @param {number} rowIndex - رقم الصف المراد حذفه
   */
  deleteSupplierRow(rowIndex) {
    try {
      const sheet = this.getSuppliersSheet();
      sheet.deleteRow(rowIndex);

      // إعادة ترقيم المسلسل لجميع الصفوف بعد الحذف
      this._reSequenceSerials(sheet);

      Logger.log('✅ تم حذف الصف ' + rowIndex);

    } catch (error) {
      Logger.log('❌ Database.deleteSupplierRow: ' + error.message);
      throw new Error('فشل حذف المورد من قاعدة البيانات: ' + error.message);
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
      commercialRegExpiry:   parseDate(row[C.COMMERCIAL_REG_EXPIRY - 1]),
      commercialRegExpiryFmt:formatDate(row[C.COMMERCIAL_REG_EXPIRY - 1]),
      taxCardNo:             String(row[C.TAX_CARD_NO - 1] || '').trim(),
      taxCardExpiry:         parseDate(row[C.TAX_CARD_EXPIRY - 1]),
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
      addedDate:             parseDate(row[C.ADDED_DATE - 1]),
      addedDateFmt:          formatDate(row[C.ADDED_DATE - 1]),
      addedBy:               String(row[C.ADDED_BY - 1] || '').trim(),
      lastModified:          parseDate(row[C.LAST_MODIFIED - 1]),
      lastModifiedFmt:       formatDate(row[C.LAST_MODIFIED - 1]),
      status:                String(row[C.STATUS - 1] || 'نشط').trim(),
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
    row[C.ADDED_DATE - 1]             = obj.addedDate             || new Date();
    row[C.ADDED_BY - 1]               = obj.addedBy               || '';
    row[C.LAST_MODIFIED - 1]          = obj.lastModified          || new Date();
    row[C.STATUS - 1]                 = obj.status                || 'نشط';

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
    const sheet    = this.getSuppliersSheet();
    const lastRow  = sheet.getLastRow();
    const sequence = String(lastRow).padStart(4, '0'); // عدد الصفوف = المسلسل

    const now  = new Date();
    const yyyy = now.getFullYear();
    const mm   = String(now.getMonth() + 1).padStart(2, '0');
    const dd   = String(now.getDate()).padStart(2, '0');

    return `VMS-${yyyy}${mm}${dd}-${sequence}`;
  },

  /**
   * تنسيق صف بيانات في الشيت بعد الإضافة أو التحديث
   * @param {Sheet} sheet - ورقة البيانات
   * @param {number} rowIndex - رقم الصف
   * @param {number} numCols - عدد الأعمدة
   * @private
   */
  _formatDataRow(sheet, rowIndex, numCols) {
    try {
      const rowRange = sheet.getRange(rowIndex, 1, 1, numCols);

      // تنسيق عام للصف
      rowRange
        .setFontSize(10)
        .setVerticalAlignment('middle')
        .setWrap(false);

      // تنسيق خلايا التواريخ
      const dateColumns = [
        CONFIG.COLUMNS.COMMERCIAL_REG_EXPIRY,
        CONFIG.COLUMNS.TAX_CARD_EXPIRY,
        CONFIG.COLUMNS.ADDED_DATE,
        CONFIG.COLUMNS.LAST_MODIFIED,
      ];
      dateColumns.forEach(col => {
        sheet.getRange(rowIndex, col)
          .setNumberFormat('dd/mm/yyyy');
      });

      // تنسيق خلية رقم المورد
      sheet.getRange(rowIndex, CONFIG.COLUMNS.SUPPLIER_ID)
        .setFontWeight('bold')
        .setFontColor('#1E40AF');

      // تنسيق بالتناوب (Alternating Rows)
      if (rowIndex % 2 === 0) {
        rowRange.setBackground('#F8FAFC');
      } else {
        rowRange.setBackground('#FFFFFF');
      }

      // محاذاة رقم المورد والمسلسل في المنتصف
      sheet.getRange(rowIndex, CONFIG.COLUMNS.SUPPLIER_ID).setHorizontalAlignment('center');
      sheet.getRange(rowIndex, CONFIG.COLUMNS.SERIAL).setHorizontalAlignment('center');
      sheet.getRange(rowIndex, CONFIG.COLUMNS.STATUS).setHorizontalAlignment('center');

    } catch (error) {
      // عدم تنسيق الصف لا يوقف العملية
      Logger.log('⚠️ _formatDataRow: ' + error.message);
    }
  },

  /**
   * إعادة ترقيم حقل المسلسل لجميع الصفوف
   * يُستدعى بعد كل حذف للحفاظ على تسلسل صحيح
   * @param {Sheet} sheet - ورقة الموردين
   * @private
   */
  _reSequenceSerials(sheet) {
    try {
      const lastRow = sheet.getLastRow();
      if (lastRow <= 1) return;

      const dataRows = lastRow - 1;
      const serials  = [];

      for (let i = 1; i <= dataRows; i++) {
        serials.push([i]);
      }

      sheet.getRange(2, CONFIG.COLUMNS.SERIAL, dataRows, 1).setValues(serials);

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
