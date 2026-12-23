import { it, expect } from "vitest";
import katex from "katex";
import {
  chapters,
  units,
  unitFor,
  labs,
  appendices,
} from "../src/content/catalog";
import { indexesOf, progressFor, links, labIds } from "../src/content/catalog";
import { txModels, configs } from "../src/content/chapter-02/labs";
import transformers from "../src/content/chapter-02/lessons";
import basic from "../src/content/chapter-01/lessons";
import machines from "../src/content/chapter-03/lessons";
import { machineModels, machineConfigs } from "../src/content/chapter-03/labs";
import lines from "../src/content/chapter-04/lessons";
import { lineModels, lineConfigs } from "../src/content/chapter-04/labs";
import caps from "../src/content/chapter-05/lessons";
import { capModels, capConfigs } from "../src/content/chapter-05/labs";
import routes from "../src/content/chapter-06/lessons";
import { routeModels, routeConfigs } from "../src/content/chapter-06/labs";
import networks from "../src/content/chapter-07/lessons";
import { networkModels, smallConfigs } from "../src/content/chapter-07/labs";
import impedances from "../src/content/chapter-08/lessons";
import { impedanceModels, zConfigs } from "../src/content/chapter-08/labs";
import flow from "../src/content/chapter-09/lessons";
import { flowConfigs, flowModels } from "../src/content/chapter-09/labs";
import unbalanced from "../src/content/chapter-12/lessons";
import stability from "../src/content/chapter-16/lessons";
import {
  stabilityModels,
  stabilityConfigs,
} from "../src/content/chapter-16/labs";
import estimation from "../src/content/chapter-15/lessons";
import {
  estimationModels,
  estimationConfigs,
} from "../src/content/chapter-15/labs";
import contingency from "../src/content/chapter-14/lessons";
import {
  contingencyModels,
  contingencyConfigs,
} from "../src/content/chapter-14/labs";
import economics from "../src/content/chapter-13/lessons";
import {
  economicModels,
  economicConfigs,
} from "../src/content/chapter-13/labs";
import {
  unbalancedModels,
  unbalancedConfigs,
} from "../src/content/chapter-12/labs";
import sequences from "../src/content/chapter-11/lessons";
import {
  sequenceConfigs,
  sequenceModels,
} from "../src/content/chapter-11/labs";
import faults from "../src/content/chapter-10/lessons";
import { faultModels, faultConfigs } from "../src/content/chapter-10/labs";
const lessons = [
  ...basic,
  ...transformers,
  ...machines,
  ...lines,
  ...caps,
  ...routes,
  ...networks,
  ...impedances,
  ...flow,
  ...faults,
  ...sequences,
  ...unbalanced,
  ...economics,
  ...contingency,
  ...estimation,
  ...stability,
];
it("all numbered Ch. 1 sections lead to a lesson and verified references", () => {
  expect(chapters).toHaveLength(16);
  expect(appendices).toHaveLength(2);
  const sections = chapters[0].sections.filter((s) => s.title !== "Problems");
  expect(sections).toHaveLength(15);
  for (const s of sections) {
    const i = unitFor(s.section);
    expect(units[i][4]).toBeLessThanOrEqual(s.printedPage);
    expect(s.pdfPage).toBe(s.printedPage + 22);
    expect(s.verification).toBe("visual");
    expect(labs[units[i][3]]).toBeDefined();
  }
});
it("Chapter 5 includes 9 illustrated studies after the blank page at PDF 192", () => {
  expect(indexesOf(5)).toEqual(Array.from({ length: 9 }, (_, i) => i + 43));
  expect(progressFor(5, indexesOf(4)).completed).toBe(0);
  expect(progressFor(5, indexesOf(5)).finished).toBe(true);
  const entries = chapters[4].sections.slice(0, -1);
  expect(entries).toHaveLength(9);
  for (const row of entries) {
    const i = unitFor(row.section),
      id = units[i][3];
    expect(links[id]).toBe(i);
    expect(labs[id][2]).toBe(5);
    expect(row.printedPage).toBe(units[i][4]);
    expect(row.pdfPage).toBe(row.printedPage + 23);
    expect(row.verification).toBe("visual");
    expect(lessons[i].steps.length).toBeGreaterThanOrEqual(3);
    expect(lessons[i].example.length).toBeGreaterThanOrEqual(3);
    expect(lessons[i].ref).toBeTruthy();
  }
});
it("lessons have an answer, explanation and renderable math", () => {
  expect(lessons).toHaveLength(units.length);
  for (const l of lessons) {
    expect(l.quiz[1][l.quiz[2]]).toBeTruthy();
    expect(l.quiz[3]).toBeTruthy();
    expect(
      katex.renderToString("\\begin{gathered}" + l.math + "\\end{gathered}", {
        throwOnError: true,
      }),
    ).toContain("katex");
  }
});
it("Chapter 2 reading order, visual references, all labs and progress per chapter", () => {
  expect(indexesOf(1)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  expect(indexesOf(2)).toHaveLength(11);
  for (const s of chapters[1].sections.slice(0, -1)) {
    const i = unitFor(s.section);
    expect(units[i][0]).toBe(s.section);
    expect(units[i][4]).toBe(s.printedPage);
    expect(s.pdfPage).toBe(s.printedPage + 22);
    expect(s.verification).toBe("visual");
    expect(lessons[i].steps.length).toBeGreaterThanOrEqual(3);
  }
  for (const k of labIds.filter((k) => labs[k][2] === 2)) {
    const i = links[k];
    expect([units[i][3], lessons[i].extra?.lab]).toContain(k);
  }
  expect(progressFor(1, [...indexesOf(1), 10]).finished).toBe(true);
  expect(progressFor(2, [...indexesOf(1), 10]).completed).toBe(1);
  expect(progressFor(3, []).finished).toBe(false);
});
it("presets in range and all equipment and series line models render with KaTeX", () => {
  for (const c of Object.values({
    ...configs,
    ...machineConfigs,
    ...lineConfigs,
    ...capConfigs,
    ...routeConfigs,
    ...smallConfigs,
    ...zConfigs,
    ...flowConfigs,
    ...faultConfigs,
    ...sequenceConfigs,
    ...unbalancedConfigs,
    ...economicConfigs,
    ...contingencyConfigs,
    ...estimationConfigs,
    ...stabilityConfigs,
  })) {
    for (const preset of [c.initial, c.other]) {
      expect(preset).toHaveLength(c.fields.length);
      c.fields.forEach((f, i) => {
        expect(preset[i]).toBeGreaterThanOrEqual(f[2]);
        expect(preset[i]).toBeLessThanOrEqual(f[3]);
      });
    }
  }
  for (const [tex] of Object.values({
    ...txModels,
    ...machineModels,
    ...lineModels,
    ...capModels,
    ...routeModels,
    ...networkModels,
    ...impedanceModels,
    ...flowModels,
    ...faultModels,
    ...sequenceModels,
    ...unbalancedModels,
    ...economicModels,
    ...contingencyModels,
    ...estimationModels,
    ...stabilityModels,
  }))
    expect(
      katex.renderToString("\\begin{gathered}" + tex + "\\end{gathered}", {
        throwOnError: true,
      }),
    ).toContain("katex");
});
it("Chapter 3 numbered sections, traceable sources, linked labs and isolated progress", () => {
  const rows = chapters[2].sections.filter((s) => s.title !== "Problems");
  expect(rows).toHaveLength(10);
  expect(indexesOf(3)).toHaveLength(10);
  for (const s of rows) {
    const i = unitFor(s.section);
    expect(units[i][0]).toBe(s.section);
    expect(units[i][4]).toBe(s.printedPage);
    expect(s.pdfPage).toBe(s.printedPage + 22);
    expect(s.verification).toBe("visual");
    expect(lessons[i].example.length).toBeGreaterThanOrEqual(3);
    expect(lessons[i].steps.length).toBeGreaterThanOrEqual(3);
  }
  const studies = labIds.filter((k) => labs[k][2] === 3);
  expect(studies).toHaveLength(11);
  for (const k of studies) {
    const i = links[k];
    expect([units[i][3], lessons[i].extra?.lab]).toContain(k);
  }
  expect(progressFor(3, indexesOf(2)).completed).toBe(0);
  expect(progressFor(3, indexesOf(3)).finished).toBe(true);
});
it("Chapter 4 keeps all 13 reviewed sections and working experiments aligned with saved IDs", () => {
  const rows = chapters[3].sections.filter((s) => s.title !== "Problems");
  expect(rows).toHaveLength(13);
  expect(indexesOf(4)).toEqual(Array.from({ length: 13 }, (_, i) => i + 30));
  const ids = labIds.filter((k) => labs[k][2] === 4);
  expect(ids).toHaveLength(13);

  for (const row of rows) {
    const i = unitFor(row.section),
      id = units[i][3];
    expect(units[i][0]).toBe(row.section);
    expect(row.printedPage).toBe(units[i][4]);
    expect(row.pdfPage).toBe(row.printedPage + 22);
    expect(row.verification).toBe("visual");
    expect(links[id]).toBe(i);
    expect(ids).toContain(id);
    expect(lessons[i].example.length).toBeGreaterThanOrEqual(3);
    expect(lessons[i].steps.length).toBeGreaterThanOrEqual(3);
    expect(lessons[i].ref).toBeTruthy();
  }
  expect(progressFor(4, indexesOf(3)).completed).toBe(0);
  expect(progressFor(4, indexesOf(4)).finished).toBe(true);
});
it("Chapter 6 preserves prior ids and links 15 labs to all 14 verified sections", () => {
  expect(indexesOf(6)).toEqual(Array.from({ length: 14 }, (_, i) => i + 52));
  expect(progressFor(6, indexesOf(5)).completed).toBe(0);
  expect(progressFor(6, indexesOf(6)).finished).toBe(true);
  const entries = chapters[5].sections.slice(0, -1);
  expect(entries).toHaveLength(14);
  for (const row of entries) {
    const i = unitFor(row.section);
    expect(units[i][0]).toBe(row.section);
    expect(row.printedPage).toBe(units[i][4]);
    expect(row.pdfPage).toBe(row.printedPage + 24);
    expect(row.verification).toBe("visual");
    expect(lessons[i].steps.length).toBeGreaterThanOrEqual(3);
    expect(lessons[i].example.length).toBeGreaterThanOrEqual(3);
    expect(lessons[i].ref).toBeTruthy();
  }
  const ids = labIds.filter((k) => labs[k][2] === 6);
  expect(ids).toHaveLength(15);
  for (const k of ids) {
    const i = links[k];
    expect([units[i][3], lessons[i].extra?.lab]).toContain(k);
  }
});
it("Chapter 7 covers ten reviewed sections, retaining all prior lesson numbers", () => {
  expect(labIds.filter((id) => labs[id][2] === 7)).toHaveLength(10);
  expect(indexesOf(7)).toEqual(Array.from({ length: 10 }, (_, i) => i + 66));
  expect(progressFor(7, indexesOf(6)).completed).toBe(0);
  expect(progressFor(7, indexesOf(7)).finished).toBe(true);
  const rows = chapters[6].sections.slice(0, -1);
  expect(rows).toHaveLength(10);
  for (const row of rows) {
    const i = unitFor(row.section),
      id = units[i][3];
    expect(units[i][0]).toBe(row.section);
    expect(row.printedPage).toBe(units[i][4]);
    expect(row.pdfPage).toBe(row.printedPage + 25);
    expect(row.verification).toBe("visual");
    expect(lessons[i].steps.length).toBeGreaterThanOrEqual(3);
    expect(lessons[i].example.length).toBeGreaterThanOrEqual(3);
    expect(lessons[i].ref).toBeTruthy();
    expect(labs[id][2]).toBe(7);
    expect(links[id]).toBe(i);
  }
  expect(lessons[75].review).toHaveLength(4);
});
it("Chapter 8 covers all sections in the reviewed page range with new IDs and separate progress", () => {
  expect(labIds.filter((id) => labs[id][2] === 8)).toHaveLength(8);
  expect(indexesOf(8)).toEqual(Array.from({ length: 8 }, (_, i) => i + 76));
  expect(progressFor(8, indexesOf(7)).completed).toBe(0);
  expect(progressFor(8, indexesOf(8)).finished).toBe(true);
  expect(chapters[7].sections).toHaveLength(9);
  for (const s of chapters[7].sections.slice(0, -1)) {
    const i = unitFor(s.section),
      id = units[i][3];
    expect(units[i][0]).toBe(s.section);
    expect(s.printedPage).toBe(units[i][4]);
    expect(s.pdfPage).toBe(s.printedPage + 26);
    expect(s.verification).toBe("visual");
    expect(labs[id][2]).toBe(8);
    expect(links[id]).toBe(i);
    expect(lessons[i].steps.length).toBeGreaterThanOrEqual(3);
    expect(lessons[i].example.length).toBeGreaterThanOrEqual(3);
    expect(lessons[i].ref).toBeTruthy();
  }
  expect(lessons[83].review).toHaveLength(4);
});
it("Chapter 9 verified sections and append-only progress, including both regulator experiments", () => {
  expect(labIds).toHaveLength(160);
  expect(lessons).toHaveLength(150);
  expect(indexesOf(9)).toEqual(Array.from({ length: 8 }, (_, i) => i + 84));
  expect(progressFor(9, indexesOf(8)).completed).toBe(0);
  expect(progressFor(9, indexesOf(9)).finished).toBe(true);
  expect(chapters[8].sections).toHaveLength(9);
  for (const row of chapters[8].sections.slice(0, -1)) {
    const i = unitFor(row.section);
    expect(row.verification).toBe("visual");
    expect(row.printedPage).toBe(units[i][4]);
    expect(row.pdfPage).toBe(row.printedPage + 26);
    expect(lessons[i].steps.length).toBeGreaterThanOrEqual(3);
    expect(lessons[i].example.length).toBeGreaterThanOrEqual(3);
    expect(lessons[i].ref).toBeTruthy();
  }
  for (const id of labIds.filter((x) => labs[x][2] === 9)) {
    const i = links[id];
    expect([units[i][3], lessons[i].extra?.lab]).toContain(id);
  }
  expect(lessons[91].review).toHaveLength(4);
});
it("Chapter 10 appends six sections and eight labs with verified page numbers", () => {
  expect(indexesOf(10)).toEqual([92, 93, 94, 95, 96, 97]);
  expect(progressFor(10, indexesOf(9)).completed).toBe(0);
  expect(progressFor(10, indexesOf(10)).finished).toBe(true);
  for (const row of chapters[9].sections.slice(0, -1)) {
    const i = unitFor(row.section);
    expect(row.verification).toBe("visual");
    expect(row.printedPage).toBe(units[i][4]);
    expect(row.pdfPage).toBe(row.printedPage + 26);
    expect(lessons[i].steps.length).toBeGreaterThanOrEqual(3);
    expect(lessons[i].example.length).toBeGreaterThanOrEqual(3);
    expect(lessons[i].ref).toBeTruthy();
  }
  const ids = labIds.filter((x) => labs[x][2] === 10);
  expect(ids).toHaveLength(8);
  for (const id of ids) {
    const i = links[id];
    expect([units[i][3], lessons[i].extra?.lab]).toContain(id);
  }
  expect(lessons[97].review).toHaveLength(4);
});
it("Chapter 11 preserves indexes, verified sections, transformer pair and review", () => {
  expect(indexesOf(11)).toEqual(Array.from({ length: 11 }, (_, i) => 98 + i));
  expect(progressFor(11, indexesOf(10)).completed).toBe(0);
  expect(progressFor(11, indexesOf(11)).finished).toBe(true);
  expect(chapters[10].sections).toHaveLength(12);
  for (const row of chapters[10].sections.slice(0, -1)) {
    const i = unitFor(row.section);
    expect(row.verification).toBe("visual");
    expect(row.printedPage).toBe(units[i][4]);
    expect(row.pdfPage).toBe(row.printedPage + 26);
    expect(lessons[i].steps.length).toBeGreaterThanOrEqual(3);
    expect(lessons[i].example.length).toBeGreaterThanOrEqual(3);
    expect(lessons[i].ref).toBeTruthy();
  }
  const ids = labIds.filter((x) => labs[x][2] === 11);
  expect(ids).toHaveLength(12);
  for (const id of ids) {
    const i = links[id];
    expect([units[i][3], lessons[i].extra?.lab]).toContain(id);
  }
  expect(lessons[108].review).toHaveLength(4);
});
it("Chapter 12 appends all readings and maps both demonstration labs", () => {
  expect(indexesOf(12)).toEqual(Array.from({ length: 7 }, (_, i) => 109 + i));
  expect(progressFor(12, indexesOf(11)).completed).toBe(0);
  expect(progressFor(12, indexesOf(12)).finished).toBe(true);
  expect(chapters[11].sections).toHaveLength(8);
  for (const row of chapters[11].sections.slice(0, -1)) {
    const i = unitFor(row.section);
    expect(row.verification).toBe("visual");
    expect(row.printedPage).toBe(units[i][4]);
    expect(row.pdfPage).toBe(row.printedPage + 26);
    expect(lessons[i].steps.length).toBeGreaterThanOrEqual(3);
    expect(lessons[i].example.length).toBeGreaterThanOrEqual(3);
    expect(lessons[i].ref).toBeTruthy();
  }
  const ids = labIds.filter((x) => labs[x][2] === 12);
  expect(ids).toHaveLength(8);
  for (const id of ids) {
    const i = links[id];
    expect([units[i][3], lessons[i].extra?.lab]).toContain(id);
  }
  expect(lessons[115].review).toHaveLength(4);
});
it("Chapter 13 uses append-only IDs, all nine visually checked sections, two secondary labs and review", () => {
  expect(indexesOf(13)).toEqual(Array.from({ length: 9 }, (_, i) => 116 + i));
  expect(progressFor(13, indexesOf(12)).completed).toBe(0);
  expect(progressFor(13, indexesOf(13)).finished).toBe(true);
  for (const s of chapters[12].sections) {
    expect(s.pdfPage).toBe(s.printedPage + 26);
    expect(s.verification).toBe("visual");
    if (s.title === "Problems") continue;
    const i = unitFor(s.section);
    expect(units[i][4]).toBe(s.printedPage);
    expect(lessons[i].steps.length).toBeGreaterThanOrEqual(4);
    expect(lessons[i].example.length).toBeGreaterThanOrEqual(4);
    expect(lessons[i].ref).toBeTruthy();
  }
  const ids = labIds.filter((id) => labs[id][2] === 13);
  expect(ids).toHaveLength(11);
  for (const id of ids) {
    const i = links[id];
    expect([units[i][3], lessons[i].extra?.lab]).toContain(id);
  }
  expect(lessons[124].review).toHaveLength(4);
});
it("Chapter 14 appends seven reviewed readings and links nine experiments", () => {
  expect(indexesOf(14)).toEqual(Array.from({ length: 7 }, (_, i) => 125 + i));
  expect(progressFor(14, indexesOf(13)).completed).toBe(0);
  expect(progressFor(14, indexesOf(14)).finished).toBe(true);
  for (const s of chapters[13].sections) {
    expect(s.pdfPage).toBe(s.printedPage + 26);
    expect(s.verification).toBe("visual");
    if (s.title === "Problems") continue;
    const i = unitFor(s.section);
    expect(units[i][4]).toBe(s.printedPage);
    expect(lessons[i].steps.length).toBeGreaterThanOrEqual(4);
    expect(lessons[i].example.length).toBeGreaterThanOrEqual(4);
    expect(lessons[i].ref).toBeTruthy();
  }
  const ids = labIds.filter((id) => labs[id][2] === 14);
  expect(ids).toHaveLength(9);
  for (const id of ids) {
    const i = links[id];
    expect([units[i][3], lessons[i].extra?.lab]).toContain(id);
  }
  expect(lessons[131].review).toHaveLength(4);
});
it("Chapter 15 appends six reviewed readings and links nine experiments", () => {
  expect(indexesOf(15)).toEqual(Array.from({ length: 6 }, (_, i) => 132 + i));
  expect(progressFor(15, indexesOf(14)).completed).toBe(0);
  expect(progressFor(15, indexesOf(15)).finished).toBe(true);
  for (const s of chapters[14].sections) {
    expect(s.pdfPage).toBe(s.printedPage + 26);
    expect(s.verification).toBe("visual");
    if (s.title === "Problems") continue;
    const i = unitFor(s.section);
    expect(units[i][4]).toBe(s.printedPage);
    expect(lessons[i].steps.length).toBeGreaterThanOrEqual(4);
    expect(lessons[i].example.length).toBeGreaterThanOrEqual(4);
    expect(lessons[i].ref).toBeTruthy();
  }
  const ids = labIds.filter((id) => labs[id][2] === 15);
  expect(ids).toHaveLength(9);
  for (const id of ids) {
    const i = links[id];
    expect([units[i][3], lessons[i].extra?.lab]).toContain(id);
  }
  expect(lessons[137].review).toHaveLength(4);
});
it("Chapter 16 appends twelve reviewed readings and links thirteen experiments", () => {
  expect(indexesOf(16)).toEqual(Array.from({ length: 12 }, (_, i) => 138 + i));
  expect(progressFor(16, indexesOf(15)).completed).toBe(0);
  expect(progressFor(16, indexesOf(16)).finished).toBe(true);
  for (const s of chapters[15].sections) {
    expect(s.pdfPage).toBe(s.printedPage + 26);
    expect(s.verification).toBe("visual");
    if (s.title === "Problems") continue;
    const i = unitFor(s.section);
    expect(units[i][4]).toBe(s.printedPage);
    expect(lessons[i].steps.length).toBeGreaterThanOrEqual(4);
    expect(lessons[i].example.length).toBeGreaterThanOrEqual(4);
    expect(lessons[i].ref).toBeTruthy();
  }
  const ids = labIds.filter((id) => labs[id][2] === 16);
  expect(ids).toHaveLength(13);
  for (const id of ids) {
    const i = links[id];
    expect([units[i][3], lessons[i].extra?.lab]).toContain(id);
  }
  expect(lessons[149].review).toHaveLength(4);
});
it("spells Kron, Thévenin and lagging one way across the app", () => {
  const sources = import.meta.glob<string>("../src/**/*.{ts,tsx}", {
    query: "?raw",
    import: "default",
    eager: true,
  });
  expect(Object.keys(sources).length).toBeGreaterThan(100);
  // Synchronous (ซิงโครนัส) shares letters with the rejected spelling of Kron.
  const rejected = /(?<!ซิง)โครน|เทเวนิน|ตามหลัง/;
  const found = Object.entries(sources).flatMap(([file, text]) =>
    text
      .split("\n")
      .flatMap((row, i) => (rejected.test(row) ? [file + ":" + (i + 1)] : [])),
  );
  expect(found).toEqual([]);
});
