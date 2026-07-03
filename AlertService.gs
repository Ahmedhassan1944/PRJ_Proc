/**
 * ============================================================
 * نظام إدارة الموردين ومتابعة صلاحية الوثائق
 * ============================================================
 * الملف: AlertService.gs
 * الوصف: خدمة التنبيهات — تجمع وتصنّف جميع التنبيهات المتعلقة
 *         بانتهاء الوثائق، وتدعم إخفاءها بعد المراجعة،
 *         وتوفّر بيانات التقويم الشهري لعرض مواعيد الانتهاء.
 * الإصدار: 1.0.0
 * ============================================================
 */

'use strict';

// ============================================================
// كائن خدمة التنبيهات الرئيسي
// ============================================================

const AlertService = {

  // ============================================================
  // الدالة الرئيسية — جلب جميع التنبيهات مصنّفة
  // ============================================================

  /**
   * جلب وتصنيف جميع التنبيهات النشطة
   * تُصنَّف إلى 4 فئات: منتهية / خلال 7 أيام / خلال 15 يوم / خلال 30 يوم
   * @returns {Object} { success, alerts{}, summary{}, dismissedCount }
   */
  getAlerts() {
    try {
      // ── 1. قراءة جميع بيانات الموردين ──────────────────────
      const allRaw       = Database.getAllSuppliers();
      const allSuppliers = allRaw.map(s => SupplierService._enrichSupplier(s));

      // ── 2. جلب قائمة التنبيهات المُخفاة ────────────────────
      const dismissedIds = Database.getDismissedAlertIds();

      // ── 3. حدود التنبيه من الإعدادات ────────────────────────
      const thresholds = Config.getAlertThresholds();

      // ── 4. بناء قائمة التنبيهات الكاملة ─────────────────────
      const allAlerts = this._buildAlerts(allSuppliers, thresholds);

      // ── 5. استبعاد التنبيهات المُخفاة ───────────────────────
      const activeAlerts    = allAlerts.filter(a => !dismissedIds.has(a.id));
      const dismissedCount  = allAlerts.length - activeAlerts.length;

      // ── 6. تصنيف التنبيهات النشطة ───────────────────────────
      const categorized = this._categorizeAlerts(activeAlerts, thresholds);

      // ── 7. الملخص الإحصائي ──────────────────────────────────
      const summary = this._getAlertSummary(categorized, allSuppliers.length);

      Logger.log('✅ AlertService.getAlerts: ' + activeAlerts.length + ' تنبيه نشط');

      return {
        success:        true,
        alerts:         categorized,
        summary:        summary,
        dismissedCount: dismissedCount,
        totalSuppliers: allSuppliers.length,
        thresholds:     thresholds,
        generatedAt:    new Date().toISOString(),
      };

    } catch (error) {
      Logger.log('❌ AlertService.getAlerts: ' + error.message);
      return {
        success: false,
        message: 'فشل تحميل التنبيهات: ' + error.message,
      };
    }
  },

  // ============================================================
  // بناء قائمة التنبيهات
  // ============================================================

  /**
   * بناء تنبيه لكل وثيقة تستحق التنبيه
   * كل مورد قد يولّد تنبيهين: واحد للسجل التجاري وآخر للبطاقة الضريبية
   * @param {Array} suppliers - قائمة الموردين المُثراة
   * @param {Object} thresholds - حدود التنبيه
   * @returns {Array} - قائمة كائنات التنبيهات
   * @private
   */
  _buildAlerts(suppliers, thresholds) {
    const alerts = [];

    suppliers.forEach(supplier => {
      // ── تنبيه السجل التجاري ──────────────────────────────
      if (supplier.commercialRegDaysLeft !== null &&
          supplier.commercialRegDaysLeft <= thresholds.medium) {

          const cfg = this._getUrgencyConfig(supplier.commercialRegDaysLeft, thresholds);

        alerts.push({
          id:             this._generateAlertId(supplier.supplierId, 'CR', supplier.commercialRegExpiryFmt),
          supplierId:     supplier.supplierId,
          supplierName:   supplier.supplierName,
          region:         supplier.region,
          phone:          supplier.phone,
          status:         supplier.status,
          statusIcon:     supplier.statusIcon,
          documentType:   'commercialReg',
          documentLabel:  'السجل التجاري',
          documentIcon:   'business',
          expiryDate:     supplier.commercialRegExpiryFmt,
          daysLeft:       supplier.commercialRegDaysLeft,
          daysLabel:      supplier.commercialRegStatusLabel,
          urgency:        cfg.urgency,
          urgencyLabel:   cfg.urgencyLabel,
          urgencyColor:   cfg.color,
          urgencyBg:      cfg.bg,
          urgencyIcon:    cfg.icon,
          sortKey:        supplier.commercialRegDaysLeft,
        });
      }

      // ── تنبيه البطاقة الضريبية ────────────────────────────
      if (supplier.taxCardExpiry &&
          supplier.taxCardDaysLeft !== null &&
          supplier.taxCardDaysLeft <= thresholds.medium) {

          const cfg = this._getUrgencyConfig(supplier.taxCardDaysLeft, thresholds);

        alerts.push({
          id:             this._generateAlertId(supplier.supplierId, 'TC', supplier.taxCardExpiryFmt),
          supplierId:     supplier.supplierId,
          supplierName:   supplier.supplierName,
          region:         supplier.region,
          phone:          supplier.phone,
          status:         supplier.status,
          statusIcon:     supplier.statusIcon,
          documentType:   'taxCard',
          documentLabel:  'البطاقة الضريبية',
          documentIcon:   'receipt_long',
          expiryDate:     supplier.taxCardExpiryFmt,
          daysLeft:       supplier.taxCardDaysLeft,
          daysLabel:      supplier.taxCardStatusLabel,
          urgency:        cfg.urgency,
          urgencyLabel:   cfg.urgencyLabel,
          urgencyColor:   cfg.color,
          urgencyBg:      cfg.bg,
          urgencyIcon:    cfg.icon,
          sortKey:        supplier.taxCardDaysLeft,
        });
      }
    });

    // ترتيب تصاعدي (الأقرب انتهاءً أولاً)
    return alerts.sort((a, b) => a.sortKey - b.sortKey);
  },

  /**
   * تصنيف قائمة التنبيهات إلى 4 فئات
   * @param {Array} alerts - قائمة التنبيهات النشطة
   * @param {Object} thresholds - حدود التنبيه
   * @returns {Object} - التنبيهات مُصنَّفة
   * @private
   */
  _categorizeAlerts(alerts, thresholds) {
    return {
      // منتهية الصلاحية (أيام سالبة)
      expired: {
        label:  'وثائق منتهية الصلاحية',
        icon:   'error',
        color:  '#DC2626',
        bg:     '#FEE2E2',
        items:  alerts.filter(a => a.daysLeft < 0),
        count:  alerts.filter(a => a.daysLeft < 0).length,
      },
      // تنتهي خلال حد التنبيه الحرج (افتراضي 7 أيام)
      critical: {
        label:  `تنتهي خلال ${thresholds.critical} أيام`,
        icon:   'warning',
        color:  '#EA580C',
        bg:     '#FFEDD5',
        items:  alerts.filter(a => a.daysLeft >= 0 && a.daysLeft <= thresholds.critical),
        count:  alerts.filter(a => a.daysLeft >= 0 && a.daysLeft <= thresholds.critical).length,
      },
      // تنتهي بين الحد الحرج والعالي (افتراضي 8-15 يوم)
      high: {
        label:  `تنتهي خلال ${thresholds.high} يوماً`,
        icon:   'notifications_active',
        color:  '#D97706',
        bg:     '#FEF3C7',
        items:  alerts.filter(a => a.daysLeft > thresholds.critical && a.daysLeft <= thresholds.high),
        count:  alerts.filter(a => a.daysLeft > thresholds.critical && a.daysLeft <= thresholds.high).length,
      },
      // تنتهي بين الحد العالي والمتوسط (افتراضي 16-30 يوم)
      medium: {
        label:  `تنتهي خلال ${thresholds.medium} يوماً`,
        icon:   'notifications',
        color:  '#CA8A04',
        bg:     '#FEF9C3',
        items:  alerts.filter(a => a.daysLeft > thresholds.high && a.daysLeft <= thresholds.medium),
        count:  alerts.filter(a => a.daysLeft > thresholds.high && a.daysLeft <= thresholds.medium).length,
      },
    };
  },

  // ============================================================
  // إخفاء تنبيه
  // ============================================================

  /**
   * إخفاء تنبيه بعد مراجعته من قِبل المستخدم
   * يُخزَّن معرّف التنبيه في ورقة "التنبيهات المخفية"
   * @param {string} alertId - معرّف التنبيه
   * @returns {Object} { success, message }
   */
  dismissAlert(alertId) {
    try {
      if (!alertId || String(alertId).trim() === '') {
        return { success: false, message: 'معرّف التنبيه مطلوب' };
      }

      // التحقق من أن التنبيه غير مُخفى مسبقاً
      const dismissedIds = Database.getDismissedAlertIds();
      if (dismissedIds.has(String(alertId).trim())) {
        return { success: true, message: 'التنبيه مُخفى مسبقاً' };
      }

      // تسجيل الإخفاء في قاعدة البيانات
      Database.dismissAlert(String(alertId).trim());

      Logger.log('✅ تم إخفاء التنبيه: ' + alertId);

      return {
        success: true,
        message: 'تم إخفاء التنبيه بنجاح',
        alertId: alertId,
      };

    } catch (error) {
      Logger.log('❌ AlertService.dismissAlert: ' + error.message);
      return {
        success: false,
        message: 'فشل إخفاء التنبيه: ' + error.message,
      };
    }
  },

  // ============================================================
  // بيانات التقويم الشهري
  // ============================================================

  /**
   * بناء بيانات التقويم الشهري لعرض مواعيد انتهاء الوثائق
   * @param {number} year  - السنة (مثال: 2026)
   * @param {number} month - الشهر (1-12)
   * @returns {Object} - بيانات التقويم الكاملة
   */
  getCalendarData(year, month) {
    try {
      // التحقق من صحة المدخلات
      const y = Number(year)  || new Date().getFullYear();
      const m = Number(month) || (new Date().getMonth() + 1);

      if (m < 1 || m > 12) {
        return { success: false, message: 'رقم الشهر يجب أن يكون بين 1 و12' };
      }

      // ── 1. قراءة بيانات الموردين ─────────────────────────
      const allRaw       = Database.getAllSuppliers();
      const allSuppliers = allRaw.map(s => SupplierService._enrichSupplier(s));
      const thresholds   = Config.getAlertThresholds();

      // ── 2. تجميع أحداث الشهر المحدد ──────────────────────
      const events = this._collectMonthEvents(allSuppliers, y, m, thresholds);

      // ── 3. بناء بنية التقويم (الأسابيع والأيام) ──────────
      const calendarDays = this._buildCalendarDays(y, m, events);

      // ── 4. معلومات الشهر ──────────────────────────────────
      const monthDate = new Date(y, m - 1, 1);
      const monthInfo = {
        year,
        month,
        monthName:     monthDate.toLocaleDateString('ar-OM', { month: 'long', year: 'numeric' }),
        monthNameShort:monthDate.toLocaleDateString('ar-OM', { month: 'long' }),
        totalEvents:   events.length,
        expiredCount:  events.filter(e => e.daysLeft < 0).length,
        criticalCount: events.filter(e => e.daysLeft >= 0 && e.daysLeft <= thresholds.critical).length,
        // التنقل بين الأشهر
        prevMonth:     this._getAdjacentMonth(y, m, -1),
        nextMonth:     this._getAdjacentMonth(y, m, +1),
      };

      Logger.log('✅ التقويم: ' + events.length + ' حدث في ' + monthInfo.monthName);

      return {
        success:     true,
        monthInfo,
        calendarDays,
        events:      events.sort((a, b) => a.day - b.day),
        weekdayHeaders: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
      };

    } catch (error) {
      Logger.log('❌ AlertService.getCalendarData: ' + error.message);
      return {
        success: false,
        message: 'فشل تحميل بيانات التقويم: ' + error.message,
      };
    }
  },

  /**
   * تجميع جميع أحداث الانتهاء في شهر محدد
   * @param {Array} suppliers - الموردون المُثراة
   * @param {number} year
   * @param {number} month
   * @param {Object} thresholds
   * @returns {Array} - الأحداث
   * @private
   */
  _collectMonthEvents(suppliers, year, month, thresholds) {
    const events = [];

    suppliers.forEach(supplier => {
      // ── السجل التجاري ────────────────────────────────────
      if (supplier.commercialRegExpiry) {
        const expiry = supplier.commercialRegExpiry instanceof Date
          ? supplier.commercialRegExpiry
          : new Date(supplier.commercialRegExpiry);

        if (!isNaN(expiry.getTime()) &&
            expiry.getFullYear() === year &&
            expiry.getMonth() + 1 === month) {

          const cfg = this._getUrgencyConfig(supplier.commercialRegDaysLeft, thresholds);

          events.push({
            id:            this._generateAlertId(supplier.supplierId, 'CR', supplier.commercialRegExpiryFmt),
            supplierId:    supplier.supplierId,
            supplierName:  supplier.supplierName,
            region:        supplier.region,
            documentType:  'commercialReg',
            documentLabel: 'السجل التجاري',
            documentIcon:  'business',
            day:           expiry.getDate(),
            expiryDate:    supplier.commercialRegExpiryFmt,
            daysLeft:      supplier.commercialRegDaysLeft,
            urgency:       cfg.urgency,
            urgencyColor:  cfg.color,
            urgencyBg:     cfg.bg,
            urgencyIcon:   cfg.icon,
            urgencyLabel:  cfg.urgencyLabel,
          });
        }
      }

      // ── البطاقة الضريبية ──────────────────────────────────
      if (supplier.taxCardExpiry) {
        const expiry = supplier.taxCardExpiry instanceof Date
          ? supplier.taxCardExpiry
          : new Date(supplier.taxCardExpiry);

        if (!isNaN(expiry.getTime()) &&
            expiry.getFullYear() === year &&
            expiry.getMonth() + 1 === month) {

          const cfg = this._getUrgencyConfig(supplier.taxCardDaysLeft, thresholds);

          events.push({
            id:            this._generateAlertId(supplier.supplierId, 'TC', supplier.taxCardExpiryFmt),
            supplierId:    supplier.supplierId,
            supplierName:  supplier.supplierName,
            region:        supplier.region,
            documentType:  'taxCard',
            documentLabel: 'البطاقة الضريبية',
            documentIcon:  'receipt_long',
            day:           expiry.getDate(),
            expiryDate:    supplier.taxCardExpiryFmt,
            daysLeft:      supplier.taxCardDaysLeft,
            urgency:       cfg.urgency,
            urgencyColor:  cfg.color,
            urgencyBg:     cfg.bg,
            urgencyIcon:   cfg.icon,
            urgencyLabel:  cfg.urgencyLabel,
          });
        }
      }
    });

    return events;
  },

  /**
   * بناء بنية التقويم — مصفوفة أسابيع تحتوي على أيام
   * @param {number} year
   * @param {number} month
   * @param {Array} events - أحداث الشهر
   * @returns {Array} - مصفوفة الأسابيع
   * @private
   */
  _buildCalendarDays(year, month, events) {
    // أول يوم في الشهر وآخر يوم
    const firstDay   = new Date(year, month - 1, 1);
    const lastDay    = new Date(year, month, 0);
    const totalDays  = lastDay.getDate();
    const startDow   = firstDay.getDay(); // 0=الأحد, 6=السبت

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // بناء خريطة الأحداث حسب اليوم
    const eventsByDay = {};
    events.forEach(event => {
      const d = event.day;
      if (!eventsByDay[d]) eventsByDay[d] = [];
      eventsByDay[d].push(event);
    });

    // بناء مصفوفة الأيام
    const days = [];

    // أيام فارغة في البداية (من الأسبوع السابق)
    for (let i = 0; i < startDow; i++) {
      days.push({ day: null, isCurrentMonth: false, events: [] });
    }

    // أيام الشهر الحالي
    for (let d = 1; d <= totalDays; d++) {
      const dayDate = new Date(year, month - 1, d);
      const dayEvents = eventsByDay[d] || [];

      // تحديد أعلى مستوى إلحاح في هذا اليوم
      let highlightColor = null;
      let highlightBg    = null;
      if (dayEvents.length > 0) {
        const urgencyPriority = { EXPIRED: 4, CRITICAL: 3, HIGH: 2, MEDIUM: 1 };
        const worst = dayEvents.reduce((acc, ev) => {
          const p = urgencyPriority[ev.urgency] || 0;
          return p > (urgencyPriority[acc.urgency] || 0) ? ev : acc;
        }, dayEvents[0]);
        highlightColor = worst.urgencyColor;
        highlightBg    = worst.urgencyBg;
      }

      days.push({
        day:            d,
        isCurrentMonth: true,
        isToday:        dayDate.getTime() === today.getTime(),
        isWeekend:      dayDate.getDay() === 5 || dayDate.getDay() === 6,
        events:         dayEvents,
        eventCount:     dayEvents.length,
        hasEvents:      dayEvents.length > 0,
        highlightColor,
        highlightBg,
      });
    }

    // إكمال الأسبوع الأخير بأيام فارغة
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 0; i < remaining; i++) {
      days.push({ day: null, isCurrentMonth: false, events: [] });
    }

    // تقسيم إلى أسابيع (كل 7 أيام)
    const weeks = [];
    for (let i = 0; i < days.length; i += 7) {
      weeks.push(days.slice(i, i + 7));
    }

    return weeks;
  },

  // ============================================================
  // ملخص إحصائي للتنبيهات
  // ============================================================

  /**
   * بناء ملخص إحصائي لصفحة التنبيهات
   * @param {Object} categorized - التنبيهات المُصنَّفة
   * @param {number} totalSuppliers - إجمالي الموردين
   * @returns {Object}
   * @private
   */
  _getAlertSummary(categorized, totalSuppliers) {
    const totalAlerts =
      categorized.expired.count  +
      categorized.critical.count +
      categorized.high.count     +
      categorized.medium.count;

    // الموردون المتأثرون (فريدون — بدون تكرار)
    const allItems = [
      ...categorized.expired.items,
      ...categorized.critical.items,
      ...categorized.high.items,
      ...categorized.medium.items,
    ];
    const affectedSupplierIds = new Set(allItems.map(a => a.supplierId));

    return {
      totalAlerts,
      affectedSuppliers:    affectedSupplierIds.size,
      safeSuppliers:        totalSuppliers - affectedSupplierIds.size,
      expiredCount:         categorized.expired.count,
      criticalCount:        categorized.critical.count,
      highCount:            categorized.high.count,
      mediumCount:          categorized.medium.count,
      needsImmediateAction: categorized.expired.count + categorized.critical.count,
      alertPercentage:      totalSuppliers > 0
        ? Math.round((affectedSupplierIds.size / totalSuppliers) * 100)
        : 0,
    };
  },

  // ============================================================
  // دوال مساعدة
  // ============================================================

  /**
   * توليد معرّف فريد لكل تنبيه
   * الصيغة: ALERT-{supplierId}-{docType}-{DDMMYYYY}
   * بهذا الشكل، تنتهي صلاحية الإخفاء تلقائياً عند تجديد الوثيقة (تغيّر التاريخ)
   * @param {string} supplierId - رقم المورد
   * @param {string} docType - نوع الوثيقة ('CR' | 'TC')
   * @param {string} expiryDateStr - تاريخ الانتهاء المنسق
   * @returns {string}
   * @private
   */
  _generateAlertId(supplierId, docType, expiryDateStr) {
    const cleanedDate = String(expiryDateStr || '').replace(/\D/g, ''); // 31/12/2026 -> 31122026
    return `ALERT-${supplierId}-${docType}-${cleanedDate}`;
  },

  /**
   * الحصول على إعدادات مستوى الإلحاح بناءً على عدد الأيام
   * @param {number} daysLeft - عدد الأيام المتبقية
   * @param {Object} thresholds - حدود التنبيه
   * @returns {Object} - { urgency, urgencyLabel, color, bg, icon }
   * @private
   */
  _getUrgencyConfig(daysLeft, thresholds) {
    if (daysLeft < 0) {
      return {
        urgency:      'EXPIRED',
        urgencyLabel: 'منتهية الصلاحية',
        color:        '#DC2626',
        bg:           '#FEE2E2',
        border:       '#FECACA',
        icon:         'error',
        priority:     4,
      };
    }
    if (daysLeft <= thresholds.critical) {
      return {
        urgency:      'CRITICAL',
        urgencyLabel: 'حرجة — تنبيه عاجل',
        color:        '#EA580C',
        bg:           '#FFEDD5',
        border:       '#FED7AA',
        icon:         'warning',
        priority:     3,
      };
    }
    if (daysLeft <= thresholds.high) {
      return {
        urgency:      'HIGH',
        urgencyLabel: 'تحذير — قريبة الانتهاء',
        color:        '#D97706',
        bg:           '#FEF3C7',
        border:       '#FDE68A',
        icon:         'notifications_active',
        priority:     2,
      };
    }
    return {
      urgency:      'MEDIUM',
      urgencyLabel: 'متابعة — انتبه لها',
      color:        '#CA8A04',
      bg:           '#FEF9C3',
      border:       '#FEF08A',
      icon:         'notifications',
      priority:     1,
    };
  },

  /**
   * حساب بيانات الشهر السابق أو التالي للتنقل في التقويم
   * @param {number} year
   * @param {number} month
   * @param {number} offset - +1 للتالي، -1 للسابق
   * @returns {Object} { year, month, label }
   * @private
   */
  _getAdjacentMonth(year, month, offset) {
    const d = new Date(year, month - 1 + offset, 1);
    return {
      year:  d.getFullYear(),
      month: d.getMonth() + 1,
      label: d.toLocaleDateString('ar-OM', { month: 'long', year: 'numeric' }),
    };
  },

};
