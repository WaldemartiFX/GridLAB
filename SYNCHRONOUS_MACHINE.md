# Chapter 3 · The Synchronous Machine

The attached Grainger & Stevenson scan, printed 87–136 (PDF 109–158), supplies the theory. Chapter metadata records start pages separately. All demonstrations are original educational implementations. They use positive counterclockwise electrical angles, RMS phasors, a linear magnetic circuit, and common three-phase bases unless a study explicitly uses SI units. Source sections, derivation steps and limits also appear beside the controls.

## Model definitions

| Study | Inputs, outputs and assumptions |
| --- | --- |
| Rotating field | Frequency f in Hz, even pole count p, phase fundamental peak MMF F in A·turns, ABC or ACB. Sum the instantaneous phase contributions on spatial axes 0°, 120°, 240° in the electrical plane. The resultant advances ±360° per cycle. The ideal locked shaft advances 2/p times that angle. Rotor drawing is conceptual. No slip or torque dynamics. |
| Three-phase generation | No-load EMF from field current in A, maximum coupling in mH, frequency in Hz and initial q-axis position δ. Use θd = ωt + δ + π/2, λa = Mf If cos θd, ea = −dλa/dt. Report V peak, phase and Y line RMS. |
| Equivalent circuit | Terminal voltage V, current magnitude and lag angle, R and Xd in pu. Current follows the selected generator or motor arrow. E = V ± (R+jXd)I. Convert with total MVA and line kV. Net terminal P,Q positive toward the network. |
| Power angle | Original E,V,X,δ inputs. Keep the sending and receiving Q distinct. View electrical δ in a synchronous frame. No dynamic stability conclusion. |
| Excitation | Fixed real P, V and X with E proportional to field current. Solve the principal branch abs(δ) ≤ 90°. Plot abs(I) versus E, calculate signed terminal Q, show unity-PF E and reject infeasible P. |
| Capability | Given P,Q,V,Xd, calculate required E and current. Intersect stator VA circle, rotor excitation circle, prime mover ceiling and an illustrative underexcitation line through (0,−V²/Xd) at an adjustable angle. Recompute at actual V. No manufacturer-specific limits. |
| Park | Power-invariant abc → dq0 uses the positive sine row and the d-axis leading q by 90° per Eq. 3.42. Phase RMS A, current lag relative to internal EMF, initial δ and optional common instantaneous offset in A. The offset is an algebraic exercise, not a zero-sequence path assumption. |
| Salient pole | Evaluate Eq. 3.48 at a supplied state in SI units, including transformer and speed terms. Reconstruct phase voltages with the transpose and zero sequence set to zero. This snapshot does not integrate the winding dynamics. |
| Reactances | Evaluate field and D-damper elimination in mH, check positive definiteness, then convert to Ω and pu using Hz, line kV and MVA. Neglect saturation. |
| Current decay | Initially unloaded machine under a bolted, balanced terminal short. Exponential symmetrical AC RMS envelope in pu versus seconds. Instantaneous phase reference uses a sine with no DC offset. No breaker rating or loaded fault calculation. |
| Parallel generators | Two identical no-load EMFs behind individual subtransient reactances on own MVA bases and a common transformer. Rebase to transformer MVA. Positive-sequence magnitudes only, matched rated voltage bases, no circulating current, no resistance. |

Time-dependent studies sample analytical functions. Playback speed only affects the cursor. No integration timestep is used. Static studies compare operating points. All example parameter choices are illustrative except numerical benchmarks explicitly tied to the source.

## Calculation and verification record

The book uses the direct axis leading the quadrature axis by 90 electrical degrees. The signed lag in the machine circuit is measured from V. In the Park study it is measured from E. To compare the two for a generator, use θa = θ + δ. Terminal P and Q in the machine studies mean injection into the network. The angle experiment separates the reactive power at E and at V. The difference is X times the squared current magnitude.

Numerical checks live in tests/machine.test.ts and the original power-angle tests. The default absolute tolerance for identities is 10⁻¹⁰ in the stated units. The table gives separate absolute tolerances for rounded textbook results. Examples 3.5 and 3.6 derive identities in the book. Numerical inputs used to test those identities are original. Page pairs give printed and PDF references, respectively.

| Source or independent check | Computed values | Comparison |
| --- | --- | --- |
| §3.1 and rotating field extension | At 50 Hz and four poles, 1500 rpm and 90° mechanical at 10 ms. A phase peak of 100 A·turns gives 150 A·turns resultant. | Direct vector summation against the closed form for 2, 4, 6 and 12 poles and both sequences. |
| §3.2 Faraday derivative | 50 Hz, 20 mH, 10 A gives 62.831853 V peak and 76.952990 V line RMS. | Central differences at half-widths 0.05 and 0.025 ms gave errors 0.002583825 and 0.000645962 V. The ratio is within 0.0005 of 4. |
| Examples 3.1–3.2, 98–105 / 120–127 | 635 MVA, 24 kV, 60 Hz, rated current and 0.9 lag. If = 3837.58693 A, peak = 45854.30356 V, λf = 716.13452 Wb·turns, E = 2.339993 pu, δ = 41.538127°. No-load If = 1639.99958 A. | Compare to 3838 A ±0.5, 45855 V ±1, 716.32 Wb·turns ±0.2, 2.34 pu ±0.0005, 41.5384° ±0.0005, 1640 A ±0.5. Rounded intermediate values matter for the linkage subtraction. |
| Master Spec §8.2 | E = 1.2 pu, V = 1 pu, X = 0.8 pu, δ = 30° yields P = 0.75 pu, QR = 0.049038106 pu, QS = 0.500961894 pu. | Verified at displayed precision in the UI. The fixed-P inverse reproduces both Q values within 0.0000005 pu of the six-place values. |
| Example 3.3, 109–110 / 131–132 | P = 0.72 pu. At 100%, 120% and 80% excitation, δ = 37.784871°, 30.702604°, 49.984719° and QR = 0.348712, 0.632480, 0.024466 pu. | Within 0.003° and 0.00005 pu of printed results. Also tested minimum feasible E, motor operation, zero current and unity PF. |
| Example 3.4, §3.5, 110–117 / 132–139 | At 0.95 pu, 458.47 MW and 114.62 Mvar, E = 1.830070 pu or 43.921668 kV, δ = 45.724596°. Normalized chart point (0.8, 0.200004). | 0.0005 pu, 0.002 kV, 0.001°, 0.00001 per coordinate. Tested interval membership separately against all four inequalities for 36 points. |
| Example 3.5, 121–123 / 143–145 | With 10 A RMS, 30° lag relative to E and a 2 A common offset, id = −8.660254 A, iq = 15 A and i₀ = 3.464102 A. | Forward and inverse checked at five angles. An independent unbalanced abc pair produced −7 W in both frames. |
| Example 3.6, 126–127 / 148–149 | At open circuit the only nonzero transformed voltage is vq = √(3/2) ω Mf If. | Reconstructed phases matched the derivative model at 0, 2, 7 and 10 ms. A standstill case gave −8 V and −10 V. |
| Example 3.7, 131 / 153 | L′d = 0.6736264 mH, X′d = 0.2539512 Ω = 0.2799635 pu. | Against 0.6736 mH ±0.00005, 0.254 Ω ±0.00005 and 0.28 pu ±0.0005. An independent nonzero Mr example checks X″d by expanding the rotor matrix inverse. |
| §3.9 envelope | E = 1, Xd = 2, X′d = 0.5, X″d = 0.25 pu. T′ = 1 s, T″ = 0.04 s. RMS at zero, 40 ms and effectively steady state is 4, 2.676943 and 0.5 pu. | Tested the initial sum, limits, both 1/e factors, peak conversion and a zero crossing. |
| Example 3.8, 134–136 / 156–158 | On 75 MVA, X″₁ = 0.375 and X″₂ = 0.75 pu. I₁ = 1.821946, I₂ = 0.910973 and IF = 2.732919 pu. On the high side IF = 1715.05616 A. | Printed values 1.823 and 0.912 pu within 0.002, total 2.735 pu within 0.003. Independently checked against the high-side ohmic circuit, both voltage drops and current balance to 10⁻¹⁰. |

The scan at printed p. 131 quotes 1.7341 pu for Xd. Evaluating 2π × 60 × 0.0041484 × 635/24² gives 1.7241021213 pu, consistent with Example 3.2. Calculations retain the unrounded value when derived from inductances. The chart preset uses 1.7241. For Example 3.8, direct division (66/69)/0.35 gives 2.7329192547 pu. The discrepancy from 2.735 pu is recorded separately from the independent numerical checks.

The four time-dependent labs use an exact analytical cursor and permit numeric time entry. CSV exports include inputs, summary metrics, sample time and the instantaneous state. Waveform sampling uses 120 points per electrical cycle for the rotating field, 240 per cycle for generation and Park, and at least 32 points per cycle for the fault. Endpoints are included. The five-second graph plots only the smooth envelope components at 901 times concentrated near inception. Its CSV keeps the uniform full-resolution samples including instantaneous AC. Static CSVs contain one operating point. The P–Q diagram uses equal physical scale on both axes and rounds pointer selection to 0.01 pu. Numeric inputs allow finer placement. The shaded outline is sampled, while membership and the Q interval are evaluated analytically.

