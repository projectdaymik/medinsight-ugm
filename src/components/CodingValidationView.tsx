/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Search } from 'lucide-react';

interface ICDRule {
  id: string;
  code: string;
  type: 'ICD-10' | 'ICD-9';
  name: string;
  category: string;
  definition: string;
  requiredDocs: string;
}

const COMMON_ICD_DATABASE: ICDRule[] = [
  // ICD-10 Kebidanan
  {
    id: 'c-1',
    code: 'O14.1',
    type: 'ICD-10',
    name: 'Preeklampsia Berat (Severe pre-eclampsia)',
    category: 'Kebidanan',
    definition:
      'Komplikasi kehamilan di atas usia 20 minggu yang ditandai tekanan darah sangat tinggi (≥160/110 mmHg), proteinuria bermakna, atau tanda kerusakan organ seperti gangguan fungsi hati, ginjal, maupun penglihatan.',
    requiredDocs: 'Lampirkan hasil lab proteinuria, pemantauan tekanan darah, dan TTD DPJP.',
  },
  {
    id: 'c-2',
    code: 'O80.0',
    type: 'ICD-10',
    name: 'Persalinan Normal (Spontaneous vertex delivery)',
    category: 'Kebidanan',
    definition:
      'Proses kelahiran bayi cukup bulan secara spontan melalui jalan lahir dengan presentasi kepala (belakang kepala) tanpa tindakan operatif atau penyulit obstetri yang bermakna.',
    requiredDocs: 'Lampirkan ringkasan persalinan, partograf, dan resume medis.',
  },
  {
    id: 'c-7',
    code: 'O00.1',
    type: 'ICD-10',
    name: 'Kehamilan Ektopik Tuba (Tubal pregnancy)',
    category: 'Kebidanan',
    definition:
      'Kehamilan abnormal di mana sel telur yang telah dibuahi menempel dan berkembang di saluran tuba falopi, bukan di dalam rongga rahim, sehingga berisiko ruptur dan perdarahan internal.',
    requiredDocs: 'Lampirkan hasil USG, laporan operasi, dan informed consent.',
  },
  {
    id: 'c-8',
    code: 'O15.0',
    type: 'ICD-10',
    name: 'Eklampsia dalam Kehamilan (Eclampsia in pregnancy)',
    category: 'Kebidanan',
    definition:
      'Kondisi gawat darurat obstetri berupa kejang umum atau koma pada ibu hamil penderita preeklampsia yang bukan disebabkan oleh kelainan neurologis lain seperti epilepsi.',
    requiredDocs: 'Lampirkan catatan kejang, terapi MgSO4, lab fungsi organ, dan TTD DPJP.',
  },
  {
    id: 'c-9',
    code: 'O24.4',
    type: 'ICD-10',
    name: 'Diabetes Melitus Gestasional (Diabetes mellitus arising in pregnancy)',
    category: 'Kebidanan',
    definition:
      'Gangguan toleransi glukosa yang pertama kali muncul atau terdiagnosis selama masa kehamilan dan dapat meningkatkan risiko makrosomia janin maupun komplikasi persalinan.',
    requiredDocs: 'Lampirkan hasil pemeriksaan GDS/TTGO dan resume medis.',
  },
  {
    id: 'c-10',
    code: 'O42.9',
    type: 'ICD-10',
    name: 'Ketuban Pecah Dini (Premature rupture of membranes)',
    category: 'Kebidanan',
    definition:
      'Pecahnya selaput ketuban secara spontan sebelum tanda-tanda persalinan (inpartu) dimulai, yang meningkatkan risiko infeksi intrauterin dan gawat janin.',
    requiredDocs: 'Lampirkan pemeriksaan kertas lakmus/USG dan waktu pecah ketuban.',
  },
  {
    id: 'c-11',
    code: 'O44.1',
    type: 'ICD-10',
    name: 'Plasenta Previa dengan Perdarahan (Placenta praevia with haemorrhage)',
    category: 'Kebidanan',
    definition:
      'Kondisi letak plasenta yang menempel di bagian bawah rahim hingga menutupi sebagian atau seluruh jalan lahir disertai perdarahan pervaginam pada kehamilan lanjut.',
    requiredDocs: 'Lampirkan hasil USG obstetri, laporan operasi, dan catatan transfusi bila ada.',
  },
  {
    id: 'c-12',
    code: 'O72.1',
    type: 'ICD-10',
    name: 'Perdarahan Pascapersalinan (Immediate postpartum haemorrhage)',
    category: 'Kebidanan',
    definition:
      'Kehilangan darah berlebih (≥500 ml pada persalinan normal atau ≥1000 ml pada operasi sesar) yang terjadi dalam 24 jam pertama setelah bayi lahir, tersering akibat atonia uteri atau robekan jalan lahir.',
    requiredDocs: 'Lampirkan estimasi perdarahan, observasi pascapersalinan, dan TTD DPJP.',
  },
  {
    id: 'c-13',
    code: 'O82.1',
    type: 'ICD-10',
    name: 'Persalinan Sesar Darurat (Delivery by emergency caesarean section)',
    category: 'Kebidanan',
    definition:
      'Persalinan melalui tindakan pembedahan membuka dinding perut dan rahim yang dilakukan segera karena adanya ancaman gawat janin atau kondisi gawat darurat pada ibu.',
    requiredDocs: 'Lampirkan indikasi medis cito, laporan operasi, dan laporan anestesi.',
  },

  // ICD-10 Perinatal
  {
    id: 'c-3',
    code: 'P21.0',
    type: 'ICD-10',
    name: 'Asfiksia Lahir Berat (Severe birth asphyxia)',
    category: 'Perinatal',
    definition:
      'Kegagalan bayi baru lahir untuk bernapas secara spontan dan teratur sesaat setelah lahir yang disertai hipoksia berat dan nilai skor Apgar menit ke-1 rendah (0–3).',
    requiredDocs: 'Lampirkan skor Apgar, catatan resusitasi, dan lembar ventilator.',
  },
  {
    id: 'c-14',
    code: 'P07.2',
    type: 'ICD-10',
    name: 'Bayi Prematur Ekstrem (Extreme immaturity)',
    category: 'Perinatal',
    definition:
      'Kelahiran bayi hidup dengan usia kehamilan sangat kurang (umumnya di bawah 28 minggu) sehingga organ vital seperti paru-paru dan sistem termoregulasi belum matang sempurna.',
    requiredDocs: 'Lampirkan berat lahir, usia gestasi, dan formulir identifikasi bayi baru lahir.',
  },
  {
    id: 'c-15',
    code: 'P07.3',
    type: 'ICD-10',
    name: 'Bayi Prematur Lainnya (Other preterm infants)',
    category: 'Perinatal',
    definition:
      'Bayi yang lahir hidup pada usia kehamilan antara 28 hingga kurang dari 37 minggu lengkap, sehingga memerlukan pemantauan suhu, nutrisi, dan fungsi pernapasan secara ketat.',
    requiredDocs: 'Lampirkan berat badan lahir, skor Ballard, dan resume medis neonatus.',
  },
  {
    id: 'c-16',
    code: 'P22.0',
    type: 'ICD-10',
    name: 'Sindrom Distres Pernapasan Neonatus (Respiratory distress syndrome of newborn)',
    category: 'Perinatal',
    definition:
      'Gangguan pernapasan berat pada bayi baru lahir akibat kurangnya surfaktan paru (terutama pada bayi prematur), menyebabkan sesak napas, retraksi dinding dada, dan sianosis.',
    requiredDocs: 'Lampirkan foto toraks, skor Downe, dan catatan CPAP/ventilator.',
  },
  {
    id: 'c-17',
    code: 'P36.9',
    type: 'ICD-10',
    name: 'Sepsis Bakterialis Neonatus (Bacterial sepsis of newborn)',
    category: 'Perinatal',
    definition:
      'Infeksi bakteri sistemik yang terjadi pada bayi baru lahir dalam 28 hari pertama kehidupan, ditandai gangguan termoregulasi, letargi, gangguan minum, dan instabilitas sirkulasi.',
    requiredDocs: 'Lampirkan hasil kultur darah/CRP, terapi antibiotik, dan resume medis.',
  },
  {
    id: 'c-18',
    code: 'P59.9',
    type: 'ICD-10',
    name: 'Ikterus Neonatorum (Neonatal jaundice)',
    category: 'Perinatal',
    definition:
      'Kondisi menguningnya kulit dan sklera mata bayi baru lahir akibat penumpukan bilirubin dalam darah yang melebihi batas fisiologis atau memerlukan terapi sinar.',
    requiredDocs: 'Lampirkan hasil laboratorium bilirubin total/direk dan catatan fototerapi.',
  },

  // ICD-10 Kongenital
  {
    id: 'c-4',
    code: 'Q21.1',
    type: 'ICD-10',
    name: 'Atrial Septal Defect (ASD)',
    category: 'Kongenital',
    definition:
      'Kelainan jantung bawaan berupa adanya lubang atau defek pada sekat (septum) antara serambi kiri dan serambi kanan jantung yang menyebabkan aliran darah bercampur.',
    requiredDocs: 'Lampirkan hasil USG Jantung (Echocardiography).',
  },
  {
    id: 'c-19',
    code: 'Q21.0',
    type: 'ICD-10',
    name: 'Ventricular Septal Defect (VSD)',
    category: 'Kongenital',
    definition:
      'Kelainan jantung bawaan berupa lubang pada dinding pemisah (septum) antara bilik kiri dan bilik kanan jantung yang mengakibatkan peningkatan aliran darah ke paru-paru.',
    requiredDocs: 'Lampirkan hasil Echocardiography dan EKG.',
  },
  {
    id: 'c-20',
    code: 'Q03.9',
    type: 'ICD-10',
    name: 'Hidrosefalus Kongenital (Congenital hydrocephalus)',
    category: 'Kongenital',
    definition:
      'Penumpukan cairan serebrospinal secara berlebihan di dalam rongga ventrikel otak sejak lahir yang menyebabkan pembesaran ukuran kepala dan peningkatan tekanan intrakranial.',
    requiredDocs: 'Lampirkan hasil CT-Scan/USG kepala dan pengukuran lingkar kepala.',
  },
  {
    id: 'c-21',
    code: 'Q37.9',
    type: 'ICD-10',
    name: 'Bibir dan Langit-langit Sumbing (Cleft palate with cleft lip)',
    category: 'Kongenital',
    definition:
      'Kelainan bawaan akibat tidak menyatunya jaringan bibir atas dan langit-langit mulut secara sempurna selama perkembangan janin sehingga mengganggu proses menyusu dan bicara.',
    requiredDocs: 'Lampirkan asesmen bedah plastik, informed consent, dan laporan operasi.',
  },
  {
    id: 'c-22',
    code: 'Q79.0',
    type: 'ICD-10',
    name: 'Hernia Diafragmatika Kongenital (Congenital diaphragmatic hernia)',
    category: 'Kongenital',
    definition:
      'Cacat bawaan berupa adanya celah pada otot diafragma sehingga organ perut masuk ke rongga dada dan menekan perkembangan paru-paru janin.',
    requiredDocs: 'Lampirkan foto toraks/abdomen, laporan operasi, dan catatan NICU.',
  },

  // ICD-10 Umum / Genitourinari
  {
    id: 'c-23',
    code: 'N39.0',
    type: 'ICD-10',
    name: 'Infeksi Saluran Kemih (Urinary tract infection)',
    category: 'Genitourinari',
    definition:
      'Infeksi bakteri atau mikroorganisme lain pada bagian saluran kemih (uretra, kandung kemih, atau ginjal) yang menimbulkan keluhan nyeri berkemih, demam, atau anyang-anyangan.',
    requiredDocs: 'Lampirkan hasil urinalisis/kultur urin dan resume medis.',
  },
  {
    id: 'c-24',
    code: 'D62',
    type: 'ICD-10',
    name: 'Anemia Akut Pasca Perdarahan (Acute posthaemorrhagic anaemia)',
    category: 'Umum',
    definition:
      'Penurunan kadar hemoglobin dan jumlah sel darah merah secara cepat akibat kehilangan darah dalam jumlah besar pasca persalinan, cedera, atau tindakan pembedahan.',
    requiredDocs: 'Lampirkan hasil lab Hb sebelum dan sesudah tindakan serta catatan transfusi.',
  },

  // ICD-9 Tindakan
  {
    id: 'c-5',
    code: '74.1',
    type: 'ICD-9',
    name: 'Operasi Sesar (Low cervical cesarean section / Sectio Caesarea)',
    category: 'Tindakan',
    definition:
      'Prosedur pembedahan untuk melahirkan bayi melalui sayatan melintang pada segmen bawah rahim dan dinding abdomen ketika persalinan pervaginam berisiko bagi ibu atau janin.',
    requiredDocs: 'Wajib ada Laporan Operasi, Laporan Anestesi, dan Informed Consent.',
  },
  {
    id: 'c-25',
    code: '73.59',
    type: 'ICD-9',
    name: 'Pertolongan Persalinan Manual (Manual assistance to delivery)',
    category: 'Tindakan',
    definition:
      'Tindakan bantuan manual oleh tenaga medis/bidan selama kala II persalinan pervaginam untuk memfasilitasi keluarnya kepala atau bahu bayi dengan aman.',
    requiredDocs: 'Wajib ada catatan persalinan lengkap dan tanda tangan penolong/DPJP.',
  },
  {
    id: 'c-26',
    code: '75.99',
    type: 'ICD-9',
    name: 'Tindakan Kontrol Perdarahan Obstetri (Obstetric hemorrhage control)',
    category: 'Tindakan',
    definition:
      'Serangkaian prosedur medis atau operatif untuk menghentikan perdarahan aktif pada kasus obstetri, seperti pemasangan tamponade balon intrauterin atau jahitan kompresi uterus.',
    requiredDocs: 'Wajib ada laporan tindakan obstetri dan pemantauan tanda vital.',
  },
  {
    id: 'c-27',
    code: '66.62',
    type: 'ICD-9',
    name: 'Salpingektomi Kehamilan Tuba (Salpingectomy with removal of tubal pregnancy)',
    category: 'Tindakan',
    definition:
      'Tindakan bedah pengangkatan sebagian atau seluruh saluran tuba falopi guna mengangkat jaringan kehamilan ektopik yang pecah atau berisiko mengancam nyawa.',
    requiredDocs: 'Wajib ada laporan operasi, laporan anestesi, dan informed consent.',
  },
  {
    id: 'c-6',
    code: '96.71',
    type: 'ICD-9',
    name: 'Ventilator Mekanik (<96 Jam / Continuous invasive mechanical ventilation)',
    category: 'Tindakan',
    definition:
      'Tindakan dukungan napas mekanik invasif melalui mesin ventilator secara terus-menerus dengan durasi kurang dari 96 jam pada pasien gagal napas atau pasca resusitasi.',
    requiredDocs: 'Wajib ada lembar observasi ventilator dan TTD DPJP.',
  },
  {
    id: 'c-28',
    code: '96.04',
    type: 'ICD-9',
    name: 'Intubasi Endotrakeal (Endotracheal intubation)',
    category: 'Tindakan',
    definition:
      'Tindakan pemasangan selang napas (endotracheal tube) ke dalam trakea melalui mulut atau hidung untuk menjaga patensi jalan napas dan menyambungkan ke alat bantu napas.',
    requiredDocs: 'Wajib ada catatan prosedur intubasi dan lembar observasi intensif.',
  },
  {
    id: 'c-29',
    code: '93.90',
    type: 'ICD-9',
    name: 'Terapi Pernapasan Non-Invasif (CPAP)',
    category: 'Tindakan',
    definition:
      'Pemberian tekanan positif berkelanjutan melalui masker atau nasal prong tanpa intubasi untuk mempertahankan alveoli tetap terbuka dan memperbaiki oksigenasi pasien.',
    requiredDocs: 'Wajib ada lembar pemantauan CPAP dan catatan klinis DPJP.',
  },
  {
    id: 'c-30',
    code: '99.83',
    type: 'ICD-9',
    name: 'Fototerapi Bayi Baru Lahir (Phototherapy of newborn)',
    category: 'Tindakan',
    definition:
      'Tindakan penyinaran cahaya biru khusus pada kulit bayi baru lahir untuk membantu memecah kelebihan bilirubin menjadi bentuk yang mudah dikeluarkan melalui urin dan feses.',
    requiredDocs: 'Wajib ada catatan durasi fototerapi dan hasil laboratorium bilirubin.',
  },
  {
    id: 'c-31',
    code: '99.04',
    type: 'ICD-9',
    name: 'Transfusi Sel Darah Merah (Packed red blood cells transfusion)',
    category: 'Tindakan',
    definition:
      'Tindakan pemberian komponen sel darah merah pekat (PRC) secara intravena untuk memulihkan kapasitas angkut oksigen pada pasien dengan anemia berat atau perdarahan akut.',
    requiredDocs: 'Wajib ada formulir permintaan darah, crossmatch, dan lembar monitoring transfusi.',
  },
  {
    id: 'c-32',
    code: '88.72',
    type: 'ICD-9',
    name: 'USG Jantung (Diagnostic ultrasound of heart / Echocardiography)',
    category: 'Tindakan',
    definition:
      'Pemeriksaan pencitraan ultrasonografi non-invasif untuk mengevaluasi struktur bilik, katup, sekat jantung, serta fungsi pompa dan aliran darah jantung secara langsung.',
    requiredDocs: 'Wajib melampirkan hasil bacaan Echocardiography dari DPJP.',
  },
  {
    id: 'c-33',
    code: '27.54',
    type: 'ICD-9',
    name: 'Rekonstruksi Bibir Sumbing (Repair of cheiloschisis / Labioplasty)',
    category: 'Tindakan',
    definition:
      'Prosedur bedah plastik rekonstruksi untuk menyatukan celah pada bibir atas serta memperbaiki bentuk anatomi bibir dan fungsi bicara/makan pasien.',
    requiredDocs: 'Wajib ada laporan operasi, laporan anestesi, dan informed consent.',
  },
];

function splitIcdDisplayName(name: string): { title: string; subtitle?: string } {
  const match = name.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (!match) return { title: name };
  const inner = match[2].trim();
  if (inner.length <= 5) {
    return { title: name };
  }
  return { title: match[1].trim(), subtitle: inner };
}

function parseRequiredDocsList(text: string): string[] {
  const cleaned = text
    .trim()
    .replace(/^(Wajib melampirkan|Wajib ada|Lampirkan)\s+/i, '')
    .replace(/\.$/, '');
  return cleaned
    .split(/,\s*(?:dan\s+)?|\s+dan\s+(?!sesudah)|\s+serta\s+/i)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1));
}

export const CodingValidationView: React.FC = () => {
  const [query, setQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'ICD-10' | 'ICD-9'>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [selectedRule, setSelectedRule] = useState<ICDRule | null>(
    COMMON_ICD_DATABASE[0]
  );
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const availableCategories = useMemo(() => {
    const cats: string[] = [];
    COMMON_ICD_DATABASE.forEach((item) => {
      if (filterType !== 'all' && item.type !== filterType) return;
      if (!cats.includes(item.category)) {
        cats.push(item.category);
      }
    });
    return cats;
  }, [filterType]);

  useEffect(() => {
    if (
      filterCategory !== 'all' &&
      !availableCategories.includes(filterCategory)
    ) {
      setFilterCategory('all');
    }
  }, [availableCategories, filterCategory]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    const matches = COMMON_ICD_DATABASE.filter((item) => {
      const matchType = filterType === 'all' || item.type === filterType;
      const matchCat =
        filterCategory === 'all' || item.category === filterCategory;
      const matchSearch =
        !q ||
        item.code.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q);
      return matchType && matchCat && matchSearch;
    });

    if (!q) return matches;

    return [...matches].sort((a, b) => {
      const aCode = a.code.toLowerCase();
      const bCode = b.code.toLowerCase();
      const aStarts = aCode.startsWith(q) ? 0 : aCode.includes(q) ? 1 : 2;
      const bStarts = bCode.startsWith(q) ? 0 : bCode.includes(q) ? 1 : 2;
      return aStarts - bStarts;
    });
  }, [query, filterType, filterCategory]);

  const relatedRules = useMemo(() => {
    if (!selectedRule) return [];
    const prefix = selectedRule.code.slice(0, 3);
    const sameType = COMMON_ICD_DATABASE.filter(
      (item) => item.id !== selectedRule.id && item.type === selectedRule.type
    );
    const prioritized = [
      ...sameType.filter((item) => item.code.startsWith(prefix)),
      ...sameType.filter(
        (item) =>
          !item.code.startsWith(prefix) &&
          item.category === selectedRule.category
      ),
    ];
    return prioritized.slice(0, 3);
  }, [selectedRule]);

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => {
        setCopiedCode((prev) => (prev === code ? null : prev));
      }, 2000);
    } catch {
      setCopiedCode(code);
      window.setTimeout(() => {
        setCopiedCode((prev) => (prev === code ? null : prev));
      }, 2000);
    }
  };

  const selectedDisplay = selectedRule
    ? splitIcdDisplayName(selectedRule.name)
    : null;
  const requiredDocsList = selectedRule
    ? parseRequiredDocsList(selectedRule.requiredDocs)
    : [];

  return (
    <div className="space-y-3.5">
      {/* Top Search & Filters */}
      <div className="space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-600 z-10 pointer-events-none" />
            <input
              type="text"
              placeholder="Cari kode atau nama diagnosis/tindakan"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs glass-input"
            />
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            {(['all', 'ICD-10', 'ICD-9'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilterType(t)}
                className={`px-4 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  filterType === t
                    ? 'glass-btn-primary'
                    : 'glass-btn-secondary'
                }`}
              >
                {t === 'all' ? 'Semua' : t}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterCategory('all')}
            className={`px-3.5 py-1 text-xs font-semibold !rounded-full whitespace-nowrap cursor-pointer ${
              filterCategory === 'all'
                ? 'glass-btn-primary'
                : 'glass-btn-secondary'
            }`}
          >
            Semua kategori
          </button>
          {availableCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCategory(cat)}
              className={`px-3.5 py-1 text-xs font-semibold !rounded-full whitespace-nowrap cursor-pointer ${
                filterCategory === cat
                  ? 'glass-btn-primary'
                  : 'glass-btn-secondary'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Reference List + Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-6 glass-panel overflow-hidden flex flex-col lg:h-[calc(100vh-210px)] min-h-[420px]">
          <div className="divide-y divide-blue-100/70 flex-1 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="py-12 px-4 text-center text-slate-500 text-xs">
                Tidak ada kode ICD-10 atau ICD-9 yang sesuai dengan pencarian.
              </div>
            ) : (
              filtered.map((item) => {
                const isSelected = selectedRule?.id === item.id;
                const display = splitIcdDisplayName(item.name);
                return (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() => setSelectedRule(item)}
                    className={`w-full text-left px-4 py-2.5 flex items-center gap-3.5 border-l-[3px] transition cursor-pointer ${
                      isSelected
                        ? 'border-l-blue-600 bg-blue-500/12'
                        : 'border-l-transparent hover:bg-blue-500/[0.06]'
                    }`}
                  >
                    <span className="px-2.5 py-1 rounded-lg bg-blue-500/10 border border-blue-200/70 font-mono-numbers font-bold text-xs text-blue-700 shrink-0 min-w-[64px] text-center">
                      {item.code}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-slate-900 text-xs sm:text-[13px] leading-snug">
                        {display.title}
                      </div>
                      {display.subtitle && (
                        <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                          {display.subtitle}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Selected Detail */}
        <div className="lg:col-span-6 glass-panel overflow-hidden flex flex-col lg:h-[calc(100vh-210px)] min-h-[420px]">
          {selectedRule && selectedDisplay ? (
            <div className="text-xs flex flex-col h-full">
              <div className="bg-blue-500/[0.06] border-b border-blue-200/50 px-5 py-3.5 flex items-start justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-slate-500">
                    {selectedRule.type}, {selectedRule.category}
                  </div>
                  <div className="text-xl font-bold font-mono-numbers text-blue-700 mt-0.5">
                    {selectedRule.code}
                  </div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5 leading-snug">
                    {selectedDisplay.title}
                  </div>
                  {selectedDisplay.subtitle && (
                    <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                      {selectedDisplay.subtitle}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleCopyCode(selectedRule.code)}
                  className="px-3.5 py-2 glass-btn-primary text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedCode === selectedRule.code ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin kode</span>
                    </>
                  )}
                </button>
              </div>

              <div className="px-5 py-3.5 space-y-3 flex-1 overflow-y-auto">
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    {selectedRule.type === 'ICD-10'
                      ? 'Pengertian Penyakit'
                      : 'Pengertian Tindakan'}
                  </div>
                  <div className="text-slate-700 mt-1 leading-relaxed">
                    {selectedRule.definition}
                  </div>
                </div>

                <div className="pt-3 border-t border-blue-200/50">
                  <div className="text-xs font-bold text-slate-900">
                    Dokumen wajib
                  </div>
                  <ul className="mt-1.5 space-y-1 list-disc pl-4 text-slate-700 leading-snug">
                    {requiredDocsList.map((docItem, idx) => (
                      <li key={idx}>{docItem}</li>
                    ))}
                  </ul>
                </div>

                {relatedRules.length > 0 && (
                  <div className="pt-3 border-t border-blue-200/50">
                    <div className="text-xs font-bold text-slate-900">
                      Kode terkait
                    </div>
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {relatedRules.map((rel) => {
                        const relDisplay = splitIcdDisplayName(rel.name);
                        return (
                          <button
                            key={rel.id}
                            type="button"
                            onClick={() => setSelectedRule(rel)}
                            className="px-2.5 py-1.5 glass-btn-secondary text-[11px] font-medium text-blue-800 cursor-pointer text-left"
                          >
                            <span className="font-mono-numbers font-bold">
                              {rel.code}
                            </span>{' '}
                            <span>{relDisplay.title}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-slate-500 text-xs">
              Pilih kode di samping untuk melihat detailnya.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
