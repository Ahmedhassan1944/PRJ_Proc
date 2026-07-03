/**
 * ============================================================
 * نظام إدارة الموردين ومتابعة صلاحية الوثائق
 * ============================================================
 * الملف: TestAllUnits.gs
 * الوصف: ملف اختبارات شامل (Unit Tests) للتحقق من سلامة
 *         الوحدات الأساسية للنظام (قاعدة البيانات، التحقق،
 *         الخدمات، والأدوات المساعدة).
 * ============================================================
 */

function runAllTests() {
  Logger.log('🧪 بدء تشغيل اختبارات النظام الشاملة...');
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

  // ── 1. اختبارات الأدوات المساعدة (Utilities) ─────────
  runTest('Utilities - DateUtils', () => {
    const today = new Date();
    const formatted = DateUtils.format(today);
    if (!formatted.includes('/')) throw new Error('تنسيق التاريخ غير صحيح');
    
    const future = DateUtils.addDays(today, 10);
    const diff = DateUtils.daysBetween(today, future);
    if (diff !== 10) throw new Error('حساب الأيام غير صحيح');
  });

  // ── 2. اختبارات التحقق من البيانات (Validation) ──────
  runTest('Validation - validateSupplier (Phone Error)', () => {
    const invalidData = {
      supplierName: 'مورد اختبار',
      phone: '123' // هاتف خاطئ
    };
    const result = Validation.validateSupplier(invalidData);
    if (result.isValid) throw new Error('فشل النظام في التقاط هاتف خاطئ');
  });

  runTest('Validation - validateSupplier (CR Error)', () => {
    const invalidData = {
      supplierName: 'مورد اختبار',
      phone: '91234567',
      commercialRegNo: '123' // سجل تجاري خاطئ قصير جداً
    };
    const result = Validation.validateSupplier(invalidData);
    if (result.isValid) throw new Error('فشل النظام في التقاط سجل تجاري خاطئ');
  });

  runTest('Validation - validateSupplier', () => {
    const validData = {
      supplierName: 'شركة الاختبار',
      commercialRegNo: '1234567',
      commercialRegExpiry: DateUtils.format(DateUtils.addDays(new Date(), 30)),
      taxCardNo: '12345678',
      phone: '91234567',
      specialtyCategory: 'أخرى',
      region: 'مسقط'
    };
    const result = Validation.validateSupplier(validData);
    if (!result.isValid) throw new Error(`فشل التحقق لبيانات صحيحة: ${result.message}`);
  });

  // ── 3. اختبارات قاعدة البيانات (Database) ─────────────
  let testSupplierId = null;
  
  runTest('Database - Insert Supplier', () => {
    const dummyObj = {
      supplierName: 'مورد اختبار النظام',
      commercialRegNo: '9999999',
      commercialRegExpiry: new Date(),
      status: 'نشط'
    };
    const result = Database.insertSupplier(dummyObj);
    if (!result || !result.supplierId) throw new Error('لم يتم إرجاع رقم المورد بعد الإضافة');
    testSupplierId = result.supplierId;
  });

  runTest('Database - Read Supplier', () => {
    if (!testSupplierId) throw new Error('تم تخطي الاختبار لعدم وجود مورد اختبار');
    const supplier = Database.getSupplierById(testSupplierId);
    if (!supplier) throw new Error('لم يتم العثور على المورد بعد إضافته');
    if (supplier.supplierName !== 'مورد اختبار النظام') throw new Error('البيانات المسترجعة غير متطابقة');
  });

  runTest('Database - Update Supplier', () => {
    if (!testSupplierId) throw new Error('تم تخطي الاختبار');
    const rowInfo = Database.getSupplierRowById(testSupplierId);
    if (!rowInfo) throw new Error('المورد غير موجود لتعديله');
    
    rowInfo.supplier.supplierName = 'مورد اختبار (مُعدل)';
    Database.updateSupplierRow(rowInfo.rowIndex, rowInfo.supplier);
    
    const updated = Database.getSupplierById(testSupplierId);
    if (updated.supplierName !== 'مورد اختبار (مُعدل)') throw new Error('لم يتم تحديث الاسم');
  });

  runTest('AuditLog - Record Action', () => {
    if (!testSupplierId) throw new Error('تم تخطي الاختبار');
    AuditLog.log('ADD_SUPPLIER', testSupplierId, 'اختبار سجل التدقيق');
    // إذا لم يرمِ خطأ، نعتبره ناجحاً
  });

  runTest('Database - Delete Supplier', () => {
    if (!testSupplierId) throw new Error('تم تخطي الاختبار');
    const rowInfo = Database.getSupplierRowById(testSupplierId);
    if (!rowInfo) throw new Error('المورد غير موجود لحذفه');
    
    Database.deleteSupplierRow(rowInfo.rowIndex);
    const check = Database.getSupplierById(testSupplierId);
    if (check) throw new Error('لم يتم حذف المورد بنجاح');
  });

  // ── النتائج النهائية ───────────────────────────────────
  Logger.log('====================================');
  Logger.log(`🎯 النتيجة النهائية:`);
  Logger.log(`إجمالي الاختبارات: ${passed + failed}`);
  Logger.log(`✅ نجاح: ${passed}`);
  Logger.log(`❌ فشل: ${failed}`);
  Logger.log('====================================');
  
  if (failed === 0) {
    Logger.log('🎉 النظام يعمل بكفاءة ومستقر 100%');
  } else {
    Logger.log('⚠️ توجد أخطاء يرجى مراجعتها.');
  }
}
