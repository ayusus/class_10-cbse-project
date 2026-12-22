import {
  AlertTriangle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Flame,
  GitBranch,
  Lightbulb,
  MessageSquareText,
  Search,
  Sigma,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import { MathText } from "@/components/MathText";
import {
  QUICK_REVISION_DATA,
  type RevisionMindMap,
} from "@/data/quickRevisionData";
import type { StudentProfile, TutorTriggerContext } from "@/types";

type RevisionSectionTab = "formulae" | "hots" | "concepts" | "mindmaps";

interface QuickRevisionViewProps {
  profile: StudentProfile;
  activeSubjects: string[];
  onAskTutor: (ctx: TutorTriggerContext) => void;
}

const SECTION_TABS: Array<{
  id: RevisionSectionTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "formulae", label: "Formulae", icon: Sigma },
  { id: "hots", label: "Hard HOTS", icon: Flame },
  { id: "concepts", label: "Concepts", icon: Lightbulb },
  { id: "mindmaps", label: "Mind-Maps", icon: GitBranch },
];

const BRANCH_POSITIONS: Array<{
  x: number;
  y: number;
  cx1: number;
  cy1: number;
  cx2: number;
  cy2: number;
}> = [
  { x: 165, y: 92, cx1: 315, cy1: 165, cx2: 270, cy2: 92 },
  { x: 635, y: 92, cx1: 485, cy1: 165, cx2: 530, cy2: 92 },
  { x: 165, y: 318, cx1: 315, cy1: 245, cx2: 270, cy2: 318 },
  { x: 635, y: 318, cx1: 485, cy1: 245, cx2: 530, cy2: 318 },
];

const InteractiveMindMapCard: React.FC<{ map: RevisionMindMap }> = ({ map }) => {
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const selectedBranch = map.branches[selectedIdx] ?? map.branches[0];
  const centerLines = map.center.split("\n");

  return (
    <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
      <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="text-[12px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            {map.unit}
          </div>
          <h3 className="text-[18px] font-bold text-[var(--text-primary)]">{map.title}</h3>
        </div>
        <span className="text-[13px] text-[var(--text-muted)]">
          Click any branch node to inspect key points
        </span>
      </div>

      {/* Interactive SVG Canvas */}
      <div className="bg-[var(--bg-inset)] p-3 sm:p-5 overflow-x-auto">
        <svg
          viewBox="0 0 800 410"
          className="w-full min-w-[600px] max-w-[820px] mx-auto block select-none"
          role="img"
          aria-label={`Mind map for ${map.title}`}
        >
          {/* Smooth Bezier Connector Paths */}
          {map.branches.slice(0, 4).map((branch, idx) => {
            const pos = BRANCH_POSITIONS[idx];
            const isSelected = idx === selectedIdx;
            return (
              <path
                key={`line-${branch.label}`}
                d={`M 400 205 C ${pos.cx1} ${pos.cy1}, ${pos.cx2} ${pos.cy2}, ${pos.x} ${pos.y}`}
                fill="none"
                stroke={branch.color}
                strokeWidth={isSelected ? 4 : 2.25}
                strokeOpacity={isSelected ? 1 : 0.45}
                className="transition-all duration-200"
              />
            );
          })}

          {/* Branch Nodes */}
          {map.branches.slice(0, 4).map((branch, idx) => {
            const pos = BRANCH_POSITIONS[idx];
            const isSelected = idx === selectedIdx;
            return (
              <g
                key={`node-${branch.label}`}
                transform={`translate(${pos.x - 135}, ${pos.y - 60})`}
                onClick={() => setSelectedIdx(idx)}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`Inspect ${branch.label}`}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedIdx(idx);
                  }
                }}
              >
                <rect
                  x={0}
                  y={0}
                  width={270}
                  height={120}
                  rx={16}
                  fill="var(--bg-surface)"
                  stroke={isSelected ? branch.color : "var(--border-hairline)"}
                  strokeWidth={isSelected ? 3 : 1.5}
                  opacity={isSelected ? 1 : 0.88}
                />
                <rect x={0} y={12} width={6} height={96} rx={3} fill={branch.color} />
                <text
                  x={22}
                  y={28}
                  fill="var(--text-primary)"
                  fontSize="15"
                  fontWeight="700"
                >
                  {branch.label}
                </text>
                {branch.items.slice(0, 3).map((item, itemIdx) => (
                  <text
                    key={`${branch.label}-${itemIdx}`}
                    x={22}
                    y={54 + itemIdx * 22}
                    fill="var(--text-secondary)"
                    fontSize="12.5"
                  >
                    • {item.length > 34 ? `${item.slice(0, 33)}…` : item}
                  </text>
                ))}
              </g>
            );
          })}

          {/* Center Hub Node */}
          <g transform="translate(400, 205)">
            <circle
              r={68}
              fill="var(--bg-surface)"
              stroke="var(--accent-primary)"
              strokeWidth={3.5}
            />
            <circle r={60} fill="var(--accent-primary)" opacity={0.14} />
            {centerLines.map((line, i) => (
              <text
                key={`center-${i}`}
                x={0}
                y={centerLines.length === 1 ? 5 : -6 + i * 21}
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize={i === 0 ? "16" : "13.5"}
                fontWeight={i === 0 ? "800" : "600"}
              >
                {line}
              </text>
            ))}
          </g>
        </svg>
      </div>

      {/* Selected Branch Expanded Inspector */}
      {selectedBranch && (
        <div className="px-5 py-4 border-t border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-2">
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: selectedBranch.color }}
              />
              <span className="text-[15px] font-bold text-[var(--text-primary)]">
                {selectedBranch.label}
              </span>
              <span className="text-[12px] text-[var(--text-muted)]">
                ({selectedBranch.items.length} key points)
              </span>
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[14px] text-[var(--text-secondary)]">
              {selectedBranch.items.map((pt, i) => (
                <li
                  key={i}
                  className="p-2.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)]"
                >
                  <MathText text={pt} />
                </li>
              ))}
            </ul>
          </div>
          <div className="flex sm:flex-col gap-1.5 shrink-0">
            {map.branches.map((b, idx) => (
              <button
                key={b.label}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold border transition-colors whitespace-nowrap ${
                  idx === selectedIdx
                    ? "bg-indigo-600 border-indigo-600 text-white"
                    : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const QuickRevisionView: React.FC<QuickRevisionViewProps> = React.memo(({
  profile,
  activeSubjects,
  onAskTutor,
}) => {
  const availableSubjectTabs = useMemo(() => {
    const mapped = activeSubjects
      .filter((id) => Boolean(QUICK_REVISION_DATA[id]))
      .map((id) => ({
        id,
        label: QUICK_REVISION_DATA[id].subjectLabel,
      }));
    if (mapped.length > 0) return mapped;
    return [
      { id: "math", label: "Mathematics" },
      { id: "science", label: "Science" },
      { id: "sst", label: "Social Science" },
      { id: "english", label: "English Lang. & Lit." },
    ];
  }, [activeSubjects]);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    () => availableSubjectTabs[0]?.id ?? "math",
  );
  const [sectionTab, setSectionTab] = useState<RevisionSectionTab>("formulae");
  const [searchQuery, setSearchQuery] = useState("");
  const [unitFilter, setUnitFilter] = useState("ALL");
  const [expandedHots, setExpandedHots] = useState<Record<string, boolean>>({});

  const subjectData =
    QUICK_REVISION_DATA[selectedSubjectId] ??
    QUICK_REVISION_DATA[availableSubjectTabs[0]?.id ?? "math"] ??
    QUICK_REVISION_DATA.math;

  const units = useMemo(() => {
    const list = new Set<string>();
    const source =
      sectionTab === "formulae"
        ? subjectData.formulae
        : sectionTab === "hots"
          ? subjectData.hots
          : sectionTab === "concepts"
            ? subjectData.concepts
            : subjectData.mindMaps;
    source.forEach((item) => list.add(item.unit));
    return Array.from(list);
  }, [sectionTab, subjectData]);

  const q = searchQuery.trim().toLowerCase();

  const filteredFormulae = useMemo(
    () =>
      subjectData.formulae.filter((item) => {
        if (unitFilter !== "ALL" && item.unit !== unitFilter) return false;
        if (!q) return true;
        return `${item.unit} ${item.title} ${item.expression} ${item.note}`.toLowerCase().includes(q);
      }),
    [subjectData.formulae, unitFilter, q],
  );

  const filteredHots = useMemo(
    () =>
      subjectData.hots.filter((item) => {
        if (unitFilter !== "ALL" && item.unit !== unitFilter) return false;
        if (!q) return true;
        return `${item.unit} ${item.question} ${item.examinerTrap}`.toLowerCase().includes(q);
      }),
    [subjectData.hots, unitFilter, q],
  );

  const filteredConcepts = useMemo(
    () =>
      subjectData.concepts.filter((item) => {
        if (unitFilter !== "ALL" && item.unit !== unitFilter) return false;
        if (!q) return true;
        return `${item.unit} ${item.title} ${item.summary} ${item.commonMistake}`.toLowerCase().includes(q);
      }),
    [subjectData.concepts, unitFilter, q],
  );

  const filteredMindMaps = useMemo(
    () =>
      subjectData.mindMaps.filter((item) => {
        if (unitFilter !== "ALL" && item.unit !== unitFilter) return false;
        if (!q) return true;
        return `${item.unit} ${item.title} ${item.center} ${item.branches.map((b) => b.label).join(" ")}`
          .toLowerCase()
          .includes(q);
      }),
    [subjectData.mindMaps, unitFilter, q],
  );

  const switchSubject = (id: string) => {
    setSelectedSubjectId(id);
    setUnitFilter("ALL");
    setSearchQuery("");
  };

  const switchSection = (tab: RevisionSectionTab) => {
    setSectionTab(tab);
    setUnitFilter("ALL");
  };

  const toggleHots = (id: string) => {
    setExpandedHots((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-indigo-500 dark:text-indigo-400 text-[13px] font-semibold">
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>Strictly Rationalised CBSE Class 10 Board Syllabus</span>
            </div>
            <h1 className="text-[26px] sm:text-[30px] font-bold tracking-tight text-[var(--text-primary)] leading-tight">
              Quick Revision Hub
            </h1>
            <p className="text-[15px] text-[var(--text-secondary)]">
              Revise high-yield formulae, hard competency-based HOTS questions, common examiner traps, and interactive mind-maps for {profile.mathLevel === "Basic" ? "Maths Basic (241)" : "Maths Standard (041)"} and all active board subjects.
            </p>
          </div>

          <div className="flex items-center gap-5 text-[14px] shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-[var(--border-hairline)]">
            <div>
              <div className="font-mono-num text-[22px] font-bold text-[var(--text-primary)]">
                {subjectData.formulae.length}
              </div>
              <div className="text-[12px] text-[var(--text-muted)]">Formulae</div>
            </div>
            <div>
              <div className="font-mono-num text-[22px] font-bold text-amber-500">
                {subjectData.hots.length}
              </div>
              <div className="text-[12px] text-[var(--text-muted)]">HOTS Qs</div>
            </div>
            <div>
              <div className="font-mono-num text-[22px] font-bold text-emerald-500">
                {subjectData.mindMaps.length}
              </div>
              <div className="text-[12px] text-[var(--text-muted)]">Mind-Maps</div>
            </div>
          </div>
        </div>

        {/* Active Subject Switcher */}
        <div className="mt-5 pt-4 border-t border-[var(--border-hairline)] flex flex-wrap items-center gap-2">
          {availableSubjectTabs.map((sub) => {
            const active = subjectData.subjectId === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => switchSubject(sub.id)}
                className={`min-h-[42px] px-4 rounded-xl text-[14px] font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-[var(--bg-inset)] text-[var(--text-secondary)] border border-[var(--border-hairline)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                {sub.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Sub-Tabs + Search/Filter Toolbar */}
      <section className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div
          className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 xl:pb-0"
          role="tablist"
          aria-label="Quick revision sections"
        >
          {SECTION_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = sectionTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchSection(tab.id)}
                className={`min-h-[40px] px-3 rounded-xl text-[13.5px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-[var(--text-primary)] text-[var(--bg-canvas)] shadow-sm"
                    : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-hairline)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${subjectData.subjectLabel}...`}
              className="w-full sm:w-44 min-h-[40px] pl-9 pr-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>
          <select
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
            aria-label="Filter by chapter or unit"
            className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13.5px] font-semibold text-[var(--text-primary)]"
          >
            <option value="ALL">All Units ({units.length})</option>
            {units.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* TAB 1: FORMULAE & RULES */}
      {sectionTab === "formulae" && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredFormulae.length === 0 ? (
            <div className="md:col-span-2 p-8 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-center text-[var(--text-muted)]">
              No formulae match your current filter.
            </div>
          ) : (
            filteredFormulae.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[12px] font-semibold uppercase tracking-wide text-indigo-500 dark:text-indigo-400">
                      {item.unit}
                    </div>
                    <h3 className="text-[16px] font-bold text-[var(--text-primary)] mt-0.5">
                      <MathText text={item.title} />
                    </h3>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-subtle)] text-[15px] text-[var(--text-primary)] overflow-x-auto">
                  <MathText text={item.expression} />
                </div>
                <div className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
                  <MathText text={item.note} />
                </div>
              </article>
            ))
          )}
        </section>
      )}

      {/* TAB 2: HARD COMPETENCY HOTS */}
      {sectionTab === "hots" && (
        <section className="space-y-4">
          {filteredHots.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-center text-[var(--text-muted)]">
              No HOTS questions match your current filter.
            </div>
          ) : (
            filteredHots.map((item, idx) => {
              const isOpen = Boolean(expandedHots[item.id]);
              return (
                <article
                  key={item.id}
                  className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden"
                >
                  <div className="p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                      <div className="flex items-center gap-2 font-semibold">
                        <span className="font-mono-num text-[var(--text-muted)]">Q{idx + 1}.</span>
                        <span className="text-indigo-500 dark:text-indigo-400">{item.unit}</span>
                        <span className="text-[var(--text-muted)]">·</span>
                        <span
                          className={
                            item.difficulty === "Very Hard"
                              ? "text-rose-500"
                              : item.difficulty === "Hard"
                                ? "text-amber-500"
                                : "text-emerald-500"
                          }
                        >
                          {item.difficulty}
                        </span>
                      </div>
                      <span className="font-mono-num font-bold text-[var(--text-primary)]">
                        {item.marks} Marks
                      </span>
                    </div>

                    <div className="text-[16px] text-[var(--text-primary)] leading-relaxed font-medium">
                      <MathText text={item.question} />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => toggleHots(item.id)}
                        className="min-h-[40px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[13.5px] font-semibold flex items-center gap-1.5 transition-colors"
                      >
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                        <span>{isOpen ? "Hide CBSE Solution" : "Show CBSE Marking Solution"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onAskTutor({
                            mode: "pyq_help",
                            subjectId: subjectData.subjectId,
                            label: `HOTS (${item.unit})`,
                            initialPrompt: `Walk me step by step through this Class 10 ${subjectData.subjectLabel} HOTS question (${item.marks} marks) with exact CBSE marking scheme points:\n\n${item.question}`,
                          })
                        }
                        className="min-h-[40px] px-3.5 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[13.5px] font-semibold flex items-center gap-1.5 transition-colors"
                      >
                        <MessageSquareText className="w-4 h-4" />
                        <span>Ask Study Bot</span>
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="px-5 py-4 border-t border-[var(--border-hairline)] bg-[var(--bg-inset)] space-y-3">
                      <div className="text-[12px] font-bold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
                        Step-by-Step Marking Scheme Solution
                      </div>
                      <ol className="list-decimal list-inside space-y-2 text-[14.5px] text-[var(--text-primary)] leading-relaxed">
                        {item.solution.map((step, sIdx) => (
                          <li key={sIdx}>
                            <MathText text={step} />
                          </li>
                        ))}
                      </ol>
                      <div className="mt-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/35 text-[13.5px] text-[var(--text-primary)] flex items-start gap-2.5">
                        <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold text-amber-600 dark:text-amber-400">
                            Examiner Trap:{" "}
                          </span>
                          <MathText text={item.examinerTrap} />
                        </div>
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>
      )}

      {/* TAB 3: CONCEPTS & TRAPS */}
      {sectionTab === "concepts" && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredConcepts.length === 0 ? (
            <div className="md:col-span-2 p-8 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-center text-[var(--text-muted)]">
              No concept sheets match your current filter.
            </div>
          ) : (
            filteredConcepts.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 flex flex-col gap-3"
              >
                <div>
                  <div className="text-[12px] font-semibold uppercase tracking-wide text-indigo-500 dark:text-indigo-400">
                    {item.unit}
                  </div>
                  <h3 className="text-[17px] font-bold text-[var(--text-primary)] mt-0.5">
                    {item.title}
                  </h3>
                  <div className="text-[14px] text-[var(--text-secondary)] mt-1 leading-relaxed">
                    <MathText text={item.summary} />
                  </div>
                </div>
                <ul className="space-y-1.5 text-[14px] text-[var(--text-primary)] flex-1">
                  {item.keyPoints.map((kp, kIdx) => (
                    <li key={kIdx} className="flex items-start gap-2">
                      <span className="text-emerald-500 font-bold mt-0.5">•</span>
                      <span>
                        <MathText text={kp} />
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-[13px] text-[var(--text-primary)] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-rose-500">Avoid: </strong>
                    <MathText text={item.commonMistake} />
                  </span>
                </div>
              </article>
            ))
          )}
        </section>
      )}

      {/* TAB 4: INTERACTIVE MIND-MAPS */}
      {sectionTab === "mindmaps" && (
        <section className="space-y-5">
          {filteredMindMaps.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-center text-[var(--text-muted)]">
              No mind-maps match your current filter.
            </div>
          ) : (
            filteredMindMaps.map((map) => <InteractiveMindMapCard key={map.id} map={map} />)
          )}
        </section>
      )}
    </div>
  );
});
