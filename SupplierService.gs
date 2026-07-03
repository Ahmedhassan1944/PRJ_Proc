/**
 * ============================================================
 * نظام إدارة الموردين ومتابعة صلاحية الوثائق
 * ============================================================
 * الملف: SupplierService.gs
 * الوصف: طبقة منطق الأعمال (Business Logic Layer) للموردين.
 *         يعمل كوسيط بين واجهة المستخدم (Code.gs)
 *         وقاعدة البيانات (Database.gs).
 *         يُطبّق منطق البحث والتصفية والترتيب والترقيم
 *         ويُثري بيانات الموردين بحالة الوثائق والتنبيهات.
 * الإصدار: 1.0.0
 * ============================================================
 */

'use strict';

// ============================================================
// كائن خدمة الموردين الرئيسي
// ============================================================

const SupplierService = {

  // ============================================================
  // جلب قائمة الموردين (مع بحث + تصفية + ترتيب + ترقيم)
  // ============================================================

  /**
   * جلب قائمة الموردين مع دعم كامل للبحث والتصفية والترتيب والترقيم
   * @param {Object} options - خيارات الجلب
   * @param {string}  [options.search]           - نص البحث
   * @param {string}  [options.region]           - فلتر المنطقة
   * @param {string}  [options.specialtyCategory]- فلتر فئة التخصص
   * @param {string}  [options.specialtyType]    - فلتر نوع التخصص
   * @param {string}  [options.status]           - فلتر الحالة
   * @param {string}  [options.vatRegistered]    - فلتر ضريبة القيمة المضافة
   * @param {string}  [options.docExpiry]        - فلتر حالة الوثائق
   * @param {string}  [options.sortBy]           - حقل الترتيب
   * @param {string}  [options.sortOrder]        - اتجاه الترتيب ('asc'|'desc')
   * @param {number}  [options.page]             - رقم الصفحة (يبدأ من 1)
   * @param {number}  [options.pageSize]         - عدد السجلات في الصفحة
   * @returns {Object} { success, suppliers[], pagination{}, totals{} }
   */
  getSuppliers(options) {
    try {
      // ── 1. قراءة جميع البيانات دفعة واحدة ─────────────────
      let suppliers = Database.getAllSuppliers();

      // ── 2. إثراء البيانات بحالة الوثائق ───────────────────
      suppliers = suppliers.map(s => this._enrichSupplier(s));

      // ── 3. تطبيق البحث النصي ───────────────────────────────
      if (options.search && String(options.search).trim() !== '') {
        suppliers = this._applySearch(suppliers, options.search.trim());
      }

      // ── 4. تطبيق الفلاتر ──────────────────────────────────
      suppliers = this._applyFilters(suppliers, options);

      // ── 5. حساب الإجماليات قبل الترقيم ───────────────────
      const totalCount   = suppliers.length;
      const totals       = this._calculateTotals(suppliers);

      // ── 6. تطبيق الترتيب ──────────────────────────────────
      suppliers = this._applySorting(
        suppliers,
        options.sortBy    || 'serial',
        options.sortOrder || 'asc'
      );

      // ── 7. تطبيق ترقيم الصفحات ────────────────────────────
      const page        = Math.max(1, Number(options.page) || 1);
      const pageSize    = Number(options.pageSize) || CONFIG.PAGINATION.DEFAULT_PAGE_SIZE;
      const paginated   = this._applyPagination(suppliers, page, pageSize);

      return {
        success: true,
        suppliers: paginated.data,
        pagination: {
          currentPage:  page,
          pageSize:     pageSize,
          totalRecords: totalCount,
          totalPages:   paginated.totalPages,
          hasNext:      page < paginated.totalPages,
          hasPrev:      page > 1,
          from:         paginated.from,
          to:           paginated.to,
        },
        totals,
        filters: options,
      };

    } catch (error) {
      Logger.log('❌ SupplierService.getSuppliers: ' + error.message);
      throw error;
    }
  },

  // ============================================================
  // جلب مورد بالتفصيل
  // ============================================================

  /**
   * جلب بيانات مورد واحد بالتفصيل الكامل مع حالة وثائقه
   * @param {string} supplierId - رقم المورد
   * @returns {Object} { success, supplier }
   */
  getSupplierById(supplierId) {
    try {
      if (!supplierId) throw new Error('رقم المورد مطلوب');

      const supplier = Database.getSupplierById(String(supplierId).trim());
      if (!supplier) {
        return { success: false, message: 'المورد غير موجود: ' + supplierId };
      }

      // إثراء البيانات بحالة الوثائق التفصيلية
      const enriched = this._enrichSupplier(supplier);

      // إضافة سجل التدقيق الخاص بهذا المورد (آخر 10 عمليات)
      try {
        const auditResult = AuditLog.getLogs({ supplierId, limit: 10 });
        enriched.auditHistory = auditResult.success ? auditResult.logs : [];
      } catch (e) {
        enriched.auditHistory = [];
      }

      return { success: true, supplier: enriched };

    } catch (error) {
      Logger.log('❌ SupplierService.getSupplierById: ' + error.message);
      throw error;
    }
  },

  // ============================================================
  // إضافة مورد جديد
  // ============================================================

  /**
   * إضافة مورد جديد إلى قاعدة البيانات
   * يُضيف بيانات النظام تلقائياً (المستخدم، التاريخ، الرقم)
   * @param {Object} supplierData - البيانات المنظّفة من Validation.sanitize()
   * @returns {Object} { success, supplierId, message }
   */
  addSupplier(supplierData) {
    try {
      // إضافة بيانات النظام
      let userEmail = '';
      let userName  = 'النظام';
      try {
        const user = Session.getActiveUser();
        userEmail  = user.getEmail() || '';
        userName   = userEmail ? userEmail.split('@')[0] : 'النظام';
      } catch (e) { /* صامت */ }

      const enrichedData = {
        ...Validation.sanitize(supplierData),
        addedDate:    new Date(),
        addedBy:      userEmail || userName,
        lastModified: new Date(),
        status:       supplierData.status || 'نشط',
      };

      // إدراج في قاعدة البيانات
      const result = Database.insertSupplier(enrichedData);

      Logger.log('✅ تم إضافة مورد جديد: ' + result.supplierId);

      return {
        success:    true,
        supplierId: result.supplierId,
        serial:     result.serial,
        message:    `تم إضافة المورد "${enrichedData.supplierName}" بنجاح`,
      };

    } catch (error) {
      Logger.log('❌ SupplierService.addSupplier: ' + error.message);
      throw error;
    }
  },

  // ============================================================
  // تعديل بيانات مورد
  // ============================================================

  /**
   * تعديل بيانات مورد موجود
   * @param {string} supplierId - رقم المورد
   * @param {Object} supplierData - البيانات المعدّلة
   * @returns {Object} { success, message }
   */
  updateSupplier(supplierId, supplierData) {
    try {
      // التحقق من وجود المورد وجلب رقم صفه
      const found = Database.getSupplierRowById(supplierId);
      if (!found) {
        return { success: false, message: 'المورد غير موجود: ' + supplierId };
      }

      // الحفاظ على البيانات الأصلية التي لا يجب تغييرها
      const updatedData = {
        ...Validation.sanitize(supplierData),
        supplierId:   supplierId,
        serial:       found.supplier.serial,       // لا يتغير المسلسل
        addedDate:    found.supplier.addedDate,    // لا يتغير تاريخ الإضافة
        addedBy:      found.supplier.addedBy,      // لا يتغير من أضاف
        lastModified: new Date(),                  // يتحدث دائماً
      };

      // تحديث الصف في قاعدة البيانات
      Database.updateSupplierRow(found.rowIndex, updatedData);

      Logger.log('✅ تم تعديل المورد: ' + supplierId);

      return {
        success: true,
        message: `تم تحديث بيانات المورد "${updatedData.supplierName}" بنجاح`,
      };

    } catch (error) {
      Logger.log('❌ SupplierService.updateSupplier: ' + error.message);
      throw error;
    }
  },

  // ============================================================
  // حذف مورد
  // ============================================================

  /**
   * حذف مورد من قاعدة البيانات
   * @param {string} supplierId - رقم المورد
   * @returns {Object} { success, message }
   */
  deleteSupplier(supplierId) {
    try {
      const found = Database.getSupplierRowById(supplierId);
      if (!found) {
        return { success: false, message: 'المورد غير موجود: ' + supplierId };
      }

      const supplierName = found.supplier.supplierName;

      // حذف الصف من قاعدة البيانات
      Database.deleteSupplierRow(found.rowIndex);

      Logger.log('✅ تم حذف المورد: ' + supplierId + ' (' + supplierName + ')');

      return {
        success: true,
        message: `تم حذف المورد "${supplierName}" بنجاح`,
      };

    } catch (error) {
      Logger.log('❌ SupplierService.deleteSupplier: ' + error.message);
      throw error;
    }
  },

  // ============================================================
  // تحديث حالة المورد
  // ============================================================

  /**
   * تغيير حالة مورد (نشط / موقوف / تحت المراجعة / مستندات منتهية)
   * @param {string} supplierId - رقم المورد
   * @param {string} newStatus - الحالة الجديدة
   * @returns {Object} { success, message }
   */
  updateStatus(supplierId, newStatus) {
    try {
      // التحقق من صحة الحالة
      const validStatuses = CONFIG.SUPPLIER_STATUS.map(s => s.value);
      if (!validStatuses.includes(newStatus)) {
        return {
          success: false,
          message: 'الحالة غير صالحة: ' + newStatus,
        };
      }

      const found = Database.getSupplierRowById(supplierId);
      if (!found) {
        return { success: false, message: 'المورد غير موجود: ' + supplierId };
      }

      // تحديث خلية الحالة فقط (كفاءة عالية)
      Database.updateCells(found.rowIndex, {
        [CONFIG.COLUMNS.STATUS]: newStatus,
      });

      Logger.log('✅ تم تغيير حالة المورد ' + supplierId + ' إلى: ' + newStatus);

      return {
        success: true,
        message: `تم تغيير حالة المورد "${found.supplier.supplierName}" إلى "${newStatus}"`,
        newStatus,
      };

    } catch (error) {
      Logger.log('❌ SupplierService.updateStatus: ' + error.message);
      throw error;
    }
  },

  // ============================================================
  // تجديد وثيقة
  // ============================================================

  /**
   * تجديد وثيقة مورد (السجل التجاري أو البطاقة الضريبية)
   * يحدّث تاريخ الانتهاء فقط دون المساس ببقية البيانات
   * @param {string} supplierId - رقم المورد
   * @param {string} documentType - نوع الوثيقة ('commercialReg' | 'taxCard')
   * @param {string} newExpiryDate - تاريخ الانتهاء الجديد
   * @returns {Object} { success, message }
   */
  renewDocument(supplierId, documentType, newExpiryDate) {
    try {
      // التحقق من بيانات التجديد
      const validation = Validation.validateRenewal(supplierId, documentType, newExpiryDate);
      if (!validation.isValid) {
        return { success: false, message: validation.message };
      }

      const found = Database.getSupplierRowById(supplierId);
      if (!found) {
        return { success: false, message: 'المورد غير موجود: ' + supplierId };
      }

      // تحديد العمود المراد تحديثه
      const colMap = {
        commercialReg: CONFIG.COLUMNS.COMMERCIAL_REG_EXPIRY,
        taxCard:       CONFIG.COLUMNS.TAX_CARD_EXPIRY,
      };
      const targetCol = colMap[documentType];

      // تحليل التاريخ الجديد
      const parsedDate = Validation._parseDate(newExpiryDate);

      // تحديث الخلية فقط (أسرع من تحديث الصف كله)
      Database.updateCells(found.rowIndex, {
        [targetCol]: parsedDate,
      });

      // التحقق من إمكانية تغيير الحالة تلقائياً
      // إذا كانت حالة المورد "مستندات منتهية" وتم التجديد، نعيده إلى "نشط"
      if (found.supplier.status === 'مستندات منتهية') {
        const supplier = Database.getSupplierById(supplierId);
        const enriched = this._enrichSupplier(supplier);

        // التحقق من أن كلا الوثيقتين لم تنتهيا
        if (enriched.commercialRegStatus.status !== 'EXPIRED' &&
            enriched.taxCardStatus.status !== 'EXPIRED') {
          Database.updateCells(found.rowIndex, {
            [CONFIG.COLUMNS.STATUS]: 'نشط',
          });
          AuditLog.log('UPDATE_STATUS', supplierId, 'تغيير تلقائي للحالة إلى "نشط" بعد تجديد الوثيقة');
        }
      }

      const docName = documentType === 'commercialReg' ? 'السجل التجاري' : 'البطاقة الضريبية';
      const dateStr = Utilities.formatDate(parsedDate, 'Asia/Muscat', 'dd/MM/yyyy');

      Logger.log('✅ تم تجديد ' + docName + ' للمورد ' + supplierId + ' حتى ' + dateStr);

      return {
        success: true,
        message: `تم تجديد ${docName} للمورد "${found.supplier.supplierName}" بنجاح حتى ${dateStr}`,
        newExpiryDate: dateStr,
      };

    } catch (error) {
      Logger.log('❌ SupplierService.renewDocument: ' + error.message);
      throw error;
    }
  },

  // ============================================================
  // البحث العام
  // ============================================================

  /**
   * بحث شامل في جميع حقول الموردين
   * @param {string} query - نص البحث
   * @returns {Object} { success, results[], total }
   */
  globalSearch(query) {
    try {
      if (!query || String(query).trim().length < 2) {
        return {
          success: true,
          results: [],
          total:   0,
          message: 'يرجى إدخال حرفين على الأقل للبحث',
        };
      }

      const allSuppliers = Database.getAllSuppliers();
      const enriched     = allSuppliers.map(s => this._enrichSupplier(s));
      const results      = this._applySearch(enriched, query.trim());

      return {
        success: true,
        results: results.slice(0, 50), // الحد الأقصى 50 نتيجة
        total:   results.length,
        query:   query,
      };

    } catch (error) {
      Logger.log('❌ SupplierService.globalSearch: ' + error.message);
      throw error;
    }
  },

  // ============================================================
  // دوال مساعدة داخلية
  // ============================================================

  /**
   * إثراء بيانات المورد بمعلومات إضافية مشتقة:
   * - حالة السجل التجاري (عدد الأيام + اللون)
   * - حالة البطاقة الضريبية
   * - الحالة العامة للوثائق
   * - شارة الحالة الملوّنة
   * @param {Object} supplier - كائن المورد من قاعدة البيانات
   * @returns {Object} - المورد مُثرى بالبيانات المشتقة
   * @private
   */
  _enrichSupplier(supplier) {
    // حساب أيام انتهاء السجل التجاري
    const commercialDaysLeft = Validation.getDaysUntilExpiry(supplier.commercialRegExpiry);
    const commercialStatus   = Validation.getDocumentStatus(commercialDaysLeft);

    // حساب أيام انتهاء البطاقة الضريبية
    const taxCardDaysLeft    = Validation.getDaysUntilExpiry(supplier.taxCardExpiry);
    const taxCardStatus      = Validation.getDocumentStatus(taxCardDaysLeft);

    // تحديد الأسوأ بين الوثيقتين (للعرض العام)
    const worstStatus = this._getWorstDocumentStatus(commercialStatus, taxCardStatus);

    // شارة الحالة (badge) للمورد
    const statusConfig = CONFIG.SUPPLIER_STATUS.find(s => s.value === supplier.status)
      || { color: '#6B7280', bg: '#F3F4F6', icon: '⚪' };

    const enriched = {
      ...supplier,

      // بيانات السجل التجاري المشتقة
      commercialRegDaysLeft:    commercialDaysLeft,
      commercialRegStatus:      commercialStatus,
      commercialRegStatusLabel: this._getDaysLabel(commercialDaysLeft),

      // بيانات البطاقة الضريبية المشتقة
      taxCardDaysLeft:          taxCardDaysLeft,
      taxCardStatus:            taxCardStatus,
      taxCardStatusLabel:       this._getDaysLabel(taxCardDaysLeft),

      // الحالة العامة للوثائق
      worstDocumentStatus:      worstStatus,
      hasExpiredDocs:           worstStatus.status === 'EXPIRED',
      hasCriticalDocs:          worstStatus.status === 'CRITICAL' || worstStatus.status === 'EXPIRED',
      hasWarningDocs:           worstStatus.status === 'WARNING',

      // شارة حالة المورد
      statusColor: statusConfig.color,
      statusBg:    statusConfig.bg,
      statusIcon:  statusConfig.icon,
    };

    // إزالة كائنات Date لمنع فشل التسلسل (Serialization) في google.script.run
    delete enriched.commercialRegExpiry;
    delete enriched.taxCardExpiry;
    delete enriched.addedDate;
    delete enriched.lastModified;

    return enriched;
  },

  /**
   * تطبيق البحث النصي في جميع الحقول
   * @param {Array} suppliers - قائمة الموردين
   * @param {string} query - نص البحث
   * @returns {Array} - النتائج المفلترة
   * @private
   */
  _applySearch(suppliers, query) {
    const normalizedQuery = query.toLowerCase().trim();

    // الحقول القابلة للبحث
    const searchableFields = [
      'supplierId', 'supplierName', 'commercialRegNo', 'taxCardNo',
      'iban', 'bankAccount', 'phone', 'region', 'address',
      'specialtyCategory', 'specialtyType', 'notes', 'status',
      'addedBy', 'vatRegistered',
    ];

    return suppliers.filter(supplier => {
      return searchableFields.some(field => {
        const value = supplier[field];
        if (!value) return false;
        return String(value).toLowerCase().includes(normalizedQuery);
      });
    });
  },

  /**
   * تطبيق الفلاتر المتعددة على قائمة الموردين
   * @param {Array} suppliers - قائمة الموردين
   * @param {Object} options - خيارات الفلترة
   * @returns {Array} - القائمة المفلترة
   * @private
   */
  _applyFilters(suppliers, options) {
    let result = [...suppliers];

    // فلتر المنطقة
    if (options.region && options.region !== 'الكل') {
      result = result.filter(s => s.region === options.region);
    }

    // فلتر فئة التخصص
    if (options.specialtyCategory && options.specialtyCategory !== 'الكل') {
      result = result.filter(s => s.specialtyCategory === options.specialtyCategory);
    }

    // فلتر نوع التخصص
    if (options.specialtyType && options.specialtyType !== 'الكل') {
      result = result.filter(s => s.specialtyType === options.specialtyType);
    }

    // فلتر حالة المورد
    if (options.status && options.status !== 'الكل') {
      result = result.filter(s => s.status === options.status);
    }

    // فلتر ضريبة القيمة المضافة
    if (options.vatRegistered && options.vatRegistered !== 'الكل') {
      result = result.filter(s => s.vatRegistered === options.vatRegistered);
    }

    // فلتر حالة الوثائق
    if (options.docExpiry && options.docExpiry !== 'الكل') {
      result = this._filterByDocumentExpiry(result, options.docExpiry);
    }

    return result;
  },

  /**
   * فلترة الموردين حسب حالة انتهاء وثائقهم
   * @param {Array} suppliers - قائمة الموردين المُثراة
   * @param {string} expiryFilter - نوع الفلتر
   * @returns {Array}
   * @private
   */
  _filterByDocumentExpiry(suppliers, expiryFilter) {
    const thresholds = Config.getAlertThresholds();

    switch (expiryFilter) {
      case 'منتهية':
        return suppliers.filter(s =>
          s.commercialRegDaysLeft < 0 || s.taxCardDaysLeft < 0
        );
      case 'خلال 7 أيام':
        return suppliers.filter(s =>
          (s.commercialRegDaysLeft !== null && s.commercialRegDaysLeft >= 0 && s.commercialRegDaysLeft <= thresholds.critical) ||
          (s.taxCardDaysLeft !== null       && s.taxCardDaysLeft >= 0       && s.taxCardDaysLeft <= thresholds.critical)
        );
      case 'خلال 15 يوم':
        return suppliers.filter(s =>
          (s.commercialRegDaysLeft !== null && s.commercialRegDaysLeft >= 0 && s.commercialRegDaysLeft <= thresholds.high) ||
          (s.taxCardDaysLeft !== null       && s.taxCardDaysLeft >= 0       && s.taxCardDaysLeft <= thresholds.high)
        );
      case 'خلال 30 يوم':
        return suppliers.filter(s =>
          (s.commercialRegDaysLeft !== null && s.commercialRegDaysLeft >= 0 && s.commercialRegDaysLeft <= thresholds.medium) ||
          (s.taxCardDaysLeft !== null       && s.taxCardDaysLeft >= 0       && s.taxCardDaysLeft <= thresholds.medium)
        );
      case 'سارية':
        return suppliers.filter(s =>
          (s.commercialRegDaysLeft === null || s.commercialRegDaysLeft > thresholds.medium) &&
          (s.taxCardDaysLeft === null       || s.taxCardDaysLeft > thresholds.medium)
        );
      default:
        return suppliers;
    }
  },

  /**
   * تطبيق الترتيب على قائمة الموردين
   * @param {Array} suppliers - قائمة الموردين
   * @param {string} sortBy - الحقل المراد الترتيب به
   * @param {string} sortOrder - 'asc' أو 'desc'
   * @returns {Array} - القائمة المرتّبة
   * @private
   */
  _applySorting(suppliers, sortBy, sortOrder) {
    const order = sortOrder === 'desc' ? -1 : 1;

    return [...suppliers].sort((a, b) => {
      let valA = a[sortBy];
      let valB = b[sortBy];

      // معالجة القيم الفارغة (تُوضع في النهاية دائماً)
      if (valA === null || valA === undefined || valA === '') return 1;
      if (valB === null || valB === undefined || valB === '') return -1;

      // مقارنة التواريخ
      if (valA instanceof Date && valB instanceof Date) {
        return order * (valA.getTime() - valB.getTime());
      }

      // مقارنة الأرقام
      if (typeof valA === 'number' && typeof valB === 'number') {
        return order * (valA - valB);
      }

      // مقارنة الأرقام المخزّنة كنص
      if (!isNaN(valA) && !isNaN(valB)) {
        return order * (Number(valA) - Number(valB));
      }

      // مقارنة النصوص (تدعم العربية)
      const strA = String(valA).trim();
      const strB = String(valB).trim();
      return order * strA.localeCompare(strB, 'ar', { sensitivity: 'base' });
    });
  },

  /**
   * تطبيق ترقيم الصفحات
   * @param {Array} suppliers - القائمة الكاملة بعد الفلترة والترتيب
   * @param {number} page - رقم الصفحة الحالية
   * @param {number} pageSize - عدد السجلات في الصفحة
   * @returns {Object} { data[], totalPages, from, to }
   * @private
   */
  _applyPagination(suppliers, page, pageSize) {
    const totalPages = Math.ceil(suppliers.length / pageSize);
    const safeePage  = Math.min(page, Math.max(1, totalPages));
    const from       = (safeePage - 1) * pageSize;
    const to         = Math.min(from + pageSize, suppliers.length);

    return {
      data:       suppliers.slice(from, to),
      totalPages: totalPages || 1,
      from:       from + 1,    // للعرض (يبدأ من 1)
      to:         to,
    };
  },

  /**
   * حساب إجماليات القائمة (للإحصائيات الفورية في الجدول)
   * @param {Array} suppliers - قائمة الموردين بعد الفلترة
   * @returns {Object} - الإجماليات
   * @private
   */
  _calculateTotals(suppliers) {
    const thresholds = Config.getAlertThresholds();

    return {
      total:         suppliers.length,
      active:        suppliers.filter(s => s.status === 'نشط').length,
      suspended:     suppliers.filter(s => s.status === 'موقوف').length,
      underReview:   suppliers.filter(s => s.status === 'تحت المراجعة').length,
      expiredDocs:   suppliers.filter(s => s.hasExpiredDocs).length,
      criticalDocs:  suppliers.filter(s =>
        (s.commercialRegDaysLeft !== null && s.commercialRegDaysLeft >= 0 && s.commercialRegDaysLeft <= thresholds.critical) ||
        (s.taxCardDaysLeft !== null       && s.taxCardDaysLeft >= 0       && s.taxCardDaysLeft <= thresholds.critical)
      ).length,
      warningDocs:   suppliers.filter(s =>
        (s.commercialRegDaysLeft !== null && s.commercialRegDaysLeft > thresholds.critical && s.commercialRegDaysLeft <= thresholds.medium) ||
        (s.taxCardDaysLeft !== null       && s.taxCardDaysLeft > thresholds.critical       && s.taxCardDaysLeft <= thresholds.medium)
      ).length,
      vatRegistered: suppliers.filter(s => s.vatRegistered === 'نعم').length,
    };
  },

  /**
   * تحديد الحالة الأسوأ بين وثيقتين
   * @param {Object} status1 - حالة الوثيقة الأولى
   * @param {Object} status2 - حالة الوثيقة الثانية
   * @returns {Object} - الحالة الأسوأ
   * @private
   */
  _getWorstDocumentStatus(status1, status2) {
    const priority = { EXPIRED: 4, CRITICAL: 3, WARNING: 2, SAFE: 1, UNKNOWN: 0 };
    const p1 = priority[status1.status] || 0;
    const p2 = priority[status2.status] || 0;
    return p1 >= p2 ? status1 : status2;
  },

  /**
   * توليد تسمية نصية لعدد الأيام المتبقية
   * @param {number|null} daysLeft - عدد الأيام
   * @returns {string} - النص الوصفي
   * @private
   */
  _getDaysLabel(daysLeft) {
    if (daysLeft === null || daysLeft === undefined) return 'غير محدد';
    if (daysLeft < 0)   return `منتهية منذ ${Math.abs(daysLeft)} يوم`;
    if (daysLeft === 0) return 'تنتهي اليوم';
    if (daysLeft === 1) return 'تنتهي غداً';
    if (daysLeft <= 7)  return `تنتهي خلال ${daysLeft} أيام`;
    if (daysLeft <= 30) return `تنتهي خلال ${daysLeft} يوماً`;
    return `${daysLeft} يوماً متبقية`;
  },

};
