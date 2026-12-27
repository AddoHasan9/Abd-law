/**
 * أعمدة الملف الشخصي بدون الصورة.
 * الصورة مخزّنة نصاً داخل القاعدة (قد تتجاوز 1.5 م.ب)، وهذا السجل يُقرأ مع كل طلب للخادم؛
 * جلبها هنا كان يستهلك حصة النقل الشهرية كاملة. تُطلب الصورة وحدها من /api/avatar وتُحفظ في المتصفح.
 */
export const PROFILE_COLUMNS = 'id, name, role, dept, phone, active, created_at, title, age, gender, birth_date' as const

export const avatarPath = (id: string) => `/api/avatar?u=${id}`
