/**
 * Kuwait governorates and their residential areas, Arabic and English.
 * Addresses are stored with the Arabic names (what the delivery team uses);
 * English is for display on the English site.
 */
type Area = [ar: string, en: string];

export const kuwaitGovernorates: { ar: string; en: string; areas: Area[] }[] = [
  {
    ar: 'العاصمة', en: 'Capital',
    areas: [
      ['مدينة الكويت', 'Kuwait City'], ['دسمان', 'Dasman'], ['شرق', 'Sharq'], ['المرقاب', 'Mirqab'], ['القبلة', 'Qibla'],
      ['الصالحية', 'Salhiya'], ['بنيد القار', 'Bneid Al-Gar'], ['الدسمة', 'Dasma'], ['الدعية', 'Daiya'],
      ['ضاحية عبدالله السالم', 'Abdullah Al-Salem'], ['الفيحاء', 'Faiha'], ['كيفان', 'Kaifan'], ['الخالدية', 'Khaldiya'],
      ['المنصورية', 'Mansouriya'], ['النزهة', 'Nuzha'], ['القادسية', 'Qadsiya'], ['قرطبة', 'Qortuba'], ['الروضة', 'Rawda'],
      ['الشامية', 'Shamiya'], ['الشويخ', 'Shuwaikh'], ['الشويخ الصناعية', 'Shuwaikh Industrial'], ['السرة', 'Surra'],
      ['اليرموك', 'Yarmouk'], ['العديلية', 'Adailiya'], ['غرناطة', 'Granada'], ['الصليبيخات', 'Sulaibikhat'],
      ['الدوحة', 'Doha'], ['النهضة', 'Nahda'], ['القيروان', 'Qairawan'], ['شمال غرب الصليبيخات', 'North West Sulaibikhat'],
    ],
  },
  {
    ar: 'حولي', en: 'Hawalli',
    areas: [
      ['حولي', 'Hawalli'], ['السالمية', 'Salmiya'], ['الرميثية', 'Rumaithiya'], ['الجابرية', 'Jabriya'], ['مشرف', 'Mishref'],
      ['بيان', 'Bayan'], ['سلوى', 'Salwa'], ['الشعب', 'Shaab'], ['الشهداء', 'Shuhada'], ['الصديق', 'Siddiq'],
      ['حطين', 'Hittin'], ['الزهراء', 'Zahra'], ['السلام', 'Salam'], ['مبارك العبدالله', 'Mubarak Al-Abdullah'],
      ['البدع', 'Al-Bidaa'], ['ميدان حولي', 'Maidan Hawalli'],
    ],
  },
  {
    ar: 'الفروانية', en: 'Farwaniya',
    areas: [
      ['الفروانية', 'Farwaniya'], ['خيطان', 'Khaitan'], ['جليب الشيوخ', 'Jleeb Al-Shuyoukh'], ['العارضية', 'Ardiya'],
      ['العارضية الصناعية', 'Ardiya Industrial'], ['الأندلس', 'Andalous'], ['الرابية', 'Rabiya'], ['الرحاب', 'Rehab'],
      ['الرقعي', 'Riggae'], ['العمرية', 'Omariya'], ['إشبيلية', 'Ishbiliya'], ['الفردوس', 'Firdous'],
      ['عبدالله المبارك', 'Abdullah Al-Mubarak'], ['غرب عبدالله المبارك', 'West Abdullah Al-Mubarak'], ['الضجيج', 'Dhajeej'],
      ['صباح الناصر', 'Sabah Al-Nasser'], ['أبرق خيطان', 'Abraq Khaitan'], ['الشدادية', 'Shadadiya'],
    ],
  },
  {
    ar: 'الأحمدي', en: 'Ahmadi',
    areas: [
      ['الأحمدي', 'Ahmadi'], ['الفحيحيل', 'Fahaheel'], ['المنقف', 'Mangaf'], ['أبو حليفة', 'Abu Halifa'], ['الفنطاس', 'Fintas'],
      ['المهبولة', 'Mahboula'], ['العقيلة', 'Egaila'], ['الرقة', 'Riqqa'], ['هدية', 'Hadiya'], ['الصباحية', 'Sabahiya'],
      ['فهد الأحمد', 'Fahad Al-Ahmad'], ['جابر العلي', 'Jaber Al-Ali'], ['الظهر', 'Dhaher'], ['علي صباح السالم', 'Ali Sabah Al-Salem'],
      ['مدينة صباح الأحمد', 'Sabah Al-Ahmad City'], ['صباح الأحمد البحرية', 'Sabah Al-Ahmad Marine City'], ['الخيران', 'Khairan'],
      ['الوفرة', 'Wafra'], ['الزور', 'Zour'], ['ميناء عبدالله', 'Mina Abdullah'], ['الشعيبة', 'Shuaiba'], ['الجليعة', 'Julaia'],
      ['بنيدر', 'Bnaider'], ['النويصيب', 'Nuwaiseeb'],
    ],
  },
  {
    ar: 'الجهراء', en: 'Jahra',
    areas: [
      ['الجهراء', 'Jahra'], ['سعد العبدالله', 'Saad Al-Abdullah'], ['القصر', 'Qasr'], ['النعيم', 'Naeem'], ['النسيم', 'Naseem'],
      ['العيون', 'Oyoun'], ['تيماء', 'Taima'], ['الواحة', 'Waha'], ['أمغرة', 'Amghara'], ['الصليبية', 'Sulaibiya'],
      ['كبد', 'Kabd'], ['العبدلي', 'Abdali'], ['الصبية', 'Subiya'], ['المطلاع', 'Mutlaa'], ['مدينة جابر الأحمد', 'Jaber Al-Ahmad City'],
    ],
  },
  {
    ar: 'مبارك الكبير', en: 'Mubarak Al-Kabeer',
    areas: [
      ['مبارك الكبير', 'Mubarak Al-Kabeer'], ['العدان', 'Adan'], ['القرين', 'Qurain'], ['القصور', 'Qusour'],
      ['صباح السالم', 'Sabah Al-Salem'], ['المسيلة', 'Messila'], ['أبو فطيرة', 'Abu Fatira'], ['أبو الحصانية', 'Abu Al-Hasaniya'],
      ['الفنيطيس', 'Fnaitees'], ['المسايل', 'Masayel'], ['صبحان', 'Sabhan'],
    ],
  },
];

export const governorateEn = (ar = '') => kuwaitGovernorates.find((g) => g.ar === ar)?.en ?? ar;
export const areaEn = (ar = '') => {
  for (const g of kuwaitGovernorates) for (const [a, e] of g.areas) if (a === ar) return e;
  return ar;
};
