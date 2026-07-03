# Prompt: إصلاح صفحة التقارير بالكامل

## السياق

أنت مهندس برمجيات أول تعمل على مشروع **نظام إدارة الموردين (VMS)** المبني على Google Apps Script.

قبل أن تبدأ، اقرأ الملفات التالية بالكامل لفهم المشروع:
- `Plans/project_report.md` — المرجع الكامل للمعمارية والتصميم
- `Plans/code_review_report.md` — تقرير المراجعة والمشاكل المكتشفة
- `Plans/System Implementation.md` — قواعد التنفيذ الإلزامية

---

## المشكلة

صفحة التقارير (`Reports.html`) لا تعمل. عند الضغط على أي زر Excel أو PDF:
1. تظهر رسالة "جارٍ إنشاء الملف..."
2. ثم تظهر رسالة خطأ دون أن يُفتح أي ملف

وعند الضغط على زر "معاينة" لا يظهر شيء أو تظهر رسالة خطأ.

---

## تشخيص المشاكل — اقرأ هذا بعناية قبل التعديل

### المشكلة 1: توجيه الـ Format في `Code.gs` ❌

**الملف:** `Code.gs` — دالة `generateReport`

**ما يحدث الآن:**
دالة `generateReport` في `Code.gs` تستدعي دائماً `ReportService.generateReport()` بغض النظر عن قيمة `format`.

```javascript
// الكود الحالي — خاطئ
function generateReport(reportOptions) {
  // ...
  return ReportService.generateReport(reportOptions); // يُعاد دائماً بيانات خام فقط
}
```

**المطلوب:**
- إذا كان `format === 'excel'` → استدعاء `ReportService.exportToSheet(reportOptions)` (يُرجع `{success, url, fileName}`)
- إذا كان `format === 'pdf'` → استدعاء `ReportService.exportToPdf(reportOptions)` (يُرجع `{success, url, fileName}`)
- إذا كان `format === 'preview'` → استدعاء `ReportService.getPreviewData(reportOptions)` (يُرجع `{success, headers, rows, total}`)
- بدون format → استدعاء `ReportService.generateReport(reportOptions)` (البيانات الخام فقط)

---

### المشكلة 2: دوال التصدير والمعاينة غير موجودة في `ReportService.gs` ❌

**الملف:** `ReportService.gs`

`ReportService` يحتوي على `exportToSheet` لكن:
- لا توجد دالة `exportToPdf` للتصدير كـ PDF
- لا توجد دالة `getPreviewData` للمعاينة

**المطلوب:**

**أولاً — `exportToPdf(options)`:**
تعمل مثل `exportToSheet` تماماً ولكن بدلاً من إرجاع رابط Google Sheets، تُصدّر الـ Spreadsheet كـ PDF باستخدام:
```javascript
const blob = DriveApp.getFileById(newSS.getId()).getAs('application/pdf');
const pdfFile = DriveApp.createFile(blob);
// ثم احذف الـ Spreadsheet المؤقت وأرجع رابط الـ PDF
```

**ثانياً — `getPreviewData(options)`:**
تستدعي `generateReport(options)` داخلياً ثم تحوّل النتيجة للشكل الذي تتوقعه `_renderPreview` في الـ Frontend:
```javascript
getPreviewData(options) {
  const result = this.generateReport(options);
  if (!result.success) return result;
  
  const LIMIT = 10;
  const headers = result.columns.map(col => col.label); // مصفوفة أسماء الأعمدة
  const rows = result.rows.slice(0, LIMIT).map(row =>   // أول 10 صفوف كـ arrays
    result.columns.map(col => row[col.key] ?? '—')
  );
  
  return {
    success: true,
    headers,
    rows,
    total: result.rows.length,
  };
}
```

---

### المشكلة 3: `sortBy` داخل `filters` لا يصل للـ ReportService ❌

**الملف:** `Reports.html` — دالة `_buildParams` + `ReportService.gs` — دالة `generateReport`

**ما يحدث الآن:**
الـ Frontend يضع `sortBy` داخل كائن `filters`:
```javascript
// Reports.html → _buildParams
filters: {
  region:    '...',
  status:    '...',
  docExpiry: '...',
  sortBy:    document.getElementById('rpt-sort')?.value || 'serial', // ← داخل filters
},
```

لكن `ReportService.generateReport` يقرأ `options.sortBy` (على المستوى الأعلى مباشرةً):
```javascript
// ReportService.gs
if (options.sortBy && reportData.rows) { // ← يقرأ options.sortBy مش options.filters.sortBy
  reportData.rows = SupplierService._applySorting(...);
}
```

**الحل:** في دالة `generateReport` في `Code.gs`، بعد تحويل الـ type، انقل `sortBy` من `filters` إلى المستوى الأعلى:
```javascript
// في generateReport بعد TYPE_MAP
if (reportOptions.filters && reportOptions.filters.sortBy) {
  reportOptions.sortBy    = reportOptions.filters.sortBy;
  reportOptions.sortOrder = 'asc';
  delete reportOptions.filters.sortBy; // امسحها من filters عشان _applyFilters ما تتأثرش
}
```

---

### المشكلة 4: `r.filename` خطأ إملائي في `Reports.html` ❌

**الملف:** `Reports.html` — دالة `generate`

```javascript
// الكود الحالي — خاطئ
APP.showToast('تم الإنشاء', `تم إنشاء ${r.filename || 'التقرير'} بنجاح`, 'success');
//                                        ↑ filename (lowercase n) خطأ
```

`exportToSheet` يُرجع `r.fileName` (camelCase) لا `r.filename`.

**الحل:**
```javascript
APP.showToast('تم الإنشاء', `تم إنشاء ${r.fileName || 'التقرير'} بنجاح`, 'success');
```

---

## الملفات التي يجب تعديلها

| الملف | التعديل المطلوب |
|---|---|
| `Code.gs` | توجيه `format` لدوال مختلفة (exportToSheet / exportToPdf / getPreviewData) + نقل `sortBy` |
| `ReportService.gs` | إضافة دالتَي `exportToPdf` و `getPreviewData` |
| `Reports.html` | إصلاح `r.filename` → `r.fileName` |

---

## قواعد التنفيذ الإلزامية

1. **لا تغيّر معمارية المشروع** — Database ← Service ← Code ← Frontend
2. **حافظ على أسلوب الكود** — نفس التعليقات العربية + JSDoc لكل دالة جديدة
3. **`exportToPdf`** يجب أن تحذف الـ Spreadsheet المؤقت من Drive بعد استخراج الـ PDF
4. **`getPreviewData`** تُعيد أول 10 صفوف فقط بغض النظر عن حجم البيانات
5. **اختبر منطقياً** أن كل `format` يصل للدالة الصحيحة في `ReportService`
6. **لا تكسر** `exportToSheet` الموجودة — هي تعمل وتحتاجها كمرجع لـ `exportToPdf`

---

## النتيجة المتوقعة بعد الإصلاح

- ✅ زر Excel → يُنشئ ملف Google Sheets ويفتحه في تاب جديد
- ✅ زر PDF → يُنشئ ملف PDF ويفتحه في تاب جديد
- ✅ زر معاينة → يعرض جدول بأول 10 صفوف من التقرير داخل الصفحة
- ✅ الترتيب (Sort) → يعمل حسب الحقل المختار في القائمة
- ✅ جميع أنواع التقارير الستة تعمل (all, expired, region, specialty, status, custom)
