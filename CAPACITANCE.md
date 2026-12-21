# Chapter 5 · Capacitance of Transmission Lines

## Model contract

Grainger and Stevenson, *Power System Analysis*, pp. 170–191 (PDF 193–214), §§5.1–5.9 through the opening of Problems. Examples 5.1–5.4 supply the benchmark dimensions. The preceding blank PDF sheet changes the page offset to 23. The browser uses SI internally with mm for individual radii in controls, m for distances unless marked, and the international mile of 1.609344 km. The text uses 8.85 pF/m in the examples and 8.854 pF/m in the summary. We use 8.85 throughout for air and leave all intermediate geometry unrounded. A pF/m equals a nF/km.

| Study | Inputs and model | Results |
| --- | --- | --- |
| 5.1 Electric field | Charge per length in nC/m RMS, radius and probe distance in mm, relative permittivity, frequency in Hz. Long isolated perfect cylinder. Uniform medium. Cosine waveform. | Radial D and E at the probe, surface and interior limits. The surface value is the exterior limit. |
| 5.2 Potential | Signed static nC/m and two external distances. Integrate E along the radius. | Signed voltage in kV. Reversing the path changes the sign. |
| 5.3 Wire pair | Two round wires, equal and opposite charges. Use both physical radii. The equal split to neutral only applies to equal radii. | C between wires, B and reactance coefficients for both connections. |
| 5.4 Equilateral | RMS line kV, frequency, spacing, radius and route length. Balanced positive sequence. | Phase C, charging current and line voltage phasors. |
| 5.5 Transposition | Two end positions and an adjustable middle coordinate. Calculate Vab in each of three equal sections using the same balanced charges throughout. | Mean phasor, equivalent separation, C, current and Q. Section voltages illustrate the constant charge approximation. |
| 5.6 Earth | Three adjustable heights above a flat conducting plane. Opposite image charges. Compute geometric means of self and mutual image distances. | Compare C with and without earth at the same real coordinates. |
| 5.7 Bundles | One to four round wires per phase, equal charge division. Regular polygon or twin. Transposed horizontal line with center spacings D, D, 2D. | Compare modified self distances, C and X. Warn if bundle pitch is large relative to phase spacing. |
| 5.8 Parallel circuits | Six wires, equal heights within each row, symmetrical about the tower axis. Row spacing and widths in ft. Choose the right circuit phase order. Equal sharing, full transposition of phase pairs. | Equivalent per-phase series X and shunt B for both circuits combined. Independent physical radius and inductive GMR. |
| 5.9 Charging | Phase nF/km, route km, RMS operating kV, Hz and three-phase MVA and line kV bases. | C in µF, susceptance in mS and pu, RMS current and signed Mvar. Waveforms use analytical time in ms. |

All overhead models approximate the charge on each wire by an axial line charge, with equipotential surfaces at the outside radii. Use adequately separated conductors. Only §5.6 includes earth. The nominal charging estimates assume uniform voltage along the route, zero leakage and no corona, sag, terrain, distributed voltage change or zero-sequence network. No conductor ratings or clearances are inferred. The time plots, adjustable geometry, per-unit extension and exercises are teaching additions.

## Verification record

Run `npm.cmd test -- tests/capacitance.test.ts --reporter verbose --silent=false`. The tests use absolute tolerances in the stated units. Identities use 10⁻¹⁰ unless otherwise specified. Printed values below have independent allowances for rounding of distances, conversion factors and tabulated values.

| Example, printed / PDF | Computed result | Printed comparison and tolerance |
| --- | --- | --- |
| 5.1 · 177 / 200 | Partridge, diameter 0.642 in, D = 20 ft and 60 Hz. Xn coefficient 196.134915 kΩ·mi. Bn 5.098531 µS/mi. Bab 2.549266 µS/mi. | 196.1 ± 0.05 kΩ·mi using the direct formula. Bn and Bab compared to 5.10 and 2.55 within 0.005 µS/mi. The separate rounded tabular sum is 196.3 kΩ·mi. |
| 5.2 · 182–183 / 205–206 | Drake, diameter 1.108 in, distances 20, 20, 38 ft, 220 kV, 175 mi and 60 Hz. C = 8.847190 pF/m, X coefficient 186.300763 kΩ·mi, total X 1064.575787 Ω, I 0.681785 A/mi and 119.312369 A. | C within 0.001 of 8.8466 pF/m and X within 0.11 of 186.4 kΩ·mi. With rounded tables the book uses 186.5 kΩ·mi for the subsequent steps. Compare to 1066 Ω, 0.681 A/mi, 119 A within 1.5 Ω, 0.001 A/mi, 0.5 A. |
| 5.3 · 187–188 / 210–211 | Pheasant, diameter 1.382 in, twin pitch 0.45 m, 8–8–16 m, 60 Hz. Modified radius 0.0888714 m, Deq 10.079368 m, C 11.753443 pF/m, X coefficients 225.685554 kΩ·km and 140.234501 kΩ·mi. | 0.0889 m within 0.00005 m, 10.08 m within 0.005 m, 11.754 pF/m within 0.001 pF/m. Compare X to 225.7 and 140.3 within 0.05 kΩ·km and 0.07 kΩ·mi. |
| 5.4 · 189–190 / 212–213 | Ostrich, Fig. 5.11, 60 Hz. Calculate all 12 intergroup distances. Deq 16.140074 ft, inductive self distance 0.753201 ft, capacitive self distance 0.837803 ft. XL 0.371879 Ω/mi, C 18.796812 pF/m, B 11.404183 µS/mi. | Compare distances to 16.1, 0.753 and 0.837 ft within 0.05, 0.0005 and 0.001 ft. XL within 0.0005 Ω/mi of 0.372, C within 0.011 pF/m of 18.807 and B within 0.006 µS/mi of 11.41. The book uses rounded 10.1 and 21.9 ft in the first group. |

### Printed discrepancy in Example 5.2

The final power on p. 183 is printed as 43.5 Mvar. The displayed operands give √3 × 220 × 119 / 1000 = 45.345090 Mvar. With full geometry and the mile conversion above, the two independent calculations VLL²B and √3 VLL I yield 45.464119 Mvar injected. The corresponding absorbed reactive power is −45.464119 Mvar. The regression test checks the two formulas against each other and flags the discrepancy separately. This is a nominal charging estimate.

### Independent checks

- For 100 nC/m RMS in air at 50 mm, E = 35.967219 kV/m. Checked enclosed flux, the interior and exterior limits, dielectric scaling, zero and reversal. Midpoint integration of E from 20 to 80 mm gave absolute voltage errors of 0.0000632131 and 0.0000158052 kV with 100 and 200 bins, respectively. The finer result is within 0.000017 kV of the analytical integral and the ratio is within 0.003 of four.
- Recovered the equilateral voltage phasors from all three rotated arrangements. For the transposed Drake case the mean Vab equals 220∠30° kV. Checked an asymmetric earth case by directly averaging potential coefficients. For horizontal conductors 8 m apart, 10 mm radius, 12 m height, C rises from 8.040618 to 8.154293 nF/km. A very high plane separation recovers the free-space limit.
- Checked series equivalence of two symmetric capacitors, unequal radius reciprocity, the one-wire limit, regular polygon self radii, right-side phase order and independent changes of inductive GMR. Tests reject overlapping conductors, a conductor touching the ground, nonfinite parameters, invalid wire counts and zero bases.
- With 10 nF/km, 100 km, 50 Hz and 230 kV, I = 41.717385 A and supplied Q = 16.619025 Mvar. For the derivative check at 5 ms, the centered difference C dv/dt differs from analytical current by 0.00970419 A at Δt = 0.1 ms and 0.00242614 A at 0.05 ms. The finer error is below 0.0025 A. Their ratio is within 0.001 of four. Average real power over 240 uniform phase samples is zero within 10⁻¹⁰ MW.
- Both animations evaluate closed-form sinusoids at the clock time, with 240 plotted intervals and 241 CSV samples including the repeated endpoint. Playback speed does not affect the solution. Geometry studies export the current inputs and metrics. The diagrams of charge, towers, bundles and images enlarge small separations for legibility. The transposition editor uses metric coordinates.
