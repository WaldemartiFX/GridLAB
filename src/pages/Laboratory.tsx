import { lazy, Suspense } from "react";
import { txModels } from "../content/chapter-02/labs";
import { unbalancedModels } from "../content/chapter-12/labs";
import { stabilityModels } from "../content/chapter-16/labs";
import { estimationModels } from "../content/chapter-15/labs";
import { contingencyModels } from "../content/chapter-14/labs";
import { economicModels } from "../content/chapter-13/labs";
import { sequenceModels } from "../content/chapter-11/labs";
import { faultModels } from "../content/chapter-10/labs";
import { flowModels } from "../content/chapter-09/labs";
import { impedanceModels } from "../content/chapter-08/labs";
import { networkModels } from "../content/chapter-07/labs";
import { routeModels } from "../content/chapter-06/labs";
import { capModels } from "../content/chapter-05/labs";
import { lineModels } from "../content/chapter-04/labs";
import { machineModels } from "../content/chapter-03/labs";
import {
  labs,
  links,
  isTransformerLab,
  isMachineLab,
  isLineLab,
  isNetworkLab,
  isImpedanceLab,
  isSequenceLab,
  isUnbalancedLab,
  isStabilityLab,
  isEstimationLab,
  isContingencyLab,
  isEconomicLab,
  isFaultLab,
  isFlowLab,
  isTransmissionLab,
  isCapLab,
  type LabId,
} from "../content/catalog";
import { EquationBlock } from "../components/EquationBlock";
import { Reference } from "../components/parts";
const Unbalanced = lazy(() => import("../visualizations/Unbalanced"));
const Stability = lazy(() => import("../visualizations/Stability"));
const Estimation = lazy(() => import("../visualizations/Estimation"));
const Contingency = lazy(() => import("../visualizations/Contingency"));
const Economics = lazy(() => import("../visualizations/Economics"));
const Sequences = lazy(() => import("../visualizations/Sequences"));
const Faults = lazy(() => import("../visualizations/Faults"));
const PowerFlow = lazy(() => import("../visualizations/PowerFlow"));
const Impedance = lazy(() => import("../visualizations/Impedance"));
const Network = lazy(() => import("../visualizations/Network"));
const Transmission = lazy(() => import("../visualizations/Transmission"));
const Capacitance = lazy(() => import("../visualizations/Capacitance"));
const Lines = lazy(() => import("../visualizations/Lines"));
const Machines = lazy(() => import("../visualizations/Machines"));
const Transformers = lazy(() => import("../visualizations/Transformers"));
const Swing = lazy(() => import("../visualizations/Swing"));
const Wave = lazy(() => import("../visualizations/Wave"));
const Calculator = lazy(() => import("../visualizations/Calculators"));
const details: Record<LabId, [string, string, string]> = {
  ...txModels,
  wave: [
    "v_k=\\sqrt{2}V_{ph}\\sin(2\\pi ft+\\phi+\\alpha_k)",
    "แรงดันไซน์สมดุลเฟสต่อนิวทรัลเท่านั้น ลำดับ ABC ใช้ α = 0°, −120°, +120° และ ACB สลับสองมุมหลัง คำนวณ t เป็นวินาที ใช้ไซน์อ้างอิงแทนโคไซน์ในตำรา",
    "§ 1.1, 1.8 · น. 1–2, 14–23 · PDF 23–24, 36–45",
  ],
  power: [
    "S=VI^*=P+jQ,\\quad |S_{3\\phi}|=\\sqrt3 V_L I_L",
    "กำลังรับเข้าที่ขั้วโหลด กระแสเข้าขั้วบวก θ = มุมแรงดันเฟส − มุมกระแสเฟส ใช้ RMS ในสภาวะไซน์ ระบบสามเฟสต้องสมดุลเท่านั้น การชดเชยเป็นการประมาณที่แรงดันคงที่",
    "§ 1.4–1.7, 1.9 · น. 5–14, 24–25 · PDF 27–36, 46–47",
  ],
  phasor: [
    "V_{ab}=V_a-V_b,\\quad I_{ab}=V_{ab}/(R+jX)",
    "เฟเซอร์ RMS ความถี่เดียวกัน กำหนดกระแสจาก a ไป b สาขาอนุกรมไม่มีทางแยก หาก Z = 0 จะหากระแสด้วยวิธีนี้ไม่ได้",
    "§ 1.1–1.3 · น. 1–5 · PDF 23–27",
  ],
  base: [
    "Z_b=V_{LL,b}^2/S_{3\\phi,b},\\quad I_b=S_{3\\phi,b}/(\\sqrt3 V_{LL,b})",
    "ฐานแรงดันระหว่างสาย kV RMS กับกำลังสามเฟส MVA ได้ Ω และ kA ใช้ด้านเดิมของอุปกรณ์ คิดทีละองค์ประกอบ R หรือ X",
    "§ 1.10–1.11 · น. 25–30 · PDF 47–52",
  ],
  node: [
    "I_1=aV_1+g(V_1-V_2) \\\\ I_2=bV_2+g(V_2-V_1)",
    "ตัวอย่างเสริมแบบสองบัสและจุดอ้างอิง ใช้เฉพาะความนำจริงในหน่วยซีเมนส์ ไม่รวมการเหนี่ยวนำร่วมและโหลดกำลังคงที่ กระแสบวกฉีดเข้าบัส",
    "§ 1.12 · น. 30–33 · PDF 52–55",
  ],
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
  swing: [
    "\\dot\\delta=2\\pi f\\Delta\\omega_{pu} \\\\ 2H\\Delta\\dot\\omega_{pu}=P_m-P_e-D\\Delta\\omega_{pu} \\\\ P_e=E^{\\prime}V\\sin\\delta/X_{stage}",
    "ระบบเครื่องเดียวต่อบัสอนันต์ ใช้ E′ และกำลังกลคงที่ หน่วย D คือ pu กำลังต่อ pu ความเร็วเบี่ยงเบน เป็นส่วนเสริมจากสมการไม่หน่วง ใช้ฐานร่วมและมุมไฟฟ้า rad ไม่มีแบบจำลอง AVR, exciter, governor หรือทรานเชียนต์แม่เหล็กไฟฟ้า ไม่คำนวณแรงดันขั้วเครื่อง ไม่ใช้สรุประบบหลายเครื่องหรือใช้แทน PowerFactory",
    "§ 16.1–16.12 · น. 695–745 · PDF 721–771 · (16.12), (16.37), (16.64), (16.73) และการอภิปราย RK4 น. 742",
  ],
};
export default function Laboratory({
  id,
  embedded = false,
  lesson,
}: {
  id: LabId;
  embedded?: boolean;
  lesson?: number;
}) {
  const [title, th, ch] = labs[id],
    [tex, model, ref] = details[id];
  return (
    <section className={embedded ? "embedded" : "page lab"}>
      {!embedded && (
        <>
          <div className="row flex-wrap">
            <a className="kicker" href="#lab">
              ← VIRTUAL LABS / CH. {ch}
            </a>
            <a
              className="textlink"
              href={links[id] >= 0 ? "#lesson/" + links[id] : "#book/" + ch}
            >
              {links[id] >= 0 ? "อ่านบทเรียน" : "เปิดสารบัญบทนี้"} ↗
            </a>
          </div>
          <h1>{title}</h1>
          <p>{th} · แบบจำลองเชิงปริมาณ</p>
        </>
      )}
      <Suspense fallback={<p role="status">กำลังโหลดแบบจำลอง…</p>}>
        {id === "wave" ? (
          <Wave />
        ) : id === "swing" ? (
          <Swing />
        ) : isStabilityLab(id) ? (
          <Stability key={id} id={id} />
        ) : isEstimationLab(id) ? (
          <Estimation key={id} id={id} />
        ) : isContingencyLab(id) ? (
          <Contingency key={id} id={id} />
        ) : isEconomicLab(id) ? (
          <Economics key={id} id={id} />
        ) : isUnbalancedLab(id) ? (
          <Unbalanced key={id} id={id} />
        ) : isSequenceLab(id) ? (
          <Sequences key={id} id={id} />
        ) : isFaultLab(id) ? (
          <Faults key={id} id={id} />
        ) : isFlowLab(id) ? (
          <PowerFlow key={id} id={id} />
        ) : isImpedanceLab(id) && id !== "zbus" ? (
          <Impedance key={id} id={id} />
        ) : id === "zbus" || isNetworkLab(id) ? (
          <Network key={id} id={id} />
        ) : isTransmissionLab(id) ? (
          <Transmission id={id} />
        ) : isCapLab(id) ? (
          <Capacitance id={id} />
        ) : isLineLab(id) ? (
          <Lines id={id} />
        ) : isMachineLab(id) ? (
          <Machines id={id} lesson={lesson} />
        ) : isTransformerLab(id) ? (
          <Transformers id={id} lesson={lesson} />
        ) : (
          <Calculator id={id} lesson={lesson} />
        )}
      </Suspense>
      <div className="model">
        <h3>สมการและขอบเขต</h3>
        <EquationBlock tex={tex} />
        <p>{model}</p>
        {!embedded && <Reference>{ref}</Reference>}
      </div>
    </section>
  );
}
