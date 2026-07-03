/**
 * ============================================================
 * نظام إدارة الموردين ومتابعة صلاحية الوثائق
 * ============================================================
 * الملف: ReportService.gs
 * الوصف: خدمة التقارير — تُولّد 6 أنواع من التقارير الاحترافية
 *         وتدعم التصدير إلى Google Sheets (Excel) وبيانات الطباعة.
 * الإصدار: 1.0.0
 * ============================================================
 */

'use strict';

// ============================================================
// كائن خدمة التقارير الرئيسي
// ============================================================

const ReportService = {

  // ── أنواع التقارير المتاحة ──────────────────────────────
  REPORT_TYPES: {
    ALL_SUPPLIERS:    'allSuppliers',
    COMMERCIAL_REG:   'commercialReg',
    TAX_CARD:         'taxCard',
    BY_REGION:        'byRegion',
    BY_SPECIALTY:     'bySpecialty',
    VAT:              'vat',
  },

  // ============================================================
  // الدالة الرئيسية — تُوجّه لنوع التقرير المطلوب
  // ============================================================

  /**
   * توليد تقرير بناءً على الخيارات المحددة
   * @param {Object} options - خيارات التقرير
   * @param {string} options.type - نوع التقرير (من REPORT_TYPES)
   * @param {Object} [options.filters] - فلاتر إضافية
   * @param {string} [options.sortBy] - حقل الترتيب
   * @param {string} [options.sortOrder] - اتجاه الترتيب
   * @returns {Object} { success, report{}, data[], columns[], summary{} }
   */
  generateReport(options) {
    try {
      if (!options || !options.type) {
        return { success: false, message: 'نوع التقرير مطلوب' };
      }

      // ── قراءة وإثراء البيانات ──────────────────────────────
      const allRaw       = Database.getAllSuppliers();
      const allSuppliers = allRaw.map(s => SupplierService._enrichSupplier(s));

      // ── تطبيق الفلاتر العامة إن وُجدت ──────────────────────
      let filtered = allSuppliers;
      if (options.filters && Object.keys(options.filters).length > 0) {
        filtered = SupplierService._applyFilters(allSuppliers, options.filters);
        if (options.filters.search) {
          filtered = SupplierService._applySearch(filtered, options.filters.search);
        }
      }

      // ── توجيه حسب نوع التقرير ──────────────────────────────
      let reportData;
      switch (options.type) {
        case this.REPORT_TYPES.ALL_SUPPLIERS:
          reportData = this._reportAllSuppliers(filtered, options);
          break;
        case this.REPORT_TYPES.COMMERCIAL_REG:
          reportData = this._reportCommercialReg(filtered, options);
          break;
        case this.REPORT_TYPES.TAX_CARD:
          reportData = this._reportTaxCard(filtered, options);
          break;
        case this.REPORT_TYPES.BY_REGION:
          reportData = this._reportByRegion(filtered, options);
          break;
        case this.REPORT_TYPES.BY_SPECIALTY:
          reportData = this._reportBySpecialty(filtered, options);
          break;
        case this.REPORT_TYPES.VAT:
          reportData = this._reportVAT(filtered, options);
          break;
        default:
          return { success: false, message: 'نوع التقرير غير معروف: ' + options.type };
      }

      // ── تطبيق الترتيب النهائي ─────────────────────────────
      if (options.sortBy && reportData.rows) {
        reportData.rows = SupplierService._applySorting(
          reportData.rows, options.sortBy, options.sortOrder || 'asc'
        );
      }

      Logger.log('✅ تم توليد التقرير: ' + options.type + ' (' + (reportData.rows || []).length + ' سجل)');

      return {
        success:     true,
        reportType:  options.type,
        reportTitle: reportData.title,
        columns:     reportData.columns,
        rows:        reportData.rows,
        summary:     reportData.summary,
        filters:     options.filters || {},
        generatedAt: new Date().toISOString(),
        generatedBy: this._getCurrentUserName(),
        companyName: getCompanyName(),
      };

    } catch (error) {
      Logger.log('❌ ReportService.generateReport: ' + error.message);
      return { success: false, message: 'فشل توليد التقرير: ' + error.message };
    }
  },

  // ============================================================
  // التقرير 1: جميع الموردين
  // ============================================================

  /**
   * تقرير شامل لجميع الموردين مع بيانات الوثائق
   * @param {Array} suppliers
   * @param {Object} options
   * @returns {Object}
   * @private
   */
  _reportAllSuppliers(suppliers, options) {
    const columns = [
      { key: 'serial',            label: 'م',                    width: 50  },
      { key: 'supplierId',        label: 'رقم المورد',           width: 140 },
      { key: 'supplierName',      label: 'اسم المورد',           width: 200 },
      { key: 'specialtyCategory', label: 'فئة التخصص',          width: 150 },
      { key: 'region',            label: 'المنطقة',              width: 100 },
      { key: 'phone',             label: 'الهاتف',               width: 110 },
      { key: 'vatRegistered',     label: 'ضريبة القيمة المضافة', width: 80  },
      { key: 'commercialRegNo',   label: 'رقم السجل التجاري',   width: 130 },
      { key: 'commercialRegExpiryFmt', label: 'انتهاء السجل',    width: 110 },
      { key: 'commercialRegStatusLabel', label: 'حالة السجل',   width: 130 },
      { key: 'taxCardNo',         label: 'رقم البطاقة الضريبية',width: 130 },
      { key: 'taxCardExpiryFmt',  label: 'انتهاء البطاقة',       width: 110 },
      { key: 'taxCardStatusLabel',label: 'حالة البطاقة',         width: 130 },
      { key: 'status',            label: 'حالة المورد',          width: 100 },
      { key: 'addedDateFmt',      label: 'تاريخ الإضافة',        width: 110 },
    ];

    const rows = suppliers.map((s, i) => ({
      ...s,
      _rowNum: i + 1,
      _docStatusColor: s.worstDocumentStatus ? s.worstDocumentStatus.color : '#16A34A',
    }));

    const summary = {
      total:         suppliers.length,
      active:        suppliers.filter(s => s.status === 'نشط').length,
      suspended:     suppliers.filter(s => s.status === 'موقوف').length,
      expiredDocs:   suppliers.filter(s => s.hasExpiredDocs).length,
      vatRegistered: suppliers.filter(s => s.vatRegistered === 'نعم').length,
    };

    return {
      title:   'تقرير الموردين الشامل',
      columns,
      rows,
      summary,
    };
  },

  // ============================================================
  // التقرير 2: السجل التجاري
  // ============================================================

  /**
   * تقرير تفصيلي لأوضاع السجلات التجارية
   * @param {Array} suppliers
   * @param {Object} options
   * @returns {Object}
   * @private
   */
  _reportCommercialReg(suppliers, options) {
    const thresholds = Config.getAlertThresholds();

    const columns = [
      { key: 'serial',                label: 'م',                  width: 50  },
      { key: 'supplierId',            label: 'رقم المورد',         width: 140 },
      { key: 'supplierName',          label: 'اسم المورد',         width: 200 },
      { key: 'region',                label: 'المنطقة',            width: 100 },
      { key: 'commercialRegNo',       label: 'رقم السجل التجاري', width: 140 },
      { key: 'commercialRegExpiryFmt',label: 'تاريخ الانتهاء',    width: 120 },
      { key: 'commercialRegDaysLeft', label: 'الأيام المتبقية',   width: 110 },
      { key: 'commercialRegStatusLabel', label: 'الحالة',         width: 150 },
      { key: 'status',                label: 'حالة المورد',        width: 100 },
      { key: 'phone',                 label: 'الهاتف',             width: 110 },
    ];

    // ترتيب تصاعدي حسب الأيام المتبقية (الأكثر إلحاحاً أولاً)
    const rows = [...suppliers]
      .sort((a, b) => {
        const dA = a.commercialRegDaysLeft !== null ? a.commercialRegDaysLeft : 9999;
        const dB = b.commercialRegDaysLeft !== null ? b.commercialRegDaysLeft : 9999;
        return dA - dB;
      })
      .map((s, i) => ({
        ...s,
        _rowNum: i + 1,
        _highlightColor: s.commercialRegStatus ? s.commercialRegStatus.bg : null,
      }));

    const summary = {
      total:    suppliers.length,
      expired:  suppliers.filter(s => s.commercialRegDaysLeft < 0).length,
      critical: suppliers.filter(s =>
        s.commercialRegDaysLeft >= 0 && s.commercialRegDaysLeft <= thresholds.critical
      ).length,
      warning: suppliers.filter(s =>
        s.commercialRegDaysLeft > thresholds.critical && s.commercialRegDaysLeft <= thresholds.medium
      ).length,
      safe: suppliers.filter(s =>
        s.commercialRegDaysLeft === null || s.commercialRegDaysLeft > thresholds.medium
      ).length,
    };

    return {
      title:   'تقرير السجل التجاري',
      columns,
      rows,
      summary,
    };
  },

  // ============================================================
  // التقرير 3: البطاقة الضريبية
  // ============================================================

  /**
   * تقرير تفصيلي لأوضاع البطاقات الضريبية
   * @param {Array} suppliers
   * @param {Object} options
   * @returns {Object}
   * @private
   */
  _reportTaxCard(suppliers, options) {
    const thresholds = Config.getAlertThresholds();

    // الموردون الذين لديهم بطاقة ضريبية فقط
    const withTaxCard = suppliers.filter(s => s.taxCardNo && s.taxCardNo.trim() !== '');

    const columns = [
      { key: 'serial',             label: 'م',                    width: 50  },
      { key: 'supplierId',         label: 'رقم المورد',           width: 140 },
      { key: 'supplierName',       label: 'اسم المورد',           width: 200 },
      { key: 'region',             label: 'المنطقة',              width: 100 },
      { key: 'taxCardNo',          label: 'رقم البطاقة الضريبية', width: 150 },
      { key: 'taxCardExpiryFmt',   label: 'تاريخ الانتهاء',       width: 120 },
      { key: 'taxCardDaysLeft',    label: 'الأيام المتبقية',      width: 110 },
      { key: 'taxCardStatusLabel', label: 'الحالة',               width: 150 },
      { key: 'vatRegistered',      label: 'مسجل في VAT',          width: 90  },
      { key: 'status',             label: 'حالة المورد',           width: 100 },
      { key: 'phone',              label: 'الهاتف',               width: 110 },
    ];

    const rows = [...withTaxCard]
      .sort((a, b) => {
        const dA = a.taxCardDaysLeft !== null ? a.taxCardDaysLeft : 9999;
        const dB = b.taxCardDaysLeft !== null ? b.taxCardDaysLeft : 9999;
        return dA - dB;
      })
      .map((s, i) => ({
        ...s,
        _rowNum: i + 1,
        _highlightColor: s.taxCardStatus ? s.taxCardStatus.bg : null,
      }));

    const summary = {
      total:         withTaxCard.length,
      noTaxCard:     suppliers.length - withTaxCard.length,
      expired:       withTaxCard.filter(s => s.taxCardDaysLeft < 0).length,
      critical:      withTaxCard.filter(s =>
        s.taxCardDaysLeft >= 0 && s.taxCardDaysLeft <= thresholds.critical
      ).length,
      warning: withTaxCard.filter(s =>
        s.taxCardDaysLeft > thresholds.critical && s.taxCardDaysLeft <= thresholds.medium
      ).length,
      safe: withTaxCard.filter(s =>
        s.taxCardDaysLeft === null || s.taxCardDaysLeft > thresholds.medium
      ).length,
    };

    return {
      title:   'تقرير البطاقة الضريبية',
      columns,
      rows,
      summary,
    };
  },

  // ============================================================
  // التقرير 4: حسب المنطقة
  // ============================================================

  /**
   * تقرير إحصائي وتفصيلي للموردين حسب المنطقة
   * @param {Array} suppliers
   * @param {Object} options
   * @returns {Object}
   * @private
   */
  _reportByRegion(suppliers, options) {
    // ── تجميع حسب المنطقة ────────────────────────────────
    const regionMap = {};
    suppliers.forEach(s => {
      const region = s.region || 'غير محدد';
      if (!regionMap[region]) {
        regionMap[region] = {
          region,
          suppliers: [],
          count:     0,
          active:    0,
          suspended: 0,
          expiredDocs: 0,
        };
      }
      regionMap[region].suppliers.push(s);
      regionMap[region].count++;
      if (s.status === 'نشط')       regionMap[region].active++;
      if (s.status === 'موقوف')     regionMap[region].suspended++;
      if (s.hasExpiredDocs)         regionMap[region].expiredDocs++;
    });

    const regionSummary = Object.values(regionMap)
      .sort((a, b) => b.count - a.count)
      .map((r, i) => ({
        _rowNum:    i + 1,
        region:     r.region,
        count:      r.count,
        active:     r.active,
        suspended:  r.suspended,
        expiredDocs: r.expiredDocs,
        percentage: suppliers.length > 0 ? ((r.count / suppliers.length) * 100).toFixed(1) + '%' : '0%',
      }));

    const columns = [
      { key: '_rowNum',     label: 'م',                     width: 50  },
      { key: 'region',      label: 'المنطقة',               width: 150 },
      { key: 'count',       label: 'إجمالي الموردين',       width: 100 },
      { key: 'active',      label: 'النشطون',               width: 80  },
      { key: 'suspended',   label: 'الموقوفون',             width: 80  },
      { key: 'expiredDocs', label: 'وثائق منتهية',          width: 100 },
      { key: 'percentage',  label: 'النسبة من الإجمالي',    width: 120 },
    ];

    const detailColumns = [
      { key: 'serial',            label: 'م',              width: 50  },
      { key: 'supplierId',        label: 'رقم المورد',     width: 140 },
      { key: 'supplierName',      label: 'اسم المورد',     width: 200 },
      { key: 'specialtyCategory', label: 'التخصص',         width: 150 },
      { key: 'phone',             label: 'الهاتف',         width: 110 },
      { key: 'status',            label: 'الحالة',         width: 100 },
    ];

    return {
      title:          'تقرير الموردين حسب المنطقة',
      columns,
      rows:           regionSummary,
      detailColumns,
      regionDetails:  regionMap,
      summary: {
        totalRegions:  Object.keys(regionMap).length,
        totalSuppliers: suppliers.length,
        topRegion:     regionSummary[0] ? regionSummary[0].region : 'لا يوجد',
      },
    };
  },

  // ============================================================
  // التقرير 5: حسب التخصص
  // ============================================================

  /**
   * تقرير إحصائي وتفصيلي للموردين حسب فئة التخصص
   * @param {Array} suppliers
   * @param {Object} options
   * @returns {Object}
   * @private
   */
  _reportBySpecialty(suppliers, options) {
    const specialtyMap = {};
    suppliers.forEach(s => {
      const cat = s.specialtyCategory || 'غير محدد';
      if (!specialtyMap[cat]) {
        specialtyMap[cat] = {
          category: cat,
          count: 0,
          active: 0,
          types: new Set(),
          regions: new Set(),
        };
      }
      specialtyMap[cat].count++;
      if (s.status === 'نشط') specialtyMap[cat].active++;
      if (s.specialtyType)   specialtyMap[cat].types.add(s.specialtyType);
      if (s.region)          specialtyMap[cat].regions.add(s.region);
    });

    const rows = Object.values(specialtyMap)
      .sort((a, b) => b.count - a.count)
      .map((c, i) => ({
        _rowNum:    i + 1,
        category:   c.category,
        count:      c.count,
        active:     c.active,
        typeCount:  c.types.size,
        regionCount: c.regions.size,
        percentage: suppliers.length > 0
          ? ((c.count / suppliers.length) * 100).toFixed(1) + '%'
          : '0%',
      }));

    const columns = [
      { key: '_rowNum',    label: 'م',                    width: 50  },
      { key: 'category',   label: 'فئة التخصص',          width: 200 },
      { key: 'count',      label: 'إجمالي الموردين',      width: 100 },
      { key: 'active',     label: 'النشطون',              width: 80  },
      { key: 'typeCount',  label: 'عدد أنواع التخصص',    width: 120 },
      { key: 'regionCount',label: 'عدد المناطق',          width: 100 },
      { key: 'percentage', label: 'النسبة من الإجمالي',  width: 120 },
    ];

    return {
      title:   'تقرير الموردين حسب التخصص',
      columns,
      rows,
      summary: {
        totalCategories: Object.keys(specialtyMap).length,
        totalSuppliers:  suppliers.length,
        topCategory:     rows[0] ? rows[0].category : 'لا يوجد',
      },
    };
  },

  // ============================================================
  // التقرير 6: ضريبة القيمة المضافة
  // ============================================================

  /**
   * تقرير الموردين المسجّلين في ضريبة القيمة المضافة
   * @param {Array} suppliers
   * @param {Object} options
   * @returns {Object}
   * @private
   */
  _reportVAT(suppliers, options) {
    const vatRegistered    = suppliers.filter(s => s.vatRegistered === 'نعم');
    const vatNotRegistered = suppliers.filter(s => s.vatRegistered !== 'نعم');

    const columns = [
      { key: 'serial',            label: 'م',                    width: 50  },
      { key: 'supplierId',        label: 'رقم المورد',           width: 140 },
      { key: 'supplierName',      label: 'اسم المورد',           width: 200 },
      { key: 'taxCardNo',         label: 'رقم البطاقة الضريبية', width: 150 },
      { key: 'region',            label: 'المنطقة',              width: 100 },
      { key: 'specialtyCategory', label: 'فئة التخصص',          width: 150 },
      { key: 'vatRegistered',     label: 'مسجل في VAT',          width: 90  },
      { key: 'status',            label: 'حالة المورد',          width: 100 },
      { key: 'phone',             label: 'الهاتف',               width: 110 },
      { key: 'iban',              label: 'رقم IBAN',             width: 200 },
    ];

    // المسجلون في VAT أولاً
    const rows = [
      ...vatRegistered.map((s, i) => ({ ...s, _rowNum: i + 1, _vatHighlight: '#DCFCE7' })),
      ...vatNotRegistered.map((s, i) => ({ ...s, _rowNum: vatRegistered.length + i + 1, _vatHighlight: null })),
    ];

    return {
      title:   'تقرير الموردين المسجّلين في ضريبة القيمة المضافة',
      columns,
      rows,
      summary: {
        total:            suppliers.length,
        vatRegistered:    vatRegistered.length,
        vatNotRegistered: vatNotRegistered.length,
        vatPercentage:    suppliers.length > 0
          ? ((vatRegistered.length / suppliers.length) * 100).toFixed(1) + '%'
          : '0%',
      },
    };
  },

  // ============================================================
  // تصدير إلى Google Sheets (Excel)
  // ============================================================

  /**
   * تصدير بيانات التقرير إلى ملف Google Sheets جديد
   * يمكن تنزيله لاحقاً بصيغة Excel (.xlsx)
   * @param {Object} exportOptions - خيارات التصدير
   * @param {string} exportOptions.type - نوع التقرير
   * @param {Object} [exportOptions.filters] - فلاتر البيانات
   * @returns {Object} { success, url, fileId, fileName }
   */
  exportToSheet(exportOptions) {
    try {
      // ── 1. توليد بيانات التقرير ───────────────────────────
      const reportResult = this.generateReport(exportOptions);
      if (!reportResult.success) return reportResult;

      // ── 2. إنشاء Spreadsheet جديد ─────────────────────────
      const timestamp  = Utilities.formatDate(new Date(), 'Asia/Muscat', 'yyyyMMdd_HHmm');
      const fileName   = `${reportResult.reportTitle}_${timestamp}`;
      const newSS      = SpreadsheetApp.create(fileName);
      const sheet      = newSS.getActiveSheet();
      sheet.setName(reportResult.reportTitle.substring(0, 50));

      // ── 3. كتابة البيانات وتنسيق الورقة ──────────────────
      this._formatExportSheet(sheet, reportResult);

      // ── 4. الحصول على رابط الملف ──────────────────────────
      const fileId  = newSS.getId();
      const fileUrl = newSS.getUrl();

      // ── 5. نقل الملف إلى مجلد التقارير ───────────────────
      this._moveToReportsFolder(fileId);

      Logger.log('✅ تم التصدير إلى: ' + fileName + ' | ID: ' + fileId);

      return {
        success:  true,
        url:      fileUrl,
        fileId:   fileId,
        fileName: fileName,
        message:  'تم تصدير التقرير بنجاح. انقر على الرابط لفتح الملف.',
      };

    } catch (error) {
      Logger.log('❌ ReportService.exportToSheet: ' + error.message);
      return { success: false, message: 'فشل تصدير التقرير: ' + error.message };
    }
  },

  /**
   * تنسيق ورقة التصدير بشكل احترافي
   * @param {Sheet} sheet - ورقة Google Sheets
   * @param {Object} reportResult - بيانات التقرير
   * @private
   */
  _formatExportSheet(sheet, reportResult) {
    const columns     = reportResult.columns || [];
    const rows        = reportResult.rows    || [];
    const numCols     = columns.length;
    let   currentRow  = 1;

    // ── صف العنوان الرئيسي ────────────────────────────────
    sheet.getRange(currentRow, 1, 1, numCols).merge()
      .setValue(reportResult.reportTitle)
      .setBackground('#1E3A5F')
      .setFontColor('#FFFFFF')
      .setFontSize(14)
      .setFontWeight('bold')
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle');
    sheet.setRowHeight(currentRow, 45);
    currentRow++;

    // ── صف معلومات التقرير ───────────────────────────────
    const infoText = [
      'الشركة: ' + (reportResult.companyName || ''),
      'التاريخ: ' + Utilities.formatDate(new Date(), 'Asia/Muscat', 'dd/MM/yyyy HH:mm'),
      'أعدّه: ' + (reportResult.generatedBy || ''),
      'إجمالي السجلات: ' + rows.length,
    ].join('   |   ');

    sheet.getRange(currentRow, 1, 1, numCols).merge()
      .setValue(infoText)
      .setBackground('#EFF6FF')
      .setFontColor('#1E40AF')
      .setFontSize(9)
      .setHorizontalAlignment('center');
    sheet.setRowHeight(currentRow, 30);
    currentRow++;

    // ── ملخص التقرير ──────────────────────────────────────
    if (reportResult.summary) {
      const summaryEntries = Object.entries(reportResult.summary);
      const summaryRow     = summaryEntries.map(([k, v]) => `${this._labelify(k)}: ${v}`).join('   ');
      sheet.getRange(currentRow, 1, 1, numCols).merge()
        .setValue(summaryRow)
        .setBackground('#F0FDF4')
        .setFontColor('#166534')
        .setFontSize(9)
        .setHorizontalAlignment('center');
      sheet.setRowHeight(currentRow, 28);
      currentRow++;
    }

    // ── فراغ فاصل ─────────────────────────────────────────
    currentRow++;

    // ── رأس الجدول ───────────────────────────────────────
    const headerValues = columns.map(c => c.label);
    const headerRange  = sheet.getRange(currentRow, 1, 1, numCols);
    headerRange.setValues([headerValues])
      .setBackground('#1E40AF')
      .setFontColor('#FFFFFF')
      .setFontWeight('bold')
      .setFontSize(10)
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle')
      .setWrap(true);
    sheet.setRowHeight(currentRow, 40);
    sheet.setFrozenRows(currentRow);
    currentRow++;

    // ── البيانات ─────────────────────────────────────────
    if (rows.length > 0) {
      const dataValues = rows.map(row =>
        columns.map(col => {
          const val = row[col.key];
          if (val === null || val === undefined) return '';
          if (val instanceof Date) return Utilities.formatDate(val, 'Asia/Muscat', 'dd/MM/yyyy');
          return val;
        })
      );

      const dataRange = sheet.getRange(currentRow, 1, rows.length, numCols);
      dataRange.setValues(dataValues).setFontSize(10).setVerticalAlignment('middle');

      // التناوب اللوني للصفوف
      for (let i = 0; i < rows.length; i++) {
        const rowRange = sheet.getRange(currentRow + i, 1, 1, numCols);
        const bgColor  = rows[i]._highlightColor
          ? rows[i]._highlightColor
          : (i % 2 === 0 ? '#F8FAFC' : '#FFFFFF');
        rowRange.setBackground(bgColor);
        sheet.setRowHeight(currentRow + i, 28);
      }

      // حدود الجدول
      sheet.getRange(currentRow - 1, 1, rows.length + 1, numCols)
        .setBorder(true, true, true, true, true, true, '#CBD5E1', SpreadsheetApp.BorderStyle.SOLID);
    } else {
      sheet.getRange(currentRow, 1, 1, numCols).merge()
        .setValue('لا توجد بيانات مطابقة للمعايير المحددة')
        .setFontColor('#9CA3AF')
        .setHorizontalAlignment('center');
    }

    // ── ضبط عرض الأعمدة ──────────────────────────────────
    columns.forEach((col, i) => {
      sheet.setColumnWidth(i + 1, col.width || 120);
    });

    // ── RTL وتجميد ────────────────────────────────────────
    sheet.setRightToLeft(true);
    sheet.setFrozenColumns(0);
  },

  // ============================================================
  // بيانات الطباعة
  // ============================================================

  /**
   * تجهيز بيانات التقرير لعملية الطباعة
   * يُرسلها إلى JavaScript في المتصفح لفتح نافذة الطباعة
   * @param {Object} reportOptions - نفس خيارات generateReport
   * @returns {Object} - البيانات المنسّقة للطباعة
   */
  getPrintData(reportOptions) {
    try {
      const result = this.generateReport(reportOptions);
      if (!result.success) return result;

      return {
        ...result,
        printTitle:    result.reportTitle,
        printDate:     Utilities.formatDate(new Date(), 'Asia/Muscat', 'dd/MM/yyyy HH:mm'),
        printCompany:  result.companyName,
        printUser:     result.generatedBy,
        rowsForPrint:  result.rows.map(row => ({
          ...row,
          // تنسيق التواريخ للطباعة
          commercialRegExpiryFmt: row.commercialRegExpiryFmt || '',
          taxCardExpiryFmt:       row.taxCardExpiryFmt       || '',
          addedDateFmt:           row.addedDateFmt            || '',
        })),
      };
    } catch (error) {
      Logger.log('❌ ReportService.getPrintData: ' + error.message);
      return { success: false, message: 'فشل تجهيز بيانات الطباعة: ' + error.message };
    }
  },

  // ============================================================
  // دوال مساعدة
  // ============================================================

  /**
   * نقل ملف التصدير إلى مجلد "تقارير VMS" في Google Drive
   * @param {string} fileId - معرّف الملف
   * @private
   */
  _moveToReportsFolder(fileId) {
    try {
      const folderName = 'تقارير نظام إدارة الموردين';
      let   folder;

      // البحث عن المجلد أو إنشاؤه
      const folders = DriveApp.getFoldersByName(folderName);
      if (folders.hasNext()) {
        folder = folders.next();
      } else {
        folder = DriveApp.createFolder(folderName);
        Logger.log('📁 تم إنشاء مجلد: ' + folderName);
      }

      // نقل الملف إلى المجلد
      const file = DriveApp.getFileById(fileId);
      folder.addFile(file);
      DriveApp.getRootFolder().removeFile(file);

    } catch (e) {
      // عملية النقل اختيارية — لا تُوقف التصدير
      Logger.log('⚠️ _moveToReportsFolder: ' + e.message);
    }
  },

  /**
   * تحويل مفتاح كائن إلى تسمية عربية مقروءة
   * @param {string} key - مفتاح الكائن (camelCase)
   * @returns {string}
   * @private
   */
  _labelify(key) {
    const labels = {
      total:            'الإجمالي',
      active:           'النشطون',
      suspended:        'الموقوفون',
      expiredDocs:      'وثائق منتهية',
      vatRegistered:    'مسجل في VAT',
      vatNotRegistered: 'غير مسجل في VAT',
      vatPercentage:    'نسبة VAT',
      expired:          'منتهية',
      critical:         'حرجة',
      warning:          'تحذير',
      safe:             'سارية',
      noTaxCard:        'بدون بطاقة',
      totalRegions:     'عدد المناطق',
      topRegion:        'أكثر منطقة',
      totalCategories:  'عدد الفئات',
      topCategory:      'أكثر فئة',
      totalSuppliers:   'إجمالي الموردين',
    };
    return labels[key] || key;
  },

  /**
   * تصدير الملف الشخصي لمورد واحد إلى ملف Google Sheets
   * @param {string} supplierId - رقم المورد
   * @returns {Object} - تفاصيل الملف المُصدَّر ورابطه
   */
  exportSupplierProfile(supplierId) {
    try {
      const supplier = Database.getSupplierById(supplierId);
      if (!supplier) return { success: false, message: 'المورد غير موجود' };
      const enriched = SupplierService._enrichSupplier(supplier);
      
      const timestamp = Utilities.formatDate(new Date(), 'Asia/Muscat', 'yyyyMMdd_HHmm');
      const fileName = `ملف_المورد_${enriched.supplierName.replace(/\s+/g, '_')}_${timestamp}`;
      const newSS = SpreadsheetApp.create(fileName);
      const sheet = newSS.getActiveSheet();
      sheet.setName('بيانات المورد');
      sheet.setRightToLeft(true);
      
      // العنوان الرئيسي
      sheet.getRange('A1:B1').merge().setValue('ملف بيانات المورد التفصيلي').setFontSize(14).setFontWeight('bold').setHorizontalAlignment('center').setBackground('#1E40AF').setFontColor('#FFFFFF');
      sheet.setRowHeight(1, 35);
      
      // تعبئة البيانات
      const fields = [
        ['رقم المورد', enriched.supplierId],
        ['اسم المورد', enriched.supplierName],
        ['رقم السجل التجاري', enriched.commercialRegNo],
        ['تاريخ انتهاء السجل التجاري', enriched.commercialRegExpiryFmt],
        ['أيام صلاحية السجل التجاري المتبقية', enriched.commercialRegDaysLeft],
        ['رقم البطاقة الضريبية', enriched.taxCardNo],
        ['تاريخ انتهاء البطاقة الضريبية', enriched.taxCardExpiryFmt],
        ['أيام صلاحية البطاقة الضريبية المتبقية', enriched.taxCardDaysLeft],
        ['مسجل في ضريبة القيمة المضافة', enriched.vatRegistered],
        ['رقم الحساب البنكي', enriched.bankAccount],
        ['رقم IBAN', enriched.iban],
        ['فئة التخصص', enriched.specialtyCategory],
        ['نوع التخصص', enriched.specialtyType],
        ['الهاتف', enriched.phone],
        ['المنطقة', enriched.region],
        ['العنوان', enriched.address],
        ['الملاحظات', enriched.notes],
        ['تاريخ الإضافة', enriched.addedDateFmt],
        ['أُضيف بواسطة', enriched.addedBy],
        ['الحالة', enriched.status]
      ];
      
      let row = 3;
      fields.forEach(([label, value]) => {
        sheet.getRange(row, 1).setValue(label).setFontWeight('bold').setBackground('#F1F5F9');
        sheet.getRange(row, 2).setValue(value || '—');
        sheet.setRowHeight(row, 22);
        row++;
      });
      
      // التنسيق والحدود
      sheet.getRange(3, 1, fields.length, 2).setBorder(true, true, true, true, true, true, '#CBD5E1', SpreadsheetApp.BorderStyle.SOLID);
      sheet.setColumnWidth(1, 220);
      sheet.setColumnWidth(2, 380);
      
      const fileId = newSS.getId();
      const fileUrl = newSS.getUrl();
      this._moveToReportsFolder(fileId);
      
      return {
        success: true,
        url: fileUrl,
        fileId: fileId,
        fileName: fileName,
        message: 'تم تصدير ملف المورد بنجاح.'
      };
    } catch (e) {
      Logger.log('❌ ReportService.exportSupplierProfile: ' + e.message);
      return { success: false, message: 'فشل تصدير ملف المورد: ' + e.message };
    }
  },

  /**
   * تصدير بيانات التقرير كـ PDF
   * تُنشئ Spreadsheet مؤقت، تحوّله إلى PDF، ثم تحذف الـ Spreadsheet
   * @param {Object} exportOptions - نفس خيارات generateReport + format
   * @returns {Object} { success, url, fileId, fileName }
   */
  exportToPdf(exportOptions) {
    let tempSsId = null;
    try {
      // ── 1. توليد بيانات التقرير ───────────────────────────
      const reportResult = this.generateReport(exportOptions);
      if (!reportResult.success) return reportResult;

      // ── 2. إنشاء Spreadsheet مؤقت لاستخراج الـ PDF منه ───
      const timestamp = Utilities.formatDate(new Date(), 'Asia/Muscat', 'yyyyMMdd_HHmm');
      const tempName  = `TEMP_PDF_${reportResult.reportTitle}_${timestamp}`;
      const tempSS    = SpreadsheetApp.create(tempName);
      tempSsId        = tempSS.getId();
      const sheet     = tempSS.getActiveSheet();
      sheet.setName(reportResult.reportTitle.substring(0, 50));

      // ── 3. كتابة البيانات بنفس تنسيق exportToSheet ───────
      this._formatExportSheet(sheet, reportResult);
      SpreadsheetApp.flush();

      // ── 4. تحويل إلى PDF ──────────────────────────────────
      const blob    = DriveApp.getFileById(tempSsId).getAs('application/pdf');
      const pdfName = `${reportResult.reportTitle}_${timestamp}.pdf`;
      blob.setName(pdfName);

      // ── 5. حفظ ملف الـ PDF في مجلد التقارير ─────────────
      const folderName = 'تقارير نظام إدارة الموردين';
      let folder;
      const folders = DriveApp.getFoldersByName(folderName);
      if (folders.hasNext()) {
        folder = folders.next();
      } else {
        folder = DriveApp.createFolder(folderName);
      }
      const pdfFile = folder.createFile(blob);
      const pdfUrl  = pdfFile.getUrl();

      Logger.log('✅ تم التصدير PDF: ' + pdfName + ' | ID: ' + pdfFile.getId());

      return {
        success:  true,
        url:      pdfUrl,
        fileId:   pdfFile.getId(),
        fileName: pdfName,
        message:  'تم تصدير التقرير كـ PDF بنجاح. انقر على الرابط لفتح الملف.',
      };

    } catch (error) {
      Logger.log('❌ ReportService.exportToPdf: ' + error.message);
      return { success: false, message: 'فشل تصدير التقرير كـ PDF: ' + error.message };
    } finally {
      // ── 6. حذف الـ Spreadsheet المؤقت دائماً ─────────────
      if (tempSsId) {
        try {
          DriveApp.getFileById(tempSsId).setTrashed(true);
          Logger.log('🗑 تم حذف Spreadsheet المؤقت: ' + tempSsId);
        } catch (e) {
          Logger.log('⚠️ فشل حذف Spreadsheet المؤقت: ' + e.message);
        }
      }
    }
  },

  /**
   * تجهيز بيانات المعاينة للعرض في الـ Frontend
   * تُرجع أول 10 صفوف فقط بصيغة arrays مسطّحة تتوقعها _renderPreview
   * @param {Object} options - نفس خيارات generateReport
   * @returns {Object} { success, headers[], rows[][], total }
   */
  getPreviewData(options) {
    try {
      const result = this.generateReport(options);
      if (!result.success) return result;

      const LIMIT   = 10;
      const headers = result.columns.map(col => col.label);
      const rows    = result.rows.slice(0, LIMIT).map(row =>
        result.columns.map(col => {
          const val = row[col.key];
          if (val === null || val === undefined) return '—';
          return String(val);
        })
      );

      Logger.log('✅ getPreviewData: ' + rows.length + ' صف من ' + result.rows.length);

      return {
        success: true,
        headers,
        rows,
        total: result.rows.length,
      };
    } catch (error) {
      Logger.log('❌ ReportService.getPreviewData: ' + error.message);
      return { success: false, message: 'فشل تجهيز المعاينة: ' + error.message };
    }
  },

  /**
   * الحصول على اسم المستخدم الحالي
   * @returns {string}
   * @private
   */
  _getCurrentUserName() {
    try {
      const user  = Session.getActiveUser();
      const email = user.getEmail() || '';
      return email ? email.split('@')[0] : 'النظام';
    } catch (e) {
      return 'النظام';
    }
  },

};
