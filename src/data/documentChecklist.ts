export interface ChecklistDocItem {
  id: string;
  title: string;
  description: string;
  tag: string;
  pdfTab?: 'schedule17' | 'leaving' | 'joining';
}

export const TRANSFER_CHECKLIST_ITEMS: ChecklistDocItem[] = [
  {
    id: 'leaving-consent',
    title: 'छोड्ने (हालको) विद्यालयको सहमति पत्र',
    description: 'प्रधानाध्यापक र विद्यालय व्यवस्थापन समिति (वि.व्य.स.) को निर्णयसहितको लिखित सहमति।',
    tag: 'ऐच्छिक (आवश्यक परेमा)',
    pdfTab: 'leaving',
  },
  {
    id: 'joining-consent',
    title: 'जाने (चाहेको) विद्यालयको सहमति पत्र',
    description: 'सरुवा भई आउने विद्यालयको वि.व्य.स. निर्णय र प्रधानाध्यापकको सहमति पत्र।',
    tag: 'ऐच्छिक (आवश्यक परेमा)',
    pdfTab: 'joining',
  },
  {
    id: 'palika-recommendation',
    title: 'स्थानीय तह (पालिका) को सिफारिस पत्र',
    description: 'दुवै सम्बन्धित पालिकाको शिक्षा शाखाबाट पारस्परिक सरुवा सिफारिस पत्र।',
    tag: 'ऐच्छिक (आवश्यक परेमा)',
  },
  {
    id: 'edcu-letter',
    title: 'शिक्षा विकास तथा समन्वय इकाइ (EDCU) को पत्र',
    description: 'अन्तर-जिल्ला सरुवाको हकमा सम्बन्धित EDCU को सहमति / स्वीकृति पत्र।',
    tag: 'ऐच्छिक (अन्तर-जिल्लामा)',
  },
  {
    id: 'permanent-appointment',
    title: 'स्थायी नियुक्ति पत्रको प्रतिलिपि',
    description: 'स्थायी / राहत नियुक्ति पत्र र हालको विद्यालयको पदस्थापन पत्रको प्रमाणित प्रतिलिपि।',
    tag: 'ऐच्छिक (आवश्यक परेमा)',
  },
  {
    id: 'citizenship',
    title: 'नेपाली नागरिकताको प्रमाणपत्रको प्रतिलिपि',
    description: 'स्पष्ट देखिने गरी दुवै पाटोको प्रमाणित प्रतिलिपि।',
    tag: 'ऐच्छिक (आवश्यक परेमा)',
  },
  {
    id: 'schedule-17',
    title: 'अनुसूची–१७ (सरुवा निवेदन फारम)',
    description: 'शिक्षा नियमावली नियम ९९ बमोजिम रीतपूर्वक भरिएको हस्ताक्षरित निवेदन।',
    tag: 'ऐच्छिक (आवश्यक परेमा)',
    pdfTab: 'schedule17',
  },
  {
    id: 'qualification-license',
    title: 'शैक्षिक योग्यता र अध्यापन अनुमति पत्र (License)',
    description: 'तह अनुसारको शैक्षिक प्रमाणपत्र र शिक्षक सेवा आयोगको अनुमति पत्र।',
    tag: 'ऐच्छिक / सहायक',
  },
  {
    id: 'service-attendance',
    title: 'सेवा अवधि / हाजिरी प्रमाणित पत्र',
    description: 'न्यूनतम सेवा अवधि पूरा भएको भनी प्रधानाध्यापकबाट प्रमाणित पत्र।',
    tag: 'ऐच्छिक / सहायक',
  },
];
