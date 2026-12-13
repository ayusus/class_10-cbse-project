export interface ReferenceBlock {
  heading: string;
  items: Array<{ label: string; detail: string }>;
}

export interface ReferenceSheet {
  subjectId: string;
  title: string;
  subtitle: string;
  blocks: ReferenceBlock[];
}

export const REFERENCE_SHEETS: ReferenceSheet[] = [
  {
    subjectId: "math",
    title: "Mathematics Formula & Identity Sheet",
    subtitle: "CBSE Class 10 Rationalised Syllabus (Standard 041 & Basic 241)",
    blocks: [
      {
        heading: "Algebra & Number Systems",
        items: [
          { label: "HCF × LCM", detail: "$\\text{HCF}(a,b) \\times \\text{LCM}(a,b) = a \\times b$ (for two positive integers)." },
          { label: "Quadratic Polynomial", detail: "$\\alpha + \\beta = -\\frac{b}{a}$, $\\alpha\\beta = \\frac{c}{a}$; form $k[x^2 - (\\alpha+\\beta)x + \\alpha\\beta]$." },
          { label: "Linear Consistency", detail: "Unique: $\\frac{a_1}{a_2} \\neq \\frac{b_1}{b_2}$; Infinite: $\\frac{a_1}{a_2} = \\frac{b_1}{b_2} = \\frac{c_1}{c_2}$; Parallel (No sol): $\\frac{a_1}{a_2} = \\frac{b_1}{b_2} \\neq \\frac{c_1}{c_2}$." },
          { label: "Quadratic Formula", detail: "$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$; $D > 0$ (2 distinct real), $D = 0$ (2 equal real), $D < 0$ (no real)." },
          { label: "Arithmetic Progression", detail: "$a_n = a + (n-1)d$; $S_n = \\frac{n}{2}[2a + (n-1)d] = \\frac{n}{2}(a + l)$." },
        ],
      },
      {
        heading: "Trigonometry & Coordinate Geometry",
        items: [
          { label: "Three Core Identities", detail: "$\\sin^2\\theta + \\cos^2\\theta = 1$; $1 + \\tan^2\\theta = \\sec^2\\theta$; $1 + \\cot^2\\theta = \\csc^2\\theta$." },
          { label: "Standard Values", detail: "$\\sin 30^\\circ = \\frac{1}{2}$, $\\sin 45^\\circ = \\frac{1}{\\sqrt{2}}$, $\\sin 60^\\circ = \\frac{\\sqrt{3}}{2}$; $\\tan 30^\\circ = \\frac{1}{\\sqrt{3}}$, $\\tan 45^\\circ = 1$, $\\tan 60^\\circ = \\sqrt{3}$." },
          { label: "Distance & Section", detail: "$d = \\sqrt{(x_2-x_1)^2+(y_2-y_1)^2}$; Section: $\\left(\\frac{m_1x_2+m_2x_1}{m_1+m_2}, \\frac{m_1y_2+m_2y_1}{m_1+m_2}\\right)$." },
        ],
      },
      {
        heading: "Mensuration & Statistics",
        items: [
          { label: "Sector & Arc", detail: "Area $= \\frac{\\theta}{360^\\circ}\\pi r^2$; Arc length $= \\frac{\\theta}{360^\\circ}(2\\pi r)$." },
          { label: "Cylinder & Cone", detail: "Cylinder: CSA $2\\pi rh$, Vol $\\pi r^2 h$; Cone: CSA $\\pi rl$, Vol $\\frac{1}{3}\\pi r^2 h$ ($l = \\sqrt{r^2+h^2}$)." },
          { label: "Sphere & Hemisphere", detail: "Sphere: SA $4\\pi r^2$, Vol $\\frac{4}{3}\\pi r^3$; Hemisphere: CSA $2\\pi r^2$, TSA $3\\pi r^2$, Vol $\\frac{2}{3}\\pi r^3$." },
          { label: "Grouped Statistics", detail: "Mode $= l + \\frac{f_1 - f_0}{2f_1 - f_0 - f_2}h$; Median $= l + \\frac{N/2 - cf}{f}h$; Empirical: $\\text{Mode} = 3\\,\\text{Median} - 2\\,\\text{Mean}$." },
        ],
      },
    ],
  },
  {
    subjectId: "science",
    title: "Science Equations, Circuits & Optics Sheet",
    subtitle: "CBSE Class 10 Science (086) — High-Yield Exam Reference",
    blocks: [
      {
        heading: "Must-Know Balanced Chemical Equations",
        items: [
          { label: "Lead Nitrate Heating", detail: "$2\\text{Pb(NO}_3)_2 \\xrightarrow{\\Delta} 2\\text{PbO} + 4\\text{NO}_2(\\text{brown}) + \\text{O}_2$" },
          { label: "Ferrous Sulphate Heating", detail: "$2\\text{FeSO}_4 \\xrightarrow{\\Delta} \\text{Fe}_2\\text{O}_3 + \\text{SO}_2 + \\text{SO}_3$ (green to reddish-brown)" },
          { label: "Chlor-Alkali Process", detail: "$2\\text{NaCl}(aq) + 2\\text{H}_2\\text{O}(l) \\xrightarrow{\\text{elec.}} 2\\text{NaOH} + \\text{Cl}_2(\\text{anode}) + \\text{H}_2(\\text{cathode})$" },
          { label: "Plaster of Paris", detail: "$\\text{CaSO}_4\\cdot 2\\text{H}_2\\text{O} \\xrightarrow{373\\text{ K}} \\text{CaSO}_4\\cdot\\frac{1}{2}\\text{H}_2\\text{O} + \\frac{3}{2}\\text{H}_2\\text{O}$" },
          { label: "Thermite Reaction", detail: "$\\text{Fe}_2\\text{O}_3 + 2\\text{Al} \\to 2\\text{Fe}(l) + \\text{Al}_2\\text{O}_3 + \\text{Heat}$ (joining railway tracks)" },
          { label: "Esterification", detail: "$\\text{CH}_3\\text{COOH} + \\text{C}_2\\text{H}_5\\text{OH} \\xrightarrow{\\text{conc. H}_2\\text{SO}_4} \\text{CH}_3\\text{COOC}_2\\text{H}_5 + \\text{H}_2\\text{O}$" },
        ],
      },
      {
        heading: "pH Scale & Reactivity Series",
        items: [
          { label: "Key pH Values", detail: "Gastric juice $\\approx 1.2$, Lemon $2.2$, Tooth decay $< 5.5$, Acid rain $< 5.6$, Human blood $7.0\\text{--}7.8$, Milk of Magnesia $10$." },
          { label: "Reactivity Order", detail: "$\\text{K} > \\text{Na} > \\text{Ca} > \\text{Mg} > \\text{Al} > \\text{Zn} > \\text{Fe} > \\text{Pb} > [\\text{H}] > \\text{Cu} > \\text{Hg} > \\text{Ag} > \\text{Au}$." },
        ],
      },
      {
        heading: "Light (Optics) & Electricity Formulas",
        items: [
          { label: "Mirror & Lens", detail: "Mirror: $\\frac{1}{v} + \\frac{1}{u} = \\frac{1}{f}$, $m = -\\frac{v}{u}$; Lens: $\\frac{1}{v} - \\frac{1}{u} = \\frac{1}{f}$, $m = \\frac{v}{u}$; Power $P = \\frac{1}{f(\\text{m})}$ (D)." },
          { label: "Sign Convention", detail: "$u$ is always negative; Concave mirror / lens has $f < 0$; Convex mirror / lens has $f > 0$." },
          { label: "Electricity", detail: "$V = IR$; $R = \\rho\\frac{l}{A}$; $R_s = R_1+R_2$; $\\frac{1}{R_p} = \\frac{1}{R_1}+\\frac{1}{R_2}$; $H = I^2Rt$; $P = VI = I^2R = \\frac{V^2}{R}$; $1\\text{ kWh} = 3.6 \\times 10^6\\text{ J}$." },
        ],
      },
    ],
  },
  {
    subjectId: "sst",
    title: "Social Science CBSE Map-Work & Dates Checklist",
    subtitle: "Official CBSE Class 10 (087) 5-Mark Board Map Syllabus (2M History + 3M Geography)",
    blocks: [
      {
        heading: "History Map Items (Nationalism in India — 2 Marks)",
        items: [
          { label: "INC Sessions", detail: "Calcutta (Sept 1920), Nagpur (Dec 1920), Madras (1927)." },
          { label: "Satyagraha & Movements", detail: "Champaran (Bihar — Indigo), Kheda (Gujarat — Peasant Satyagraha), Ahmedabad (Gujarat — Cotton Mill), Amritsar (Punjab — Jallianwala Bagh), Chauri Chaura (UP — Calling off NCM), Dandi (Gujarat — Civil Disobedience)." },
        ],
      },
      {
        heading: "Geography Dams, Minerals & Power Plants (3 Marks)",
        items: [
          { label: "Major Dams", detail: "Salal (J&K), Bhakra Nangal (HP/Punjab), Tehri (Uttarakhand), Rana Pratap Sagar (Rajasthan), Sardar Sarovar (Gujarat), Hirakud (Odisha), Nagarjuna Sagar (Telangana/AP), Tungabhadra (Karnataka)." },
          { label: "Iron Ore & Coal", detail: "Iron Ore: Mayurbhanj, Durg, Bailadila, Bellary, Kudremukh. Coal: Raniganj, Bokaro, Talcher, Neyveli. Oil: Digboi, Naharkatiya, Mumbai High, Bassien, Kalol, Ankaleshwar." },
          { label: "Nuclear & Thermal", detail: "Nuclear: Narora (UP), Kakrapara (Gujarat), Tarapur (Maharashtra), Kalpakkam (TN). Thermal: Namrup, Singrauli, Ramagundam." },
          { label: "Ports & Airports", detail: "Major Sea Ports: Kandla, Mumbai, Marmagao, New Mangalore, Kochi, Tuticorin, Chennai, Vishakhapatnam, Paradip, Haldia. Airports: Amritsar (Raja Sansi), Delhi (IGI), Mumbai (CSIA), Chennai (Meenam Bakkam), Kolkata (Netaji Subhash Chandra Bose), Hyderabad (Rajiv Gandhi)." },
        ],
      },
    ],
  },
  {
    subjectId: "english",
    title: "English Writing Formats & Grammar Rules",
    subtitle: "CBSE Class 10 English Language & Literature (184)",
    blocks: [
      {
        heading: "Formal Letter & Analytical Paragraph (10 Marks)",
        items: [
          { label: "Formal Letter Structure", detail: "Sender's Address -> Date -> Receiver's Designation & Address -> Subject (4–6 words) -> Salutation (Sir/Madam) -> Para 1 (Purpose) -> Para 2 (Details/Impact) -> Para 3 (Action/Request) -> Yours truly/sincerely + Name." },
          { label: "Analytical Paragraph", detail: "100–120 words, single cohesive paragraph: Opening overview of chart/data -> Compare highest/lowest trends with exact figures -> Concluding synthesis. Never invent personal opinions outside the data." },
        ],
      },
      {
        heading: "High-Frequency Grammar Traps (10 Marks)",
        items: [
          { label: "Subject-Verb Concord", detail: "Each / Every / Neither / Either / 'The group of...' -> Singular verb. 'Neither A nor B' agrees with the nearer subject B." },
          { label: "Reported Speech", detail: "Present -> Past; Past -> Past Perfect; 'will/can/may' -> 'would/could/might'; 'yesterday' -> 'the previous day'; Questions drop 'do/did' and use assertive order." },
          { label: "Modals", detail: "'Must' = mandatory rule; 'Should/Ought to' = advice; 'Would' = past habit; 'May/Might' = possibility." },
        ],
      },
    ],
  },
  {
    subjectId: "french",
    title: "French Grammar & Entre Jeunes II Quick Sheet",
    subtitle: "CBSE Class 10 French (018)",
    blocks: [
      {
        heading: "High-Yield Tenses & Rules",
        items: [
          { label: "Si-Clauses", detail: "Si + Présent -> Futur Simple; Si + Imparfait -> Conditionnel Présent; Si + Plus-que-parfait -> Conditionnel Passé." },
          { label: "Quand / Dès que", detail: "Use Futur Antérieur (aura/sera + p.p.) in the subordinate clause when the main clause is in Futur Simple." },
          { label: "Subjonctif Triggers", detail: "Il faut que, vouloir que, bien que, avant que, souhaiter que -> être (sois/soyons), avoir (aie/ayons), faire (fasse), aller (aille), pouvoir (puisse)." },
          { label: "Pronoun Order", detail: "me/te/se/nous/vous -> le/la/les -> lui/leur -> y -> en -> [verbe]." },
        ],
      },
      {
        heading: "Culture & Civilisation Landmarks",
        items: [
          { label: "Éducation (L2)", detail: "École primaire -> Collège (Brevet) -> Lycée (Baccalauréat) -> Université / IUT / Grandes Écoles." },
          { label: "République (L10)", detail: "Président élu pour 5 ans (Palais de l'Élysée); Premier Ministre (Hôtel Matignon); Parlement = Assemblée Nationale (Palais Bourbon) + Sénat (Palais du Luxembourg)." },
        ],
      },
    ],
  },
  {
    subjectId: "hindi-a",
    title: "Hindi Course A Vyakaran & Lekhan Sheet",
    subtitle: "CBSE Class 10 Hindi Course A (002) — Kshitij Bhag-2 & Kritika Bhag-2",
    blocks: [
      {
        heading: "व्यावहारिक व्याकरण के 4 मुख्य स्तंभ (16 अंक)",
        items: [
          { label: "वाक्य भेद (रचना)", detail: "सरल (एक उद्देश्य-विधेय), संयुक्त (और, परंतु, इसलिए, या), मिश्र (कि, जो-सो, जब-तब, क्योंकि, यदि-तो)।" },
          { label: "वाच्य (3 भेद)", detail: "कर्तृवाच्य (कर्ता प्रधान), कर्मवाच्य (द्वारा/से + सकर्मक क्रिया), भाववाच्य (द्वारा/से + अकर्मक क्रिया, प्रायः नकारात्मक)।" },
          { label: "पद परिचय", detail: "संज्ञा/सर्वनाम/विशेषण/क्रिया/अव्यय का भेद + लिंग + वचन + कारक/काल + वाक्य में संबंध लिखें।" },
          { label: "अलंकार (4 प्रमुख)", detail: "श्लेष (एक शब्द के अनेक अर्थ), उत्प्रेक्षा (मनु/मानो/जनु/जानो), अतिशयोक्ति (बढ़ा-चढ़ाकर वर्णन), मानवीकरण (प्रकृति पर मानवीय भाव)।" },
        ],
      },
      {
        heading: "रचनात्मक लेखन प्रारूप (20 अंक)",
        items: [
          { label: "अनुच्छेद लेखन (~120 शब्द)", detail: "दिए गए संकेत-बिंदुओं को एक ही सुगठित अनुच्छेद में भूमिका, मुख्य तर्क और निष्कर्ष के साथ पिरोएँ।" },
          { label: "पत्र / स्ववृत्त / ई-मेल", detail: "औपचारिक व अनौपचारिक पत्र (~100 शब्द); स्ववृत्त (Bio-Data) में व्यक्तिगत विवरण, शैक्षणिक योग्यता (तालिका) व अनुभव स्पष्ट लिखें।" },
          { label: "विज्ञापन / संदेश लेखन", detail: "बॉक्स अनिवार्य (~40 शब्द); आकर्षक शीर्षक, मुख्य विशेषताएँ, और संपर्क/प्रेषक स्पष्ट लिखें।" },
        ],
      },
    ],
  },
  {
    subjectId: "hindi-b",
    title: "Hindi Course B Vyakaran & Lekhan Sheet",
    subtitle: "CBSE Class 10 Hindi Course B (085) — Sparsh & Sanchayan",
    blocks: [
      {
        heading: "व्याकरण के 4 मुख्य स्तंभ (16 अंक)",
        items: [
          { label: "पदबंध (5 भेद)", detail: "शीर्ष (अंतिम) पद देखें: संज्ञा, सर्वनाम, विशेषण (संज्ञा से पहले तक), क्रिया, या क्रिया-विशेषण पदबंध।" },
          { label: "वाक्य भेद (रचना)", detail: "सरल (एक मुख्य क्रिया), संयुक्त (और, किंतु, इसलिए, अथवा), मिश्र (कि, जो-सो, जब-तब, यदि-तो)।" },
          { label: "समास (6 भेद)", detail: "अव्ययीभाव (यथा/प्रति/निर्), तत्पुरुष (कारक-चिह्न लोप), कर्मधारय (विशेषण-विशेष्य), द्विगु (संख्यावाची), द्वंद्व (और/या), बहुव्रीहि (तीसरा अर्थ प्रधान)।" },
        ],
      },
      {
        heading: "रचनात्मक लेखन प्रारूप (18 अंक)",
        items: [
          { label: "सूचना लेखन (~60 शब्द)", detail: "बॉक्स में लिखें -> संस्था का नाम -> 'सूचना' -> दिनांक -> शीर्षक -> विषयवस्तु (कब, कहाँ, क्या) -> जारीकर्ता का नाम व पद।" },
          { label: "विज्ञापन लेखन (~40 शब्द)", detail: "बॉक्स में आकर्षक शीर्षक, मुख्य विशेषताएँ (3–4 बिंदु), छूट/ऑफ़र, संपर्क नंबर व पता।" },
        ],
      },
    ],
  },
  {
    subjectId: "sanskrit",
    title: "Sanskrit Vyakaran & Samay Quick Sheet",
    subtitle: "CBSE Class 10 Sanskrit (122) — Shemushi Bhag 2",
    blocks: [
      {
        heading: "अनुप्रयुक्त व्याकरणम् (25 अङ्काः)",
        items: [
          { label: "सन्धिः", detail: "व्यञ्जन (जश्त्व क्->ग्, अनुनासिक 1st->5th) तथा विसर्ग (उत्व ओ, रत्व र्, सत्व स्/श्/ष्)।" },
          { label: "प्रत्ययाः", detail: "मतुप् (वान्/मती), ठक् (आदि-वृद्धि + इक), त्व (नपुंसकलिङ्ग -त्वम्), तल् (स्त्रीलिङ्ग -ता), टाप् (-आ), ङीप् (-ई)।" },
          { label: "समयलेखनम्", detail: ":00 = पूर्णवादनम्, :15 = सपाद-, :30 = सार्ध-, :45 = पादोन- (अगले घंटे के साथ, जैसे 7:45 = पादोन-अष्टवादने)।" },
          { label: "वाच्यपरिवर्तनम्", detail: "कर्तृवाच्य (1-2-कर्तृनुसार क्रिया) <-> कर्मवाच्य (3-1-आत्मनेपदी यते/यन्ते)।" },
        ],
      },
    ],
  },
];

export interface OfficialCbseLink {
  title: string;
  description: string;
  url: string;
  category: "Sample Papers" | "Past Papers" | "Syllabus" | "Marking Schemes";
}

export const OFFICIAL_CBSE_LINKS: OfficialCbseLink[] = [
  {
    title: "CBSE Class X Sample Question Papers & Marking Schemes (2025–26)",
    description: "Official SQPs & MS for Maths Standard (041), Maths Basic (241), Science (086), Social Science (087), English (184), French (018), Hindi A (002), Hindi B (085), and Sanskrit (122).",
    url: "https://cbseacademic.nic.in/SQP_CLASSX_2025-26.html",
    category: "Sample Papers",
  },
  {
    title: "CBSE Class X Sample Question Papers & Marking Schemes (2024–25)",
    description: "Previous session official CBSE sample papers with step-wise marking schemes for all Class 10 subjects.",
    url: "https://cbseacademic.nic.in/SQP_CLASSX_2024-25.html",
    category: "Sample Papers",
  },
  {
    title: "CBSE Previous Year Board Question Papers Archive",
    description: "Official CBSE main & compartment board exam papers across all sets (Delhi & Outside Delhi).",
    url: "https://www.cbse.gov.in/cbsenew/question-paper.html",
    category: "Past Papers",
  },
  {
    title: "CBSE Official Marking Schemes (Previous Years)",
    description: "Actual board examiner marking schemes showing exact 0.5M and 1M step allocations.",
    url: "https://www.cbse.gov.in/cbsenew/marking-scheme.html",
    category: "Marking Schemes",
  },
  {
    title: "CBSE Class X Rationalised Curriculum (Secondary 2025–26)",
    description: "Official subject-wise syllabus PDFs with unit weightage, map work lists, and deleted portions.",
    url: "https://cbseacademic.nic.in/curriculum_2026.html",
    category: "Syllabus",
  },
  {
    title: "NCERT Class 10 Textbooks & Exemplar Problems (Official PDF)",
    description: "Free official NCERT textbooks for Maths, Science, SST, First Flight, Footprints, Kshitij, Kritika, Sparsh, Sanchayan, and Shemushi.",
    url: "https://ncert.nic.in/textbook.php",
    category: "Syllabus",
  },
];
