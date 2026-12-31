-- كل حفظ كان يضيف سجلاً جديداً للمدير نفسه؛ نحذف النسخ غير الفعّالة المطابقة لاسم المدير الفعّال فقط
-- (السجلات غير الفعّالة بأسماء مختلفة هي تاريخ حقيقي لتغيير المدير وتبقى)
delete from public.company_managers m
using public.company_managers a
where a.company_id = m.company_id
  and a.active is true
  and m.active is not true
  and trim(m.name) = trim(a.name);
