/** تاريخ اليوم بتوقيت بغداد بصيغة YYYY-MM-DD — الخادم يعمل بتوقيت UTC، فلا يُستخدم toISOString لتاريخ «اليوم» */
export const baghdadDay = (d: Date = new Date()): string => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Baghdad' })
