/** Every navigation destination, in order. */
export const SECTIONS = [
  ['overview', 'نظرة عامة', 'home'], ['government', 'الحكومة', 'bank'], ['economy', 'الاقتصاد', 'chart'], ['population', 'السكان', 'users'],
  ['military', 'الجيش', 'shield'], ['diplomacy', 'الدبلوماسية', 'link'], ['intelligence', 'الاستخبارات', 'target'], ['resources', 'الموارد', 'cube'],
  ['infrastructure', 'البنية التحتية', 'build'], ['technology', 'التقنية', 'star'], ['trade', 'التجارة', 'layers'], ['relations', 'العلاقات الخارجية', 'globe'],
  ['statistics', 'الإحصاءات الوطنية', 'list'], ['events', 'الأحداث', 'alert'], ['settings', 'الإعدادات', 'info'],
] as const;
export type SectionId = (typeof SECTIONS)[number][0];
