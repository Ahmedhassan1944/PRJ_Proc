/**
 * ============================================================
 * نظام إدارة الموردين ومتابعة صلاحية الوثائق
 * ============================================================
 * الملف: TestReports.gs
 * الوصف: ملف لاختبار صحة خدمة التقارير ReportService
 * ============================================================
 */

function testReportService() {
  Logger.log('📊 بدء تشغيل اختبارات التقارير...');
  let passed = 0;
  let failed = 0;

  const runTest = (name, testFn) => {
    try {
      testFn();
      Logger.log(`✅ نجاح: ${name}`);
      passed++;
    } catch (e) {
      Logger.log(`❌ فشل: ${name} | السبب: ${e.message}`);
      failed++;
    }
  };

  // ── 1. تقرير جميع الموردين ─────────────────────────
  runTest('ReportService - All Suppliers', () => {
    const options = { type: ReportService.REPORT_TYPES.ALL_SUPPLIERS };
    const result = ReportService.generateReport(options);
    
    if (!result.success) throw new Error(`فشل توليد التقرير: ${result.message}`);
    if (!result.columns || result.columns.length === 0) throw new Error('التقرير لا يحتوي على أعمدة');
    if (!result.rows) throw new Error('التقرير لا يحتوي على صفوف');
    if (result.reportTitle !== 'تقرير الموردين الشامل') throw new Error('عنوان التقرير غير صحيح');
  });

  // ── 2. تقرير السجل التجاري ─────────────────────────
  runTest('ReportService - Commercial Reg', () => {
    const options = { type: ReportService.REPORT_TYPES.COMMERCIAL_REG };
    const result = ReportService.generateReport(options);
    
    if (!result.success) throw new Error(`فشل توليد التقرير: ${result.message}`);
    if (!result.summary) throw new Error('التقرير لا يحتوي على ملخص الأوضاع (summary)');
  });

  // ── 3. تقرير حسب المنطقة ─────────────────────────
  runTest('ReportService - By Region', () => {
    const options = { type: ReportService.REPORT_TYPES.BY_REGION };
    const result = ReportService.generateReport(options);
    
    if (!result.success) throw new Error(`فشل توليد التقرير: ${result.message}`);
    if (!result.regionDetails) throw new Error('التقرير لا يحتوي على تفاصيل المناطق');
    if (!result.summary || result.summary.totalRegions === undefined) throw new Error('التقرير لا يحتوي على إحصاءات المناطق');
  });

  // ── 4. تقرير حسب التخصص ─────────────────────────
  runTest('ReportService - By Specialty', () => {
    const options = { type: ReportService.REPORT_TYPES.BY_SPECIALTY };
    const result = ReportService.generateReport(options);
    
    if (!result.success) throw new Error(`فشل توليد التقرير: ${result.message}`);
    if (!result.summary || result.summary.totalCategories === undefined) throw new Error('التقرير لا يحتوي على إحصاءات التخصصات');
  });

  // ── 5. تقرير مسجلي VAT ─────────────────────────
  runTest('ReportService - VAT Registered', () => {
    const options = { type: ReportService.REPORT_TYPES.VAT };
    const result = ReportService.generateReport(options);
    
    if (!result.success) throw new Error(`فشل توليد التقرير: ${result.message}`);
    if (!result.summary || result.summary.vatRegistered === undefined) throw new Error('التقرير لا يحتوي على إحصاءات الضريبة');
  });

  // ── 6. اختبار تصدير الملف الشخصي ─────────────────
  runTest('ReportService - Export Profile Validation', () => {
    // نختبر دالة التصدير برقم مورد غير صحيح لنتأكد من استجابة الدالة بشكل سليم (التعامل مع الأخطاء)
    const result = ReportService.exportSupplierProfile('invalid_id_123');
    if (result.success) throw new Error('يجب ألا ينجح التصدير لمورد غير موجود');
  });

  // ── النتائج النهائية ───────────────────────────────────
  Logger.log('====================================');
  Logger.log(`🎯 النتيجة النهائية للتقارير:`);
  Logger.log(`إجمالي الاختبارات: ${passed + failed}`);
  Logger.log(`✅ نجاح: ${passed}`);
  Logger.log(`❌ فشل: ${failed}`);
  Logger.log('====================================');
  
  if (failed === 0) {
    Logger.log('🎉 خدمة التقارير تعمل بكفاءة تامة وتولد البيانات بشكل صحيح!');
  } else {
    Logger.log('⚠️ توجد أخطاء في خدمة التقارير يرجى مراجعتها.');
  }
}
