export interface RevisionFormulaItem {
  id: string;
  unit: string;
  title: string;
  expression: string;
  note: string;
}

export interface RevisionHotsItem {
  id: string;
  unit: string;
  marks: number;
  difficulty: "Hard" | "Very Hard" | "Competency";
  question: string;
  solution: string[];
  examinerTrap: string;
}

export interface RevisionConceptItem {
  id: string;
  unit: string;
  title: string;
  summary: string;
  keyPoints: string[];
  commonMistake: string;
}

export interface RevisionMindMapBranch {
  label: string;
  color: string;
  items: string[];
}

export interface RevisionMindMap {
  id: string;
  unit: string;
  title: string;
  center: string;
  branches: RevisionMindMapBranch[];
}

export interface SubjectQuickRevision {
  subjectId: string;
  subjectLabel: string;
  code: string;
  formulae: RevisionFormulaItem[];
  hots: RevisionHotsItem[];
  concepts: RevisionConceptItem[];
  mindMaps: RevisionMindMap[];
}

export const QUICK_REVISION_DATA: Record<string, SubjectQuickRevision> = {
  math: {
    subjectId: "math",
    subjectLabel: "Mathematics",
    code: "041 / 241",
    formulae: [
      {
        id: "m-f1",
        unit: "Real Numbers",
        title: "HCF–LCM Fundamental Relation",
        expression: "$\\text{HCF}(a, b) \\times \\text{LCM}(a, b) = a \\times b$",
        note: "Valid ONLY for two positive integers, NOT for three integers.",
      },
      {
        id: "m-f2",
        unit: "Polynomials",
        title: "Zeroes of Quadratic Polynomial $ax^2 + bx + c$",
        expression: "$\\alpha + \\beta = -\\frac{b}{a}, \\quad \\alpha\\beta = \\frac{c}{a}$",
        note: "Form polynomial from zeroes: $k\\left[x^2 - (\\alpha+\\beta)x + \\alpha\\beta\\right]$.",
      },
      {
        id: "m-f3",
        unit: "Pair of Linear Equations",
        title: "Consistency Conditions",
        expression: "$\\frac{a_1}{a_2} \\ne \\frac{b_1}{b_2} \\text{ (Unique)} \\;\\vert\\; \\frac{a_1}{a_2}=\\frac{b_1}{b_2}=\\frac{c_1}{c_2} \\text{ (Infinite)} \\;\\vert\\; \\frac{a_1}{a_2}=\\frac{b_1}{b_2}\\ne\\frac{c_1}{c_2} \\text{ (No sol.)}$",
        note: "Parallel lines = inconsistent; intersecting & coincident = consistent.",
      },
      {
        id: "m-f4",
        unit: "Quadratic Equations",
        title: "Quadratic Formula & Discriminant",
        expression: "$x = \\frac{-b \\pm \\sqrt{D}}{2a}, \\quad D = b^2 - 4ac$",
        note: "$D > 0$: 2 distinct real roots; $D = 0$: equal real roots ($-b/2a$); $D < 0$: no real roots.",
      },
      {
        id: "m-f5",
        unit: "Arithmetic Progressions",
        title: "nth Term & Sum of n Terms",
        expression: "$a_n = a + (n-1)d, \\quad S_n = \\frac{n}{2}[2a+(n-1)d] = \\frac{n}{2}(a+l)$",
        note: "Always remember $a_n = S_n - S_{n-1}$ for $n \\ge 2$ and $a_1 = S_1$.",
      },
      {
        id: "m-f6",
        unit: "Coordinate Geometry",
        title: "Distance, Section & Midpoint Formulae",
        expression: "$d = \\sqrt{(x_2-x_1)^2+(y_2-y_1)^2}, \\quad P = \\left(\\frac{m_1x_2+m_2x_1}{m_1+m_2},\\; \\frac{m_1y_2+m_2y_1}{m_1+m_2}\\right)$",
        note: "Point on $x$-axis is $(x, 0)$; on $y$-axis is $(0, y)$.",
      },
      {
        id: "m-f7",
        unit: "Trigonometry",
        title: "Three Pythagorean Identities",
        expression: "$\\sin^2\\theta + \\cos^2\\theta = 1, \\quad 1 + \\tan^2\\theta = \\sec^2\\theta, \\quad 1 + \\cot^2\\theta = \\csc^2\\theta$",
        note: "Standard angles only: $0^\\circ, 30^\\circ, 45^\\circ, 60^\\circ, 90^\\circ$.",
      },
      {
        id: "m-f8",
        unit: "Areas Related to Circles",
        title: "Sector & Segment Area",
        expression: "$\\text{Arc} = \\frac{\\theta}{360^\\circ}2\\pi r, \\quad A_{\\text{sector}} = \\frac{\\theta}{360^\\circ}\\pi r^2, \\quad A_{\\text{seg}} = A_{\\text{sector}} - \\frac{1}{2}r^2\\sin\\theta$",
        note: "Angle swept by minute hand in $1$ min = $6^\\circ$; hour hand = $0.5^\\circ$.",
      },
      {
        id: "m-f9",
        unit: "Surface Areas & Volumes",
        title: "Combined Solids Quick Table",
        expression: "$\\text{Cone: } \\pi rl,\\; \\frac{1}{3}\\pi r^2h \\;\\vert\\; \\text{Cyl: } 2\\pi rh,\\; \\pi r^2h \\;\\vert\\; \\text{Hemi: } 2\\pi r^2,\\; \\frac{2}{3}\\pi r^3$",
        note: "When a hemisphere is scooped from a cube: $\\text{TSA} = 6a^2 - \\pi r^2 + 2\\pi r^2 = 6a^2 + \\pi r^2$.",
      },
      {
        id: "m-f10",
        unit: "Statistics",
        title: "Mean, Median, Mode & Empirical Relation",
        expression: "$\\text{Mode} = l + \\frac{f_1 - f_0}{2f_1 - f_0 - f_2}h, \\quad \\text{Median} = l + \\frac{\\frac{n}{2}-cf}{f}h, \\quad \\text{Mode} = 3\\text{Median} - 2\\text{Mean}$",
        note: "Ensure class intervals are continuous (subtract/add $0.5$) before finding Median/Mode.",
      },
    ],
    hots: [
      {
        id: "m-h1",
        unit: "Real Numbers",
        marks: 3,
        difficulty: "Competency",
        question: "If $p = x^2y^3$, $q = xy^4$, and $r = x^5y^2$ where $x, y$ are distinct primes, find $\\text{HCF}(p,q,r)$ and $\\text{LCM}(p,q,r)$, and verify whether $\\text{HCF}\\times\\text{LCM} = p\\times q\\times r$.",
        solution: [
          "Identify minimum power of each prime: $\\text{HCF}(p,q,r) = x^{\\min(2,1,5)}y^{\\min(3,4,2)} = xy^2$.",
          "Identify maximum power of each prime: $\\text{LCM}(p,q,r) = x^{\\max(2,1,5)}y^{\\max(3,4,2)} = x^5y^4$.",
          "Compute $\\text{HCF}\\times\\text{LCM} = (xy^2)(x^5y^4) = x^6y^6$.",
          "Compute $p\\times q\\times r = x^{2+1+5}y^{3+4+2} = x^8y^9$.",
          "Since $x^6y^6 \\ne x^8y^9$, the 2-number product rule does NOT hold for three numbers.",
        ],
        examinerTrap: "Do not assume HCF × LCM = product of numbers when 3 integers are given.",
      },
      {
        id: "m-h2",
        unit: "Trigonometry",
        marks: 3,
        difficulty: "Very Hard",
        question: "If $\\cot\\theta + \\cos\\theta = p$ and $\\cot\\theta - \\cos\\theta = q$, prove that $p^2 - q^2 = 4\\sqrt{pq}$.",
        solution: [
          "LHS: $p^2 - q^2 = (p+q)(p-q) = (2\\cot\\theta)(2\\cos\\theta) = 4\\cot\\theta\\cos\\theta$.",
          "RHS: $pq = \\cot^2\\theta - \\cos^2\\theta = \\frac{\\cos^2\\theta}{\\sin^2\\theta} - \\cos^2\\theta = \\cos^2\\theta\\left(\\frac{1-\\sin^2\\theta}{\\sin^2\\theta}\\right)$.",
          "Simplify: $pq = \\cos^2\\theta\\cdot\\frac{\\cos^2\\theta}{\\sin^2\\theta} = \\cot^2\\theta\\cos^2\\theta$.",
          "Take square root: $4\\sqrt{pq} = 4\\cot\\theta\\cos\\theta = \\text{LHS}$. Hence proved.",
        ],
        examinerTrap: "Prove LHS and RHS independently to the same expression instead of squaring both sides blindly.",
      },
      {
        id: "m-h3",
        unit: "Triangles",
        marks: 5,
        difficulty: "Hard",
        question: "State the Basic Proportionality Theorem (Thales' Theorem). Using it, prove that if three parallel lines $l, m, n$ are intersected by transversals $q$ and $s$ at $A, B, C$ and $D, E, F$ respectively, then $\\frac{AB}{BC} = \\frac{DE}{EF}$.",
        solution: [
          "State BPT: A line drawn parallel to one side of a triangle intersecting the other two sides divides them in the same ratio.",
          "Join $A$ to $F$, cutting line $m$ at point $G$.",
          "In $\\triangle ACF$, $BG \\parallel CF \\implies \\frac{AB}{BC} = \\frac{AG}{GF}$ (Eq. 1, by BPT).",
          "In $\\triangle AFD$, $GE \\parallel AD \\implies \\frac{AG}{GF} = \\frac{DE}{EF}$ (Eq. 2, by BPT).",
          "Equating (1) and (2): $\\frac{AB}{BC} = \\frac{DE}{EF}$. Hence proved.",
        ],
        examinerTrap: "Always include the construction line ($AF$ cutting $m$ at $G$) and name both triangles clearly for full 5 marks.",
      },
      {
        id: "m-h4",
        unit: "Applications of Trigonometry",
        marks: 4,
        difficulty: "Competency",
        question: "A drone hovers $100\\text{ m}$ vertically above point $P$ on a straight highway. It observes an ambulance approaching $P$ at $60\\text{ km/h}$. At one instant the angle of depression is $30^\\circ$. Find the time (in seconds) for the angle of depression to change from $30^\\circ$ to $45^\\circ$. (Use $\\sqrt{3} = 1.73$)",
        solution: [
          "Let initial position be $A$ ($\\angle$ depression $= 30^\\circ$) and later position be $B$ ($45^\\circ$).",
          "In $\\triangle QPA$: $\\tan 30^\\circ = \\frac{100}{AP} \\implies AP = 100\\sqrt{3} = 173\\text{ m}$.",
          "In $\\triangle QPB$: $\\tan 45^\\circ = \\frac{100}{BP} \\implies BP = 100\\text{ m}$.",
          "Distance travelled $AB = 173 - 100 = 73\\text{ m}$.",
          "Speed $= 60\\text{ km/h} = 60 \\times \\frac{5}{18} = \\frac{50}{3}\\text{ m/s}$.",
          "Time $= \\frac{73}{50/3} = \\frac{219}{50} = 4.38\\text{ seconds}$.",
        ],
        examinerTrap: "Convert km/h to m/s using ×(5/18) and use the given √3 = 1.73 instead of 1.732.",
      },
      {
        id: "m-h5",
        unit: "Surface Areas & Volumes",
        marks: 5,
        difficulty: "Very Hard",
        question: "A wooden cubical die of edge $5\\text{ cm}$ has hemispherical depressions of diameter $1.4\\text{ cm}$ on each face: 1 on face 1, 2 on face 2, ..., 6 on face 6. Find the total surface area of the die so formed.",
        solution: [
          "Total number of hemispherical depressions $= 1+2+3+4+5+6 = 21$.",
          "Radius of each depression $r = \\frac{1.4}{2} = 0.7\\text{ cm}$.",
          "Each depression removes circular base area $\\pi r^2$ and adds curved surface area $2\\pi r^2$ $\\implies$ net gain $= +\\pi r^2$ per depression.",
          "Cube TSA $= 6a^2 = 6(5^2) = 150\\text{ cm}^2$.",
          "Net added area $= 21 \\times \\pi r^2 = 21 \\times \\frac{22}{7} \\times 0.7 \\times 0.7 = 32.34\\text{ cm}^2$.",
          "Total Surface Area $= 150 + 32.34 = 182.34\\text{ cm}^2$.",
        ],
        examinerTrap: "Never subtract $2\\pi r^2$! Depressions ADD curved surface area inside the solid.",
      },
    ],
    concepts: [
      {
        id: "m-c1",
        unit: "Circles",
        title: "Tangent Theorems & Circumscribing Polygons",
        summary: "Tangents from an external point to a circle are equal in length, and radius is perpendicular to tangent at point of contact.",
        keyPoints: [
          "Tangent $\\perp$ radius at point of contact ($90^\\circ$).",
          "Opposite sides of a quadrilateral circumscribing a circle subtend supplementary angles at the centre and satisfy $AB + CD = BC + AD$.",
          "A parallelogram circumscribing a circle is always a rhombus (and a rectangle circumscribing a circle is always a square).",
        ],
        commonMistake: "Forgetting to prove $AB=BC=CD=DA$ before stating a circumscribing parallelogram is a rhombus.",
      },
      {
        id: "m-c2",
        unit: "Polynomials & Quadratics",
        title: "Degree, Zeroes & Graph Interpretation",
        summary: "A polynomial of degree $n$ has AT MOST $n$ distinct real zeroes, corresponding to $x$-intercepts on the graph.",
        keyPoints: [
          "Cubic polynomial: AT MOST 3 distinct real zeroes (not 'exactly 3').",
          "Quadratic parabola touches $x$-axis at 1 point when $D = 0$ (equal real roots).",
          "Symmetric expressions: $\\alpha^2+\\beta^2 = (\\alpha+\\beta)^2 - 2\\alpha\\beta$ and $\\frac{1}{\\alpha}+\\frac{1}{\\beta} = \\frac{\\alpha+\\beta}{\\alpha\\beta}$.",
        ],
        commonMistake: "Saying 'a degree-3 polynomial always has 3 distinct zeroes' — MCQ trap in Board exams.",
      },
      {
        id: "m-c3",
        unit: "Statistics & Probability",
        title: "Cumulative Frequency & Complement Rule",
        summary: "For Median, $cf$ is the cumulative frequency of the class PRECEDING the median class, never the median class itself.",
        keyPoints: [
          "Total probability $P(E) + P(\\bar{E}) = 1$.",
          "'At most 10' on two dice $= 1 - P(\\text{sum } 11\\text{ or }12) = 1 - \\frac{3}{36} = \\frac{11}{12}$.",
          "Dec 2010 has 31 days: same birthday probability $= \\frac{1}{31}$; different $= \\frac{30}{31}$.",
        ],
        commonMistake: "Using 30 days for December or confusing 'at most' with 'more than'.",
      },
    ],
    mindMaps: [
      {
        id: "m-mm1",
        unit: "Algebra & Number System",
        title: "Real Numbers, Polynomials & Quadratics",
        center: "Algebra Core\n(26 Marks)",
        branches: [
          {
            label: "Real Numbers",
            color: "#3b82f6",
            items: ["FTA: unique prime factors", "HCF × LCM = a × b (2 nos.)", "Prove √2, √3, √5 irrational"],
          },
          {
            label: "Polynomials",
            color: "#10b981",
            items: ["α + β = −b/a", "αβ = c/a", "Graph x-intercepts = zeroes"],
          },
          {
            label: "Linear Equations",
            color: "#f59e0b",
            items: ["Unique / Infinite / No sol.", "Substitution & Elimination", "Upstream/downstream & age Qs"],
          },
          {
            label: "Quadratics & AP",
            color: "#a855f7",
            items: ["D = b² − 4ac nature of roots", "aₙ = a + (n−1)d", "Sₙ = n/2 [2a + (n−1)d]"],
          },
        ],
      },
      {
        id: "m-mm2",
        unit: "Geometry & Trigonometry",
        title: "Triangles, Circles & Trig Identities",
        center: "Shapes & Angles\n(27 Marks)",
        branches: [
          {
            label: "Triangles",
            color: "#3b82f6",
            items: ["BPT (Thales) & Converse", "AA, SSS, SAS similarity", "Perimeter/altitude ratio = side ratio"],
          },
          {
            label: "Circles",
            color: "#ec4899",
            items: ["Radius ⊥ tangent at contact", "External tangents equal", "AB + CD = BC + AD"],
          },
          {
            label: "Trig Identities",
            color: "#14b8a6",
            items: ["sin²θ + cos²θ = 1", "1 + tan²θ = sec²θ", "1 + cot²θ = csc²θ"],
          },
          {
            label: "Heights & Distances",
            color: "#f59e0b",
            items: ["Elevation = Depression", "Two-triangle setup", "Use √3=1.73, √2=1.41"],
          },
        ],
      },
    ],
  },

  science: {
    subjectId: "science",
    subjectLabel: "Science",
    code: "086",
    formulae: [
      {
        id: "s-f1",
        unit: "Chemistry — Reactions",
        title: "Thermal Decomposition of Lead Nitrate & Ferrous Sulphate",
        expression: "$2\\text{Pb(NO}_3)_2 \\xrightarrow{\\Delta} 2\\text{PbO} + 4\\text{NO}_2\\uparrow + \\text{O}_2\\uparrow$",
        note: "Brown fumes = $\\text{NO}_2$. Ferrous sulphate gives $\\text{Fe}_2\\text{O}_3 + \\text{SO}_2 + \\text{SO}_3$ (burning sulphur smell).",
      },
      {
        id: "s-f2",
        unit: "Chemistry — Acids & Salts",
        title: "Plaster of Paris & Bleaching Powder",
        expression: "$\\text{CaSO}_4\\cdot 2\\text{H}_2\\text{O} \\xrightarrow{373\\text{ K}} \\text{CaSO}_4\\cdot\\frac{1}{2}\\text{H}_2\\text{O} + \\frac{3}{2}\\text{H}_2\\text{O}$",
        note: "Bleaching powder: $\\text{Ca(OH)}_2 + \\text{Cl}_2 \\to \\text{CaOCl}_2 + \\text{H}_2\\text{O}$. Baking soda: $\\text{NaHCO}_3$.",
      },
      {
        id: "s-f3",
        unit: "Chemistry — Carbon",
        title: "Esterification & Saponification",
        expression: "$\\text{CH}_3\\text{COOH} + \\text{C}_2\\text{H}_5\\text{OH} \\xrightarrow{\\text{conc. H}_2\\text{SO}_4} \\text{CH}_3\\text{COOC}_2\\text{H}_5 + \\text{H}_2\\text{O}$",
        note: "Sweet-smelling ester formed; heating ester with $\\text{NaOH}$ reverses it (saponification).",
      },
      {
        id: "s-f4",
        unit: "Physics — Light",
        title: "Mirror, Lens & Power Formulae",
        expression: "$\\frac{1}{v}+\\frac{1}{u}=\\frac{1}{f}\\text{ (Mirror)}, \\quad \\frac{1}{v}-\\frac{1}{u}=\\frac{1}{f}\\text{ (Lens)}, \\quad P = \\frac{1}{f(\\text{m})}$",
        note: "New Cartesian sign: $u$ is always negative; concave mirror/lens has $f < 0$; convex has $f > 0$.",
      },
      {
        id: "s-f5",
        unit: "Physics — Light",
        title: "Magnification & Snell's Law",
        expression: "$m_{\\text{mirror}} = -\\frac{v}{u}, \\quad m_{\\text{lens}} = +\\frac{v}{u}, \\quad n_{21} = \\frac{\\sin i}{\\sin r} = \\frac{v_1}{v_2}$",
        note: "Real image $\\implies m < 0$ (inverted); virtual image $\\implies m > 0$ (erect).",
      },
      {
        id: "s-f6",
        unit: "Physics — Electricity",
        title: "Ohm's Law, Resistivity & Power",
        expression: "$V = IR, \\quad R = \\rho\\frac{l}{A}, \\quad P = VI = I^2R = \\frac{V^2}{R}, \\quad H = I^2Rt$",
        note: "$1\\text{ kWh} = 3.6 \\times 10^6\\text{ J}$. Resistivity $\\rho$ depends ONLY on material & temperature.",
      },
      {
        id: "s-f7",
        unit: "Physics — Electricity",
        title: "Series vs Parallel Combinations",
        expression: "$R_s = R_1 + R_2 + \\dots, \\quad \\frac{1}{R_p} = \\frac{1}{R_1} + \\frac{1}{R_2} + \\dots$",
        note: "In series: same $I$. In parallel: same $V$. Domestic circuits use parallel so appliances work independently.",
      },
      {
        id: "s-f8",
        unit: "Biology — Our Environment",
        title: "10% Energy Transfer Law",
        expression: "$E_{n+1} = 0.1 \\times E_n$",
        note: "If producers capture $10{,}000\\text{ J}$, primary consumers get $1{,}000\\text{ J}$, secondary $100\\text{ J}$, tertiary $10\\text{ J}$.",
      },
    ],
    hots: [
      {
        id: "s-h1",
        unit: "Physics — Electricity",
        marks: 5,
        difficulty: "Very Hard",
        question: "Two bulbs rated $(100\\text{ W}, 220\\text{ V})$ and $(60\\text{ W}, 220\\text{ V})$ are connected in (i) parallel, and (ii) series across a $220\\text{ V}$ supply. Which bulb glows brighter in each case? Justify mathematically.",
        solution: [
          "Find resistances: $R_1 = \\frac{V^2}{P_1} = \\frac{220^2}{100} = 484\\;\\Omega$; $R_2 = \\frac{220^2}{60} \\approx 806.7\\;\\Omega$.",
          "(i) Parallel: Same voltage $220\\text{ V}$ across both. $P = \\frac{V^2}{R}$, so lower $R$ glows brighter $\\implies$ **100 W bulb** is brighter.",
          "(ii) Series: Same current $I$ through both. $P = I^2R$, so higher $R$ dissipates more power $\\implies$ **60 W bulb** is brighter.",
        ],
        examinerTrap: "Always compute resistance $R$ first. Never say 100 W is always brighter without checking series vs parallel.",
      },
      {
        id: "s-h2",
        unit: "Chemistry — Carbon & Its Compounds",
        marks: 3,
        difficulty: "Competency",
        question: "An organic compound 'A' of formula $\\text{C}_2\\text{H}_4\\text{O}_2$ reacts with $\\text{NaHCO}_3$ giving brisk effervescence of gas 'B'. When 'A' is warmed with ethanol and conc. $\\text{H}_2\\text{SO}_4$, a sweet-smelling compound 'C' forms. Identify A, B, C and write balanced equations.",
        solution: [
          "A = Ethanoic acid ($\\text{CH}_3\\text{COOH}$); B = Carbon dioxide ($\\text{CO}_2$, turns limewater milky); C = Ethyl ethanoate ($\\text{CH}_3\\text{COOC}_2\\text{H}_5$).",
          "Eq 1: $\\text{CH}_3\\text{COOH} + \\text{NaHCO}_3 \\to \\text{CH}_3\\text{COONa} + \\text{H}_2\\text{O} + \\text{CO}_2\\uparrow$.",
          "Eq 2: $\\text{CH}_3\\text{COOH} + \\text{C}_2\\text{H}_5\\text{OH} \\xrightarrow{\\text{conc. H}_2\\text{SO}_4} \\text{CH}_3\\text{COOC}_2\\text{H}_5 + \\text{H}_2\\text{O}$.",
        ],
        examinerTrap: "Mention 'conc. H₂SO₄' above the arrow as the dehydrating agent/catalyst in esterification.",
      },
      {
        id: "s-h3",
        unit: "Biology — Heredity",
        marks: 4,
        difficulty: "Competency",
        question: "In a dihybrid cross between pure round-yellow ($RRYY$) and wrinkled-green ($rryy$) peas, 1600 plants were produced in $F_2$. How many plants will be (i) round-green, (ii) wrinkled-yellow, and (iii) completely parental types?",
        solution: [
          "Mendelian $F_2$ phenotypic ratio = $9 : 3 : 3 : 1$ (total parts = $16$).",
          "(i) Round-green = $\\frac{3}{16} \\times 1600 = 300$ plants.",
          "(ii) Wrinkled-yellow = $\\frac{3}{16} \\times 1600 = 300$ plants.",
          "(iii) Parental types (round-yellow + wrinkled-green) = $\\frac{9+1}{16} \\times 1600 = 1000$ plants.",
        ],
        examinerTrap: "Check the exact combination asked: parental types are 10/16 (9+1), recombinant types are 6/16 (3+3).",
      },
      {
        id: "s-h4",
        unit: "Physics — Light",
        marks: 3,
        difficulty: "Hard",
        question: "A concave mirror produces a 3 times magnified real image of an object placed $10\\text{ cm}$ in front of it. Where is the image located and what is the focal length of the mirror?",
        solution: [
          "Given: $u = -10\\text{ cm}$, real image $\\implies m = -3$.",
          "Using $m = -\\frac{v}{u} \\implies -3 = -\\frac{v}{-10} \\implies v = -30\\text{ cm}$ (30 cm in front of mirror).",
          "Mirror formula: $\\frac{1}{f} = \\frac{1}{v} + \\frac{1}{u} = \\frac{1}{-30} + \\frac{1}{-10} = \\frac{-4}{30} \\implies f = -7.5\\text{ cm}$.",
        ],
        examinerTrap: "Real image means negative magnification ($m=-3$) and negative image distance ($v<0$).",
      },
    ],
    concepts: [
      {
        id: "s-c1",
        unit: "Biology — Life Processes",
        title: "Double Circulation & Alveoli Exchange",
        summary: "Four-chambered heart keeps oxygenated and deoxygenated blood completely separate for high energy demand in warm-blooded animals.",
        keyPoints: [
          "Right atrium $\\to$ Right ventricle $\\to$ Pulmonary artery $\\to$ Lungs (deoxygenated).",
          "Lungs $\\to$ Pulmonary vein $\\to$ Left atrium $\\to$ Left ventricle $\\to$ Aorta (oxygenated).",
          "Ventricles have thicker muscular walls than atria because they pump blood under higher pressure.",
        ],
        commonMistake: "Writing 'pulmonary artery carries oxygenated blood' — pulmonary artery is the ONLY artery carrying deoxygenated blood.",
      },
      {
        id: "s-c2",
        unit: "Physics — Magnetic Effects",
        title: "Right-Hand Thumb & Fleming's Left-Hand Rules",
        summary: "Use Right-Hand Thumb rule for direction of magnetic field; Fleming's Left-Hand rule for force on a current-carrying conductor.",
        keyPoints: [
          "Thumb = Force/Motion, Forefinger = Field ($N\\to S$), Middle finger = Current ($+\\to -$).",
          "Solenoid field inside is uniform & parallel straight lines (strength $\\propto$ turns $N$ & current $I$).",
          "Fuse wire is ALWAYS connected in series with the LIVE wire (red/brown).",
        ],
        commonMistake: "Mixing up live (red), neutral (black), and earth (green) wire colors and safety roles.",
      },
      {
        id: "s-c3",
        unit: "Chemistry — Metals & Non-Metals",
        title: "Roasting vs Calcination & Electrolytic Refining",
        summary: "Sulphide ores are heated in excess air (Roasting); carbonate ores are heated in limited air (Calcination).",
        keyPoints: [
          "Anode = impure thick metal rod; Cathode = pure thin metal strip; Electrolyte = soluble salt of metal.",
          "Anode mud contains insoluble precious metals (Ag, Au, Pt).",
          "Thermit reaction: $\\text{Fe}_2\\text{O}_3 + 2\\text{Al} \\to 2\\text{Fe} + \\text{Al}_2\\text{O}_3 + \\text{Heat}$ (joins railway tracks).",
        ],
        commonMistake: "Swapping roasting (sulphide, excess $\\text{O}_2$) with calcination (carbonate, limited air).",
      },
    ],
    mindMaps: [
      {
        id: "s-mm1",
        unit: "Biology (30 Marks)",
        title: "Section A: Biology Board Map",
        center: "Biology\n(30 Marks)",
        branches: [
          { label: "Life Processes", color: "#10b981", items: ["Photosynthesis 3 steps", "Double circulation", "Nephron ultrafiltration"] },
          { label: "Control & Coord.", color: "#3b82f6", items: ["Reflex arc pathway", "Auxin, Gibberellin, ABA", "Endocrine: Insulin, Adrenaline"] },
          { label: "Reproduction", color: "#ec4899", items: ["Fission, budding, spore", "Double fertilisation", "Human & contraception"] },
          { label: "Heredity & Env.", color: "#f59e0b", items: ["9:3:3:1 dihybrid ratio", "XX / XY sex determination", "10% law & Ozone depletion"] },
        ],
      },
      {
        id: "s-mm2",
        unit: "Chemistry (25 Marks)",
        title: "Section B: Chemistry Board Map",
        center: "Chemistry\n(25 Marks)",
        branches: [
          { label: "Reactions", color: "#f97316", items: ["Combination & Decomp.", "Redox: oxidation/reduction", "Rancidity & Corrosion"] },
          { label: "Acids, Bases, Salts", color: "#14b8a6", items: ["pH scale (tooth decay 5.5)", "Chlor-alkali: NaOH+Cl₂+H₂", "POP, Baking/Washing soda"] },
          { label: "Metals", color: "#3b82f6", items: ["Reactivity series & oxides", "Roasting vs Calcination", "Electrolytic refining"] },
          { label: "Carbon Compounds", color: "#a855f7", items: ["Homologous series", "Esterification & Saponification", "Micelles & hard water scum"] },
        ],
      },
      {
        id: "s-mm3",
        unit: "Physics (25 Marks)",
        title: "Section C: Physics Board Map",
        center: "Physics\n(25 Marks)",
        branches: [
          { label: "Light", color: "#3b82f6", items: ["6 concave mirror cases", "Lens formula & power (D)", "Refraction & Snell's law"] },
          { label: "Human Eye", color: "#14b8a6", items: ["Myopia (concave) / Hypermetropia", "Prism dispersion & spectrum", "Tyndall scattering"] },
          { label: "Electricity", color: "#f59e0b", items: ["Ohm's law & V–I graph", "Series vs Parallel", "H = I²Rt, P = VI, kWh"] },
          { label: "Magnetism", color: "#ef4444", items: ["Solenoid uniform field", "Fleming's Left-Hand rule", "Domestic circuit & Fuse"] },
        ],
      },
    ],
  },

  sst: {
    subjectId: "sst",
    subjectLabel: "Social Science",
    code: "087",
    formulae: [
      {
        id: "sst-f1",
        unit: "History — Timelines",
        title: "European Nationalism Key Dates",
        expression: "$1789 \\text{ Fr. Rev} \\to 1804 \\text{ Napoleonic} \\to 1815 \\text{ Vienna} \\to 1848 \\text{ Liberals} \\to 1861 \\text{ Italy} \\to 1871 \\text{ Germany}$",
        note: "Treaty of Constantinople (1832) recognised Greece as an independent nation.",
      },
      {
        id: "sst-f2",
        unit: "History — Nationalism in India",
        title: "Indian National Movement Dates",
        expression: "$1915 \\text{ Return} \\to 1919 \\text{ Jallianwala} \\to 1921 \\text{ NCM} \\to 1928 \\text{ Simon} \\to 1929 \\text{ Lahore} \\to 1930 \\text{ Dandi} \\to 1931 \\text{ Gandhi-Irwin}$",
        note: "Poona Pact: Sept 1932. INC Sessions: Sept 1920 Calcutta, Dec 1920 Nagpur, 1927 Madras.",
      },
      {
        id: "sst-f3",
        unit: "Geography — Map Hotspots",
        title: "Must-Memorise Dams, Ports & Airports",
        expression: "$\\text{Salal (J\\&K)} \\cdot \\text{Bhakra (HP)} \\cdot \\text{Tehri (UK)} \\cdot \\text{Hirakud (OD)} \\cdot \\text{Sardar Sarovar (GJ)} \\cdot \\text{Tungabhadra (KA)}$",
        note: "Ports: Kandla, Mumbai, Marmagao, New Mangalore, Kochi, Tuticorin, Chennai, Visakhapatnam, Paradip, Haldia.",
      },
      {
        id: "sst-f4",
        unit: "Political Science",
        title: "Belgian vs Sri Lankan Power Sharing",
        expression: "$\\text{Belgium: 59\\% Dutch (Flemish), 40\\% French (Wallonia), 1\\% German} \\;\\vert\\; \\text{Brussels: 80\\% French, 20\\% Dutch}$",
        note: "Belgium amended its constitution 4 times (1970–1993) to accommodate diversity; Sri Lanka chose majoritarianism (1956 Act).",
      },
      {
        id: "sst-f5",
        unit: "Economics",
        title: "Development Indicators & Formal Credit",
        expression: "$\\text{BMI} = \\frac{\\text{Weight (kg)}}{[\\text{Height (m)}]^2} \\;\\vert\\; \\text{HDI: Income + Education + Health}$",
        note: "Underemployment (disguised) = more workers than actually required; removing extra workers does NOT reduce output.",
      },
    ],
    hots: [
      {
        id: "sst-h1",
        unit: "History — Nationalism in Europe",
        marks: 5,
        difficulty: "Hard",
        question: "'In Britain, the formation of the nation-state was not the result of a sudden upheaval or revolution, but a long-drawn-out process.' Analyse with suitable reasons.",
        solution: [
          "Before the 18th century, there was no British nation — primary identities were ethnic (English, Welsh, Scot, Irish).",
          "In 1688, English Parliament seized power from the monarchy without a bloody mass revolution.",
          "Act of Union (1707) between England and Scotland formed the 'United Kingdom of Great Britain', asserting English dominance.",
          "Catholic clans of Scottish Highlands were suppressed; Ireland was forcibly incorporated in 1801.",
          "New symbols (Union Jack, God Save Our Noble King, English language) promoted British identity.",
        ],
        examinerTrap: "Clearly mention both 1707 (Scotland) and 1801 (Ireland) — CBSE MS awards dedicated marks for each.",
      },
      {
        id: "sst-h2",
        unit: "Geography — Minerals & Energy",
        marks: 5,
        difficulty: "Competency",
        question: "Person P has been advised to set up a bauxite (aluminium) smelting industry in Odisha. Analyse the geographical and economic factors supporting this advice.",
        solution: [
          "Odisha is India's largest bauxite-producing state (Koraput/Panchpatmali deposits).",
          "Proximity to raw material reduces bulky ore transport costs.",
          "Assured, affordable electricity from nearby coal/hydro plants (aluminium smelting is highly power-intensive).",
          "Well-connected rail network and Paradip port enable easy domestic and export shipping.",
          "Availability of skilled & unskilled labour and government industrial support.",
        ],
        examinerTrap: "Mention 'regular supply of electricity' and 'minimum cost raw material' — key NCERT location factors.",
      },
      {
        id: "sst-h3",
        unit: "Political Science — Political Parties",
        marks: 5,
        difficulty: "Competency",
        question: "Analyse how the challenge of dynastic succession undermines internal democracy in Indian political parties.",
        solution: [
          "Lack of open, transparent party elections keeps top positions reserved for one family.",
          "Ordinary, competent workers have limited opportunity to rise to leadership.",
          "Personal loyalty to leaders overrides loyalty to party ideology and principles.",
          "Inexperienced leaders without sufficient public experience gain decisive power.",
          "Weakens citizens' trust in democratic choice across the country.",
        ],
        examinerTrap: "Link back to accountability and merit rather than naming specific living politicians.",
      },
      {
        id: "sst-h4",
        unit: "Economics — Money & Credit",
        marks: 3,
        difficulty: "Competency",
        question: "'Expanding access to formal sector loans is important, yet it is equally critical that these loans are accessible to all people for national development.' Justify.",
        solution: [
          "Formal loans (banks/cooperatives) charge lower, regulated interest rates regulated by RBI.",
          "Currently poorer households depend heavily on informal lenders (high interest $\\to$ debt trap).",
          "Affordable credit enables small farmers, artisans, and SHGs to invest in seeds, tools, and micro-enterprises.",
          "Inclusive formal credit boosts rural income, reduces inequality, and accelerates national GDP growth.",
        ],
        examinerTrap: "Include RBI supervision and Self-Help Groups (SHGs) as collateral-free bridges.",
      },
    ],
    concepts: [
      {
        id: "sst-c1",
        unit: "Section A — History (20M)",
        title: "Cultural Nationalism & Print Culture",
        summary: "Folklore, Bharat Mata image, Vande Mataram, Swadeshi tricolour, and vernacular newspapers united diverse groups against colonial rule.",
        keyPoints: [
          "Abanindranath Tagore painted Bharat Mata as calm, ascetic, divine, and spiritual.",
          "Vernacular Press Act (1878) empowered British government to censor vernacular newspapers.",
          "Giuseppe Mazzini founded Young Italy & Young Europe; Metternich called him 'most dangerous enemy of our social order'.",
        ],
        commonMistake: "Confusing Sept 1920 INC session (Calcutta) with Dec 1920 (Nagpur) on the map!",
      },
      {
        id: "sst-c2",
        unit: "Section B — Geography (20M)",
        title: "Soil Types, Crops & Water Harvesting",
        summary: "Alluvial (paddy/wheat/sugarcane), Black/Regur (cotton), Laterite (cashew/tea after conservation), Arid (sandy/saline).",
        keyPoints: [
          "Tamil Nadu is the FIRST state to make rooftop rainwater harvesting compulsory.",
          "Rice is commercial in Haryana/Punjab (HYV + irrigation) but subsistence in Odisha.",
          "Coal types: Peat (lowest) < Lignite < Bituminous (commercial) < Anthracite (highest quality).",
        ],
        commonMistake: "Writing 'Black soil is ideal for cashew nut' — Laterite suits cashew nut; Black (regur) suits cotton.",
      },
      {
        id: "sst-c3",
        unit: "Section C — Pol. Science (20M)",
        title: "Three Lists of Federalism & Amendments",
        summary: "Union List (Defence, Currency, Banking), State List (Police, Agriculture, Trade), Concurrent List (Education, Forests, Marriage).",
        keyPoints: [
          "1992 Decentralisation Amendment: mandatory local body elections, 1/3rd seats reserved for women, State Election Commission.",
          "Coalition governments occur when no single party wins a clear majority.",
          "Holding-together federation (India, Belgium, Spain) vs Coming-together (USA, Switzerland, Australia).",
        ],
        commonMistake: "Saying states can veto Currency changes — Currency is strictly in the Union List.",
      },
      {
        id: "sst-c4",
        unit: "Section D — Economics (20M)",
        title: "Organised vs Unorganised & RBI Role",
        summary: "Organised sector guarantees job security, fixed hours, paid leave, PF, and gratuity; Unorganised lacks formal regulation.",
        keyPoints: [
          "RBI issues currency notes on behalf of Central Government (except ₹1 note/coins).",
          "Double coincidence of wants limits barter trade; money acts as medium of exchange.",
          "Factors of globalisation: rapid technology, MNC expansion, liberalisation (removing trade barriers).",
        ],
        commonMistake: "Writing 'SBI or Finance Ministry issues ₹500 notes' — it is the Reserve Bank of India (RBI).",
      },
    ],
    mindMaps: [
      {
        id: "sst-mm1",
        unit: "Exact 2025–26 Paper Layout",
        title: "Social Science 4-Section Board Map (80M)",
        center: "SST Code 087\n4 × 20 = 80M",
        branches: [
          { label: "Sec A: History (20M)", color: "#f59e0b", items: ["Q1–4 MCQ (Match + Pic + VI)", "Q5 2M, Q6 3M, Q7 5M, Q8 CBQ", "Q9 Map: 2M (INC / Civil Disob.)"] },
          { label: "Sec B: Geography (20M)", color: "#10b981", items: ["Q10–15 MCQ (Soil/Forest/Water)", "Q16 2M, Q17 5M, Q18 CBQ", "Q19 Map: 3M (Dam + Ports/Airports)"] },
          { label: "Sec C: Pol. Sci. (20M)", color: "#3b82f6", items: ["Q20–23 MCQ (Cartoon + A-R + VI)", "Q24–25 2M, Q26 3M, Q27 5M", "Q28 4M Case-Based Question"] },
          { label: "Sec D: Economics (20M)", color: "#a855f7", items: ["Q29–34 MCQ (Match + Sectors)", "Q35–37 3M Short Answers", "Q38 5M Long Answer (w/ OR)"] },
        ],
      },
    ],
  },

  english: {
    subjectId: "english",
    subjectLabel: "English Lang. & Lit.",
    code: "184",
    formulae: [
      {
        id: "e-f1",
        unit: "Writing Skills",
        title: "Formal Letter Format (5 Marks)",
        expression: "Sender's Addr. $\\to$ Date $\\to$ Receiver's Addr. $\\to$ Subject $\\to$ Salutation $\\to$ 3-Para Body $\\to$ Sign-off",
        note: "Word limit: 100–120 words. Format 1M, Content 2M, Organisation 1M, Accuracy 1M.",
      },
      {
        id: "e-f2",
        unit: "Writing Skills",
        title: "Analytical Paragraph Structure (5 Marks)",
        expression: "Topic Intro (1–2 lines) $\\to$ Key Trends & Data Comparisons $\\to$ Concluding Insight",
        note: "Use contrast connectors: *whereas, conversely, peaked at, experienced a marginal dip, in stark contrast*.",
      },
      {
        id: "e-f3",
        unit: "Grammar",
        title: "Reported Speech Tense Shifts",
        expression: "Simple Pres. $\\to$ Simple Past $\\vert$ Pres. Cont. $\\to$ Past Cont. $\\vert$ Pres. Perf. $\\to$ Past Perf. $\\vert$ will $\\to$ would",
        note: "Also shift time/place: *today $\\to$ that day, tomorrow $\\to$ the next day, here $\\to$ there, this $\\to$ that*.",
      },
      {
        id: "e-f4",
        unit: "Grammar",
        title: "Subject–Verb Concord Golden Rule",
        expression: "*Each / Every / Either / Neither / Everyone* + **Singular Verb** $\\vert$ *Either A or B* $\\to$ matches **B**",
        note: "With *along with / as well as / together with*, verb agrees with the FIRST subject.",
      },
    ],
    hots: [
      {
        id: "e-h1",
        unit: "First Flight — Prose",
        marks: 6,
        difficulty: "Competency",
        question: "Both Lencho (*A Letter to God*) and Kisa Gotami (*The Sermon at Benares*) turn to faith in times of crisis, yet their journeys diverge sharply. Compare how faith shapes their understanding of humanity and suffering.",
        solution: [
          "Lencho possesses absolute, unquestioning faith in God, yet ironically distrusts human kindness ('bunch of crooks').",
          "Kisa Gotami initially pleads for a miracle to restore her son, seeking personal relief from grief.",
          "Through the mustard-seed task, Buddha guides her from selfish sorrow to universal acceptance of mortality.",
          "Conclude: Faith heals best when paired with wisdom and empathy, rather than blind isolation.",
        ],
        examinerTrap: "For 6-mark comparative questions, explicitly reference BOTH texts in every paragraph instead of summarising one by one.",
      },
      {
        id: "e-h2",
        unit: "Poetry — Themes",
        marks: 3,
        difficulty: "Hard",
        question: "How does Robert Frost use contrasting natural imagery in *Fire and Ice* to warn against human emotions?",
        solution: [
          "'Fire' symbolises unchecked desire, greed, lust, and fury — fast, consuming destruction.",
          "'Ice' symbolises cold hatred, indifference, and rigidity — slow, equally fatal decay.",
          "Frost compresses cosmic apocalypse into concise, ironic understatement using *anaphora* ('Some say...') and *assonance*.",
        ],
        examinerTrap: "Name the poetic devices (symbolism, anaphora, enjambment) to secure full expression marks.",
      },
    ],
    concepts: [
      {
        id: "e-c1",
        unit: "Literature",
        title: "High-Yield Poetic Devices",
        summary: "Always quote the exact phrase from the poem alongside the device name.",
        keyPoints: [
          "Personification: Trees 'stumbling forward' (*The Trees*); fog on 'little cat feet' (*Fog*).",
          "Oxymoron: 'quiet rage' (*A Tiger in the Zoo*) — anger trapped in silence.",
          "Transferred Epithet: 'terrified hands' (Custard the Dragon) / 'desperate eyes' (*The Ball Poem*).",
        ],
        commonMistake: "Naming a poetic device without quoting the words that prove it.",
      },
      {
        id: "e-c2",
        unit: "Grammar",
        title: "Modals & Determiners Traps",
        summary: "Check certainty level and countable/uncountable noun rules before choosing.",
        keyPoints: [
          "Must = strong obligation; Should/Ought to = moral advice; Might = weak possibility.",
          "Few (almost none) vs A few (some) for countable; Little vs A little for uncountable.",
          "Error correction format: write BOTH *Error* and *Correction* words clearly.",
        ],
        commonMistake: "Changing reporting verb tense back when the original sentence states a universal truth.",
      },
    ],
    mindMaps: [
      {
        id: "e-mm1",
        unit: "English 80M Blueprint",
        title: "English (184) Exam Architecture",
        center: "English\n(80 Marks)",
        branches: [
          { label: "Reading (20M)", color: "#3b82f6", items: ["Discursive Passage (10M)", "Case-Based Factual (10M)", "Inference & Vocab Qs"] },
          { label: "Grammar (10M)", color: "#10b981", items: ["Tenses & Modals", "Reported Speech", "Subject-Verb Concord"] },
          { label: "Writing (10M)", color: "#f59e0b", items: ["Formal Letter (5M)", "Analytical Paragraph (5M)", "Strict 100–120 word limit"] },
          { label: "Literature (40M)", color: "#ec4899", items: ["2 Extracts (10M)", "First Flight SA+LA (18M)", "Footprints SA+LA (12M)"] },
        ],
      },
    ],
  },

  "hindi-a": {
    subjectId: "hindi-a",
    subjectLabel: "Hindi Course A",
    code: "002",
    formulae: [
      {
        id: "ha-f1",
        unit: "व्याकरण (16 अंक)",
        title: "रचना के आधार पर वाक्य भेद",
        expression: "सरल (1 उद्देश्य + 1 विधेय) $\\vert$ संयुक्त (*और, परंतु, किंतु, इसलिए*) $\\vert$ मिश्र (*कि, जो, जब-तब, यद्यपि-तथापि*)",
        note: "उपवाक्य पहचान: संज्ञा ('कि'), विशेषण ('जो/जिसने'), क्रियाविशेषण ('जब/जहाँ/जैसे')।",
      },
      {
        id: "ha-f2",
        unit: "व्याकरण",
        title: "वाच्य एवं अलंकार त्वरित सूत्र",
        expression: "कर्तृ (कर्ता प्रमुख) $\\vert$ कर्म (*द्वारा* + सकर्मक) $\\vert$ भाव (*से/द्वारा* + अकर्मक + एकवचन पुल्लिंग)",
        note: "अलंकार (पाठ्यक्रम): श्लेष (एक शब्द के अनेक अर्थ), उत्प्रेक्षा (*मनु, मानो, जनु, जानो*), अतिशयोक्ति, मानवीकरण।",
      },
    ],
    hots: [
      {
        id: "ha-h1",
        unit: "क्षितिज गद्य खंड",
        marks: 4,
        difficulty: "Competency",
        question: "'नेताजी का चश्मा' कहानी के आधार पर स्पष्ट कीजिए कि कैप्टन जैसे साधारण नागरिक देशभक्ति की परिभाषा को किस प्रकार नया अर्थ देते हैं?",
        solution: [
          "देशभक्ति केवल सीमा पर लड़ने या बड़े पदों पर होने तक सीमित नहीं है।",
          "लंगड़ा, निर्धन फेरीवाला कैप्टन नेताजी की मूर्ति को बिना चश्मे के देखकर आहत होता है और अपना चश्मा पहनाता है।",
          "अंत में बच्चों द्वारा सरकंडे का चश्मा लगाया जाना दर्शाता है कि यह भावना भावी पीढ़ी में भी जीवित है।",
        ],
        examinerTrap: "उत्तर बिंदुवार और 60–80 शब्दों में लिखें; केवल कहानी का सारांश न दोहराएँ।",
      },
    ],
    concepts: [
      {
        id: "ha-c1",
        unit: "लेखन कौशल (20 अंक)",
        title: "औपचारिक पत्र, ई-मेल व संदेश लेखन प्रारूप",
        summary: "पत्र (100 शब्द), अनुच्छेद (120 शब्द), स्ववृत्त या ई-मेल (80 शब्द), विज्ञापन या संदेश (40 शब्द) — निर्धारित बॉक्स व प्रारूप अनिवार्य।",
        keyPoints: [
          "औपचारिक पत्र में 'परीक्षा भवन' से प्रारंभ करें, अपना असली नाम न लिखें।",
          "विज्ञापन एवं संदेश लेखन में स्पष्ट बॉक्स, आकर्षक शीर्षक व संपर्क सूत्र (क.ख.ग.) रखें।",
          "अनुच्छेद में दिए गए सभी संकेत बिंदुओं को क्रम से शामिल करें।",
        ],
        commonMistake: "स्ववृत्त/ई-मेल में शब्द सीमा पार करना या संदेश लेखन में दिनांक/समय छोड़ देना।",
      },
    ],
    mindMaps: [
      {
        id: "ha-mm1",
        unit: "Hindi A 80M",
        title: "हिंदी 'अ' (002) परीक्षा मानचित्र",
        center: "हिंदी 'अ'\n(80 अंक)",
        branches: [
          { label: "अपठित बोध (14)", color: "#3b82f6", items: ["अपठित गद्यांश (7)", "अपठित काव्यांश (7)", "तर्क एवं शीर्षक"] },
          { label: "व्याकरण (16)", color: "#10b981", items: ["वाक्य भेद (4)", "वाच्य (4)", "पद परिचय (4) व अलंकार (4)"] },
          { label: "पाठ्यपुस्तक (30)", color: "#f59e0b", items: ["क्षितिज गद्य (11)", "क्षितिज काव्य (11)", "कृतिका पूरक (8)"] },
          { label: "रचनात्मक लेखन (20)", color: "#ec4899", items: ["अनुच्छेद (6)", "पत्र (5)", "स्ववृत्त/ई-मेल (5), विज्ञापन/संदेश (4)"] },
        ],
      },
    ],
  },

  "hindi-b": {
    subjectId: "hindi-b",
    subjectLabel: "Hindi Course B",
    code: "085",
    formulae: [
      {
        id: "hb-f1",
        unit: "व्याकरण (16 अंक)",
        title: "पदबंध एवं समास भेद",
        expression: "पदबंध: संज्ञा $\\cdot$ सर्वनाम $\\cdot$ विशेषण $\\cdot$ क्रिया $\\cdot$ क्रियाविशेषण $\\vert$ समास: 6 मुख्य भेद",
        note: "तत्पुरुष, कर्मधारय (विशेषण-विशेष्य), द्विगु (प्रथम पद संख्यावाची), द्वंद्व (योजक), बहुव्रीहि (तीसरा अर्थ), अव्ययीभाव।",
      },
      {
        id: "hb-f2",
        unit: "व्याकरण",
        title: "वाक्य रूपांतरण व मुहावरे",
        expression: "सरल $\\leftrightarrow$ संयुक्त (*और, लेकिन, अतः*) $\\leftrightarrow$ मिश्र (*कि, जो, क्योंकि*)",
        note: "मुहावरों का वाक्य प्रयोग करते समय मूल अर्थ की जगह मुहावरे का ही प्रयोग करें।",
      },
    ],
    hots: [
      {
        id: "hb-h1",
        unit: "स्पर्श गद्य खंड",
        marks: 3,
        difficulty: "Competency",
        question: "'बड़े भाई साहब' कहानी में अनुभव और किताबी ज्ञान के बीच के द्वंद्व को आज की परीक्षा प्रणाली से जोड़कर स्पष्ट कीजिए।",
        solution: [
          "बड़े भाई साहब रटंत विद्या और केवल अंक लाने की प्रवृत्ति की आलोचना करते हैं।",
          "लेखक बताता है कि जीवन का व्यावहारिक अनुभव केवल पुस्तकीय पाठ्यक्रम से अधिक मूल्यवान है।",
          "आधुनिक दक्षता-आधारित शिक्षा (Competency-Based) भी समझ और अनुप्रयोग पर बल देती है।",
        ],
        examinerTrap: "शब्द सीमा 60 शब्दों के आसपास रखें और व्यावहारिक उदाहरण अवश्य जोड़ें।",
      },
    ],
    concepts: [
      {
        id: "hb-c1",
        unit: "लेखन (22 अंक)",
        title: "सूचना, विज्ञापन एवं लघुकथा प्रारूप",
        summary: "औपचारिक पत्र, अनुच्छेद, सूचना लेखन (बॉक्स अनिवार्य), विज्ञापन (स्लोगन + संपर्क), लघुकथा या औपचारिक ई-मेल।",
        keyPoints: [
          "सूचना में संस्था का नाम, 'सूचना', दिनांक, विषय-वस्तु और जारीकर्ता पदनाम लिखें।",
          "ई-मेल में From, To, Subject, अभिवादन, मुख्य संदेश और भवदीय स्पष्ट दर्शाएँ।",
        ],
        commonMistake: "सूचना और विज्ञापन लेखन के चारों ओर बॉक्स न बनाना।",
      },
    ],
    mindMaps: [
      {
        id: "hb-mm1",
        unit: "Hindi B 80M",
        title: "हिंदी 'ब' (085) परीक्षा मानचित्र",
        center: "हिंदी 'ब'\n(80 अंक)",
        branches: [
          { label: "अपठित (14)", color: "#3b82f6", items: ["दो अपठित गद्यांश (7+7)", "MCQ + अति लघु प्रश्न"] },
          { label: "व्याकरण (16)", color: "#10b981", items: ["पदबंध (4)", "वाक्य भेद (4)", "समास (4) व मुहावरे (4)"] },
          { label: "स्पर्श + संचयन (28)", color: "#f59e0b", items: ["गद्य व काव्य (22)", "संचयन पूरक (6)"] },
          { label: "लेखन (22)", color: "#ec4899", items: ["अनुच्छेद (5), पत्र (5)", "सूचना (4), विज्ञापन (3)", "लघुकथा / ई-मेल (5)"] },
        ],
      },
    ],
  },

  french: {
    subjectId: "french",
    subjectLabel: "French",
    code: "018",
    formulae: [
      {
        id: "fr-f1",
        unit: "Grammaire (30M)",
        title: "Pronoms Relatifs Composés & Subjonctif",
        expression: "$\\text{qui (sujet)} \\cdot \\text{que (COD)} \\cdot \\text{où (lieu/temps)} \\cdot \\text{dont (de + nom)}$",
        note: "Subjonctif triggered by: *il faut que, vouloir que, être content que, bien que* (use *ils* present stem + *-e, -es, -e, -ions, -iez, -ent*).",
      },
      {
        id: "fr-f2",
        unit: "Grammaire",
        title: "Temps Convenables Key Triggers",
        expression: "$\\text{Quand + Futur antérieur} \\to \\text{Futur simple} \\;\\vert\\; \\text{Si + Imparfait} \\to \\text{Conditionnel présent}$",
        note: "Plus-que-parfait pairs with Passé composé (*après que / quand*). Always check *DR MRS VANDERTRAMP* agreement!",
      },
    ],
    hots: [
      {
        id: "fr-h1",
        unit: "Expression Écrite",
        marks: 10,
        difficulty: "Competency",
        question: "Écrivez une lettre de 80 mots à votre ami(e) pour lui expliquer comment vous protégez l'environnement au quotidien (le recyclage, l'eau, l'énergie).",
        solution: [
          "Header: Ville, le date + *Cher/Chère Ami(e),*",
          "Intro: *J'espère que tu vas bien. Je t'écris pour parler de l'environnement.*",
          "Body: *Je recycle le papier et le plastique. J'éteins les lumières et je ferme le robinet. Je prends le bus ou le vélo au lieu de la voiture.*",
          "Close: *Écris-moi vite! Amitiés, [Nom]*.",
        ],
        examinerTrap: "Check gender/number agreement and accents (*é, è, ê, ç*) — every missing accent costs half-marks in CBSE marking.",
      },
    ],
    concepts: [
      {
        id: "fr-c1",
        unit: "Culture et Civilisation (20M)",
        title: "Système Éducatif & Politique Français",
        summary: "Contrast France (collège, lycée, baccalauréat) with India (primary, secondary, board exams).",
        keyPoints: [
          "Président français élu pour 5 ans (Palais de l'Élysée); Parlement = Assemblée nationale + Sénat.",
          "La Sécurité sociale (la Sécu) rembourse les frais médicaux et les médicaments.",
          "Médias: *Le Monde, Le Figaro* (journaux), *TV5Monde, France 24*.",
        ],
        commonMistake: "Confusing *le Sénat* (Palais du Luxembourg) with *l'Assemblée nationale* (Palais Bourbon).",
      },
    ],
    mindMaps: [
      {
        id: "fr-mm1",
        unit: "French 80M Blueprint",
        title: "French (018) Paper Structure",
        center: "French\n(80 Marks)",
        branches: [
          { label: "Sec A: Lecture (10M)", color: "#3b82f6", items: ["Unseen Passage", "Vrai/Faux & Synonyms", "Direct Q/A"] },
          { label: "Sec B: Écrit (20M)", color: "#f59e0b", items: ["Lettre (80 mots - 10M)", "Message / Recette (5M)", "Complétez le texte (5M)"] },
          { label: "Sec C: Grammaire (30M)", color: "#10b981", items: ["Temps convenables", "Pronoms COD/COI/y/en", "Discours rapporté & Négation"] },
          { label: "Sec D: Culture (20M)", color: "#a855f7", items: ["Entre Jeunes Lessons", "Education & Media", "Environnement & Politique"] },
        ],
      },
    ],
  },

  sanskrit: {
    subjectId: "sanskrit",
    subjectLabel: "Sanskrit",
    code: "122",
    formulae: [
      {
        id: "sk-f1",
        unit: "अनुप्रयुक्त व्याकरणम् (25M)",
        title: "सन्धि प्रमुख नियम",
        expression: "व्यंजन (जश्त्व, अनुस्वार) $\\vert$ विसर्ग (उत्व, रत्व, सत्व, लोप)",
        note: "वर्ग के प्रथम वर्ण का तृतीय में परिवर्तन: *वाक् + ईशः = वागीशः*, *जगत् + ईशः = जगदीशः*।",
      },
      {
        id: "sk-f2",
        unit: "व्याकरणम्",
        title: "प्रत्यय त्वरित पहचान",
        expression: "मतुप् (*मान्/वती*) $\\vert$ ठक् (*इक*) $\\vert$ त्व (*त्वम्*) $\\vert$ तल् (*ता*) $\\vert$ टाप् (*आ*)",
        note: "उदाहरण: *बुद्धि + मतुप् = बुद्धिमान्*, *धर्म + ठक् = धार्मिकः*, *महत् + त्व = महत्त्वम्*।",
      },
    ],
    hots: [
      {
        id: "sk-h1",
        unit: "रचनात्मक कार्यम्",
        marks: 5,
        difficulty: "Competency",
        question: "चित्रवर्णन एवं संवाद लेखन में पूर्ण 5 अंक प्राप्त करने हेतु वाक्य निर्माण के 3 मुख्य नियम बताइए।",
        solution: [
          "प्रदत्त मञ्जूषा शब्दों का यथासंभव सही विभक्ति में प्रयोग करें।",
          "प्रत्येक वाक्य सरल, लघु और कर्ता-क्रिया संगति (*सः पठति, ते पठन्ति*) में शुद्ध हो।",
          "चित्रवर्णन प्रारंभ: *'इदम् चित्रम् ... अस्ति। अत्र ... दृश्यते।'*",
        ],
        examinerTrap: "हलन्त (्) और विसर्ग (ः) की त्रुटियाँ न करें — प्रत्येक वाक्य 1 अंक का होता है।",
      },
    ],
    concepts: [
      {
        id: "sk-c1",
        unit: "शेमुषी भाग-2 (30M)",
        title: "अन्वय एवं घटनाक्रम संयोजन",
        summary: "श्लोक के अन्वय में मञ्जूषा के शब्दों को कर्ता → कर्म → विशेषण → क्रिया क्रम में भरें।",
        keyPoints: [
          "घटनाक्रम में कथा की आरंभिक अवस्था से अंत तक के 8 वाक्यों को कालानुक्रम में सजाएँ।",
          "समय लेखन: :15 = *सपाद*, :30 = *सार्ध*, :45 = *पादोन* (अगली संख्या के साथ)।",
        ],
        commonMistake: "7:45 को *पादोन सप्तवादनम्* लिख देना — सही रूप *पादोन अष्टवादनम्* है!",
      },
    ],
    mindMaps: [
      {
        id: "sk-mm1",
        unit: "Sanskrit 80M",
        title: "संस्कृतम् (122) परीक्षा मानचित्र",
        center: "संस्कृतम्\n(80 अंक)",
        branches: [
          { label: "अपठित (10)", color: "#3b82f6", items: ["एकपदेन, पूर्णवाक्येन", "शीर्षक एवं भाषिक कार्य"] },
          { label: "रचनात्मक (15)", color: "#f59e0b", items: ["पत्रलेखनम् (5)", "चित्रवर्णन/अनुच्छेद (5)", "संस्कृत अनुवाद (5)"] },
          { label: "व्याकरण (25)", color: "#10b981", items: ["सन्धि (4), समास (4), प्रत्यय (4)", "वाच्य (3), समय (4)", "अव्यय (3), अशुद्धि संशोधन (3)"] },
          { label: "पठित (30)", color: "#ec4899", items: ["गद्य/पद्य/नाट्यांश (15)", "प्रश्ननिर्माण (4), अन्वय (4)", "घटनाक्रम (4), प्रसंगानुकूल अर्थ (3)"] },
        ],
      },
    ],
  },
};
