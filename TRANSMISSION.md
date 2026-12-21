# Chapter 6 · Current and Voltage Relations on a Transmission Line

## Model definitions

Grainger and Stevenson, printed pp. 193–233 / PDF 217–257, through the start of Problems. §§6.1–6.14 are covered by 14 lessons and 15 experiments. The line is balanced, uniform, single-frequency and represented per phase in steady state. Controls specify effective R and X (Ω/km), capacitive susceptance b (µS/km) at the operating frequency, and length in km. Shunt leakage G is neglected. Enter data at the desired frequency. No automatic skin or frequency correction is inferred. Length ranges in §6.1 refer to typical 60 Hz overhead-line approximations and are not switches in the solver.

Use RMS phasors in kV and kA. VR is the reference, IR leaves the line into the receiving load and IS enters from the source. User voltages are line-to-line, powers are three-phase MW and Mvar, with positive received Q for an inductive load. A and D are dimensionless, B is in Ω and C in S. Unless stated otherwise, regulation compares receiving voltage after removing load at constant sending voltage to the specified full-load voltage. Negative regulation is valid.

| Section | Calculation and limits |
| --- | --- |
| 6.1 | Convert z and y to totals and pu using line voltage and total MVA bases. |
| 6.2 | Short line, series impedance only. Fixed MVA and selectable lagging or leading power factor. |
| 6.3 | Nominal π with two equal shunts. Evaluate both KCL and the ABCD map. |
| 6.4 | Exact phasor profile with distance measured from R towards S. |
| 6.5 | Lossless surge impedance, SIL, wavelength and wave components under adjustable resistive loading. |
| 6.6 | Distributed ABCD solution for complex z and y. Sending quantities, regulation, power balance and pu. |
| 6.7 | Equivalent π by matching the complex terminal map. Compare against nominal π. |
| 6.8 | Receiving power circle for fixed terminal magnitudes and variable phase angle. The mathematical maximum excludes thermal and stability limits. |
| 6.9 | A capacitor in the equivalent π arm as in Example 6.6, or between two distributed portions by matrix cascade. Separate study with a receiving reactor switched on only at no load as in Example 6.7. |
| 6.10 | Illustrative triangular current source feeding two lossless, reflection-free paths. No flashover or arrester model. |
| 6.11 | A finite smooth voltage pulse in a matched, lossless line. The transient coordinate runs from S to R. |
| 6.12 | Resistive source and load, ideal step on an initially unenergized lossless line. Multiple reflections by superposition of exact arrivals. |
| 6.13 | Educational DC two-conductor loop with fixed per-terminal efficiency. No earth return, firing or control dynamics, ratings or cost model. |
| 6.14 | Compare the terminal predictions of all three representations at the same specified receiving load. |

## Numerical conventions and validation

The functions in src/simulations/transmission.ts solve directly in complex arithmetic. Choose the square root of zy with β positive. Compute α from Im(zy)/(2β) to avoid subtracting nearly equal magnitudes when resistance is small. Evaluate the equivalent shunt as C/(1+A). Reject open-circuit regulation for |A| below 10⁻⁹, equivalent π for |1+A| below 10⁻⁹ and the circle for |B| below 10⁻⁹ Ω. The UI limits length to 1–600 km for the steady AC exercises, R to 0–0.4 Ω/km, X to 0.1–0.8 Ω/km and b to 1–7 µS/km. The source data and both presets for each lab are in src/content/chapter-06/labs.ts.

Tests use 230 mi × 1.609344 km/mi for the Rook line, with 0.1603 + j0.8277 Ω/mi and j5.105 µS/mi. This preserves the source's original mile totals. Rounded 370 km would describe a slightly different line. Receiving conditions are 215 kV, 125 MW and zero Mvar. Intermediate results stay at double precision. Some printed quantities in Examples 6.3–6.7 use rounded magnitudes, angles or pu bases, so each comparison uses absolute tolerances in the indicated units. The table reports recalculations, with the complete numerical assertions in tests/transmission.test.ts.

| Printed example | Recalculated result | Reference and allowed absolute difference |
| --- | --- | --- |
| 6.1 · base changes | Zbase 176.333 Ω. X of T1, T2, line and two motors on the 300 MVA base are 0.085714, 0.091493, 0.181474, 0.274480 and 0.548960 pu. | 176.33 ±0.005 Ω. 0.0857, 0.0915, 0.1815, 0.2745 and 0.5490 ±0.0001 pu. The motor base changes use the MVA ratings consistent with the worked calculation. |
| 6.2 · receiving load at pf 1 | Magnitudes at m, l, k are 0.958242, 0.971726 and 0.982627 pu. Generator 19.65253 kV. Regulation between k and m 2.54473%. | 0.9582, 0.9717, 0.9826 ±0.0001 pu. 19.652 ±0.001 kV. 2.55 ±0.01 percentage points. This path includes T1. The standalone short-line lab measures only the line. |
| 6.3 · propagation and sending phasors | γℓ 0.045571 + j0.474975. Zc 406.384 ∠−5.4804° Ω. λ 3042.548 mi. Sending 238.75836 kV at 27.76782° and 332.26495 A at 26.33017°. | 0.0456 + j0.4750 ±0.00005 per component. 406.4 ±0.05 Ω. 3043 ±0.5 mi. 238.8 ±0.05 kV, 332.3 ±0.05 A. Angles −5.48°, 27.77°, 26.33° ±0.005°. |
| 6.3–4 · power and pu | Sending power 137.36213 MW and 3.44737 Mvar. Regulation 24.70959%. Sending voltage 1.110504 pu and current 0.989860 pu. | 137.443 ±0.1 MW and 24.7 ±0.05 percentage points. The power factor rounds to unity in the printed working. Using unrounded V and I gives an 81 kW difference. 1.1102 ±0.0004 and 0.990 ±0.0005 pu. Ibase = 125/(√3 × 215) kA = 335.669 A. |
| 6.5 · equivalent π | Series 186.7668 ∠79.45894° Ω and each shunt 598.2548 ∠89.78779° µS. | 186.82 ±0.06 Ω, 79.45 ±0.01°, 599 ±1 µS and 89.82 ±0.04°. |
| 6.6 · 70% series | Capacitor 133.2597 Ω. B 60.85263 ∠55.84225° Ω. A 0.970168 ∠1.21385°. C 1178.597 ∠90.38552° µS. | Magnitudes 60.88 ±0.03 Ω, 0.970 ±0.0005 and 1180 ±1.5 µS. Angles 55.85 ±0.01°, 1.24 ±0.03° and 90.41 ±0.03°. |
| 6.7 · 70% reactor | Effective A 1.041167 ∠−0.39813°. Open-circuit receiving voltage 229.318 kV. Regulation 6.65953%. | 1.0411 ±0.0001, −0.4 ±0.005° and 6.67 ±0.011 percentage points. |
| 6.8 · reflections | E 120 V, Rs 0 Ω, Z₀ 30 Ω. At T, 3T, 5T, Rr 90 Ω gives 180, 90, 135 V and Rr 10 Ω gives 60, 90, 105 V. At 0.75ℓ and 4.25T both give 90 V. | Exact step values. Use ΓS for the source and ΓR for the load throughout, including the source discussion on printed p. 229. |

## Independent checks

- KCL and KVL recover the nominal π terminal phasors within 10⁻¹⁰ in kV and kA. Wave superposition, cascading, inverse transfer, symmetric π reconstruction and direct power-circle inversion use the same absolute tolerance in their respective units. The determinant error is below 10⁻¹² for tested reciprocal networks, including a nonsymmetric compensated case.
- With 10, 20, 40 and 80 cascaded nominal π sections, absolute error in the Rook sending voltage is 0.0276324, 0.00690492, 0.00172603 and 0.000431495 kV. Midpoint integration of 3R|I(x)|² along the line gives loss errors of 0.000124407, 0.000031094, 0.000007773 and 0.000001943 MW against 12.362129 MW from the terminal balance. Tests require improvement by a factor above 3.99 per halving and final errors under 0.00044 kV and 0.000002 MW.
- For a matched 100 kV sin² pulse with L 1.2 mH/km, C 12 nF/km and width w = 0.5T over 300 km, exact energy 3wVpeak²/(8Z₀) is 6.75 kJ when time is in ms. Across 0, 109 and 300 km, worst relative sampled energy errors at 20, 40, 80 and 160 time intervals are 9.15×10⁻⁵, 3.28×10⁻⁶, 7.98×10⁻⁸ and 4.61×10⁻⁹. The test requires decreasing errors and final relative error below 10⁻⁷.
- Animations evaluate closed-form solutions at playback time. At a probe fraction p from S, arrivals in units of T occur at n+p for even n and n+1−p for odd n. A 10⁻¹² tolerance in units of T includes simultaneous arrivals. The step plot uses exact event times. The three time-series CSVs use 241 uniformly spaced samples, so arbitrary off-grid peaks and jumps can fall between samples. The profile and SIL exports use 121 positions from R to S. Other exports contain a single operating point.
- Supplementary checks cover KCL and instantaneous power at a surge junction, half-current DC loss reduction from 128 to 32 MW, open, shorted and matched ends, invalid domains and both presets for each of the 15 labs. These educational studies omit non-linear insulation, surge arrester and converter switching models.

