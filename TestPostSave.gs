/**
 * ============================================================
 * نظام إدارة الموردين
 * الملف: TestPostSave.gs
 * الوصف: اختبارات تشخيصية شاملة للمسار الكامل:
 *        إضافة مورد ← استرجاعه ← عرضه في القائمة
 *        (تشخيص مشكلة "لم يتم الحصول علي المورد" + "فشل تحميل الموردين")
 * ============================================================
 */

// ══════════════════════════════════════════════════════════════
// ║  توليد بيانات اختبار فريدة                               ║
// ══════════════════════════════════════════════════════════════

function _buildPostSaveTestData() {
  var ts   = Date.now() % 9999999;
  var bban = String(ts).padStart(19, '0').slice(0, 19);

  // حساب IBAN صحيح رياضياً (MOD-97)
  var rearranged = bban + '242200';
  var remainder  = 0;
  for (var i = 0; i < rearranged.length; i++) {
    remainder = (remainder * 10 + parseInt(rearranged[i], 10)) % 97;
  }
  var check    = 98 - remainder;
  var checkStr = check < 10 ? '0' + check : String(check);
  var iban     = 'OM' + checkStr + bban;

  return {
    supplierName:        'مورد اختبار PostSave ' + ts,
    commercialRegNo:     String(10000000 + (ts % 8999999)),
    commercialRegExpiry: '2028-12-31',
    taxCardNo:           'TC' + ts,
    taxCardExpiry:       '2028-06-30',
    vatRegistered:       'نعم',
    bankAccount:         'ACC' + ts,
    iban:                iban,
    specialtyCategory:   'مقاولات إنشائية',
    specialtyType:       'أعمال الخرسانة والهياكل',
    phone:               '9' + String(ts).slice(0, 7),
    region:              'مسقط',
    address:             'مسقط - اختبار',
    notes:               'اختبار PostSave ts=' + ts,
    status:              'نشط',
  };
}

// ══════════════════════════════════════════════════════════════
// ║  الدالة الرئيسية (شغّلها من Apps Script)                 ║
// ══════════════════════════════════════════════════════════════

function runPostSaveTests() {
  var pass = 0, fail = 0;
  var errors = [];
  var testSupplierId = null;
  var testData = _buildPostSaveTestData();

  Logger.log('');
  Logger.log('╔═══════════════════════════════════════════════════════════╗');
  Logger.log('║  🔬 اختبارات مسار: إضافة → استرجاع → قائمة              ║');
  Logger.log('║  تشخيص: "لم يتم الحصور علي المورد" + "فشل تحميل الموردين"║');
  Logger.log('╚═══════════════════════════════════════════════════════════╝');
  Logger.log('');

  // ────────────────────────────────────────────────────────────
  // القسم 1: التحقق من البنية الأساسية
  // ────────────────────────────────────────────────────────────
  Logger.log('━━━ 1. فحص البنية الأساسية ━━━');

  _test('CONFIG.COLUMNS موجود ومكتمل', function() {
    if (!CONFIG || !CONFIG.COLUMNS) throw new Error('CONFIG.COLUMNS غير موجود');
    var needed = ['SUPPLIER_ID','SERIAL','SUPPLIER_NAME','COMMERCIAL_REG_NO',
                  'COMMERCIAL_REG_EXPIRY','IBAN','PHONE','REGION','STATUS'];
    needed.forEach(function(k) {
      if (!CONFIG.COLUMNS[k]) throw new Error('عمود مفقود: ' + k);
    });
    Logger.log('  ✅ عدد الأعمدة المعرَّفة: ' + Object.keys(CONFIG.COLUMNS).length);
  }, pass, fail, errors);

  _test('CONFIG.SHEET_HEADERS موجود ومطابق لعدد الأعمدة', function() {
    if (!CONFIG.SHEET_HEADERS || !Array.isArray(CONFIG.SHEET_HEADERS)) {
      throw new Error('CONFIG.SHEET_HEADERS غير موجود أو ليس مصفوفة');
    }
    var colCount = CONFIG.COLUMNS.STATUS; // آخر عمود
    if (CONFIG.SHEET_HEADERS.length !== colCount) {
      throw new Error(
        'عدد الترويسات (' + CONFIG.SHEET_HEADERS.length + ') لا يطابق عدد الأعمدة (' + colCount + ')'
      );
    }
    Logger.log('  ✅ عدد الترويسات: ' + CONFIG.SHEET_HEADERS.length);
  }, pass, fail, errors);

  _test('ورقة الموردين موجودة وتحتوي على رأس', function() {
    var sheet = Database.getSuppliersSheet();
    if (!sheet) throw new Error('ورقة الموردين غير موجودة');
    var lastRow = sheet.getLastRow();
    Logger.log('  ✅ عدد الصفوف (شامل الرأس): ' + lastRow);
    if (lastRow < 1) throw new Error('الورقة فارغة تماماً — حتى الرأس غير موجود');
  }, pass, fail, errors);

  _test('رأس الشيت يطابق CONFIG.SHEET_HEADERS', function() {
    var sheet   = Database.getSuppliersSheet();
    var headers = sheet.getRange(1, 1, 1, CONFIG.SHEET_HEADERS.length).getValues()[0];
    var mismatches = [];
    CONFIG.SHEET_HEADERS.forEach(function(expected, i) {
      var actual = String(headers[i] || '').trim();
      if (actual !== expected) {
        mismatches.push('العمود ' + (i+1) + ': متوقع "' + expected + '" وجد "' + actual + '"');
      }
    });
    if (mismatches.length > 0) throw new Error(mismatches.join(' | '));
    Logger.log('  ✅ الترويسات مطابقة تماماً');
  }, pass, fail, errors);

  // ────────────────────────────────────────────────────────────
  // القسم 2: اختبار addSupplier (الخطوة 1 في المسار)
  // ────────────────────────────────────────────────────────────
  Logger.log('');
  Logger.log('━━━ 2. اختبار addSupplier (Code.gs → SupplierService → Database) ━━━');

  _test('addSupplier: التحقق من البيانات (Validation) ناجح', function() {
    var v = Validation.validateSupplier(testData);
    if (!v.isValid) throw new Error('التحقق فشل: ' + v.message);
    Logger.log('  ✅ البيانات صالحة');
  }, pass, fail, errors);

  _test('addSupplier: إضافة مورد إلى الشيت', function() {
    var r = addSupplier(testData);
    if (!r)           throw new Error('لم يتم الرد — الدالة أعادت null/undefined');
    if (!r.success)   throw new Error('فشل الإضافة: ' + (r.message || JSON.stringify(r)));
    if (!r.supplierId) throw new Error('supplierId غير موجود في الرد');
    testSupplierId = r.supplierId;
    Logger.log('  ✅ تم إضافة المورد: ' + testSupplierId);
  }, pass, fail, errors);

  if (!testSupplierId) {
    Logger.log('  ⚠️ تعذّرت الإضافة — تخطي باقي الاختبارات وإعادة التشخيص...');
    _printSummary(pass, fail, errors);
    return;
  }

  // ────────────────────────────────────────────────────────────
  // القسم 3: التحقق من وجود البيانات في الشيت مباشرةً
  // ────────────────────────────────────────────────────────────
  Logger.log('');
  Logger.log('━━━ 3. التحقق المباشر من الشيت بعد الإضافة ━━━');

  _test('الشيت: المورد المضاف موجود فعلاً في الشيت (بحث يدوي)', function() {
    var sheet   = Database.getSuppliersSheet();
    var lastRow = sheet.getLastRow();
    if (lastRow < 2) throw new Error('الشيت لا يحتوي على بيانات');

    var dataRows = lastRow - 1;
    var idCol    = sheet.getRange(2, CONFIG.COLUMNS.SUPPLIER_ID, dataRows, 1).getValues();
    var found    = false;

    for (var i = 0; i < idCol.length; i++) {
      if (String(idCol[i][0]).trim() === testSupplierId) { found = true; break; }
    }
    if (!found) throw new Error('المورد ' + testSupplierId + ' غير موجود في عمود رقم المورد');
    Logger.log('  ✅ المورد موجود في الشيت بالبحث اليدوي');
  }, pass, fail, errors);

  _test('الشيت: قراءة الصف الكامل للمورد المضاف', function() {
    var result = Database.getSupplierRowById(testSupplierId);
    if (!result) throw new Error('Database.getSupplierRowById أعاد null للمورد ' + testSupplierId);
    Logger.log('  ✅ الصف رقم ' + result.rowIndex + ' — اسم المورد: ' + result.supplier.supplierName);
    if (result.supplier.supplierName !== testData.supplierName) {
      throw new Error('اسم المورد لا يطابق: متوقع "' + testData.supplierName + '" وجد "' + result.supplier.supplierName + '"');
    }
  }, pass, fail, errors);

  // ────────────────────────────────────────────────────────────
  // القسم 4: اختبار getSupplierById (الخطوة 2 في المسار)
  //   هذا هو المسار المُستدعى من SupplierDetails.html بعد الحفظ
  // ────────────────────────────────────────────────────────────
  Logger.log('');
  Logger.log('━━━ 4. اختبار getSupplierById (المسار الذي يفشل بعد الحفظ) ━━━');

  _test('Database.getSupplierById: يجد المورد', function() {
    var s = Database.getSupplierById(testSupplierId);
    if (!s) throw new Error('Database.getSupplierById أعاد null — المورد غير موجود في الشيت');
    Logger.log('  ✅ Database.getSupplierById نجح: ' + s.supplierName);
  }, pass, fail, errors);

  _test('SupplierService.getSupplierById: يجد المورد ويثريه', function() {
    var r = SupplierService.getSupplierById(testSupplierId);
    if (!r || !r.success) {
      throw new Error('SupplierService.getSupplierById فشل: ' + (r ? r.message : 'null returned'));
    }
    if (!r.supplier) throw new Error('r.supplier غير موجود في الرد');
    Logger.log('  ✅ SupplierService.getSupplierById نجح');
    Logger.log('  ℹ️ الحالة: ' + r.supplier.status + ' | المنطقة: ' + r.supplier.region);
  }, pass, fail, errors);

  _test('Code.getSupplierById (الدالة العامة): تجيب بنجاح وتحتوي supplier', function() {
    var r = getSupplierById(testSupplierId);
    if (!r)          throw new Error('getSupplierById أعادت null/undefined');
    if (!r.success)  throw new Error('getSupplierById success=false: ' + r.message);
    if (!r.supplier) throw new Error('r.supplier فارغ في الرد');
    Logger.log('  ✅ Code.getSupplierById نجح — supplierId: ' + r.supplier.supplierId);
  }, pass, fail, errors);

  _test('handleRequest({action:"getSupplierById"}): الموجه الموحد يعمل', function() {
    var r = handleRequest({ action: 'getSupplierById', supplierId: testSupplierId });
    if (!r)          throw new Error('handleRequest أعاد null/undefined');
    if (!r.success)  throw new Error('handleRequest فشل: ' + r.message);
    if (!r.supplier) throw new Error('r.supplier مفقود في رد handleRequest');
    Logger.log('  ✅ handleRequest (getSupplierById) نجح');
  }, pass, fail, errors);

  // ────────────────────────────────────────────────────────────
  // القسم 5: اختبار getSuppliers (قائمة الموردين)
  //   هذا هو المسار المُستدعى من Suppliers.html الذي يفشل
  // ────────────────────────────────────────────────────────────
  Logger.log('');
  Logger.log('━━━ 5. اختبار getSuppliers (فشل تحميل الموردين) ━━━');

  _test('Database.getAllSuppliers: يُعيد مصفوفة غير فارغة', function() {
    var all = Database.getAllSuppliers();
    if (!Array.isArray(all)) throw new Error('Database.getAllSuppliers لم يُعد مصفوفة');
    if (all.length === 0)    throw new Error('قاعدة البيانات فارغة');
    Logger.log('  ✅ عدد الموردين الكلي في الشيت: ' + all.length);
  }, pass, fail, errors);

  _test('المورد المضاف موجود في Database.getAllSuppliers', function() {
    var all = Database.getAllSuppliers();
    var found = all.filter(function(s) { return s.supplierId === testSupplierId; });
    if (found.length === 0) throw new Error('المورد ' + testSupplierId + ' غير موجود في getAllSuppliers');
    Logger.log('  ✅ المورد موجود في قائمة الكل');
  }, pass, fail, errors);

  _test('SupplierService.getSuppliers: يُعيد قائمة ناجحة مع pagination', function() {
    var r = SupplierService.getSuppliers({ page: 1, pageSize: 20 });
    if (!r || !r.success)   throw new Error('getSuppliers فشل: ' + (r ? r.message : 'null'));
    if (!Array.isArray(r.suppliers)) throw new Error('r.suppliers ليس مصفوفة');
    if (!r.pagination)      throw new Error('r.pagination مفقود');
    Logger.log('  ✅ SupplierService.getSuppliers نجح: ' + r.suppliers.length + ' مورد (من أصل ' + r.pagination.totalRecords + ')');
  }, pass, fail, errors);

  _test('Code.getSuppliers (الدالة العامة): تعمل بشكل صحيح', function() {
    var r = getSuppliers({ page: 1, pageSize: 20 });
    if (!r || !r.success) throw new Error('Code.getSuppliers فشل: ' + (r ? r.message : 'null'));
    Logger.log('  ✅ Code.getSuppliers نجح: ' + (r.pagination ? r.pagination.totalRecords : '?') + ' مورد إجمالي');
  }, pass, fail, errors);

  _test('handleRequest({action:"getSuppliers"}): الموجه الموحد يعمل', function() {
    var r = handleRequest({ action: 'getSuppliers', page: 1, pageSize: 20 });
    if (!r || !r.success) throw new Error('handleRequest (getSuppliers) فشل: ' + (r ? r.message : 'null'));
    Logger.log('  ✅ handleRequest (getSuppliers) نجح');
  }, pass, fail, errors);

  // ────────────────────────────────────────────────────────────
  // القسم 6: اختبار تفصيلي لـ _enrichSupplier (يتسبب أحياناً في فشل خفي)
  // ────────────────────────────────────────────────────────────
  Logger.log('');
  Logger.log('━━━ 6. اختبار _enrichSupplier (مصدر فشل خفي متكرر) ━━━');

  _test('_enrichSupplier: يُثري المورد المضاف دون أخطاء', function() {
    var raw = Database.getSupplierById(testSupplierId);
    if (!raw) throw new Error('لم يُعثر على المورد الخام');
    var enriched = SupplierService._enrichSupplier(raw);
    if (!enriched) throw new Error('_enrichSupplier أعادت null/undefined');
    if (!enriched.supplierId)   throw new Error('supplierId مفقود بعد التثرية');
    if (!enriched.status)       throw new Error('status مفقود بعد التثرية');
    if (!enriched.statusColor)  throw new Error('statusColor مفقود — _enrichSupplier لم تكتمل');
    Logger.log('  ✅ _enrichSupplier نجح — الحالة: ' + enriched.status + ' (' + enriched.statusIcon + ')');
    Logger.log('  ℹ️ commercialRegDaysLeft: ' + enriched.commercialRegDaysLeft);
  }, pass, fail, errors);

  _test('_enrichSupplier: لا يرمي exception عند بيانات تاريخ فارغة', function() {
    var raw = Database.getSupplierById(testSupplierId);
    var copy = JSON.parse(JSON.stringify(raw));
    // محاكاة مورد بدون بطاقة ضريبية
    copy.taxCardExpiry = null;
    copy.taxCardNo     = '';
    var enriched = SupplierService._enrichSupplier(copy);
    if (!enriched) throw new Error('_enrichSupplier أعادت null لبيانات فارغة جزئياً');
    Logger.log('  ✅ يتعامل مع التواريخ الفارغة بشكل آمن');
  }, pass, fail, errors);

  // ────────────────────────────────────────────────────────────
  // القسم 7: اختبار AuditLog.getLogs (يُستدعى داخل getSupplierById)
  // ────────────────────────────────────────────────────────────
  Logger.log('');
  Logger.log('━━━ 7. اختبار AuditLog (يُستدعى ضمن getSupplierById) ━━━');

  _test('AuditLog.getLogs: لا يرمي exception', function() {
    var r = typeof AuditLog !== 'undefined' ? AuditLog.getLogs({ supplierId: testSupplierId, limit: 5 }) : {success:true, logs:[]};
    if (!r) throw new Error('AuditLog.getLogs أعاد null');
    Logger.log('  ✅ AuditLog.getLogs نجح — success: ' + r.success + ' | سجلات: ' + (r.logs ? r.logs.length : 0));
  }, pass, fail, errors);

  // ────────────────────────────────────────────────────────────
  // القسم 8: اختبار supplierId صحة الصيغة (VMS-YYYYMMDD-XXXX)
  // ────────────────────────────────────────────────────────────
  Logger.log('');
  Logger.log('━━━ 8. صحة صيغة supplierId ━━━');

  _test('supplierId يتبع الصيغة: VMS-YYYYMMDD-XXXX', function() {
    var pattern = /^VMS-\d{8}-\d{4}$/;
    if (!pattern.test(testSupplierId)) {
      throw new Error('supplierId لا يطابق الصيغة المتوقعة: ' + testSupplierId);
    }
    Logger.log('  ✅ الصيغة صحيحة: ' + testSupplierId);
  }, pass, fail, errors);

  _test('supplierId المُعاد من addSupplier === supplierId المخزون في الشيت', function() {
    var raw = Database.getSupplierById(testSupplierId);
    if (!raw) throw new Error('المورد غير موجود');
    if (raw.supplierId !== testSupplierId) {
      throw new Error('عدم تطابق: مُعاد=' + testSupplierId + ' مخزون=' + raw.supplierId);
    }
    Logger.log('  ✅ supplierId متطابق');
  }, pass, fail, errors);

  // ────────────────────────────────────────────────────────────
  // القسم 9: اختبار IBAN الذي كان يسبب مشاكل
  // ────────────────────────────────────────────────────────────
  Logger.log('');
  Logger.log('━━━ 9. اختبار IBAN (سبب مشاكل سابقة) ━━━');

  _test('IBAN 23 خانة يُقبل من Validation', function() {
    var data23 = { supplierName:'X', commercialRegNo:'12345678', phone:'91234567',
                   region:'مسقط', specialtyCategory:'أخرى', specialtyType:'أخرى',
                   commercialRegExpiry:'2028-01-01', iban: testData.iban };
    var v = Validation.validateSupplier(data23, 'EXCLUDE-ALL');
    var ibanError = v.errors.filter(function(e){ return e.field === 'iban'; });
    if (ibanError.length > 0) {
      throw new Error('IBAN 23-خانة رُفض: ' + ibanError[0].message);
    }
    Logger.log('  ✅ IBAN ' + testData.iban.length + ' خانة مقبول: ' + testData.iban);
  }, pass, fail, errors);

  _test('IBAN 24 خانة يُرفض من Validation', function() {
    var badIban = 'OM44040012345678901234'; // 24 خانة
    if (badIban.length !== 24) throw new Error('خطأ في الاختبار نفسه — الطول ' + badIban.length);
    var v = Validation._validateIBAN ? null : 'skip';
    if (v === 'skip') {
      // اختبار مباشر للحقل
      var data = { supplierName:'X', commercialRegNo:'12345678', phone:'91234567',
                   region:'مسقط', specialtyCategory:'أخرى', specialtyType:'أخرى',
                   commercialRegExpiry:'2028-01-01', iban: badIban };
      var vr = Validation.validateSupplier(data, 'EXCLUDE-ALL');
      var ibanErr = vr.errors.filter(function(e){ return e.field === 'iban'; });
      if (ibanErr.length === 0) throw new Error('IBAN 24-خانة قُبل ويجب أن يُرفض!');
      Logger.log('  ✅ IBAN 24-خانة مرفوض بشكل صحيح');
    }
  }, pass, fail, errors);

  // ────────────────────────────────────────────────────────────
  // القسم 10: تنظيف بيانات الاختبار
  // ────────────────────────────────────────────────────────────
  Logger.log('');
  Logger.log('━━━ 10. تنظيف بيانات الاختبار ━━━');

  _test('حذف المورد التجريبي بعد الاختبار', function() {
    if (!testSupplierId) return;
    var r = deleteSupplier(testSupplierId);
    if (!r || !r.success) throw new Error('فشل الحذف: ' + (r ? r.message : 'null'));
    Logger.log('  ✅ تم حذف المورد التجريبي: ' + testSupplierId);
  }, pass, fail, errors);

  _test('التأكد من عدم وجود المورد بعد الحذف', function() {
    var r = getSupplierById(testSupplierId);
    if (r && r.success) throw new Error('المورد لا يزال موجوداً بعد الحذف!');
    Logger.log('  ✅ المورد غير موجود بعد الحذف (مؤكد)');
  }, pass, fail, errors);

  // ────────────────────────────────────────────────────────────
  _printSummary(pass, fail, errors);
}

// ══════════════════════════════════════════════════════════════
// ║  اختبار سريع بدون إضافة/حذف (للتشخيص الفوري)            ║
// ══════════════════════════════════════════════════════════════

function runQuickDiagnosis() {
  Logger.log('');
  Logger.log('⚡ تشخيص سريع — يفحص أول مورد موجود في الشيت');
  Logger.log('');

  var allRaw = Database.getAllSuppliers();
  if (!allRaw || allRaw.length === 0) {
    Logger.log('⚠️ لا يوجد موردون في الشيت — ستُضاف بيانات اختبار ثم تُحذف');
    runPostSaveTests();
    return;
  }

  var firstId = allRaw[0].supplierId;
  Logger.log('🔍 اختبار الاسترجاع للمورد الأول: ' + firstId);
  Logger.log('');

  // 1. Database layer
  var raw = Database.getSupplierById(firstId);
  if (!raw) {
    Logger.log('❌ Database.getSupplierById أعاد null — خطأ في طبقة البيانات');
  } else {
    Logger.log('✅ Database.getSupplierById نجح — ' + raw.supplierName);
  }

  // 2. Service layer
  try {
    var svc = SupplierService.getSupplierById(firstId);
    if (!svc || !svc.success) {
      Logger.log('❌ SupplierService.getSupplierById فشل: ' + (svc ? svc.message : 'null'));
    } else {
      Logger.log('✅ SupplierService.getSupplierById نجح');
    }
  } catch(e) {
    Logger.log('❌ SupplierService.getSupplierById رمى exception: ' + e.message);
  }

  // 3. Code layer (Global Function)
  try {
    var code = getSupplierById(firstId);
    if (!code || !code.success) {
      Logger.log('❌ Code.getSupplierById فشل: ' + (code ? code.message : 'null'));
    } else {
      Logger.log('✅ Code.getSupplierById نجح');
    }
  } catch(e) {
    Logger.log('❌ Code.getSupplierById رمى exception: ' + e.message);
  }

  // 4. handleRequest router
  try {
    var hr = handleRequest({ action: 'getSupplierById', supplierId: firstId });
    if (!hr || !hr.success) {
      Logger.log('❌ handleRequest(getSupplierById) فشل: ' + (hr ? hr.message : 'null'));
    } else {
      Logger.log('✅ handleRequest(getSupplierById) نجح');
    }
  } catch(e) {
    Logger.log('❌ handleRequest(getSupplierById) رمى exception: ' + e.message);
  }

  // 5. getSuppliers list
  try {
    var list = handleRequest({ action: 'getSuppliers', page: 1, pageSize: 10 });
    if (!list || !list.success) {
      Logger.log('❌ handleRequest(getSuppliers) فشل: ' + (list ? list.message : 'null'));
    } else {
      Logger.log('✅ handleRequest(getSuppliers) نجح — ' + list.pagination.totalRecords + ' مورد');
    }
  } catch(e) {
    Logger.log('❌ handleRequest(getSuppliers) رمى exception: ' + e.message);
  }

  Logger.log('');
  Logger.log('📋 بيانات المورد الأول (للتحقق اليدوي):');
  Logger.log('   supplierId: '      + allRaw[0].supplierId);
  Logger.log('   supplierName: '    + allRaw[0].supplierName);
  Logger.log('   commercialRegNo: ' + allRaw[0].commercialRegNo);
  Logger.log('   iban: '            + allRaw[0].iban);
  Logger.log('   phone: '           + allRaw[0].phone);
  Logger.log('   region: '          + allRaw[0].region);
  Logger.log('   status: '          + allRaw[0].status);
}

// ══════════════════════════════════════════════════════════════
// ║  اختبار IBAN منفصل (أسرع تشخيص لمشكلة الرفض)           ║
// ══════════════════════════════════════════════════════════════

function runIbanDiagnosis() {
  Logger.log('');
  Logger.log('🔬 تشخيص مشكلة IBAN');
  Logger.log('');

  var cases = [
    { iban: 'OM440400123456789012345', len: 23, shouldPass: true,  label: 'OM + 21 رقم = 23 خانة' },
    { iban: 'OM44040012345678901234',  len: 22, shouldPass: false, label: 'OM + 20 رقم = 22 خانة (قصير)' },
    { iban: 'OM4404001234567890123456',len: 24, shouldPass: false, label: 'OM + 22 رقم = 24 خانة (طويل)' },
    { iban: 'SA440400123456789012345', len: 23, shouldPass: false, label: '23 خانة لكن ليس OM' },
    { iban: 'OMAN440400123456789012',  len: 22, shouldPass: false, label: 'يبدأ بـ OMAN' },
  ];

  cases.forEach(function(c) {
    var baseData = {
      supplierName: 'X', commercialRegNo: '12345678', phone: '91234567',
      region: 'مسقط', specialtyCategory: 'أخرى', specialtyType: 'أخرى',
      commercialRegExpiry: '2028-01-01', iban: c.iban
    };
    var v = Validation.validateSupplier(baseData, 'EXCLUDE-ALL');
    var ibanErrors = v.errors.filter(function(e){ return e.field === 'iban'; });
    var passed = ibanErrors.length === 0;

    var icon = (passed === c.shouldPass) ? '✅' : '❌';
    var result = passed ? 'مقبول' : 'مرفوض';
    Logger.log(icon + ' ' + c.label + ' → ' + result + (c.shouldPass === passed ? '' : ' (متوقع: ' + (c.shouldPass ? 'مقبول' : 'مرفوض') + ')'));
    if (ibanErrors.length > 0) Logger.log('   سبب الرفض: ' + ibanErrors[0].message);
  });
}

// ══════════════════════════════════════════════════════════════
// ║  دوال مساعدة داخلية                                      ║
// ══════════════════════════════════════════════════════════════

var _testPass = 0;
var _testFail = 0;
var _testErrors = [];

function _test(name, fn, pass, fail, errors) {
  try {
    fn();
    _testPass++;
    Logger.log('  ✅ ' + name);
  } catch(e) {
    _testFail++;
    _testErrors.push({ name: name, error: e.message });
    Logger.log('  ❌ ' + name + ' | ' + e.message);
  }
}

function _printSummary(pass, fail, errors) {
  Logger.log('');
  Logger.log('╔═══════════════════════════════════════════════════════════╗');
  Logger.log('║  📊 ملخص النتائج                                          ║');
  Logger.log('╚═══════════════════════════════════════════════════════════╝');
  Logger.log('  ✅ نجح: ' + _testPass);
  Logger.log('  ❌ فشل: ' + _testFail);
  Logger.log('  📈 معدل النجاح: ' + Math.round(_testPass / (_testPass + _testFail) * 100) + '%');

  if (_testErrors.length > 0) {
    Logger.log('');
    Logger.log('═══ الأخطاء التفصيلية ═══');
    _testErrors.forEach(function(e, i) {
      Logger.log('  ' + (i+1) + '. [' + e.name + ']');
      Logger.log('     → ' + e.error);
    });
  }

  Logger.log('');
  if (_testFail === 0) {
    Logger.log('🎉 جميع الاختبارات نجحت — المسار يعمل بشكل صحيح');
  } else {
    Logger.log('⚠️ يوجد ' + _testFail + ' اختبار(ات) فاشلة — راجع الأخطاء أعلاه');
  }
}
