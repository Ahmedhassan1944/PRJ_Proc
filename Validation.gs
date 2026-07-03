/**
 * ============================================================
 * نظام إدارة الموردين ومتابعة صلاحية الوثائق
 * ============================================================
 * الملف: Validation.gs
 * الوصف: طبقة التحقق من صحة البيانات قبل حفظها.
 *         يفحص كل حقل بدقة، يمنع التكرار، ويُعيد
 *         رسائل خطأ واضحة باللغة العربية.
 *         لا يتعامل مع قاعدة البيانات مباشرة.
 * الإصدار: 1.0.0
 * ============================================================
 */

'use strict';

// ============================================================
// كائن التحقق من البيانات الرئيسي
// ============================================================

const Validation = {

  // ============================================================
  // الدالة الرئيسية للتحقق الشامل
  // ============================================================

  /**
   * التحقق الشامل من صحة بيانات المورد قبل الحفظ
   * يُشغّل جميع قواعد التحقق ويجمع الأخطاء
   * @param {Object} data - بيانات المورد المُرسَلة من النموذج
   * @param {string} [excludeId] - رقم مورد يُستبعد عند التعديل
   * @returns {Object} { isValid, message, errors[] }
   */
  validateSupplier(data, excludeId) {
    const errors = [];

    // ── 1. تنظيف البيانات أولاً ────────────────────────────
    const cleaned = this.sanitize(data);

    // ── 2. الحقول الإلزامية ─────────────────────────────────
    this._validateRequired(cleaned, errors);

    // ── 3. رقم الهاتف ───────────────────────────────────────
    if (cleaned.phone) {
      this._validatePhone(cleaned.phone, errors);
    }

    // ── 4. رقم IBAN ─────────────────────────────────────────
    if (cleaned.iban) {
      this._validateIBAN(cleaned.iban, errors);
    }

    // ── 5. رقم السجل التجاري ────────────────────────────────
    if (cleaned.commercialRegNo) {
      this._validateCommercialReg(cleaned.commercialRegNo, errors);
    }

    // ── 6. رقم البطاقة الضريبية ─────────────────────────────
    if (cleaned.taxCardNo) {
      this._validateTaxCard(cleaned.taxCardNo, errors);
    }

    // ── 7. التواريخ ──────────────────────────────────────────
    this._validateDates(cleaned, errors);

    // ── 8. منع التكرار (إذا لم يكن هناك أخطاء أساسية) ──────
    if (errors.length === 0) {
      this._validateDuplicates(cleaned, errors, excludeId);
    }

    // ── 9. حالة المورد ──────────────────────────────────────
    if (cleaned.status) {
      this._validateStatus(cleaned.status, errors);
    }

    // ── نتيجة التحقق ────────────────────────────────────────
    const isValid = errors.length === 0;
    return {
      isValid,
      message: isValid
        ? 'البيانات صحيحة'
        : 'يرجى تصحيح الأخطاء التالية: ' + errors.map(e => e.message).join(' | '),
      errors,
      cleanedData: cleaned,
    };
  },

  // ============================================================
  // التحقق من الحقول الإلزامية
  // ============================================================

  /**
   * فحص الحقول الإلزامية وإضافة أخطاء إن كانت فارغة
   * @param {Object} data - البيانات المنظّفة
   * @param {Array} errors - مصفوفة الأخطاء (تُعدَّل مباشرة)
   * @private
   */
  _validateRequired(data, errors) {
    const required = [
      { field: 'supplierName',      label: 'اسم المورد' },
      { field: 'commercialRegNo',   label: 'رقم السجل التجاري' },
      { field: 'commercialRegExpiry', label: 'تاريخ انتهاء السجل التجاري' },
      { field: 'phone',             label: 'رقم الهاتف' },
      { field: 'region',            label: 'المنطقة' },
      { field: 'specialtyCategory', label: 'فئة التخصص' },
      { field: 'status',            label: 'حالة المورد' },
    ];

    required.forEach(({ field, label }) => {
      const value = data[field];
      if (!value || String(value).trim() === '') {
        errors.push({
          field,
          message: `حقل "${label}" إلزامي ولا يمكن تركه فارغاً`,
          type: 'REQUIRED',
        });
      }
    });
  },

  // ============================================================
  // التحقق من رقم الهاتف
  // ============================================================

  /**
   * فحص صحة رقم الهاتف العُماني
   * الصيغ المقبولة:
   *   - 8 أرقام تبدأ بـ 7 أو 9 (محلي): 91234567
   *   - مع مفتاح الدولة: 00968xxxxxxxx أو +968xxxxxxxx
   *   - أرقام دولية أخرى مقبولة (8-15 رقم)
   * @param {string} phone - رقم الهاتف
   * @param {Array} errors - مصفوفة الأخطاء
   * @private
   */
  _validatePhone(phone, errors) {
    // إزالة المسافات والشرطات لتسهيل الفحص
    const cleaned = phone.replace(/[\s\-\(\)]/g, '');

    // رقم عُماني محلي (8 أرقام تبدأ بـ 7 أو 9)
    const omanLocal    = /^[79]\d{7}$/;
    // رقم عُماني مع مفتاح الدولة
    const omanWithCode = /^(?:\+968|00968)[79]\d{7}$/;
    // رقم دولي عام (8-15 رقم) يبدأ اختياريا بـ +
    const international = /^\+?[1-9]\d{7,14}$/;

    if (!omanLocal.test(cleaned) && !omanWithCode.test(cleaned) && !international.test(cleaned)) {
      errors.push({
        field: 'phone',
        message: 'رقم الهاتف غير صحيح. يجب أن يكون 8-15 رقماً ويبدأ بمفتاح الدولة أو 7/9 محلياً',
        type: 'INVALID_FORMAT',
      });
    }
  },

  // ============================================================
  // التحقق من رقم IBAN
  // ============================================================

  /**
   * فحص صحة رقم IBAN العُماني والدولي
   * IBAN العُماني: يبدأ بـ OM متبوعاً بـ 21 حرفاً/رقماً
   * مثال: OM040280000012345678901
   * @param {string} iban - رقم IBAN
   * @param {Array} errors - مصفوفة الأخطاء
   * @private
   */
  _validateIBAN(iban, errors) {
    const cleaned = iban.replace(/\s/g, '').toUpperCase();

    // فحص الصيغة العامة للـ IBAN (2 حرف + 2 رقم + 11-30 حرف/رقم)
    const ibanRegex = /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/;

    if (!ibanRegex.test(cleaned)) {
      errors.push({
        field: 'iban',
        message: 'رقم IBAN غير صحيح. يجب أن يبدأ بكود البلد (مثال: OM04...) ويتكون من 15-34 حرفاً',
        type: 'INVALID_FORMAT',
      });
      return;
    }

    // فحص خوارزمية MOD-97 للتحقق من صحة IBAN
    if (!this._verifyIBANChecksum(cleaned)) {
      errors.push({
        field: 'iban',
        message: 'رقم IBAN غير صالح — يرجى التحقق من الأرقام المُدخلة',
        type: 'INVALID_CHECKSUM',
      });
    }
  },

  /**
   * التحقق من صحة IBAN باستخدام خوارزمية MOD-97
   * @param {string} iban - IBAN منظّف (بدون مسافات، حروف كبيرة)
   * @returns {boolean}
   * @private
   */
  _verifyIBANChecksum(iban) {
    try {
      // نقل الـ 4 أحرف الأولى إلى النهاية
      const rearranged = iban.slice(4) + iban.slice(0, 4);

      // تحويل الأحرف إلى أرقام (A=10, B=11, ...)
      const numeric = rearranged.split('').map(c => {
        const code = c.charCodeAt(0);
        return code >= 65 && code <= 90 ? String(code - 55) : c;
      }).join('');

      // حساب MOD-97 على أجزاء (لتجنب تجاوز حد الأرقام الكبيرة)
      let remainder = 0;
      for (let i = 0; i < numeric.length; i++) {
        remainder = (remainder * 10 + parseInt(numeric[i], 10)) % 97;
      }

      return remainder === 1;
    } catch (e) {
      return true; // في حالة خطأ حسابي نسمح بالمرور
    }
  },

  // ============================================================
  // التحقق من رقم السجل التجاري
  // ============================================================

  /**
   * فحص صحة رقم السجل التجاري العُماني
   * السجل التجاري في عُمان: 7-10 أرقام
   * يمكن أن يحتوي على شرطة (مثال: 1234567 أو 12345678)
   * @param {string} regNo - رقم السجل التجاري
   * @param {Array} errors - مصفوفة الأخطاء
   * @private
   */
  _validateCommercialReg(regNo, errors) {
    const cleaned = String(regNo).replace(/[\s\-]/g, '');

    // رقم السجل التجاري العُماني: 7-10 أرقام
    const regRegex = /^\d{7,10}$/;

    if (!regRegex.test(cleaned)) {
      errors.push({
        field: 'commercialRegNo',
        message: 'رقم السجل التجاري يجب أن يتكون من 7 إلى 10 أرقام',
        type: 'INVALID_FORMAT',
      });
    }
  },

  // ============================================================
  // التحقق من رقم البطاقة الضريبية
  // ============================================================

  /**
   * فحص صحة رقم البطاقة الضريبية
   * رقم التسجيل الضريبي في عُمان (TIN/VAT): 8-15 رقماً أو حرفاً
   * @param {string} taxNo - رقم البطاقة الضريبية
   * @param {Array} errors - مصفوفة الأخطاء
   * @private
   */
  _validateTaxCard(taxNo, errors) {
    const cleaned = String(taxNo).replace(/[\s\-]/g, '');

    // رقم ضريبي عُماني: حروف وأرقام، 6-15 خانة
    const taxRegex = /^[A-Za-z0-9]{6,15}$/;

    if (!taxRegex.test(cleaned)) {
      errors.push({
        field: 'taxCardNo',
        message: 'رقم البطاقة الضريبية يجب أن يتكون من 6 إلى 15 خانة (أرقام وحروف فقط)',
        type: 'INVALID_FORMAT',
      });
    }
  },

  // ============================================================
  // التحقق من التواريخ
  // ============================================================

  /**
   * فحص صحة جميع التواريخ في بيانات المورد
   * @param {Object} data - البيانات المنظّفة
   * @param {Array} errors - مصفوفة الأخطاء
   * @private
   */
  _validateDates(data, errors) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // تاريخ انتهاء السجل التجاري (إلزامي)
    if (data.commercialRegExpiry) {
      const expDate = this._parseDate(data.commercialRegExpiry);
      if (!expDate) {
        errors.push({
          field: 'commercialRegExpiry',
          message: 'تاريخ انتهاء السجل التجاري غير صالح',
          type: 'INVALID_DATE',
        });
      }
      // تحذير إذا كان التاريخ في الماضي (ليس خطأ — قد يكون مقصوداً)
    }

    // تاريخ انتهاء البطاقة الضريبية (اختياري إذا وُجد)
    if (data.taxCardExpiry && String(data.taxCardExpiry).trim() !== '') {
      const expDate = this._parseDate(data.taxCardExpiry);
      if (!expDate) {
        errors.push({
          field: 'taxCardExpiry',
          message: 'تاريخ انتهاء البطاقة الضريبية غير صالح',
          type: 'INVALID_DATE',
        });
      }
    }

    // التحقق من أن تاريخ الانتهاء ليس قبل عام 2000 (منطقياً)
    const yearMin = 2000;
    if (data.commercialRegExpiry) {
      const d = this._parseDate(data.commercialRegExpiry);
      if (d && d.getFullYear() < yearMin) {
        errors.push({
          field: 'commercialRegExpiry',
          message: 'تاريخ انتهاء السجل التجاري يبدو غير منطقي (قبل عام 2000)',
          type: 'INVALID_DATE_RANGE',
        });
      }
    }

    // التحقق من أن التاريخ ليس بعيداً جداً في المستقبل (أكثر من 10 سنوات)
    const maxFuture = new Date(today);
    maxFuture.setFullYear(maxFuture.getFullYear() + 10);

    if (data.commercialRegExpiry) {
      const d = this._parseDate(data.commercialRegExpiry);
      if (d && d > maxFuture) {
        errors.push({
          field: 'commercialRegExpiry',
          message: 'تاريخ انتهاء السجل التجاري يبدو بعيداً جداً في المستقبل',
          type: 'INVALID_DATE_RANGE',
        });
      }
    }
  },

  // ============================================================
  // التحقق من عدم التكرار
  // ============================================================

  /**
   * فحص الحقول الفريدة للتأكد من عدم تكرارها
   * الحقول الفريدة: اسم المورد، السجل التجاري، IBAN، رقم الهاتف
   * @param {Object} data - البيانات المنظّفة
   * @param {Array} errors - مصفوفة الأخطاء
   * @param {string} [excludeId] - رقم مورد يُستبعد (للتعديل)
   * @private
   */
  _validateDuplicates(data, errors, excludeId) {
    const uniqueFields = [
      {
        field:    'supplierName',
        colIndex: CONFIG.COLUMNS.SUPPLIER_NAME,
        label:    'اسم المورد',
      },
      {
        field:    'commercialRegNo',
        colIndex: CONFIG.COLUMNS.COMMERCIAL_REG_NO,
        label:    'رقم السجل التجاري',
      },
      {
        field:    'iban',
        colIndex: CONFIG.COLUMNS.IBAN,
        label:    'رقم IBAN',
      },
      {
        field:    'phone',
        colIndex: CONFIG.COLUMNS.PHONE,
        label:    'رقم الهاتف',
      },
    ];

    uniqueFields.forEach(({ field, colIndex, label }) => {
      if (!data[field] || String(data[field]).trim() === '') return;

      const isDuplicate = Database.isDuplicateValue(colIndex, data[field], excludeId);
      if (isDuplicate) {
        errors.push({
          field,
          message: `"${label}" مكرر — هذه القيمة موجودة مسبقاً لمورد آخر`,
          type: 'DUPLICATE',
        });
      }
    });
  },

  // ============================================================
  // التحقق من حالة المورد
  // ============================================================

  /**
   * فحص صحة قيمة حالة المورد
   * @param {string} status - حالة المورد
   * @param {Array} errors - مصفوفة الأخطاء
   * @private
   */
  _validateStatus(status, errors) {
    const validStatuses = CONFIG.SUPPLIER_STATUS.map(s => s.value);
    if (!validStatuses.includes(status)) {
      errors.push({
        field: 'status',
        message: `حالة المورد "${status}" غير صالحة. الحالات المتاحة: ${validStatuses.join('، ')}`,
        type: 'INVALID_VALUE',
      });
    }
  },

  // ============================================================
  // التحقق من بيانات تجديد الوثيقة
  // ============================================================

  /**
   * التحقق من صحة بيانات تجديد وثيقة (سجل تجاري أو بطاقة ضريبية)
   * @param {string} supplierId - رقم المورد
   * @param {string} documentType - نوع الوثيقة
   * @param {string} newExpiryDate - تاريخ الانتهاء الجديد
   * @returns {Object} { isValid, message, errors[] }
   */
  validateRenewal(supplierId, documentType, newExpiryDate) {
    const errors = [];

    // التحقق من رقم المورد
    if (!supplierId || String(supplierId).trim() === '') {
      errors.push({ field: 'supplierId', message: 'رقم المورد مطلوب', type: 'REQUIRED' });
    }

    // التحقق من نوع الوثيقة
    const validTypes = ['commercialReg', 'taxCard'];
    if (!documentType || !validTypes.includes(documentType)) {
      errors.push({
        field: 'documentType',
        message: 'نوع الوثيقة غير صالح. يجب أن يكون: commercialReg أو taxCard',
        type: 'INVALID_VALUE',
      });
    }

    // التحقق من تاريخ الانتهاء الجديد
    if (!newExpiryDate || String(newExpiryDate).trim() === '') {
      errors.push({ field: 'newExpiryDate', message: 'تاريخ الانتهاء الجديد مطلوب', type: 'REQUIRED' });
    } else {
      const parsed = this._parseDate(newExpiryDate);
      if (!parsed) {
        errors.push({ field: 'newExpiryDate', message: 'تاريخ الانتهاء الجديد غير صالح', type: 'INVALID_DATE' });
      } else {
        // يجب أن يكون في المستقبل
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        if (parsed <= today) {
          errors.push({
            field: 'newExpiryDate',
            message: 'تاريخ الانتهاء الجديد يجب أن يكون في المستقبل',
            type: 'INVALID_DATE_RANGE',
          });
        }
        // يجب ألا يتجاوز 10 سنوات
        const maxFuture = new Date(today);
        maxFuture.setFullYear(maxFuture.getFullYear() + 10);
        if (parsed > maxFuture) {
          errors.push({
            field: 'newExpiryDate',
            message: 'تاريخ الانتهاء الجديد يتجاوز الحد الأقصى المسموح (10 سنوات)',
            type: 'INVALID_DATE_RANGE',
          });
        }
      }
    }

    const isValid = errors.length === 0;
    return {
      isValid,
      message: isValid ? 'البيانات صحيحة' : errors[0].message,
      errors,
    };
  },

  // ============================================================
  // تنظيف وتوحيد البيانات قبل الحفظ
  // ============================================================

  /**
   * تنظيف وتوحيد بيانات المورد قبل أي فحص أو حفظ
   * يُزيل المسافات الزائدة ويوحّد الصيغ
   * @param {Object} data - البيانات الخام من النموذج
   * @returns {Object} - البيانات المنظّفة
   */
  sanitize(data) {
    if (!data || typeof data !== 'object') return {};

    return {
      // ── حقول نصية: إزالة مسافات الحواف ──────────────────
      supplierName:       this._cleanText(data.supplierName),
      commercialRegNo:    this._cleanText(data.commercialRegNo),
      taxCardNo:          this._cleanText(data.taxCardNo),
      iban:               this._cleanIBAN(data.iban),
      bankAccount:        this._cleanText(data.bankAccount),
      phone:              this._cleanPhone(data.phone),
      region:             this._cleanText(data.region),
      address:            this._cleanText(data.address),
      specialtyCategory:  this._cleanText(data.specialtyCategory),
      specialtyType:      this._cleanText(data.specialtyType),
      notes:              this._cleanText(data.notes).substring(0, 500),
      status:             this._cleanText(data.status) || 'نشط',
      bankName:           this._cleanText(data.bankName),
      vatRegistered:      this._cleanText(data.vatRegistered) || 'لا',
      addedBy:            this._cleanText(data.addedBy),

      // ── حقول التاريخ: تحويل إلى كائن Date ────────────────
      commercialRegExpiry: this._parseDate(data.commercialRegExpiry),
      taxCardExpiry:       this._parseDate(data.taxCardExpiry),
      addedDate:           this._parseDate(data.addedDate) || new Date(),
      lastModified:        new Date(), // دائماً الوقت الحالي
    };
  },

  // ============================================================
  // دوال مساعدة خاصة
  // ============================================================

  /**
   * تنظيف نص عام: إزالة مسافات الحواف وتوحيد المسافات الداخلية
   * @param {*} val - القيمة المُدخلة
   * @returns {string}
   * @private
   */
  _cleanText(val) {
    if (val === null || val === undefined) return '';
    let text = String(val).trim().replace(/\s+/g, ' ');
    // XSS Prevention: إزالة علامات HTML ومعالجات الأحداث
    text = text.replace(/<[^>]*>?/gm, ''); 
    return text;
  },

  /**
   * تنظيف رقم الهاتف: إزالة المسافات والشرطات
   * @param {*} val
   * @returns {string}
   * @private
   */
  _cleanPhone(val) {
    if (!val) return '';
    return String(val).trim().replace(/[\s\-\(\)\.]/g, '');
  },

  /**
   * تنظيف رقم IBAN: إزالة المسافات وتحويل إلى أحرف كبيرة
   * @param {*} val
   * @returns {string}
   * @private
   */
  _cleanIBAN(val) {
    if (!val) return '';
    return String(val).trim().replace(/\s/g, '').toUpperCase();
  },

  /**
   * تحليل التاريخ من أي صيغة مدخلة
   * يدعم: Date object, ISO string, DD/MM/YYYY, YYYY-MM-DD
   * @param {*} val - قيمة التاريخ
   * @returns {Date|null}
   * @private
   */
  _parseDate(val) {
    if (!val) return null;
    if (val instanceof Date) {
      return isNaN(val.getTime()) ? null : val;
    }

    const str = String(val).trim();
    if (str === '') return null;

    // صيغة DD/MM/YYYY
    const ddmmyyyy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
    if (ddmmyyyy.test(str)) {
      const [, dd, mm, yyyy] = str.match(ddmmyyyy);
      const d = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
      return isNaN(d.getTime()) ? null : d;
    }

    // صيغة YYYY-MM-DD (ISO)
    const yyyymmdd = /^(\d{4})-(\d{1,2})-(\d{1,2})/;
    if (yyyymmdd.test(str)) {
      const d = new Date(str);
      return isNaN(d.getTime()) ? null : d;
    }

    // محاولة التحليل العام
    const d = new Date(str);
    return isNaN(d.getTime()) ? null : d;
  },

  // ============================================================
  // التحقق من صحة الإعدادات
  // ============================================================

  /**
   * التحقق من صحة إعدادات النظام قبل حفظها
   * @param {Object} settings - الإعدادات المُرسَلة
   * @returns {Object} { isValid, message, errors[] }
   */
  validateSettings(settings) {
    const errors = [];

    if (!settings || typeof settings !== 'object') {
      return { isValid: false, message: 'بيانات الإعدادات غير صالحة', errors: [{ message: 'بيانات فارغة' }] };
    }

    // اسم الشركة إلزامي
    if (!settings.companyName || String(settings.companyName).trim() === '') {
      errors.push({ field: 'companyName', message: 'اسم الشركة إلزامي', type: 'REQUIRED' });
    }

    // أيام التنبيه يجب أن تكون أرقاماً موجبة
    const alertFields = [
      { field: 'alertDays7',  label: 'أيام التنبيه الحرج' },
      { field: 'alertDays15', label: 'أيام التنبيه العالي' },
      { field: 'alertDays30', label: 'أيام التنبيه المتوسط' },
    ];

    alertFields.forEach(({ field, label }) => {
      if (settings[field] !== undefined) {
        const val = Number(settings[field]);
        if (isNaN(val) || val < 1 || val > 365) {
          errors.push({
            field,
            message: `${label} يجب أن يكون رقماً بين 1 و365`,
            type: 'INVALID_RANGE',
          });
        }
      }
    });

    // التحقق من تسلسل أيام التنبيه
    if (settings.alertDays7 && settings.alertDays15 && settings.alertDays30) {
      if (Number(settings.alertDays7) >= Number(settings.alertDays15)) {
        errors.push({
          field: 'alertDays7',
          message: 'أيام التنبيه الحرج يجب أن تكون أقل من أيام التنبيه العالي',
          type: 'INVALID_RANGE',
        });
      }
      if (Number(settings.alertDays15) >= Number(settings.alertDays30)) {
        errors.push({
          field: 'alertDays15',
          message: 'أيام التنبيه العالي يجب أن تكون أقل من أيام التنبيه المتوسط',
          type: 'INVALID_RANGE',
        });
      }
    }

    const isValid = errors.length === 0;
    return {
      isValid,
      message: isValid ? 'الإعدادات صحيحة' : errors[0].message,
      errors,
    };
  },

  // ============================================================
  // دوال مساعدة عامة (يمكن استخدامها من أي مكان)
  // ============================================================

  /**
   * حساب عدد الأيام المتبقية حتى تاريخ انتهاء معين
   * @param {Date|string} expiryDate - تاريخ الانتهاء
   * @returns {number} - عدد الأيام (سالب إذا انتهت الصلاحية)
   */
  getDaysUntilExpiry(expiryDate) {
    const expiry = this._parseDate(expiryDate);
    if (!expiry) return null;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    expiry.setHours(0, 0, 0, 0);

    const diffMs   = expiry.getTime() - today.getTime();
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

    return diffDays;
  },

  /**
   * تحديد حالة وثيقة بناءً على عدد الأيام المتبقية
   * @param {number} daysLeft - عدد الأيام المتبقية
   * @returns {Object} { status, color, label }
   */
  getDocumentStatus(daysLeft) {
    const thresholds = Config.getAlertThresholds();

    if (daysLeft === null) {
      return { status: 'UNKNOWN', ...CONFIG.DOCUMENT_STATUS_COLORS.SAFE, daysLeft: null };
    }
    if (daysLeft < 0) {
      return { status: 'EXPIRED', ...CONFIG.DOCUMENT_STATUS_COLORS.EXPIRED, daysLeft };
    }
    if (daysLeft <= thresholds.critical) {
      return { status: 'CRITICAL', ...CONFIG.DOCUMENT_STATUS_COLORS.CRITICAL, daysLeft };
    }
    if (daysLeft <= thresholds.high) {
      return { status: 'WARNING', ...CONFIG.DOCUMENT_STATUS_COLORS.WARNING, daysLeft };
    }
    if (daysLeft <= thresholds.medium) {
      return { status: 'WARNING', ...CONFIG.DOCUMENT_STATUS_COLORS.WARNING, daysLeft };
    }
    return { status: 'SAFE', ...CONFIG.DOCUMENT_STATUS_COLORS.SAFE, daysLeft };
  },

};
