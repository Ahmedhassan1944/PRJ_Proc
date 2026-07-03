function testSerialization() {
  Logger.log('بدء اختبار توافق البيانات مع google.script.run (التسلسل - Serialization)');
  
  // دالة مساعدة للبحث عن كائنات Date في أي مكان داخل الكائن
  function findDates(obj, path) {
    let errors = [];
    if (obj instanceof Date) {
      errors.push(path + ' هو كائن Date (سيتسبب في فشل المتصفح)');
      return errors;
    }
    if (obj && typeof obj === 'object') {
      for (let key in obj) {
        if (obj.hasOwnProperty(key)) {
          errors = errors.concat(findDates(obj[key], path + '.' + key));
        }
      }
    }
    return errors;
  }

  // 1. استدعاء بيانات مورد (تحتوي على سجل التدقيق)
  const all = Database.getAllSuppliers();
  if (!all || all.length === 0) {
    Logger.log('لا يوجد موردون لاختبارهم.');
    return;
  }
  
  const testId = all[all.length - 1].supplierId;
  Logger.log('جلب المورد: ' + testId);
  
  const result = handleRequest({ action: 'getSupplierById', supplierId: testId });
  
  // 2. التحقق من النتيجة
  const dateErrors = findDates(result, 'response');
  
  if (dateErrors.length > 0) {
    Logger.log('❌ فشل الاختبار! تم العثور على كائنات Date:');
    dateErrors.forEach(e => Logger.log('   - ' + e));
  } else {
    Logger.log('✅ الاختبار ناجح! البيانات خالية من كائنات Date وجاهزة للواجهة الأمامية.');
  }
}
