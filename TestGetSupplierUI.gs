function testGetSupplierUI() {
  Logger.log('بدء اختبار تدفق جلب المورد من الواجهة الأمامية');
  
  // 1. Get the first supplier from the database to ensure we have a valid ID
  const all = Database.getAllSuppliers();
  if (!all || all.length === 0) {
    Logger.log('لا يوجد موردون لاختبارهم.');
    return;
  }
  
  const testId = all[all.length - 1].supplierId; // Get the latest supplier
  Logger.log('رقم المورد المستهدف: [' + testId + ']');
  
  // 2. Simulate the UI call
  const params = {
    action: 'getSupplierById',
    supplierId: testId
  };
  
  try {
    const result = handleRequest(params);
    Logger.log('النتيجة المستردة:');
    Logger.log(JSON.stringify(result, null, 2));
    
    if (result && result.success) {
      Logger.log('✅ الاختبار ناجح: تم استرداد المورد.');
    } else {
      Logger.log('❌ الاختبار فشل: ' + (result ? result.message : 'نتيجة فارغة'));
    }
  } catch (e) {
    Logger.log('❌ خطأ استثناء أثناء الاستدعاء: ' + e.message);
  }
}
