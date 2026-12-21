# GRIDLAB · Chapter 2 model notes

Grainger & Stevenson, Power System Analysis (1994), pp. 41–82, PDF 63–104. Section starts and visual verification are in SOURCE_MAP.json. The attached scan is the authority for the theory. The interfaces, plots, presets and teaching tasks are educational extensions. All phasors use RMS, positive angles counterclockwise, j² = −1 and S = VI*. Unless otherwise indicated, quantities are for one phase.

| Lab | Inputs and definition | Outputs and boundaries |
| --- | --- | --- |
| Magnetic Flux | V rms in volts, f in Hz, turns N and uniform area in cm². v = √2 V cos(ωt), ω = 2πf. No DC flux. | Φ = √2 V sin(ωt)/(ωN) in Wb, B = Φ/A in T. Sinusoidal ideal excitation only. No saturation or inrush. Sample exact functions in ms. |
| Transformer Turns Ratio | N₁,N₂ positive integers, primary V and A, I₁ into dot, I₂ out. | a = N₁/N₂. V₂ = V₁/a, I₂ = a I₁, impedance magnitudes in Ω, apparent power in VA. No losses. |
| Coupled Coils | Self L in H, frequency in Hz, signed M = ±k√(L₁L₂) with 0 ≤ k ≤ 1, I₁ in A. Both currents into reference positive terminals. | Compare open and short secondary with lossless coils. Report V₂ open, I₂ short, series input X in Ω. Prescribe I₁ even for ideal coupling. |
| Equivalent Circuit | V₁, a, R₁,X₁ and R₂,X₂ in own-side Ω, secondary R+jX load, primary shunt G−jB in µS. | Linear T referred to primary, excitation across internal emf. Secondary current out. Compare open and loaded V, P, losses, efficiency, regulation relative to specified load. Zero shunt recovers the series model. |
| OC & SC Tests | Single phase, a = high/low, OC on LV, SC on HV at rated current. Readings V, A, W. | Approximate HV R, X, G and B ignoring the other branch for each test. Reject P outside [0,VI]. |
| Transformer Bases | kV and MVA on own and system bases. Use rated ratio of voltages, line-line for balanced three-phase. | Compare Ω and pu on both sides, then rebase leakage %. |
| Three-Phase Connections | High to low, kV line-line, winding ratio, MVA and signed load angle. Balanced ABC / ACB, markings from Figs. 2.14–15. | H/L ratio includes √3 for mixed windings. Angles of phase-to-neutral phasors (virtual for delta) and line currents. Power invariant. No zero sequence or impedance. |
| Autotransformer | Common and series winding kV, two-winding rating MVA. Additive series, ideal, rated currents. | Output kV, currents A and MVA at terminals, no isolation. Theoretical rating only. |
| Three-Winding Transformer | Pair leakage % and test MVA for ps, pt, st with third port open. | Common MVA, matched voltage bases. Reactance star in pu, no resistance, fictitious center. Negative branches retained. |
| Tap Changing | Parallel pure jX branches, V₂ fixed at 1∠0 pu, constant load impedance, secondary multiplier t toward load. | Compare textbook approximation ΔV = t−1 with ΔV = (t−1)V₁ from exact KCL. Report delivered P and Q in pu. No LTC control dynamics. |

All static plots are algebraic evaluations, with no integration step. The flux cursor advances on a slowed display clock independently from the sample grid. Presets are not equipment recommendations.

## Numerical verification

The transformer suite uses an absolute tolerance of 1e−10 in the indicated units for analytical checks unless listed below. The scan often rounds intermediate numbers. Comparisons against displayed values use the stated absolute tolerances. The separate conservation, KVL and base conversion checks use unrounded values. Numbers below are formatted for reading.

| Case, printed / PDF | Computed outcome | Check |
| --- | --- | --- |
| Example 2.1, 46 / 68 | 300 V, 20 A, 15 Ω on side 2 and 240 Ω on side 1, 6 kVA | Magnitudes plus independent P = 3000√3 W, Q = 3000 var |
| Example 2.2, 53–54 / 75–76 | 292.903234 V at −4.666858°, 2.422905% regulation | 292.9 ±0.05 V, −4.67 ±0.005°, 2.42 ±0.01 percentage point |
| Examples 2.3–2.4, 55–56 / 77–78 | 2.238728 Ω, 25.200756 Ω, 14.009662 µS, 72.081115 µS | R, X ±0.005 Ω and G, B ±0.05 µS from displayed 2.24, 25.20, 14.0, 72.05. Parameters only. |
| Example 2.5, 56–57 / 78–79 | 0.06 Ω LV, 0.96 Ω HV, 0.01239669 pu | 0.0124 ±0.00005 pu |
| Example 2.7, 63 / 85 | 180 Ω on H and about 3.10 pu | Table 2.1 with exact √3 and ratio 10. Per unit within 0.005 of text. |
| Example 2.8, 64 / 86 | 0.121 Ω and 0.0228733459357 pu | Printed 0.0228 differs by 0.000073346 pu, larger than half the last printed digit. Verified independently using 0.121/(23²/100) to 1e−10. Printed comparison within one last digit (0.0001). Full precision retained. |
| Example 2.9, 69–71 / 91–93 | 602.45 A, low-side current angle −55.842°, P = 216 MW | Ideal phase shift part only, ±0.01 A, ±0.005°. No generator-voltage claim. |
| Example 2.10, 72 / 94 | 200 kV, 1875 A in, 750 A out and 150 MVA | Rated additive connection and power balance |
| Example 2.11, 74–75 / 96–97 | 0.02, 0.05 and 0.07 pu | Pair conversion and star algebra |
| Example 2.13, 78–79 / 100–101 | Sa = 0.4 + j0.05 and Sb = 0.4 + j0.55 pu | Textbook voltage injection approximation only |
| Example 2.14, 80 / 102 | Sa = 0.138320 + j0.306852 and Sb = 0.661680 + j0.293148 pu | Approximation within 0.0005 pu per component |
| Problem 2.3(d), 82 / 104 | B peak 1.5 T for 0.015 Wb over 100 cm² | Independent analytical relation and 64-point full-period RMS, not a printed solution |

Independent tests include the series and ideal limits, linear T real/reactive balances and winding voltages with leading and lagging loads, sign reversal and k = 0/1, all four bank connections and both sequences, star recombination with a negative branch, and exact parallel branch KVL with unequal reactances. The exact method keeps the load bus fixed and solves the sending voltage. The implicit source thus changes across runs.

## Interaction and scope

The 10 chapter labs share the site controls. A pin compares the current set of reported metrics with one previous result in the same open lab. CSV exports the current inputs and outputs. The flux CSV adds 241 points including both period endpoints. The two voltage/current bar scales of the ratio lab are independent. Its load angle is voltage minus current, positive for lagging. For an open secondary the impedance magnitude is unbounded and shown as a dash, exported as open. Static diagrams visualize symbols and connections, not physical winding counts. The load sweep multiplies the user-specified admittance by 0–2 with constant angle, not constant apparent power. The phase-shift lab takes both V and I downstream from H to L with the textbook terminal markings. No general vector-group model, protection settings or equipment operating limits are implied.

