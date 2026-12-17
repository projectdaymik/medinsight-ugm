/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface IcdReferenceItem {
  code: string;
  description: string;
  category: string;
}

export const ICD10_REFERENCE_LIST: IcdReferenceItem[] = [
  // Kebidanan / Obstetri
  { code: 'O00.1', description: 'Tubal pregnancy', category: 'Kebidanan' },
  { code: 'O13', description: 'Gestational [pregnancy-induced] hypertension', category: 'Kebidanan' },
  { code: 'O14.0', description: 'Mild to moderate pre-eclampsia', category: 'Kebidanan' },
  { code: 'O14.1', description: 'Severe pre-eclampsia', category: 'Kebidanan' },
  { code: 'O14.9', description: 'Pre-eclampsia, unspecified', category: 'Kebidanan' },
  { code: 'O15.0', description: 'Eclampsia in pregnancy', category: 'Kebidanan' },
  { code: 'O20.0', description: 'Threatened abortion', category: 'Kebidanan' },
  { code: 'O24.4', description: 'Diabetes mellitus arising in pregnancy', category: 'Kebidanan' },
  { code: 'O34.2', description: 'Maternal care due to uterine scar from previous surgery', category: 'Kebidanan' },
  { code: 'O42.0', description: 'Premature rupture of membranes, onset of labour within 24 hours', category: 'Kebidanan' },
  { code: 'O44.1', description: 'Placenta praevia with haemorrhage', category: 'Kebidanan' },
  { code: 'O45.9', description: 'Premature separation of placenta, unspecified', category: 'Kebidanan' },
  { code: 'O60.1', description: 'Preterm spontaneous labour with preterm delivery', category: 'Kebidanan' },
  { code: 'O62.2', description: 'Other uterine inertia', category: 'Kebidanan' },
  { code: 'O63.0', description: 'Prolonged first stage (of labour)', category: 'Kebidanan' },
  { code: 'O68.0', description: 'Labour and delivery complicated by fetal heart rate anomaly', category: 'Kebidanan' },
  { code: 'O72.0', description: 'Third-stage haemorrhage', category: 'Kebidanan' },
  { code: 'O72.1', description: 'Other immediate postpartum haemorrhage', category: 'Kebidanan' },
  { code: 'O80.0', description: 'Spontaneous vertex delivery', category: 'Kebidanan' },
  { code: 'O82.0', description: 'Delivery by elective caesarean section', category: 'Kebidanan' },
  { code: 'O82.1', description: 'Delivery by emergency caesarean section', category: 'Kebidanan' },
  { code: 'O99.0', description: 'Anaemia complicating pregnancy, childbirth and the puerperium', category: 'Kebidanan' },

  // Perinatal / Neonatus
  { code: 'P07.0', description: 'Extremely low birth weight', category: 'Perinatal' },
  { code: 'P07.1', description: 'Other low birth weight', category: 'Perinatal' },
  { code: 'P07.2', description: 'Extreme immaturity', category: 'Perinatal' },
  { code: 'P07.3', description: 'Other preterm infants', category: 'Perinatal' },
  { code: 'P21.0', description: 'Severe birth asphyxia', category: 'Perinatal' },
  { code: 'P21.1', description: 'Mild and moderate birth asphyxia', category: 'Perinatal' },
  { code: 'P22.0', description: 'Respiratory distress syndrome of newborn', category: 'Perinatal' },
  { code: 'P28.5', description: 'Respiratory failure of newborn', category: 'Perinatal' },
  { code: 'P36.9', description: 'Bacterial sepsis of newborn, unspecified', category: 'Perinatal' },
  { code: 'P59.9', description: 'Neonatal jaundice, unspecified', category: 'Perinatal' },

  // Kongenital
  { code: 'Q03.9', description: 'Congenital hydrocephalus, unspecified', category: 'Kongenital' },
  { code: 'Q21.0', description: 'Ventricular septal defect', category: 'Kongenital' },
  { code: 'Q21.1', description: 'Atrial septal defect', category: 'Kongenital' },
  { code: 'Q37.9', description: 'Unspecified cleft palate with unilateral cleft lip', category: 'Kongenital' },
  { code: 'Q79.0', description: 'Congenital diaphragmatic hernia', category: 'Kongenital' },

  // Kondisi Penyerta / Umum
  { code: 'A09', description: 'Infectious gastroenteritis and colitis, unspecified', category: 'Umum' },
  { code: 'A91', description: 'Dengue haemorrhagic fever', category: 'Umum' },
  { code: 'D62', description: 'Acute posthaemorrhagic anaemia', category: 'Umum' },
  { code: 'D64.9', description: 'Anaemia, unspecified', category: 'Umum' },
  { code: 'E44.0', description: 'Moderate protein-energy malnutrition', category: 'Umum' },
  { code: 'I10', description: 'Essential (primary) hypertension', category: 'Umum' },
  { code: 'J18.9', description: 'Pneumonia, unspecified', category: 'Umum' },
  { code: 'K35.8', description: 'Acute appendicitis, other and unspecified', category: 'Umum' },
  { code: 'N39.0', description: 'Urinary tract infection, site not specified', category: 'Umum' },
  { code: 'R57.1', description: 'Hypovolaemic shock', category: 'Umum' },
];

export function searchIcd10References(
  query: string,
  limit = 8
): IcdReferenceItem[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return ICD10_REFERENCE_LIST.slice(0, limit);
  }

  const startsWithCode: IcdReferenceItem[] = [];
  const includesCode: IcdReferenceItem[] = [];
  const matchesDescription: IcdReferenceItem[] = [];

  for (const item of ICD10_REFERENCE_LIST) {
    const codeLower = item.code.toLowerCase();
    const descLower = item.description.toLowerCase();
    if (codeLower.startsWith(q)) {
      startsWithCode.push(item);
    } else if (codeLower.includes(q)) {
      includesCode.push(item);
    } else if (descLower.includes(q) || item.category.toLowerCase().includes(q)) {
      matchesDescription.push(item);
    }
  }

  return [...startsWithCode, ...includesCode, ...matchesDescription].slice(
    0,
    limit
  );
}
