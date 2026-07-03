/**
 * ============================================================
 * نظام إدارة الموردين
 * الملف: TestSupplierForm.gs
 * الوصف: اختبارات شاملة لنموذج SupplierForm
 *        تعمل بشكل مستقل في كل تشغيل دون تعارض مع
 *        البيانات الموجودة (تستخدم قيماً فريدة بالـ Timestamp)
 * ============================================================
 */

// ══════════════════════════════════════════════════════════════
// ║  توليد بيانات الاختبار الفريدة لكل تشغيل                 ║
// ══════════════════════════════════════════════════════════════

function buildTestData() {
  var ts = Date.now() % 10000000; // رقم فريد من 7 أرقام
  var phone = '9' + String(ts).slice(0, 7); // هاتف عماني فريد
  var cr    = String(10000000 + (ts % 9000000)); // سجل تجاري 8 أرقام

  // توليد IBAN عماني صحيح بـ Checksum صحيح
  var bban        = String(ts).padStart(19, '0').slice(0, 19);
  var iban        = computeValidOmanIBAN(bban);

  return {
    supplierName:        'مورد اختبار التكامل ' + ts,
    commercialRegNo:     cr,
    commercialRegExpiry: '2027-12-31',
    taxCardNo:           'TAX' + ts,
    taxCardExpiry:       '2027-06-30',
    vatRegistered:       'نعم',
    bankAccount:         '00' + ts,
    iban:                iban,
    specialtyCategory:   'مقاولات إنشائية',
    specialtyType:       'أعمال الخرسانة والهياكل',
    phone:               phone,
    region:              'مسقط',
    address:             'مسقط - شارع الاختبار',
    notes:               'بيانات اختبار تلقائي - ts=' + ts,
    status:              'نشط',
    _ts:                 ts,    // نحتفظ بـ ts للمرجع
  };
}

/** حساب IBAN عماني صحيح بخوارزمية MOD-97 */
function computeValidOmanIBAN(bban19) {
  // O=24, M=22
  var rearranged = bban19 + '242200';
  var remainder  = 0;
  for (var i = 0; i < rearranged.length; i++) {
    remainder = (remainder * 10 + parseInt(rearranged[i], 10)) % 97;
  }
  var check = 98 - remainder;
  var checkStr = check < 10 ? '0' + check : String(check);
  return 'OM' + checkStr + bban19;
}

// ══════════════════════════════════════════════════════════════
// ║  تنظيف بيانات الاختبار من قاعدة البيانات                 ║
// ══════════════════════════════════════════════════════════════

function cleanupTestSuppliers() {
  try {
    var all = Database.getAllSuppliers();
    var deleted = 0;
    all.forEach(function(s) {
      var name = String(s.supplierName || '');
      if (name.indexOf('مورد اختبار') !== -1) {
        try {
          Database.deleteSupplier(s.supplierId);
          deleted++;
        } catch(e) { /* تجاهل */ }
      }
    });
    if (deleted > 0) Logger.log('  🧹 تم حذف ' + deleted + ' مورد(ين) تجريبي(ين) متبقي(ين)');
    return deleted;
  } catch(e) {
    Logger.log('  ⚠️ تعذّر التنظيف: ' + e.message);
    return 0;
  }
}

// ══════════════════════════════════════════════════════════════
// ║  الدالة الرئيسية                                          ║
// ══════════════════════════════════════════════════════════════

function runAllSupplierFormTests() {
  var totals = { total: 0, passed: 0, failed: 0, errors: [] };

  Logger.log('');
  Logger.log('╔══════════════════════════════════════════════════╗');
  Logger.log('║  🧪 بدء اختبارات SupplierForm الشاملة           ║');
  Logger.log('╚══════════════════════════════════════════════════╝');

  // تنظيف أي بيانات اختبار متبقية من تشغيلات سابقة
  Logger.log('');
  Logger.log('🧹 تنظيف بيانات الاختبار القديمة...');
  cleanupTestSuppliers();

  var suites = [
    testValidation_AllScenarios,
    testFormOptions_Completeness,
    testSupplierForm_FullLifecycle,
    testDuplicatePrevention,
    testDocumentRenewal,
    testStatusUpdate,
    testAuditLog_SupplierFormActions,
    testEdgeCases,
  ];

  suites.forEach(function(suite) {
    try {
      var r = suite();
      totals.total  += r.total;
      totals.passed += r.passed;
      totals.failed += r.failed;
      totals.errors  = totals.errors.concat(r.errors || []);
    } catch(e) {
      totals.total++;
      totals.failed++;
      totals.errors.push('[خطأ جسيم] ' + suite.name + ': ' + e.message);
      Logger.log('💥 خطأ جسيم في: ' + suite.name + ' | ' + e.message);
    }
  });

  // تنظيف نهائي
  Logger.log('');
  Logger.log('🧹 تنظيف نهائي بعد انتهاء الاختبارات...');
  cleanupTestSuppliers();

  Logger.log('');
  Logger.log('╔══════════════════════════════════════════════════╗');
  Logger.log('║  📊 النتيجة النهائية                              ║');
  Logger.log('║  الإجمالي : ' + totals.total + '                 ║');
  Logger.log('║  ✅ نجاح   : ' + totals.passed + '               ║');
  Logger.log('║  ❌ فشل    : ' + totals.failed + '               ║');
  Logger.log('╚══════════════════════════════════════════════════╝');

  if (totals.errors.length > 0) {
    Logger.log('');
    Logger.log('─── تفاصيل الأخطاء ───');
    totals.errors.forEach(function(e) { Logger.log('  ⚠️ ' + e); });
  }

  if (totals.failed === 0) {
    Logger.log('');
    Logger.log('🎉 جميع الاختبارات نجحت! SupplierForm يعمل بشكل مثالي 100%');
  }

  return totals;
}

// ══════════════════════════════════════════════════════════════
// ║  مجموعة 1: التحقق من البيانات (Validation)                ║
// ══════════════════════════════════════════════════════════════

function testValidation_AllScenarios() {
  Logger.log('');
  Logger.log('━━━ 1. اختبارات التحقق من البيانات (Validation) ━━━');
  var suite = createTestSuite();
  var D = buildTestData(); // بيانات فريدة لهذه المجموعة

  // ─── بيانات صحيحة كاملة ──────────────────────────────────
  suite.run('بيانات مورد كاملة وصحيحة تُقبل', function() {
    var r = Validation.validateSupplier(copyObj(D));
    if (!r.isValid) throw new Error('رُفضت بيانات صحيحة: ' + r.message);
  });

  // ─── اسم المورد ───────────────────────────────────────────
  suite.run('اسم المورد: رفض الفراغ', function() {
    var r = Validation.validateSupplier(copyObj(D, {supplierName: ''}));
    if (r.isValid) throw new Error('قُبل اسم مورد فارغ');
    assertField(r, 'supplierName');
  });

  suite.run('اسم المورد: رفض المسافات فقط', function() {
    var r = Validation.validateSupplier(copyObj(D, {supplierName: '   '}));
    if (r.isValid) throw new Error('قُبل اسم يحتوي مسافات فقط');
  });

  // ─── رقم الهاتف (نستخدم هواتف فريدة مختلفة لتفادي التكرار) ──
  suite.run('الهاتف: قبول رقم عماني يبدأ بـ 9', function() {
    var uniquePhone = '9' + String(D._ts + 1).slice(0, 7);
    var r = Validation.validateSupplier(copyObj(D, {phone: uniquePhone}));
    if (!r.isValid) {
      // إذا فشل بسبب مشكلة أخرى غير الهاتف فهو خطأ حقيقي
      var phoneErr = (r.errors || []).some(function(e){ return e.field === 'phone'; });
      if (phoneErr) throw new Error('رُفض هاتف عماني صحيح يبدأ بـ 9');
    }
  });

  suite.run('الهاتف: قبول رقم عماني يبدأ بـ 7', function() {
    var uniquePhone = '7' + String(D._ts + 2).slice(0, 7);
    var r = Validation.validateSupplier(copyObj(D, {phone: uniquePhone}));
    var phoneErr = (r.errors || []).some(function(e){ return e.field === 'phone'; });
    if (phoneErr) throw new Error('رُفض هاتف عماني صحيح يبدأ بـ 7');
  });

  suite.run('الهاتف: قبول رقم بمفتاح الدولة +968', function() {
    var uniquePhone = '+9689' + String(D._ts + 3).slice(0, 6);
    var r = Validation.validateSupplier(copyObj(D, {phone: uniquePhone}));
    var phoneErr = (r.errors || []).some(function(e){ return e.field === 'phone'; });
    if (phoneErr) throw new Error('رُفض هاتف بمفتاح +968');
  });

  suite.run('الهاتف: قبول رقم بمفتاح الدولة 00968', function() {
    var uniquePhone = '009689' + String(D._ts + 4).slice(0, 6);
    var r = Validation.validateSupplier(copyObj(D, {phone: uniquePhone}));
    var phoneErr = (r.errors || []).some(function(e){ return e.field === 'phone'; });
    if (phoneErr) throw new Error('رُفض هاتف 00968');
  });

  suite.run('الهاتف: رفض رقم قصير (3 أرقام)', function() {
    var r = Validation.validateSupplier(copyObj(D, {phone: '123'}));
    if (r.isValid) throw new Error('قُبل هاتف قصير جداً');
    assertField(r, 'phone');
  });

  suite.run('الهاتف: رفض رقم يحتوي حروف', function() {
    var r = Validation.validateSupplier(copyObj(D, {phone: 'ABC12345'}));
    if (r.isValid) throw new Error('قُبل هاتف يحتوي حروف');
  });

  suite.run('الهاتف: رفض الفراغ', function() {
    var r = Validation.validateSupplier(copyObj(D, {phone: ''}));
    if (r.isValid) throw new Error('قُبل هاتف فارغ');
    assertField(r, 'phone');
  });

  // ─── IBAN ─────────────────────────────────────────────────
  suite.run('IBAN: قبول IBAN عماني صحيح (23 خانة)', function() {
    var r = Validation.validateSupplier(copyObj(D)); // D يحتوي IBAN صحيح فريد
    var ibanErr = (r.errors || []).some(function(e){ return e.field === 'iban'; });
    if (ibanErr) throw new Error('رُفض IBAN صحيح: ' + r.message);
  });

  suite.run('IBAN: قبول مورد بدون IBAN (حقل اختياري)', function() {
    var d2 = copyObj(D, {iban: null, phone: '9' + String(D._ts + 5).slice(0,7)});
    delete d2.iban;
    var r = Validation.validateSupplier(d2);
    if (!r.isValid) throw new Error('رُفض مورد بدون IBAN: ' + r.message);
  });

  suite.run('IBAN: رفض IBAN بـ Checksum خاطئ', function() {
    var r = Validation.validateSupplier(copyObj(D, {iban: 'OM001234567890123456789'}));
    var ibanErr = (r.errors || []).some(function(e){ return e.field === 'iban'; });
    if (!ibanErr) throw new Error('قُبل IBAN بـ Checksum خاطئ');
  });

  suite.run('IBAN: رفض IBAN بصيغة قصيرة جداً', function() {
    var r = Validation.validateSupplier(copyObj(D, {iban: 'OM0012345'}));
    var ibanErr = (r.errors || []).some(function(e){ return e.field === 'iban'; });
    if (!ibanErr) throw new Error('قُبل IBAN قصير جداً');
  });

  // ─── السجل التجاري ────────────────────────────────────────
  suite.run('السجل التجاري: قبول 7 أرقام', function() {
    var cr7 = String(D._ts).slice(0,7).padEnd(7,'1');
    var d2  = copyObj(D, {commercialRegNo: cr7, phone: '9'+String(D._ts+6).slice(0,7)});
    var r   = Validation.validateSupplier(d2);
    var crErr = (r.errors || []).some(function(e){ return e.field === 'commercialRegNo'; });
    if (crErr) throw new Error('رُفض سجل صحيح 7 أرقام');
  });

  suite.run('السجل التجاري: قبول 10 أرقام', function() {
    var cr10 = (String(D._ts) + '000').slice(0,10);
    var d2   = copyObj(D, {commercialRegNo: cr10, phone: '9'+String(D._ts+7).slice(0,7)});
    var r    = Validation.validateSupplier(d2);
    var crErr = (r.errors || []).some(function(e){ return e.field === 'commercialRegNo'; });
    if (crErr) throw new Error('رُفض سجل صحيح 10 أرقام');
  });

  suite.run('السجل التجاري: رفض أقل من 7 أرقام', function() {
    var r = Validation.validateSupplier(copyObj(D, {commercialRegNo: '123'}));
    if (r.isValid) throw new Error('قُبل سجل تجاري قصير جداً');
    assertField(r, 'commercialRegNo');
  });

  suite.run('السجل التجاري: رفض الفراغ', function() {
    var r = Validation.validateSupplier(copyObj(D, {commercialRegNo: ''}));
    if (r.isValid) throw new Error('قُبل سجل تجاري فارغ');
  });

  // ─── تاريخ الانتهاء ───────────────────────────────────────
  suite.run('تاريخ انتهاء السجل: رفض تاريخ قبل 2000', function() {
    var r = Validation.validateSupplier(copyObj(D, {commercialRegExpiry: '1999-01-01'}));
    if (r.isValid) throw new Error('قُبل تاريخ قبل 2000');
  });

  suite.run('تاريخ انتهاء السجل: رفض تاريخ بعيد جداً (+10 سنوات)', function() {
    var far = (new Date().getFullYear() + 11) + '-01-01';
    var r = Validation.validateSupplier(copyObj(D, {commercialRegExpiry: far}));
    if (r.isValid) throw new Error('قُبل تاريخ بعيد جداً: ' + far);
  });

  suite.run('تاريخ انتهاء السجل: رفض الفراغ', function() {
    var r = Validation.validateSupplier(copyObj(D, {commercialRegExpiry: ''}));
    if (r.isValid) throw new Error('قُبل تاريخ فارغ');
  });

  // ─── المنطقة وفئة التخصص ─────────────────────────────────
  suite.run('المنطقة: رفض الفراغ', function() {
    var r = Validation.validateSupplier(copyObj(D, {region: ''}));
    if (r.isValid) throw new Error('قُبل مورد بمنطقة فارغة');
    assertField(r, 'region');
  });

  suite.run('فئة التخصص: رفض الفراغ', function() {
    var r = Validation.validateSupplier(copyObj(D, {specialtyCategory: ''}));
    if (r.isValid) throw new Error('قُبل مورد بفئة تخصص فارغة');
    assertField(r, 'specialtyCategory');
  });

  // ─── الحالة ───────────────────────────────────────────────
  suite.run('الحالة: رفض قيمة غير معرّفة', function() {
    var r = Validation.validateSupplier(copyObj(D, {status: 'حالة وهمية'}));
    if (r.isValid) throw new Error('قُبل مورد بحالة غير معرّفة');
  });

  suite.run('الحالة: قبول "نشط"', function() {
    var r = Validation.validateSupplier(copyObj(D, {status: 'نشط'}));
    var statusErr = (r.errors || []).some(function(e){ return e.field === 'status'; });
    if (statusErr) throw new Error('رُفضت الحالة "نشط"');
  });

  suite.run('الحالة: قبول "موقوف"', function() {
    var r = Validation.validateSupplier(copyObj(D, {status: 'موقوف'}));
    var statusErr = (r.errors || []).some(function(e){ return e.field === 'status'; });
    if (statusErr) throw new Error('رُفضت الحالة "موقوف"');
  });

  return suite.results();
}

// ══════════════════════════════════════════════════════════════
// ║  مجموعة 2: اكتمال القوائم المنسدلة                        ║
// ══════════════════════════════════════════════════════════════

function testFormOptions_Completeness() {
  Logger.log('');
  Logger.log('━━━ 2. اختبارات القوائم المنسدلة (getFormOptions) ━━━');
  var suite = createTestSuite();
  var opts;

  suite.run('getFormOptions تُرجع نجاحاً', function() {
    opts = getFormOptions();
    if (!opts || !opts.success) throw new Error('getFormOptions فشلت: ' + JSON.stringify(opts));
  });

  suite.run('قائمة المناطق غير فارغة', function() {
    if (!opts) throw new Error('تخطّي');
    if (!Array.isArray(opts.regions) || opts.regions.length === 0)
      throw new Error('قائمة المناطق فارغة');
  });

  suite.run('قائمة فئات التخصص غير فارغة', function() {
    if (!opts) throw new Error('تخطّي');
    if (!Array.isArray(opts.specialtyCategories) || opts.specialtyCategories.length === 0)
      throw new Error('قائمة فئات التخصص فارغة');
  });

  suite.run('أنواع التخصص: كائن يحتوي بيانات', function() {
    if (!opts) throw new Error('تخطّي');
    if (!opts.specialtyTypes || typeof opts.specialtyTypes !== 'object')
      throw new Error('specialtyTypes غير موجود أو خاطئ');
    if (Object.keys(opts.specialtyTypes).length === 0)
      throw new Error('specialtyTypes فارغ');
  });

  suite.run('كل فئة تخصص لها أنواع فرعية', function() {
    if (!opts) throw new Error('تخطّي');
    CONFIG.SPECIALTY_CATEGORIES.forEach(function(cat) {
      if (!opts.specialtyTypes[cat] || opts.specialtyTypes[cat].length === 0)
        throw new Error('الفئة "' + cat + '" ليس لها أنواع فرعية');
    });
  });

  suite.run('"مسقط" موجودة في المناطق', function() {
    if (!opts) throw new Error('تخطّي');
    if (opts.regions.indexOf('مسقط') === -1) throw new Error('"مسقط" غير موجودة في المناطق');
  });

  suite.run('"مقاولات إنشائية" موجودة في الفئات', function() {
    if (!opts) throw new Error('تخطّي');
    if (opts.specialtyCategories.indexOf('مقاولات إنشائية') === -1)
      throw new Error('"مقاولات إنشائية" غير موجودة');
  });

  suite.run('خيارات الحالة غير فارغة', function() {
    if (!opts) throw new Error('تخطّي');
    if (!Array.isArray(opts.statusOptions) || opts.statusOptions.length === 0)
      throw new Error('خيارات الحالة فارغة');
  });

  return suite.results();
}

// ══════════════════════════════════════════════════════════════
// ║  مجموعة 3: دورة حياة مورد كاملة                          ║
// ══════════════════════════════════════════════════════════════

function testSupplierForm_FullLifecycle() {
  Logger.log('');
  Logger.log('━━━ 3. دورة حياة مورد كاملة (Add→Read→Update→Delete) ━━━');
  var suite = createTestSuite();
  var D = buildTestData();
  var supplierId = null;

  suite.run('addSupplier: إضافة مورد كامل البيانات', function() {
    var r = addSupplier(copyObj(D));
    if (!r || !r.success) throw new Error('فشل addSupplier: ' + JSON.stringify(r));
    if (!r.supplierId)    throw new Error('لم يُرجع supplierId');
    supplierId = r.supplierId;
    Logger.log('    ↳ تم إنشاء: ' + supplierId);
  });

  suite.run('getSupplierById: قراءة المورد المُضاف', function() {
    if (!supplierId) throw new Error('تخطّي: الإضافة فشلت');
    var r = getSupplierById(supplierId);
    if (!r || !r.success || !r.supplier) throw new Error('getSupplierById فشلت');
    if (r.supplier.supplierName !== D.supplierName)
      throw new Error('اسم المورد لا يتطابق: ' + r.supplier.supplierName);
  });

  suite.run('getSupplierById: specialtyCategory محفوظة صحيح', function() {
    if (!supplierId) throw new Error('تخطّي');
    var r = getSupplierById(supplierId);
    if (r.supplier.specialtyCategory !== D.specialtyCategory)
      throw new Error('specialtyCategory لا تتطابق: وجد "' + r.supplier.specialtyCategory + '"');
  });

  suite.run('getSupplierById: specialtyType محفوظ صحيح', function() {
    if (!supplierId) throw new Error('تخطّي');
    var r = getSupplierById(supplierId);
    if (r.supplier.specialtyType !== D.specialtyType)
      throw new Error('specialtyType لا يتطابق: وجد "' + r.supplier.specialtyType + '"');
  });

  suite.run('getSupplierById: IBAN محفوظ صحيح', function() {
    if (!supplierId) throw new Error('تخطّي');
    var r = getSupplierById(supplierId);
    var saved = (r.supplier.iban || '').replace(/\s/g, '');
    if (saved !== D.iban)
      throw new Error('IBAN لا يتطابق: وجد "' + saved + '" توقعنا "' + D.iban + '"');
  });

  suite.run('getSupplierById: المنطقة محفوظة صحيح', function() {
    if (!supplierId) throw new Error('تخطّي');
    var r = getSupplierById(supplierId);
    if (r.supplier.region !== D.region)
      throw new Error('المنطقة لا تتطابق: وجد "' + r.supplier.region + '"');
  });

  suite.run('getSupplierById: رقم الهاتف محفوظ صحيح', function() {
    if (!supplierId) throw new Error('تخطّي');
    var r = getSupplierById(supplierId);
    var saved = (r.supplier.phone || '').replace(/[\s\-\(\)]/g, '');
    var exp   = D.phone.replace(/[\s\-\(\)]/g, '');
    if (saved !== exp)
      throw new Error('الهاتف لا يتطابق: وجد "' + saved + '"');
  });

  suite.run('getSupplierById: حالة المورد محفوظة صحيح', function() {
    if (!supplierId) throw new Error('تخطّي');
    var r = getSupplierById(supplierId);
    if (r.supplier.status !== D.status)
      throw new Error('الحالة لا تتطابق: وجد "' + r.supplier.status + '"');
  });

  suite.run('updateSupplier: تعديل اسم المورد', function() {
    if (!supplierId) throw new Error('تخطّي');
    var updated = copyObj(D, {supplierName: D.supplierName + ' (معدّل)'});
    var r = updateSupplier(supplierId, updated);
    if (!r || !r.success) throw new Error('updateSupplier فشل: ' + JSON.stringify(r));
  });

  suite.run('updateSupplier: التحقق من حفظ التعديل', function() {
    if (!supplierId) throw new Error('تخطّي');
    var r = getSupplierById(supplierId);
    if (r.supplier.supplierName.indexOf('معدّل') === -1)
      throw new Error('التعديل لم يُحفظ: "' + r.supplier.supplierName + '"');
  });

  suite.run('updateSupplier: رفض تعديل ببيانات خاطئة', function() {
    if (!supplierId) throw new Error('تخطّي');
    var bad = copyObj(D, {phone: 'INVALID_PHONE', commercialRegNo: '1'});
    var r = updateSupplier(supplierId, bad);
    if (r && r.success) throw new Error('قُبل تعديل ببيانات خاطئة!');
  });

  suite.run('deleteSupplier: حذف المورد التجريبي', function() {
    if (!supplierId) throw new Error('تخطّي');
    var r = deleteSupplier(supplierId);
    if (!r || !r.success) throw new Error('deleteSupplier فشل: ' + JSON.stringify(r));
    Logger.log('    ↳ تم حذف: ' + supplierId);
  });

  suite.run('getSupplierById: التأكد من عدم الوجود بعد الحذف', function() {
    if (!supplierId) throw new Error('تخطّي');
    var r = getSupplierById(supplierId);
    if (r && r.success && r.supplier) throw new Error('المورد لا يزال موجوداً بعد الحذف!');
  });

  return suite.results();
}

// ══════════════════════════════════════════════════════════════
// ║  مجموعة 4: منع تكرار البيانات                             ║
// ══════════════════════════════════════════════════════════════

function testDuplicatePrevention() {
  Logger.log('');
  Logger.log('━━━ 4. اختبارات منع التكرار (Duplicate Prevention) ━━━');
  var suite = createTestSuite();
  var D = buildTestData();
  var firstId = null;

  suite.run('إضافة المورد الأول بنجاح', function() {
    var r = addSupplier(copyObj(D));
    if (!r || !r.success) throw new Error('فشل إضافة المورد الأول: ' + JSON.stringify(r));
    firstId = r.supplierId;
    Logger.log('    ↳ تم إنشاء: ' + firstId);
  });

  suite.run('رفض تكرار اسم المورد', function() {
    var D2 = buildTestData(); // بيانات فريدة أخرى
    var r  = addSupplier(copyObj(D2, {supplierName: D.supplierName})); // نفس الاسم
    if (r && r.success) throw new Error('قُبل اسم مورد مكرر!');
  });

  suite.run('رفض تكرار رقم السجل التجاري', function() {
    var D2 = buildTestData();
    var r  = addSupplier(copyObj(D2, {commercialRegNo: D.commercialRegNo}));
    if (r && r.success) throw new Error('قُبل سجل تجاري مكرر!');
  });

  suite.run('رفض تكرار رقم الهاتف', function() {
    var D2 = buildTestData();
    var r  = addSupplier(copyObj(D2, {phone: D.phone, iban: null}));
    if (r && r.success) throw new Error('قُبل هاتف مكرر!');
  });

  suite.run('رفض تكرار IBAN', function() {
    var D2 = buildTestData();
    var r  = addSupplier(copyObj(D2, {iban: D.iban}));
    if (r && r.success) throw new Error('قُبل IBAN مكرر!');
  });

  suite.run('حذف مورد التكرار التجريبي', function() {
    if (!firstId) throw new Error('تخطّي');
    var r = deleteSupplier(firstId);
    if (!r || !r.success) throw new Error('فشل حذف مورد التكرار: ' + JSON.stringify(r));
    Logger.log('    ↳ تم حذف: ' + firstId);
  });

  return suite.results();
}

// ══════════════════════════════════════════════════════════════
// ║  مجموعة 5: تجديد الوثائق                                  ║
// ══════════════════════════════════════════════════════════════

function testDocumentRenewal() {
  Logger.log('');
  Logger.log('━━━ 5. اختبارات تجديد الوثائق (renewDocument) ━━━');
  var suite = createTestSuite();
  var D = buildTestData();
  var testId = null;

  suite.run('إنشاء مورد للاختبار', function() {
    var r = addSupplier(copyObj(D));
    if (!r || !r.success) throw new Error('فشل إنشاء المورد: ' + JSON.stringify(r));
    testId = r.supplierId;
  });

  suite.run('renewDocument: تجديد السجل التجاري', function() {
    if (!testId) throw new Error('تخطّي');
    var r = renewDocument(testId, 'commercialReg', '2029-06-30');
    if (!r || !r.success) throw new Error('فشل تجديد السجل التجاري: ' + JSON.stringify(r));
  });

  suite.run('التحقق من حفظ تاريخ تجديد السجل التجاري', function() {
    if (!testId) throw new Error('تخطّي');
    var r = getSupplierById(testId);
    var saved = String(r.supplier.commercialRegExpiry || '');
    if (saved.indexOf('2029') === -1)
      throw new Error('تاريخ السجل لم يُحدَّث. القيمة: ' + saved);
  });

  suite.run('renewDocument: تجديد البطاقة الضريبية', function() {
    if (!testId) throw new Error('تخطّي');
    var r = renewDocument(testId, 'taxCard', '2028-12-31');
    if (!r || !r.success) throw new Error('فشل تجديد البطاقة الضريبية: ' + JSON.stringify(r));
  });

  suite.run('التحقق من حفظ تاريخ تجديد البطاقة الضريبية', function() {
    if (!testId) throw new Error('تخطّي');
    var r = getSupplierById(testId);
    var saved = String(r.supplier.taxCardExpiry || '');
    if (saved.indexOf('2028') === -1)
      throw new Error('تاريخ البطاقة لم يُحدَّث. القيمة: ' + saved);
  });

  suite.run('تنظيف: حذف مورد اختبار الوثائق', function() {
    if (!testId) throw new Error('تخطّي');
    var r = deleteSupplier(testId);
    if (!r || !r.success) throw new Error('فشل الحذف');
    Logger.log('    ↳ تم حذف: ' + testId);
  });

  return suite.results();
}

// ══════════════════════════════════════════════════════════════
// ║  مجموعة 6: تحديث الحالة                                   ║
// ══════════════════════════════════════════════════════════════

function testStatusUpdate() {
  Logger.log('');
  Logger.log('━━━ 6. اختبارات تحديث الحالة (updateSupplierStatus) ━━━');
  var suite = createTestSuite();
  var D = buildTestData();
  var testId = null;

  suite.run('إنشاء مورد للاختبار', function() {
    var r = addSupplier(copyObj(D));
    if (!r || !r.success) throw new Error('فشل إنشاء المورد: ' + JSON.stringify(r));
    testId = r.supplierId;
  });

  var validStatuses = ['نشط', 'موقوف', 'تحت المراجعة', 'مستندات منتهية'];
  validStatuses.forEach(function(status) {
    suite.run('تغيير الحالة إلى "' + status + '" والتحقق', function() {
      if (!testId) throw new Error('تخطّي');
      var r = updateSupplierStatus(testId, status);
      if (!r || !r.success) throw new Error('فشل تغيير الحالة إلى "' + status + '"');
      var check = getSupplierById(testId);
      if (check.supplier.status !== status)
        throw new Error('الحالة لم تتغير. وجد: "' + check.supplier.status + '"');
    });
  });

  suite.run('رفض حالة غير مسموح بها', function() {
    if (!testId) throw new Error('تخطّي');
    var r = updateSupplierStatus(testId, 'حالة مجهولة');
    if (r && r.success) throw new Error('قُبلت حالة غير مسموح بها!');
  });

  suite.run('تنظيف: حذف مورد اختبار الحالة', function() {
    if (!testId) throw new Error('تخطّي');
    var r = deleteSupplier(testId);
    if (!r || !r.success) throw new Error('فشل الحذف');
    Logger.log('    ↳ تم حذف: ' + testId);
  });

  return suite.results();
}

// ══════════════════════════════════════════════════════════════
// ║  مجموعة 7: سجل التدقيق                                    ║
// ══════════════════════════════════════════════════════════════

function testAuditLog_SupplierFormActions() {
  Logger.log('');
  Logger.log('━━━ 7. اختبارات سجل التدقيق (AuditLog) ━━━');
  var suite = createTestSuite();
  var D = buildTestData();
  var testId = null;

  suite.run('إضافة مورد وفحص تسجيل ADD_SUPPLIER', function() {
    var r = addSupplier(copyObj(D));
    if (!r || !r.success) throw new Error('فشل إضافة المورد: ' + JSON.stringify(r));
    testId = r.supplierId;
    Utilities.sleep(500);
    var logs = AuditLog.getLogs({supplierId: testId});
    if (!logs || !Array.isArray(logs.logs)) throw new Error('سجل التدقيق لم يُرجع مصفوفة');
    var found = logs.logs.some(function(l) { return l.action === 'ADD_SUPPLIER'; });
    if (!found) throw new Error('لم يُسجَّل حدث ADD_SUPPLIER');
  });

  suite.run('تعديل مورد وفحص تسجيل UPDATE_SUPPLIER', function() {
    if (!testId) throw new Error('تخطّي');
    updateSupplier(testId, copyObj(D, {supplierName: D.supplierName + ' (معدّل)'}));
    Utilities.sleep(500);
    var logs = AuditLog.getLogs({supplierId: testId});
    var found = logs.logs.some(function(l) { return l.action === 'UPDATE_SUPPLIER'; });
    if (!found) throw new Error('لم يُسجَّل حدث UPDATE_SUPPLIER');
  });

  suite.run('تنظيف: حذف مورد اختبار سجل التدقيق', function() {
    if (!testId) throw new Error('تخطّي');
    deleteSupplier(testId);
  });

  return suite.results();
}

// ══════════════════════════════════════════════════════════════
// ║  مجموعة 8: حالات الحافة (Edge Cases)                      ║
// ══════════════════════════════════════════════════════════════

function testEdgeCases() {
  Logger.log('');
  Logger.log('━━━ 8. حالات الحافة (Edge Cases) ━━━');
  var suite = createTestSuite();

  suite.run('addSupplier: رفض null', function() {
    var r = addSupplier(null);
    if (r && r.success) throw new Error('قُبل null كبيانات مورد');
  });

  suite.run('addSupplier: رفض كائن فارغ {}', function() {
    var r = addSupplier({});
    if (r && r.success) throw new Error('قُبل كائن فارغ');
  });

  suite.run('getSupplierById: رفض ID وهمي', function() {
    var r = getSupplierById('VMS-FAKE-00000000');
    if (r && r.success && r.supplier) throw new Error('أُعيد مورد بـ ID وهمي!');
  });

  suite.run('updateSupplier: رفض ID وهمي', function() {
    var D = buildTestData();
    var r = updateSupplier('VMS-FAKE-00000000', copyObj(D));
    if (r && r.success) throw new Error('قُبل تعديل بـ ID وهمي');
  });

  suite.run('deleteSupplier: رفض ID وهمي', function() {
    var r = deleteSupplier('VMS-FAKE-00000000');
    if (r && r.success) throw new Error('قُبل حذف بـ ID وهمي');
  });

  suite.run('updateSupplierStatus: رفض ID وهمي', function() {
    var r = updateSupplierStatus('VMS-FAKE-00000000', 'نشط');
    if (r && r.success) throw new Error('قُبل تحديث حالة بـ ID وهمي');
  });

  suite.run('Validation: لا تنهار مع HTML Injection', function() {
    var D = buildTestData();
    var r = Validation.validateSupplier(copyObj(D, {
      supplierName: '<script>alert("xss")</script>',
      notes: '"><img src=x onerror=alert(1)>',
    }));
    if (!r) throw new Error('الدالة أعادت null مع HTML Injection');
  });

  suite.run('Validation: لا تنهار مع أنواع بيانات خاطئة', function() {
    var r = Validation.validateSupplier({
      supplierName: 12345,
      phone:        91234567,
      commercialRegNo: 1234567,
    });
    if (!r) throw new Error('الدالة انهارت مع أنواع بيانات خاطئة');
  });

  suite.run('getFormOptions: لا تُرجع null', function() {
    var r = getFormOptions();
    if (!r) throw new Error('getFormOptions أعادت null');
  });

  suite.run('getSuppliers: لا تنهار مع خيارات فارغة', function() {
    var r = getSuppliers({});
    if (!r) throw new Error('getSuppliers أعادت null');
  });

  suite.run('computeValidOmanIBAN: توليد IBAN صحيح حسابياً', function() {
    var iban = computeValidOmanIBAN('0400123456789012345');
    var r = Validation.validateSupplier({
      supplierName: 'اختبار IBAN',
      commercialRegNo: '9999999',
      commercialRegExpiry: '2027-01-01',
      phone: '91111111',
      region: 'مسقط',
      specialtyCategory: 'أخرى',
      status: 'نشط',
      iban: iban,
    });
    var ibanErr = (r.errors || []).some(function(e){ return e.field === 'iban' && e.type === 'INVALID_CHECKSUM'; });
    if (ibanErr) throw new Error('IBAN المُولَّد فشل في التحقق الحسابي: ' + iban);
  });

  return suite.results();
}

// ══════════════════════════════════════════════════════════════
// ║  أدوات مساعدة داخلية                                      ║
// ══════════════════════════════════════════════════════════════

function createTestSuite() {
  var state = { total: 0, passed: 0, failed: 0, errorList: [] };
  return {
    run: function(name, fn) {
      state.total++;
      try {
        fn();
        Logger.log('  ✅ ' + name);
        state.passed++;
      } catch(e) {
        Logger.log('  ❌ ' + name + ' | ' + e.message);
        state.failed++;
        state.errorList.push(name + ': ' + e.message);
      }
    },
    results: function() {
      Logger.log('  ─── ' + state.passed + '/' + state.total + ' نجاح ───');
      return { total: state.total, passed: state.passed, failed: state.failed, errors: state.errorList };
    }
  };
}

function copyObj(base, overrides) {
  var result = {};
  for (var k in base) {
    if (base.hasOwnProperty(k)) result[k] = base[k];
  }
  if (overrides) {
    for (var k2 in overrides) {
      if (overrides.hasOwnProperty(k2)) result[k2] = overrides[k2];
    }
  }
  return result;
}

function assertField(validationResult, fieldName) {
  var found = (validationResult.errors || []).some(function(e) {
    return e.field === fieldName;
  });
  if (!found) {
    var fields = (validationResult.errors || []).map(function(e){ return e.field; }).join(', ');
    throw new Error('لم يُبلَّغ عن خطأ في حقل "' + fieldName + '" — الحقول المُبلَّغة: [' + fields + ']');
  }
}
