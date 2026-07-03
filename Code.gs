/**
 * ============================================================
 * نظام إدارة الموردين ومتابعة صلاحية الوثائق
 * Vendor Management & Document Expiry Tracking System
 * ============================================================
 * الملف الرئيسي: Code.gs
 * الوصف: نقطة الدخول الرئيسية للتطبيق، يتحكم في التوجيه
 *         وتقديم واجهة HTML وإدارة الطلبات.
 * الإصدار: 1.0.0
 * تاريخ الإنشاء: 2026-06-26
 * ============================================================
 */

'use strict';

// ============================================================
// الدالة الرئيسية لتشغيل تطبيق الويب
// doGet: يتم استدعاؤها تلقائيًا عند فتح رابط التطبيق
// ============================================================

/**
 * نقطة الدخول الرئيسية لتطبيق الويب
 * يتم استدعاؤها تلقائيًا عند زيارة رابط التطبيق
 * @param {Object} e - كائن الطلب الذي يحتوي على المعاملات
 * @returns {HtmlOutput} - صفحة HTML للتطبيق
 */
function doGet(e) {
  try {
    // التحقق من المعاملات في URL
    const page = e && e.parameter && e.parameter.page ? e.parameter.page : 'dashboard';

    // تحميل الصفحة الرئيسية
    const htmlOutput = buildApp(page);

    return htmlOutput
      .setTitle(CONFIG.APP.NAME)
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1.0, maximum-scale=1.0');

  } catch (error) {
    Logger.log('❌ خطأ في doGet: ' + error.message);
    return buildErrorPage(error.message);
  }
}

// ============================================================
// بناء التطبيق الرئيسي
// ============================================================

/**
 * بناء وتجميع صفحة HTML الرئيسية للتطبيق
 * يقوم بتضمين جميع ملفات HTML المساعدة
 * @param {string} page - اسم الصفحة المطلوبة
 * @returns {HtmlOutput} - كائن HtmlOutput الجاهز
 */
function buildApp(page) {
  const template = HtmlService.createTemplateFromFile('App');

  // تمرير البيانات الأولية للقالب
  template.currentPage = page;
  template.appName    = CONFIG.APP.NAME;
  template.appVersion = CONFIG.APP.VERSION;
  template.companyName = getCompanyName();
  template.currentUser = getCurrentUser();
  template.currentYear = new Date().getFullYear();
  template.regions             = JSON.stringify(CONFIG.REGIONS);
  template.specialtyCategories = JSON.stringify(CONFIG.SPECIALTY_CATEGORIES);
  template.specialtyTypes      = JSON.stringify(CONFIG.SPECIALTY_TYPES);

  return template.evaluate()
    .setSandboxMode(HtmlService.SandboxMode.IFRAME);
}

// ============================================================
// دوال تضمين الملفات (Include)
// ============================================================

/**
 * تضمين محتوى ملف HTML آخر داخل القالب الحالي
 * يُستخدم في قوالب HTML عبر <?!= include('FileName') ?>
 * @param {string} filename - اسم الملف بدون امتداد .html
 * @returns {string} - محتوى الملف كنص HTML
 */
function include(filename) {
  try {
    return HtmlService.createHtmlOutputFromFile(filename).getContent();
  } catch (error) {
    Logger.log('⚠️ تعذّر تضمين الملف: ' + filename + ' | السبب: ' + error.message);
    return '<!-- ملف مفقود: ' + filename + ' -->';
  }
}

/**
 * تضمين قالب HTML مع إمكانية تمرير بيانات ديناميكية
 * @param {string} filename - اسم ملف القالب
 * @param {Object} data - البيانات التي سيتم تمريرها للقالب
 * @returns {string} - محتوى القالب بعد المعالجة
 */
function includeTemplate(filename, data) {
  try {
    const template = HtmlService.createTemplateFromFile(filename);

    // تمرير البيانات للقالب
    if (data && typeof data === 'object') {
      Object.keys(data).forEach(key => {
        template[key] = data[key];
      });
    }

    return template.evaluate().getContent();
  } catch (error) {
    Logger.log('⚠️ تعذّر تضمين القالب: ' + filename + ' | السبب: ' + error.message);
    return '<!-- قالب مفقود: ' + filename + ' -->';
  }
}

// ============================================================
// دوال الاستجابة للطلبات من واجهة المستخدم
// ============================================================

/**
 * الحصول على بيانات لوحة التحكم (Dashboard)
 * يُستدعى من JavaScript في المتصفح عبر google.script.run
 * @returns {Object} - بيانات لوحة التحكم
 */
function getDashboardData() {
  try {
    return DashboardService.getDashboardData();
  } catch (error) {
    Logger.log('❌ خطأ في getDashboardData: ' + error.message);
    return createErrorResponse('فشل تحميل بيانات لوحة التحكم: ' + error.message);
  }
}

/**
 * الحصول على قائمة الموردين مع دعم البحث والتصفية والترقيم
 * @param {Object} options - خيارات البحث والتصفية
 * @returns {Object} - قائمة الموردين مع بيانات الترقيم
 */
function getSuppliers(options) {
  try {
    return SupplierService.getSuppliers(options || {});
  } catch (error) {
    Logger.log('❌ خطأ في getSuppliers: ' + error.message);
    return createErrorResponse('فشل تحميل قائمة الموردين: ' + error.message);
  }
}

/**
 * الحصول على بيانات مورد واحد بالتفصيل
 * @param {string} supplierId - رقم المورد الفريد
 * @returns {Object} - بيانات المورد الكاملة
 */
function getSupplierById(supplierId) {
  try {
    return SupplierService.getSupplierById(supplierId);
  } catch (error) {
    Logger.log('❌ خطأ في getSupplierById: ' + error.message);
    return createErrorResponse('فشل تحميل بيانات المورد: ' + error.message);
  }
}

/**
 * إضافة مورد جديد إلى قاعدة البيانات
 * @param {Object} supplierData - بيانات المورد الجديد
 * @returns {Object} - نتيجة العملية
 */
function addSupplier(supplierData) {
  try {
    // التحقق من صحة البيانات
    const validation = Validation.validateSupplier(supplierData);
    if (!validation.isValid) {
      return createErrorResponse(validation.message, validation.errors);
    }

    // إضافة المورد
    const result = SupplierService.addSupplier(supplierData);

    // تسجيل في سجل التدقيق
    if (result.success) {
      AuditLog.log('ADD_SUPPLIER', result.supplierId, 'إضافة مورد جديد: ' + supplierData.supplierName);
    }

    return result;
  } catch (error) {
    Logger.log('❌ خطأ في addSupplier: ' + error.message);
    return createErrorResponse('فشل إضافة المورد: ' + error.message);
  }
}

/**
 * تعديل بيانات مورد موجود
 * @param {string} supplierId - رقم المورد
 * @param {Object} supplierData - البيانات المعدّلة
 * @returns {Object} - نتيجة العملية
 */
function updateSupplier(supplierId, supplierData) {
  try {
    // التحقق من صحة البيانات
    const validation = Validation.validateSupplier(supplierData, supplierId);
    if (!validation.isValid) {
      return createErrorResponse(validation.message, validation.errors);
    }

    // تحديث بيانات المورد
    const result = SupplierService.updateSupplier(supplierId, supplierData);

    // تسجيل في سجل التدقيق
    if (result.success) {
      AuditLog.log('UPDATE_SUPPLIER', supplierId, 'تعديل بيانات المورد: ' + supplierData.supplierName);
    }

    return result;
  } catch (error) {
    Logger.log('❌ خطأ في updateSupplier: ' + error.message);
    return createErrorResponse('فشل تعديل بيانات المورد: ' + error.message);
  }
}

/**
 * حذف مورد من قاعدة البيانات
 * @param {string} supplierId - رقم المورد المراد حذفه
 * @returns {Object} - نتيجة العملية
 */
function deleteSupplier(supplierId) {
  try {
    const result = SupplierService.deleteSupplier(supplierId);

    // تسجيل في سجل التدقيق
    if (result.success) {
      AuditLog.log('DELETE_SUPPLIER', supplierId, 'حذف المورد: ' + supplierId);
    }

    return result;
  } catch (error) {
    Logger.log('❌ خطأ في deleteSupplier: ' + error.message);
    return createErrorResponse('فشل حذف المورد: ' + error.message);
  }
}

/**
 * تحديث حالة مورد (نشط / موقوف / تحت المراجعة)
 * @param {string} supplierId - رقم المورد
 * @param {string} status - الحالة الجديدة
 * @returns {Object} - نتيجة العملية
 */
function updateSupplierStatus(supplierId, status) {
  try {
    const result = SupplierService.updateStatus(supplierId, status);

    // تسجيل في سجل التدقيق
    if (result.success) {
      AuditLog.log('UPDATE_STATUS', supplierId, 'تغيير حالة المورد إلى: ' + status);
    }

    return result;
  } catch (error) {
    Logger.log('❌ خطأ في updateSupplierStatus: ' + error.message);
    return createErrorResponse('فشل تحديث حالة المورد: ' + error.message);
  }
}

/**
 * تجديد وثيقة مورد (السجل التجاري أو البطاقة الضريبية)
 * @param {string} supplierId - رقم المورد
 * @param {string} documentType - نوع الوثيقة ('commercialReg' | 'taxCard')
 * @param {string} newExpiryDate - تاريخ الانتهاء الجديد
 * @returns {Object} - نتيجة العملية
 */
function renewDocument(supplierId, documentType, newExpiryDate) {
  try {
    const result = SupplierService.renewDocument(supplierId, documentType, newExpiryDate);

    // تسجيل في سجل التدقيق
    if (result.success) {
      const docName = documentType === 'commercialReg' ? 'السجل التجاري' : 'البطاقة الضريبية';
      AuditLog.log('RENEW_DOCUMENT', supplierId, 'تجديد ' + docName + ' حتى: ' + newExpiryDate);
    }

    return result;
  } catch (error) {
    Logger.log('❌ خطأ في renewDocument: ' + error.message);
    return createErrorResponse('فشل تجديد الوثيقة: ' + error.message);
  }
}

// ============================================================
// دوال التنبيهات
// ============================================================

/**
 * الحصول على جميع التنبيهات النشطة
 * @returns {Object} - قائمة التنبيهات مصنّفة
 */
function getAlerts() {
  try {
    return AlertService.getAlerts();
  } catch (error) {
    Logger.log('❌ خطأ في getAlerts: ' + error.message);
    return createErrorResponse('فشل تحميل التنبيهات: ' + error.message);
  }
}

/**
 * إخفاء تنبيه بعد مراجعته
 * @param {string} alertId - معرّف التنبيه
 * @returns {Object} - نتيجة العملية
 */
function dismissAlert(alertId) {
  try {
    return AlertService.dismissAlert(alertId);
  } catch (error) {
    Logger.log('❌ خطأ في dismissAlert: ' + error.message);
    return createErrorResponse('فشل إخفاء التنبيه: ' + error.message);
  }
}

// ============================================================
// دوال التقارير
// ============================================================

/**
 * إنشاء تقرير موردين مخصص أو تصديره
 * يوجّه الطلب إلى الدالة الصحيحة في ReportService حسب قيمة format:
 *   - 'excel'   → ReportService.exportToSheet   (يُرجع url للملف)
 *   - 'pdf'     → ReportService.exportToPdf     (يُرجع url لملف PDF)
 *   - 'preview' → ReportService.getPreviewData  (يُرجع headers + rows + total)
 *   - غير ذلك  → ReportService.generateReport  (البيانات الخام)
 * @param {Object} reportOptions - خيارات التقرير (النوع، الفورمات، الفلاتر)
 * @returns {Object} - بيانات التقرير أو تفاصيل الملف المُصدَّر
 */
function generateReport(reportOptions) {
  try {
    const opts = reportOptions || {};

    // ── رفع sortBy من filters إلى المستوى الأعلى ───────────
    if (opts.filters && opts.filters.sortBy) {
      opts.sortBy    = opts.filters.sortBy;
      opts.sortOrder = 'asc';
      delete opts.filters.sortBy; // إزالة من filters لتفادي تأثيرها على _applyFilters
    }

    // ── توجيه حسب format ────────────────────────────────────
    switch (opts.format) {
      case 'excel':
        return ReportService.exportToSheet(opts);
      case 'pdf':
        return ReportService.exportToPdf(opts);
      case 'preview':
        return ReportService.getPreviewData(opts);
      default:
        return ReportService.generateReport(opts);
    }

  } catch (error) {
    Logger.log('❌ خطأ في generateReport: ' + error.message);
    return createErrorResponse('فشل إنشاء التقرير: ' + error.message);
  }
}

/**
 * تصدير بيانات إلى Google Sheets جديد (لتصدير Excel)
 * @param {Object} exportOptions - خيارات التصدير
 * @returns {Object} - رابط الملف المُصدَّر
 */
function exportToSheet(exportOptions) {
  try {
    return ReportService.exportToSheet(exportOptions);
  } catch (error) {
    Logger.log('❌ خطأ في exportToSheet: ' + error.message);
    return createErrorResponse('فشل تصدير البيانات: ' + error.message);
  }
}

// ============================================================
// دوال الإعدادات
// ============================================================

/**
 * الحصول على إعدادات النظام الحالية
 * @returns {Object} - إعدادات النظام
 */
function getSettings() {
  try {
    return Config.getSettings();
  } catch (error) {
    Logger.log('❌ خطأ في getSettings: ' + error.message);
    return createErrorResponse('فشل تحميل الإعدادات: ' + error.message);
  }
}

/**
 * حفظ إعدادات النظام
 * @param {Object} settings - الإعدادات الجديدة
 * @returns {Object} - نتيجة العملية
 */
function saveSettings(settings) {
  try {
    const result = Config.saveSettings(settings);

    // تسجيل في سجل التدقيق
    if (result.success) {
      AuditLog.log('UPDATE_SETTINGS', 'SYSTEM', 'تحديث إعدادات النظام');
    }

    return result;
  } catch (error) {
    Logger.log('❌ خطأ في saveSettings: ' + error.message);
    return createErrorResponse('فشل حفظ الإعدادات: ' + error.message);
  }
}

// ============================================================
// دوال البيانات المساعدة للواجهة
// ============================================================

/**
 * الحصول على قائمة بيانات التقويم (Calendar View)
 * @param {number} year - السنة
 * @param {number} month - الشهر (1-12)
 * @returns {Object} - بيانات التقويم
 */
function getCalendarData(year, month) {
  try {
    return AlertService.getCalendarData(year, month);
  } catch (error) {
    Logger.log('❌ خطأ في getCalendarData: ' + error.message);
    return createErrorResponse('فشل تحميل بيانات التقويم: ' + error.message);
  }
}

/**
 * الحصول على سجل التدقيق (Audit Log)
 * @param {Object} options - خيارات الفلترة (supplierId، نوع العملية، النطاق الزمني)
 * @returns {Object} - سجلات التدقيق
 */
function getAuditLogs(options) {
  try {
    return AuditLog.getLogs(options || {});
  } catch (error) {
    Logger.log('❌ خطأ في getAuditLogs: ' + error.message);
    return createErrorResponse('فشل تحميل سجل التدقيق: ' + error.message);
  }
}

/**
 * الحصول على قوائم الخيارات للقوائم المنسدلة في النموذج
 * @returns {Object} - قوائم الخيارات (المناطق، التخصصات، الحالات)
 */
function getFormOptions() {
  try {
    return {
      success: true,
      regions: CONFIG.REGIONS,
      specialtyCategories: CONFIG.SPECIALTY_CATEGORIES,
      specialtyTypes: CONFIG.SPECIALTY_TYPES,
      statusOptions: CONFIG.SUPPLIER_STATUS,
      vatOptions: CONFIG.VAT_OPTIONS
    };
  } catch (error) {
    Logger.log('❌ خطأ في getFormOptions: ' + error.message);
    return createErrorResponse('فشل تحميل خيارات النموذج: ' + error.message);
  }
}

/**
 * البحث العام في جميع بيانات الموردين
 * @param {string} query - نص البحث
 * @returns {Object} - نتائج البحث
 */
function globalSearch(query) {
  try {
    return SupplierService.globalSearch(query);
  } catch (error) {
    Logger.log('❌ خطأ في globalSearch: ' + error.message);
    return createErrorResponse('فشل تنفيذ البحث: ' + error.message);
  }
}

/**
 * الموجه الموحد لجميع طلبات واجهة المستخدم من خلال google.script.run
 * @param {Object} params - معاملات الطلب التي تحتوي على action وغيرها
 * @returns {Object} - نتيجة العملية
 */
function handleRequest(params) {
  try {
    if (!params || !params.action) {
      return createErrorResponse('اسم العملية (action) مطلوب');
    }

    const role = getCurrentUserRole();
    if (!checkAuthorization(params.action, role)) {
      Logger.log('⛔ وصول مرفوض لعملية: ' + params.action + ' بصلاحية: ' + role);
      return createErrorResponse('عذراً، ليس لديك صلاحية لتنفيذ هذه العملية.');
    }

    Logger.log('➡️ handleRequest action: ' + params.action);

    switch (params.action) {
      case 'getSuppliers':
        return getSuppliers(params);

      case 'getSupplierById':
        return getSupplierById(params.supplierId);

      case 'deleteSupplier':
        return deleteSupplier(params.supplierId);

      case 'updateStatus':
        return updateSupplierStatus(params.supplierId, params.newStatus);

      case 'renewDocument':
        return renewDocument(params.supplierId, params.docType, params.newExpiryDate);

      case 'getAlerts': {
        const allRaw = Database.getAllSuppliers();
        const allSuppliers = allRaw.map(s => SupplierService._enrichSupplier(s));
        const dismissedIds = Database.getDismissedAlertIds();
        const thresholds = Config.getAlertThresholds();
        const allAlerts = AlertService._buildAlerts(allSuppliers, thresholds);
        const activeAlerts = allAlerts.filter(a => !dismissedIds.has(a.id));
        
        const mappedAlerts = activeAlerts.map(a => ({
          ...a,
          days: a.daysLeft,
          docType: a.documentType
        }));
        
        const stats = {
          expired: activeAlerts.filter(a => a.daysLeft < 0).length,
          critical: activeAlerts.filter(a => a.daysLeft >= 0 && a.daysLeft <= thresholds.critical).length,
          warning: activeAlerts.filter(a => a.daysLeft > thresholds.critical && a.daysLeft <= thresholds.medium).length,
          safe: allSuppliers.length - new Set(activeAlerts.map(a => a.supplierId)).size
        };
        
        const regions = [...new Set(allSuppliers.map(s => s.region).filter(Boolean))];
        
        const now = new Date();
        const calendarData = AlertService.getCalendarData(now.getFullYear(), now.getMonth() + 1);
        
        // تحويل أحداث التقويم للتوافق مع Alerts.html
        let calendarEvents = [];
        if (calendarData && calendarData.success && calendarData.events) {
          calendarEvents = calendarData.events.map(ev => {
            // استخراج التاريخ بتنسيق YYYY-MM-DD
            const yr = now.getFullYear();
            const mo = String(now.getMonth() + 1).padStart(2, '0');
            const dy = String(ev.day).padStart(2, '0');
            return {
              ...ev,
              date: `${yr}-${mo}-${dy}`,
              days: ev.daysLeft,
              docType: ev.documentType
            };
          });
        }
        
        return {
          success: true,
          alerts: mappedAlerts,
          stats: stats,
          regions: regions,
          calendar: calendarEvents
        };
      }

      case 'sendAlertEmail':
        return sendAlertEmail(params);

      case 'saveReportSchedule':
        return saveReportSchedule(params);

      case 'saveConfig':
        return saveSettings(params.configData);

      case 'getDashboardData':
        return getDashboardData();

      case 'exportSuppliers':
        return exportToSheet({ type: 'allSuppliers', filters: { ...params.filters, search: params.search } });

      case 'exportSupplierProfile':
        return ReportService.exportSupplierProfile(params.supplierId);

      case 'getAuditLog':
        return getAuditLogs({ supplierId: params.supplierId, limit: params.limit });

      case 'generateReport':
        return generateReport({
          type: params.reportType,
          format: params.format,
          filters: params.filters,
          columns: params.columns
        });

      default:
        return createErrorResponse('العملية غير مدعومة: ' + params.action);
    }
  } catch (error) {
    Logger.log('❌ خطأ في handleRequest: ' + error.message);
    return createErrorResponse('حدث خطأ في معالجة الطلب: ' + error.message);
  }
}

/**
 * إرسال تقرير تنبيهات عبر البريد الإلكتروني
 * @param {Object} params - معاملات الطلب
 */
function sendAlertEmail(params) {
  try {
    const { recipient, includeExpired, includeCritical, includeWarning } = params;
    if (!recipient) return createErrorResponse('البريد الإلكتروني المستلم مطلوب');

    const allRaw = Database.getAllSuppliers();
    const allSuppliers = allRaw.map(s => SupplierService._enrichSupplier(s));
    const thresholds = Config.getAlertThresholds();
    const allAlerts = AlertService._buildAlerts(allSuppliers, thresholds);

    const filtered = allAlerts.filter(a => {
      if (a.daysLeft < 0 && includeExpired) return true;
      if (a.daysLeft >= 0 && a.daysLeft <= thresholds.critical && includeCritical) return true;
      if (a.daysLeft > thresholds.critical && a.daysLeft <= thresholds.medium && includeWarning) return true;
      return false;
    });

    if (filtered.length === 0) {
      return { success: true, message: 'لا توجد تنبيهات لإرسالها بناءً على التصفية المحددة' };
    }

    let htmlBody = `
      <div dir="rtl" style="font-family: Arial, sans-serif; padding: 20px; background-color: #F8FAFC; color: #1E293B;">
        <h2 style="color: #1E40AF; border-bottom: 2px solid #E2E8F0; padding-bottom: 10px;">تقرير التنبيهات النشطة - نظام إدارة الموردين</h2>
        <p>مرحباً،</p>
        <p>هذا تقرير تلقائي بالتنبيهات الحالية الخاصة بصلاحية مستندات الموردين:</p>
        <table style="width: 100%; border-collapse: collapse; margin-top: 20px; background-color: #FFFFFF; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
          <thead>
            <tr style="background-color: #1E40AF; color: #FFFFFF; text-align: right;">
              <th style="padding: 12px; border: 1px solid #CBD5E1;">المورد</th>
              <th style="padding: 12px; border: 1px solid #CBD5E1;">الوثيقة</th>
              <th style="padding: 12px; border: 1px solid #CBD5E1;">تاريخ الانتهاء</th>
              <th style="padding: 12px; border: 1px solid #CBD5E1;">الأيام المتبقية</th>
              <th style="padding: 12px; border: 1px solid #CBD5E1;">الحالة</th>
            </tr>
          </thead>
          <tbody>
    `;

    filtered.forEach(a => {
      const statusColor = a.daysLeft < 0 ? '#DC2626' : a.daysLeft <= thresholds.critical ? '#EA580C' : '#CA8A04';
      const statusBg = a.daysLeft < 0 ? '#FEE2E2' : a.daysLeft <= thresholds.critical ? '#FFEDD5' : '#FEF9C3';
      
      htmlBody += `
        <tr>
          <td style="padding: 12px; border: 1px solid #E2E8F0;"><strong>${a.supplierName}</strong><br><small style="color: #64748B;">${a.supplierId}</small></td>
          <td style="padding: 12px; border: 1px solid #E2E8F0;">${a.documentLabel}</td>
          <td style="padding: 12px; border: 1px solid #E2E8F0;">${a.expiryDate}</td>
          <td style="padding: 12px; border: 1px solid #E2E8F0; color: ${statusColor}; font-weight: bold;">${a.daysLeft} يوم</td>
          <td style="padding: 12px; border: 1px solid #E2E8F0;"><span style="padding: 4px 8px; border-radius: 4px; background-color: ${statusBg}; color: ${statusColor}; font-size: 12px; font-weight: bold;">${a.urgencyLabel}</span></td>
        </tr>
      `;
    });

    htmlBody += `
          </tbody>
        </table>
        <p style="margin-top: 30px; font-size: 12px; color: #64748B; border-top: 1px solid #E2E8F0; padding-top: 10px;">تم إنشاء هذا التقرير تلقائياً بواسطة نظام إدارة الموردين.</p>
      </div>
    `;

    MailApp.sendEmail({
      to: recipient,
      subject: 'تقرير التنبيهات النشطة - نظام إدارة الموردين',
      htmlBody: htmlBody
    });

    return { success: true, message: 'تم إرسال البريد الإلكتروني بنجاح' };
  } catch (error) {
    Logger.log('❌ خطأ في sendAlertEmail: ' + error.message);
    return createErrorResponse('فشل إرسال البريد الإلكتروني: ' + error.message);
  }
}

/**
 * حفظ جدولة إرسال التقرير التلقائي
 * @param {Object} params - معاملات الجدولة
 */
function saveReportSchedule(params) {
  try {
    const { email, reportType, frequency } = params;
    if (!email) return createErrorResponse('البريد الإلكتروني مطلوب');
    
    const props = PropertiesService.getScriptProperties();
    props.setProperty('REPORT_SCHEDULE_' + email, JSON.stringify({
      email,
      reportType,
      frequency,
      savedAt: new Date().toISOString()
    }));
    
    return { success: true, message: 'تم حفظ جدولة التقرير بنجاح' };
  } catch (error) {
    Logger.log('❌ خطأ في saveReportSchedule: ' + error.message);
    return createErrorResponse('فشل حفظ الجدولة: ' + error.message);
  }
}

// ============================================================
// دوال مساعدة خاصة
// ============================================================

/**
 * بناء صفحة خطأ عند فشل التحميل الأولي
 * @param {string} errorMessage - رسالة الخطأ
 * @returns {HtmlOutput} - صفحة الخطأ
 */
function buildErrorPage(errorMessage) {
  const html = `
    <!DOCTYPE html>
    <html dir="rtl" lang="ar">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>خطأ في النظام</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
          font-family: 'Segoe UI', Tahoma, Arial, sans-serif;
          background: linear-gradient(135deg, #0F172A 0%, #1E293B 100%);
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #E2E8F0;
          direction: rtl;
        }
        .error-card {
          background: rgba(255,255,255,0.05);
          border: 1px solid rgba(255,255,255,0.1);
          border-radius: 20px;
          padding: 48px;
          text-align: center;
          max-width: 500px;
          backdrop-filter: blur(20px);
        }
        .error-icon { font-size: 72px; margin-bottom: 24px; }
        h1 { color: #F87171; font-size: 28px; margin-bottom: 12px; }
        p { color: #94A3B8; font-size: 16px; line-height: 1.6; }
        .error-detail {
          background: rgba(248,113,113,0.1);
          border: 1px solid rgba(248,113,113,0.3);
          border-radius: 10px;
          padding: 16px;
          margin-top: 20px;
          font-size: 13px;
          color: #FCA5A5;
          font-family: monospace;
          text-align: left;
          direction: ltr;
        }
      </style>
    </head>
    <body>
      <div class="error-card">
        <div class="error-icon">⚠️</div>
        <h1>تعذّر تحميل النظام</h1>
        <p>حدث خطأ أثناء تهيئة نظام إدارة الموردين.<br>يرجى التواصل مع مسؤول النظام.</p>
        <div class="error-detail">${errorMessage}</div>
      </div>
    </body>
    </html>
  `;
  return HtmlService.createHtmlOutput(html);
}

/**
 * إنشاء استجابة خطأ موحّدة
 * @param {string} message - رسالة الخطأ الرئيسية
 * @param {Array} [errors] - قائمة الأخطاء التفصيلية (اختياري)
 * @returns {Object} - كائن استجابة الخطأ
 */
function createErrorResponse(message, errors) {
  return {
    success: false,
    message: message,
    errors: errors || [],
    timestamp: new Date().toISOString()
  };
}

/**
 * الحصول على اسم الشركة من الإعدادات
 * @returns {string} - اسم الشركة
 */
function getCompanyName() {
  try {
    const props = PropertiesService.getScriptProperties();
    return props.getProperty('COMPANY_NAME') || CONFIG.APP.DEFAULT_COMPANY;
  } catch (e) {
    return CONFIG.APP.DEFAULT_COMPANY;
  }
}

/**
 * الحصول على معلومات المستخدم الحالي
 * @returns {Object} - بيانات المستخدم (الاسم والبريد الإلكتروني)
 */
function getCurrentUser() {
  try {
    const user = Session.getActiveUser();
    return {
      email: user.getEmail() || 'مستخدم غير محدد',
      name: user.getEmail() ? user.getEmail().split('@')[0] : 'مستخدم',
      role: getCurrentUserRole()
    };
  } catch (e) {
    return { email: '', name: 'مستخدم', role: 'Viewer' };
  }
}

/**
 * الحصول على صلاحية المستخدم الحالي (RBAC)
 * @returns {string} - الصلاحية ('Admin', 'Editor', 'Viewer')
 */
function getCurrentUserRole() {
  try {
    const userEmail = Session.getActiveUser().getEmail();
    const props = PropertiesService.getScriptProperties();
    const rolesStr = props.getProperty('USER_ROLES');
    if (rolesStr && userEmail) {
      const roles = JSON.parse(rolesStr);
      if (roles[userEmail]) return roles[userEmail];
    }
    // الافتراضي مدير للمالك
    return 'Admin'; 
  } catch (e) {
    return 'Admin';
  }
}

/**
 * التحقق من إمكانية تنفيذ العملية بناءً على الصلاحية
 * @param {string} action - اسم العملية
 * @param {string} role - صلاحية المستخدم
 * @returns {boolean} - مسموح أم لا
 */
function checkAuthorization(action, role) {
  const permissions = {
    'Admin': ['*'],
    'Editor': [
      'getSuppliers', 'getSupplierById', 'getAlerts', 'getDashboardData', 
      'globalSearch', 'getFormOptions', 'getAuditLog',
      'addSupplier', 'updateSupplier', 'updateStatus', 'renewDocument', 
      'dismissAlert', 'exportSuppliers', 'exportSupplierProfile', 'generateReport'
    ],
    'Viewer': [
      'getSuppliers', 'getSupplierById', 'getAlerts', 'getDashboardData', 
      'globalSearch', 'getFormOptions', 'getAuditLog', 
      'exportSuppliers', 'exportSupplierProfile', 'generateReport'
    ]
  };

  if (role === 'Admin') return true;
  
  const allowedActions = permissions[role] || permissions['Viewer'];
  return allowedActions.includes(action);
}

// ============================================================
// دوال الإعداد الأولي للنظام (تُشغَّل مرة واحدة)
// ============================================================

/**
 * إعداد النظام لأول مرة: إنشاء جداول البيانات والإعدادات الافتراضية
 * يُشغَّل يدوياً من محرر Apps Script مرة واحدة عند النشر
 */
function setupSystem() {
  try {
    Logger.log('🚀 بدء إعداد النظام...');

    // تهيئة قاعدة البيانات
    Database.initializeDatabase();

    // حفظ الإعدادات الافتراضية
    Config.initializeDefaultSettings();

    Logger.log('✅ تم إعداد النظام بنجاح!');

    return {
      success: true,
      message: 'تم إعداد النظام بنجاح. الرجاء إعادة تشغيل التطبيق.'
    };
  } catch (error) {
    Logger.log('❌ فشل إعداد النظام: ' + error.message);
    throw new Error('فشل إعداد النظام: ' + error.message);
  }
}

/**
 * إعادة تعيين بيانات النظام (تُستخدم للاختبار فقط)
 * تحذير: ستحذف جميع البيانات الموجودة!
 */
function resetSystemData() {
  const ui = SpreadsheetApp.getUi();
  const response = ui.alert(
    '⚠️ تحذير',
    'هذا الإجراء سيحذف جميع بيانات الموردين. هل أنت متأكد؟',
    ui.ButtonSet.YES_NO
  );

  if (response === ui.Button.YES) {
    Database.clearAllData();
    Logger.log('🔄 تم إعادة تعيين البيانات');
  }
}
