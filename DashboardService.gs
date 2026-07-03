/**
 * ============================================================
 * نظام إدارة الموردين ومتابعة صلاحية الوثائق
 * ============================================================
 * الملف: DashboardService.gs
 * الوصف: خدمة لوحة التحكم — تجمع جميع البيانات الإحصائية
 *         والمخططات البيانية ومؤشرات KPI في استدعاء واحد
 *         فعّال لتقليل عدد القراءات من Google Sheets.
 * الإصدار: 1.0.0
 * ============================================================
 */

'use strict';

// ============================================================
// كائن خدمة لوحة التحكم
// ============================================================

const DashboardService = {

  // ============================================================
  // الدالة الرئيسية — تجمع كل بيانات لوحة التحكم
  // ============================================================

  /**
   * تجميع جميع بيانات لوحة التحكم في استدعاء واحد
   * يقرأ البيانات مرة واحدة ثم يشتق منها كل الإحصائيات
   * @returns {Object} - كائن شامل لجميع بيانات Dashboard
   */
  getDashboardData() {
    try {
      const startTime = new Date().getTime();

      // ── 1. قراءة جميع البيانات دفعة واحدة ─────────────────
      const allRaw      = Database.getAllSuppliers();
      const allSuppliers = allRaw.map(s => SupplierService._enrichSupplier(s));
      const total        = allSuppliers.length;

      // ── 2. إعدادات النظام (لحدود التنبيه) ─────────────────
      const thresholds = Config.getAlertThresholds();

      // ── 3. بناء جميع مكونات لوحة التحكم ───────────────────
      const data = {
        success:       true,
        generatedAt:   new Date().toISOString(),
        totalSuppliers: total,

        // بطاقات KPI الرئيسية
        kpiCards:      this._getKPICards(allSuppliers, thresholds),

        // مؤشر الـ 30 يوم (المميز)
        expiringIn30:  this._getExpiringIn30Days(allSuppliers, thresholds),

        // المخططات البيانية
        charts: {
          byRegion:       this._getChartByRegion(allSuppliers),
          bySpecialty:    this._getChartBySpecialty(allSuppliers),
          byStatus:       this._getChartByStatus(allSuppliers),
          byDocHealth:    this._getChartByDocumentHealth(allSuppliers, thresholds),
          monthlyTrend:   this._getMonthlyTrend(allSuppliers),
        },

        // أحدث الموردين المضافين
        recentSuppliers: this._getRecentSuppliers(allSuppliers),

        // موردون تنتهي وثائقهم قريباً (لعرضها في Dashboard)
        expiringSuppliers: this._getExpiringSuppliers(allSuppliers, thresholds),

        // ملخص النشاط من سجل التدقيق
        activitySummary: this._getActivitySummary(),

        // وقت الاستجابة
        responseTimeMs: new Date().getTime() - startTime,
      };

      Logger.log('✅ DashboardService: تم تجميع البيانات في ' + data.responseTimeMs + 'ms');
      return data;

    } catch (error) {
      Logger.log('❌ DashboardService.getDashboardData: ' + error.message);
      return {
        success: false,
        message: 'فشل تحميل بيانات لوحة التحكم: ' + error.message,
      };
    }
  },

  // ============================================================
  // بطاقات KPI الست الرئيسية
  // ============================================================

  /**
   * بناء بطاقات KPI الست للعرض في أعلى لوحة التحكم
   * @param {Array} suppliers - قائمة الموردين المُثراة
   * @param {Object} thresholds - حدود التنبيه
   * @returns {Array} - مصفوفة بطاقات KPI
   * @private
   */
  _getKPICards(suppliers, thresholds) {
    const total          = suppliers.length;
    const active         = suppliers.filter(s => s.status === 'نشط').length;
    const suspended      = suppliers.filter(s => s.status === 'موقوف').length;
    const underReview    = suppliers.filter(s => s.status === 'تحت المراجعة').length;
    const expiredStatus  = suppliers.filter(s => s.status === 'مستندات منتهية').length;

    // الموردون ذوو وثائق منتهية فعلياً (بحسب التاريخ)
    const expiredDocs    = suppliers.filter(s => s.hasExpiredDocs).length;

    // الموردون ذوو وثائق ستنتهي خلال 30 يوماً
    const expiring30     = suppliers.filter(s =>
      (s.commercialRegDaysLeft !== null && s.commercialRegDaysLeft >= 0 && s.commercialRegDaysLeft <= thresholds.medium) ||
      (s.taxCardDaysLeft       !== null && s.taxCardDaysLeft >= 0       && s.taxCardDaysLeft <= thresholds.medium)
    ).length;

    // الموردون ذوو وثائق ستنتهي خلال 7 أيام
    const expiring7      = suppliers.filter(s =>
      (s.commercialRegDaysLeft !== null && s.commercialRegDaysLeft >= 0 && s.commercialRegDaysLeft <= thresholds.critical) ||
      (s.taxCardDaysLeft       !== null && s.taxCardDaysLeft >= 0       && s.taxCardDaysLeft <= thresholds.critical)
    ).length;

    // المسجلون في ضريبة القيمة المضافة
    const vatRegistered  = suppliers.filter(s => s.vatRegistered === 'نعم').length;

    return [
      {
        id:          'total',
        title:       'إجمالي الموردين',
        value:       total,
        subtitle:    'مورد مسجل في النظام',
        icon:        'groups',
        color:       '#1E40AF',
        gradient:    'linear-gradient(135deg, #1E40AF, #3B82F6)',
        trend:       null,
        alertLevel:  'info',
      },
      {
        id:          'active',
        title:       'الموردون النشطون',
        value:       active,
        subtitle:    `${total > 0 ? Math.round((active / total) * 100) : 0}% من الإجمالي`,
        icon:        'check_circle',
        color:       '#16A34A',
        gradient:    'linear-gradient(135deg, #16A34A, #22C55E)',
        trend:       total > 0 ? Math.round((active / total) * 100) : 0,
        alertLevel:  'success',
      },
      {
        id:          'suspended',
        title:       'الموردون الموقوفون',
        value:       suspended + underReview,
        subtitle:    `${suspended} موقوف | ${underReview} تحت المراجعة`,
        icon:        'pause_circle',
        color:       '#D97706',
        gradient:    'linear-gradient(135deg, #D97706, #F59E0B)',
        trend:       null,
        alertLevel:  suspended > 0 ? 'warning' : 'info',
      },
      {
        id:          'expiredDocs',
        title:       'وثائق منتهية الصلاحية',
        value:       expiredDocs,
        subtitle:    expiredDocs > 0 ? '⚠️ تحتاج إجراء فوري' : '✅ لا توجد وثائق منتهية',
        icon:        'warning',
        color:       '#DC2626',
        gradient:    'linear-gradient(135deg, #DC2626, #EF4444)',
        trend:       null,
        alertLevel:  expiredDocs > 0 ? 'danger' : 'success',
        pulse:       expiredDocs > 0,
      },
      {
        id:          'expiring7',
        title:       'تنتهي خلال 7 أيام',
        value:       expiring7,
        subtitle:    expiring7 > 0 ? '🔴 تنبيه عاجل' : '✅ لا يوجد',
        icon:        'schedule',
        color:       '#EA580C',
        gradient:    'linear-gradient(135deg, #EA580C, #F97316)',
        trend:       null,
        alertLevel:  expiring7 > 0 ? 'critical' : 'success',
        pulse:       expiring7 > 0,
      },
      {
        id:          'expiring30',
        title:       'تنتهي خلال 30 يوماً',
        value:       expiring30,
        subtitle:    `${vatRegistered} مورد مسجل في ضريبة القيمة المضافة`,
        icon:        'event',
        color:       '#7C3AED',
        gradient:    'linear-gradient(135deg, #7C3AED, #8B5CF6)',
        trend:       null,
        alertLevel:  expiring30 > 5 ? 'warning' : 'info',
      },
    ];
  },

  // ============================================================
  // مؤشر الـ 30 يوم المميز (KPI البصري)
  // ============================================================

  /**
   * بناء مؤشر KPI المميز لموردين تنتهي وثائقهم خلال 30 يوماً
   * يُعرض كـ Widget بارز في لوحة التحكم
   * @param {Array} suppliers - قائمة الموردين المُثراة
   * @param {Object} thresholds - حدود التنبيه
   * @returns {Object} - بيانات مؤشر KPI المميز
   * @private
   */
  _getExpiringIn30Days(suppliers, thresholds) {
    const expiring = suppliers.filter(s =>
      (s.commercialRegDaysLeft !== null && s.commercialRegDaysLeft >= 0 && s.commercialRegDaysLeft <= thresholds.medium) ||
      (s.taxCardDaysLeft       !== null && s.taxCardDaysLeft >= 0       && s.taxCardDaysLeft <= thresholds.medium)
    );

    // تصنيف حسب الإلحاحية
    const critical = expiring.filter(s =>
      (s.commercialRegDaysLeft !== null && s.commercialRegDaysLeft >= 0 && s.commercialRegDaysLeft <= thresholds.critical) ||
      (s.taxCardDaysLeft       !== null && s.taxCardDaysLeft >= 0       && s.taxCardDaysLeft <= thresholds.critical)
    ).length;

    const high = expiring.filter(s =>
      (s.commercialRegDaysLeft !== null && s.commercialRegDaysLeft > thresholds.critical && s.commercialRegDaysLeft <= thresholds.high) ||
      (s.taxCardDaysLeft       !== null && s.taxCardDaysLeft > thresholds.critical       && s.taxCardDaysLeft <= thresholds.high)
    ).length;

    const medium = expiring.length - critical - high;

    // حساب النسبة المئوية من الإجمالي
    const total      = suppliers.length;
    const percentage = total > 0 ? Math.round((expiring.length / total) * 100) : 0;

    return {
      total:      expiring.length,
      critical:   critical,
      high:       high,
      medium:     medium,
      percentage: percentage,
      // أبرز 5 موردين للعرض المباشر في المؤشر
      topItems:   expiring
        .sort((a, b) => {
          const aMin = Math.min(
            a.commercialRegDaysLeft !== null ? a.commercialRegDaysLeft : 9999,
            a.taxCardDaysLeft       !== null ? a.taxCardDaysLeft       : 9999
          );
          const bMin = Math.min(
            b.commercialRegDaysLeft !== null ? b.commercialRegDaysLeft : 9999,
            b.taxCardDaysLeft       !== null ? b.taxCardDaysLeft       : 9999
          );
          return aMin - bMin;
        })
        .slice(0, 5)
        .map(s => ({
          supplierId:   s.supplierId,
          supplierName: s.supplierName,
          region:       s.region,
          commercialRegDaysLeft: s.commercialRegDaysLeft,
          taxCardDaysLeft:       s.taxCardDaysLeft,
          worstDays: Math.min(
            s.commercialRegDaysLeft !== null ? s.commercialRegDaysLeft : 9999,
            s.taxCardDaysLeft       !== null ? s.taxCardDaysLeft       : 9999
          ),
        })),
    };
  },

  // ============================================================
  // المخططات البيانية
  // ============================================================

  /**
   * بيانات المخطط: توزيع الموردين حسب المنطقة
   * @param {Array} suppliers
   * @returns {Object} { labels[], data[], colors[] }
   * @private
   */
  _getChartByRegion(suppliers) {
    const counts = {};
    suppliers.forEach(s => {
      const region = s.region || 'غير محدد';
      counts[region] = (counts[region] || 0) + 1;
    });

    // ترتيب تنازلي
    const sorted  = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const labels  = sorted.map(([k]) => k);
    const data    = sorted.map(([, v]) => v);

    // ألوان متدرجة لكل منطقة
    const palette = [
      '#1E40AF', '#1D4ED8', '#2563EB', '#3B82F6', '#60A5FA',
      '#7C3AED', '#8B5CF6', '#A78BFA', '#06B6D4', '#0891B2',
      '#0D9488', '#10B981',
    ];

    return {
      type:   'bar',
      title:  'الموردون حسب المنطقة',
      labels,
      data,
      colors: labels.map((_, i) => palette[i % palette.length]),
      total:  suppliers.length,
    };
  },

  /**
   * بيانات المخطط: توزيع الموردين حسب فئة التخصص (Donut Chart)
   * @param {Array} suppliers
   * @returns {Object}
   * @private
   */
  _getChartBySpecialty(suppliers) {
    const counts = {};
    suppliers.forEach(s => {
      const cat = s.specialtyCategory || 'غير محدد';
      counts[cat] = (counts[cat] || 0) + 1;
    });

    // أكثر 8 فئات شيوعاً + تجميع الباقي في "أخرى"
    const sorted  = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const top8    = sorted.slice(0, 8);
    const rest    = sorted.slice(8);
    const restSum = rest.reduce((sum, [, v]) => sum + v, 0);

    const finalData = restSum > 0
      ? [...top8, ['أخرى', restSum]]
      : top8;

    const palette = [
      '#1E40AF', '#7C3AED', '#06B6D4', '#10B981', '#F59E0B',
      '#EF4444', '#EC4899', '#8B5CF6', '#6B7280',
    ];

    return {
      type:   'doughnut',
      title:  'الموردون حسب فئة التخصص',
      labels: finalData.map(([k]) => k),
      data:   finalData.map(([, v]) => v),
      colors: finalData.map((_, i) => palette[i % palette.length]),
      total:  suppliers.length,
    };
  },

  /**
   * بيانات المخطط: توزيع الموردين حسب الحالة (Pie Chart)
   * @param {Array} suppliers
   * @returns {Object}
   * @private
   */
  _getChartByStatus(suppliers) {
    const statusMap = {
      'نشط':            { color: '#16A34A', count: 0 },
      'موقوف':          { color: '#DC2626', count: 0 },
      'تحت المراجعة':  { color: '#D97706', count: 0 },
      'مستندات منتهية': { color: '#7C3AED', count: 0 },
    };

    suppliers.forEach(s => {
      const key = s.status || 'نشط';
      if (statusMap[key]) {
        statusMap[key].count++;
      } else {
        statusMap['نشط'].count++;
      }
    });

    const entries = Object.entries(statusMap).filter(([, v]) => v.count > 0);

    return {
      type:   'pie',
      title:  'الموردون حسب الحالة',
      labels: entries.map(([k]) => k),
      data:   entries.map(([, v]) => v.count),
      colors: entries.map(([, v]) => v.color),
      total:  suppliers.length,
    };
  },

  /**
   * بيانات المخطط: صحة وثائق الموردين (Stacked Bar)
   * يُظهر: سارية / تحذير / حرجة / منتهية
   * @param {Array} suppliers
   * @param {Object} thresholds
   * @returns {Object}
   * @private
   */
  _getChartByDocumentHealth(suppliers, thresholds) {
    let safe     = 0;
    let warning  = 0;
    let critical = 0;
    let expired  = 0;

    suppliers.forEach(s => {
      // تحليل السجل التجاري
      const comDays = s.commercialRegDaysLeft;
      const taxDays = s.taxCardDaysLeft;

      // نأخذ الأسوأ بين الوثيقتين لتصنيف المورد
      const worstDays = Math.min(
        comDays !== null ? comDays : 9999,
        taxDays !== null ? taxDays : 9999
      );

      if (worstDays === 9999) {
        safe++;
      } else if (worstDays < 0) {
        expired++;
      } else if (worstDays <= thresholds.critical) {
        critical++;
      } else if (worstDays <= thresholds.medium) {
        warning++;
      } else {
        safe++;
      }
    });

    return {
      type:  'stackedBar',
      title: 'صحة وثائق الموردين',
      labels: ['السجل التجاري والبطاقة الضريبية'],
      datasets: [
        { label: 'سارية',   value: safe,     color: '#16A34A' },
        { label: 'تحذير',   value: warning,  color: '#D97706' },
        { label: 'حرجة',    value: critical, color: '#EA580C' },
        { label: 'منتهية',  value: expired,  color: '#DC2626' },
      ],
      summary: { safe, warning, critical, expired, total: suppliers.length },
    };
  },

  /**
   * بيانات المخطط: الترند الشهري لإضافة الموردين (Line Chart)
   * يُظهر آخر 12 شهراً
   * @param {Array} suppliers - قائمة الموردين المُثراة
   * @returns {Object}
   * @private
   */
  _getMonthlyTrend(suppliers) {
    const now       = new Date();
    const months    = [];
    const counts    = {};

    // بناء قائمة آخر 12 شهراً
    for (let i = 11; i >= 0; i--) {
      const d    = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key  = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('ar-OM', { year: 'numeric', month: 'short' });
      months.push({ key, label });
      counts[key] = 0;
    }

    // إحصاء الموردين المضافين في كل شهر
    suppliers.forEach(s => {
      if (!s.addedDate) return;
      const d   = s.addedDate instanceof Date ? s.addedDate : new Date(s.addedDate);
      if (isNaN(d.getTime())) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (counts[key] !== undefined) {
        counts[key]++;
      }
    });

    return {
      type:   'line',
      title:  'إضافة الموردين خلال السنة الماضية',
      labels: months.map(m => m.label),
      data:   months.map(m => counts[m.key]),
      color:  '#3B82F6',
      total:  suppliers.length,
    };
  },

  // ============================================================
  // أحدث الموردين المضافين
  // ============================================================

  /**
   * الحصول على آخر 10 موردين تم إضافتهم
   * @param {Array} suppliers - قائمة الموردين المُثراة
   * @returns {Array} - آخر 10 موردين
   * @private
   */
  _getRecentSuppliers(suppliers) {
    return [...suppliers]
      .filter(s => s.addedDate)
      .sort((a, b) => {
        const dateA = a.addedDate instanceof Date ? a.addedDate : new Date(a.addedDate);
        const dateB = b.addedDate instanceof Date ? b.addedDate : new Date(b.addedDate);
        return dateB.getTime() - dateA.getTime();
      })
      .slice(0, 10)
      .map(s => ({
        supplierId:       s.supplierId,
        supplierName:     s.supplierName,
        region:           s.region,
        specialtyCategory: s.specialtyCategory,
        status:           s.status,
        statusColor:      s.statusColor,
        statusBg:         s.statusBg,
        statusIcon:       s.statusIcon,
        addedDateFmt:     s.addedDateFmt,
        addedBy:          s.addedBy,
        worstDocStatus:   s.worstDocumentStatus,
      }));
  },

  // ============================================================
  // موردون تنتهي وثائقهم قريباً (لعرضها في Dashboard)
  // ============================================================

  /**
   * الحصول على الموردين ذوي الوثائق الأكثر إلحاحاً
   * مرتّبون من الأقرب انتهاءً إلى الأبعد
   * @param {Array} suppliers - قائمة الموردين المُثراة
   * @param {Object} thresholds - حدود التنبيه
   * @returns {Array} - الموردون المُلحّون (بحد أقصى 15)
   * @private
   */
  _getExpiringSuppliers(suppliers, thresholds) {
    const expiring = suppliers
      .filter(s =>
        (s.commercialRegDaysLeft !== null && s.commercialRegDaysLeft <= thresholds.medium) ||
        (s.taxCardDaysLeft       !== null && s.taxCardDaysLeft <= thresholds.medium)
      )
      .map(s => {
        // الوثيقة الأقرب انتهاءً لهذا المورد
        const comDays   = s.commercialRegDaysLeft !== null ? s.commercialRegDaysLeft : 9999;
        const taxDays   = s.taxCardDaysLeft       !== null ? s.taxCardDaysLeft       : 9999;
        const worstDays = Math.min(comDays, taxDays);

        // تحديد ماذا ينتهي أولاً
        const urgentDoc = comDays <= taxDays
          ? { type: 'السجل التجاري',   expiry: s.commercialRegExpiryFmt, days: comDays, docType: 'commercialReg' }
          : { type: 'البطاقة الضريبية', expiry: s.taxCardExpiryFmt,       days: taxDays, docType: 'taxCard'       };

        // مستوى الإلحاح
        let urgencyLevel, urgencyColor;
        if (worstDays < 0) {
          urgencyLevel = 'منتهية';   urgencyColor = '#DC2626';
        } else if (worstDays <= thresholds.critical) {
          urgencyLevel = 'حرجة';    urgencyColor = '#EA580C';
        } else if (worstDays <= thresholds.high) {
          urgencyLevel = 'تحذير';   urgencyColor = '#D97706';
        } else {
          urgencyLevel = 'متابعة';  urgencyColor = '#CA8A04';
        }

        return {
          supplierId:     s.supplierId,
          supplierName:   s.supplierName,
          region:         s.region,
          phone:          s.phone,
          status:         s.status,
          statusIcon:     s.statusIcon,
          worstDays,
          urgentDoc,
          urgencyLevel,
          urgencyColor,
          commercialRegDaysLeft:    s.commercialRegDaysLeft,
          commercialRegExpiryFmt:   s.commercialRegExpiryFmt,
          taxCardDaysLeft:          s.taxCardDaysLeft,
          taxCardExpiryFmt:         s.taxCardExpiryFmt,
        };
      })
      .sort((a, b) => a.worstDays - b.worstDays)
      .slice(0, 15);

    return expiring;
  },

  // ============================================================
  // ملخص النشاط من سجل التدقيق
  // ============================================================

  /**
   * الحصول على ملخص النشاط الأخير من سجل التدقيق
   * يُعرض كـ "Feed" في لوحة التحكم
   * @returns {Array} - آخر 8 أنشطة مع تفاصيلها
   * @private
   */
  _getActivitySummary() {
    try {
      const result = AuditLog.getLogs({ limit: 8 });
      if (!result.success) return [];

      // تحديد الأيقونة حسب نوع العملية
      const actionIcons = {
        'إضافة مورد':       { icon: 'person_add',    color: '#16A34A' },
        'تعديل مورد':       { icon: 'edit',          color: '#1E40AF' },
        'حذف مورد':         { icon: 'delete',        color: '#DC2626' },
        'تغيير الحالة':     { icon: 'swap_horiz',   color: '#D97706' },
        'تجديد وثيقة':      { icon: 'autorenew',    color: '#7C3AED' },
        'تعديل الإعدادات':  { icon: 'settings',     color: '#6B7280' },
      };

      return result.logs.map(log => {
        const actionInfo = actionIcons[log.action] || { icon: 'info', color: '#6B7280' };
        return {
          ...log,
          icon:  actionInfo.icon,
          color: actionInfo.color,
        };
      });

    } catch (e) {
      Logger.log('⚠️ _getActivitySummary: ' + e.message);
      return [];
    }
  },

};
