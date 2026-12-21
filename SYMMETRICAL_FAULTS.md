# Chapter 10 · Symmetrical Faults

Grainger & Stevenson, *Power System Analysis* (1994), Chapter 10. The printed pages 380–412 correspond to PDF pages 406–438 in the supplied scan. The source map records section starts. The six original Thai lessons use the following references and experiments.

| Section | Print / PDF | Reference | Lab route |
| --- | --- | --- | --- |
| 10.1 | 381–383 / 407–409 | Eqs. 10.1–2, Fig. 10.1 | #lab/rlfault and the separate Chapter 3 decrement model |
| 10.2 | 383–390 / 409–416 | Eqs. 10.3–13, Figs. 10.2–4 | #lab/faultemf |
| 10.3 | 390–395 / 416–421 | Eqs. 10.14–21, Figs. 10.5–6 | #lab/zfault |
| 10.4 | 395–402 / 421–428 | Eqs. 10.22–26, Figs. 10.7–11 | #lab/zequiv and #lab/lineend |
| 10.5 | 402–411 / 428–437 | Eqs. 10.27–30, Figs. 10.12–16 | #lab/scrating and #lab/scduty |
| 10.6 | 411–412 / 437–438 | Summary and Example 10.8 on the preceding spread | #lab/faultcheck |

## Conventions and decisions

- The RL model uses the exact solution with zero initial current and simultaneous closing at phase-a sine angle α. Balanced source, identical constant positive R in Ω and L in mH per phase, phase-neutral RMS volts. The model converts time from ms to s and L to H. It evaluates the cursor directly at the indicated time, independently of frame rate. One step is 1/40 cycle. The exported waveform and sampled first-cycle absolute peak use 240 intervals/cycle. At 1× the selected 1, 3 or 6 cycles play in 9 seconds. The Chapter 3 alternate experiment isolates decay of the AC envelope in an unloaded machine. Neither model combines both effects.
- All other experiments use balanced fundamental RMS phasors. Base current in kA is three-phase MVA divided by √3 times line-to-line kV. Loaded machine parameters are on a shared 30 MVA, 13.2 kV base. Positive IL enters the motor. Both branch contributions point toward the fault. At fixed terminal voltage the load cancels in the sum, while the individual branch currents retain their load terms.
- The networks in Figs. 10.5, 10.8 and 10.16 have equal prefault voltages, no prefault loads, no line charging, purely reactive branches and shunts representing suppressed sources. The 100 MVA, 115 kV conversion in the four-bus exercise is an illustrative base. Generator branch scale applies to the whole branch. In Fig. 10.16 the line reactance printed 0.3333 is represented as 1/3 to reproduce the printed admittance j3. The text on p. 410, Fig. 10.16(b) and the LU factors give X″ = 0.25 pu for each machine.
- The fault current is positive leaving bus k. Solve Yz = eₖ by Crout factors in textbook order, then If = V⁰/(zₖ + Zf), V = V⁰ − zIf. Adding a common positive Rf or Xf per phase is an extension of the zero-impedance example. A pivoted inverse supplies the small matrix display and conditioning check. The T-equivalent for two ports assumes reciprocity. Currents shown in the branch table follow the printed direction and can be negative. For the line-end exercise the fault lies just inside CB2. Both closed is a fault at bus 2. Opening CB1 alone leaves a fault at bus 2 with branch 1–2 removed. Opening CB2 alone leaves the full branch fed from bus 1. Both open gives zero current and an isolated node, with no finite driving impedance. Switch positions describe four circuit cases, without timing, arcs or protection logic.
- The rating curve and E/X approximations are historical exercises based on the 1994 text. The level in MVA is an independent input at the selected nominal voltage. The comparison excludes asymmetry corrections, continuous duty, short-time withstand, recovery voltage, arc dynamics and modern equipment-specific standards. No device suitability decision is made. The motor study compares two reactance sets for identical synchronous motors. The last motor feeds its own terminal fault directly.

## Numerical checks

Run `npm.cmd test` for the checks in `tests/faultAnalysis.test.ts`. Default numerical tolerance is absolute 10⁻¹¹ for identities. Printed data and rounded solutions are compared separately.

| Case | Computed result | Check |
| --- | --- | --- |
| Eq. 10.2 and Fig. 10.1 | 230 V, 50 Hz, 1 Ω, 20 mH, α = 0 gives τ = 20 ms and ia(10 ms) = 81.112576 A | All phases start at zero, phase sum below 10⁻¹¹ A. Centered derivative voltage residual below 10⁻⁶ V at four times. Both zero and maximum offset tested. |
| 10.1–10.2 | IL = 0.6875 + j0.515625 pu, Zth = j0.12 pu, If″ = −j8.080808 pu or 10.60331 kA magnitude | Within 0.005 kA of 10.60. Load and PF sweep checks direct sum against Thévenin. |
| 10.3 | Z22 = j0.22946058 pu, If″ = −j4.358047 pu, I31 = −j0.773960 pu | Printed Z22 rounded to j0.2295 gives −j4.3573. Unrounded fault current within 0.0008 pu, voltages within 0.00023 pu and incoming currents within 0.0012 pu of printed values. |
| 10.4 | If″ = −j4.308687 pu, V3 = 0.689864, V5 = 0.568392 pu | Fault magnitude within 0.0007 pu, contributions within 0.0006 pu. Base changes use full precision. |
| 10.5 | XPP = 0.2556036493 pu and magnitude 3.912307 pu with CB2 open | Within 0.0004 pu of 3.912. Removal and Kron results agree within 10⁻¹¹ for three line reactances. |
| 10.6 | 22.99 kA ceiling and 20.87121 kA at 66 kV | Within 0.0003 kA, including checks at the knee and maximum voltage. |
| 10.7 | 2.091849 kA base. Initial total and feeder A are 8 and 7 pu. E/X total and A are 20/3 and 6 pu | Feeder A at interruption is 12.5511 kA, within 0.01 kA of 12.56 using rounded motor and base currents. |
| 10.8 | If″ = −j3.949367 pu, I13 = −j2.278481 pu and V2 = 0.556962 pu | Within 0.00005 pu of the printed results. Verified LU entries and the selected column. |

For the default RL case, solving di/dt = 0 in the first positive lobe gives 82.775397 A at 9.180948 ms. Sampling at 60, 120, 240 and 480 intervals per cycle gives absolute crest errors of 0.057454, 0.000504, 0.000504 and 0.000504 A. The nearest sample coincides on the three finer grids. The test requires the 240-interval error below 0.005 A for this case only.

The independent nodal check grounds the faulted bus or adds a shunt 1/Zf and solves the resulting Norton network. Across all 12 bus positions, three source factors and three fault impedances at 0.97 pu, all 108 voltage comparisons agree within 10⁻¹¹ pu. Maximum KCL residual was 5.33 × 10⁻¹⁵ pu, maximum column residual 6.67 × 10⁻¹⁶ and maximum fault boundary residual 5.56 × 10⁻¹⁶ pu. Tests include invalid PF, negative impedances, impossible bus selections, invalid motor counts, nonfinite values and overrange voltage.
