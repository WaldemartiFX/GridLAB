# Chapter 4 · Series Impedance of Transmission Lines

## Scope and definitions

Grainger and Stevenson, printed pp. 141–167 (PDF 163–189), provides the chapter. Selected reference points come from Tables A.3–A.4, printed pp. 750–751 (PDF 776–777). The presets are teaching cases. The models use long, straight, parallel conductors in air. No sag, proximity currents, earth return, nonlinear core, capacitance, corona loss or thermal solution. All logs are natural unless marked otherwise. The solver uses surface radii and geometric mean radii (GMR) for different purposes.

| Section and experiment | Model, inputs and outputs |
| --- | --- |
| 4.1 Strand geometry | Given one aluminum strand diameter in mm, count metallic areas in AAC and ACSR patterns. Report mm², kcmil and equal-area solid diameter. Core symbols show construction only. |
| 4.2 Resistance | Material constants at 20 °C in Ω·m, aluminum or hard-drawn copper. Area mm², route km, lay increment %, temperature °C, current A. Compute DC Ω and I²R for one path. Linear temperature approximation. |
| 4.3 AC and DC data | DC Ω/1000 ft at 20 °C, AC Ω/mi at the supplied temperature. Convert units and correct DC to the AC temperature before comparing. The measured ratio includes all AC effects. |
| 4.4 Magnetic field | Solid, nonmagnetic, uniform current. Signed instantaneous B and H at a radial probe from RMS A and Hz. Use μ₀ = 4π × 10⁻⁷ H/m per text. Integrate weighted internal linkages to obtain 50 nH/m. |
| 4.5 External linkages | Integrate B across two radii in m outside a round wire. Current in RMS A. Report μWb·turn/m and mH/km. |
| 4.6 Two-wire loop | Solid radii in mm, axis spacing in m, frequency Hz. Use r′ = r exp(−1/4) and sum two unequal contributions for the loop. |
| 4.7 Group linkages | Three collinear wires, prescribed complex RMS currents Ia and Ib in A and Ic from closure. Reference length cancels from the sum. Show each contribution to λa. |
| 4.8 Composite circuit | Two groups of identical wires per side, equally shared currents. General pairwise geometric means from all coordinates in m, physical radii in mm. The editor uses adjustable vertical stacks. Calculate both sides and loop. |
| 4.9 Reactance tables | Compare direct GMR with the tabulated 1 ft term plus linearly interpolated spacing term in Ω/mi at 60 Hz. Three ACSR types. Restrict spacing to the selected 18–26 ft table interval. |
| 4.10 Equilateral line | Balanced positive-sequence RMS currents, one conductor per phase. Compare flux linkage with L from spacing/GMR. |
| 4.11 Transposition | Editable phase coordinates, balanced positive-sequence RMS currents. Average three complex linkage results over equal route thirds. Cross-check with geometric mean spacing. |
| 4.12 Bundles | One to four identical subconductors per phase. Horizontal transposed circuit, equal adjacent spacings in m. Use exact internal pair distances and compare the textbook center-spacing approximation with pairwise inter-bundle distances. |
| 4.13 Series equivalent | Use the center-spacing model for a transposed, equally spaced horizontal line. Inputs include AC Ω/km per subconductor at operating conditions, phase RMS A, route km, line kV and total MVA bases. Report phase R+jX in Ω and pu, loss 3I²R and series reactive absorption 3I²X. |

One international foot is 0.3048 m and one mile is 1609.344 m. Inductance in mH/km equals 0.2 ln(Dm/Ds). Reactance in Ω/km is 2πf times that value divided by 1000. All length ratios use matching units. Explicit GMR inputs are effective radii, so physical clearance cannot be established from them. Transposed-line models represent a positive-sequence series equivalent only. Playback evaluates closed forms at the cursor. No numerical integration step enters the physics.

## Verification

Run `npm.cmd test -- tests/line.test.ts --reporter verbose --silent=false` for the numerical record. Values below are from the pure solver. Comparisons against independent identities use absolute tolerance 10⁻¹⁰ in the reported units unless specified. The additional tolerances against printed values account for intermediate rounding. The solver does not feed printed answers back into the calculation.

| Check, printed page / PDF page | Result | Acceptance |
| --- | --- | --- |
| Example 4.1 · 146 / 168 | At 20 °C the imperial resistivity and 2% lay give 0.015579515 Ω/1000 ft. Using the tabulated 0.01558 at 20 °C gives 0.092213497 Ω/mi DC at 50 °C, AC/DC = 1.036724594 or 3.672459% above DC. | Compare DC at 20 and 50 °C to 0.01558 and 0.01746 Ω/1000 ft within 0.000005, and ratio to 1.037 within 0.0005. |
| Example 4.2 · 158–159 / 180–181 | For the 3 by 2 arrangement Dm = 10.743419 m, DsX = 0.480971 m and DsY = 0.152853 m. LX = 0.621249, LY = 0.850514 and Lloop = 1.471763 mH/km or 2.368573 mH/mi. | Distances within 0.0005 m of 10.743, 0.481, 0.153. LX, LY and loop compare to 0.6212, 0.8503 and 1.4715 within 0.00005, 0.00025 and 0.0003 mH/km. Loop within 0.005 of 2.37 mH/mi. |
| Example 4.3 · 160 / 182 | At 20 ft and 60 Hz, Partridge gives 0.82829957 Ω/mi directly. The two rounded terms give 0.465 + 0.3635 = 0.8285 Ω/mi and 1.657 Ω/mi for the two-wire loop. | Direct within 0.0005 Ω/mi of 0.828. Table sum and loop within 10⁻¹⁰. |
| Example 4.4 · 163–164 / 185–186 | Drake at 20, 20, 38 ft gives Deq = 7.550276 m, L = 1.299689 mH/km and X = 0.78853229 Ω/mi per phase. Interpolating at 24.8 ft gives 0.7886 Ω/mi. | Deq within 0.05 ft of 24.8 ft, L within 0.0005 of 1.300 mH/km and direct X within 0.0001 Ω/mi of the interpolated result. The printed 0.788 direct value uses fewer significant digits in the distance, inductance and mile. |
| Example 4.5 · 165–166 / 187–188 | Twin Pheasant at 60 Hz and 0.45 m pitch. GMR = 0.079947833 m, Deq = 10.0793684 m, X = 0.364691523 Ω/km or 0.586914114 Ω/mi. On 345 kV, 100 MVA and 160 km, the base is 1190.25 Ω and X = 0.049023855 pu. | Compared to 0.080 m, 10.08 m, 0.365 Ω/km, 0.587 Ω/mi and 0.049 pu within 0.0005, 0.005, 0.0005, 0.0005 and 0.0005 respectively. |

The final example extends the book's reactance calculation with a 600 A current and the 50 °C Pheasant AC value of 0.0821 Ω/mi per subconductor. This gives 4.081166 + j58.350644 Ω per phase and 4.407659 MW of total series losses. The current and the assumption of constant current along the line are illustrative. A full 160 km terminal study needs shunt admittance. The bundle study compares distances between all individual wires with the center approximation. For this twin case the respective reactances are 0.364646727 and 0.364691523 Ω/km.

### Independent checks

- At 100 A and 10 mm radius, B at radii 0, 5, 10 and 20 mm is 0, 1, 2 and 1 mT. Checked the analytic axis, continuity across the surface, partial internal linkage, and cosine zero and sign reversal. A numerical midpoint integration of B weighted by the fraction of current linked was compared with internal L. Exterior integration used 20–80 mm. Radial errors at 100 and 200 bins were 2.5000×10⁻⁶ and 6.2500×10⁻⁷ mH/km inside, 7.03007×10⁻⁶ and 1.75774×10⁻⁶ mH/km outside. Each error ratio was within 0.003 of four and both final errors fell below 2×10⁻⁶ mH/km. This is a spatial convergence test. The time cursor uses the exact current, independently of chart samples or playback speed.
- The magnetic CSV includes endpoints and 240 intervals per cycle. Other studies export one operating point. Transposition includes the real and imaginary linkage in every section, irrespective of the displayed section. Pins retain a summary locally within the experiment.
- Checked reference-length cancellation, zero summed phasor current, reversal of composite groups, the one-wire limit, three independent phasor sums against the transposed result, the √2 diagonal for a square, and the current-base identity for reactive absorption. Tested invalid counts, coincident wires, inconsistent distances, unclosed paths, nonfinite inputs, table limits and zero bases.
- The lookup data are selected historical points for instructional use, covering Partridge, Drake and Pheasant and 18–26 ft at 60 Hz. The UI permits separate entry of resistance and GMR elsewhere. It does not interpolate frequency, estimate skin depth, solve a general multiconductor impedance matrix, or establish conductor ratings. The coordinate plot uses meters. Cross-section, winding and bundle sketches enlarge small features for legibility.

