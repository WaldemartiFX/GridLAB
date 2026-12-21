# Chapter 9 · Power-Flow Solutions

## Model contract

Use balanced sinusoidal RMS quantities and positive injections into the network. P and Q are three-phase totals on 100 MVA and 230 kV line-line bases for the four-bus and five-bus examples. Per-unit impedances and charging use the same base. A positive capacitor rating means positive shunt susceptance in Y. Use V times the conjugate of YV for calculated injection. Mismatch is scheduled generation minus demand minus calculated injection. Angles inside the solver are electrical radians. Controls and reports use degrees unless marked rad. Bus labels start at one and internal array positions at zero.

One slack fixes magnitude and reference angle. All remaining buses contribute P equations. PQ buses also contribute Q equations. Use full complex nominal-π currents at both line ends and the transformer convention 1 to t of (9.74). Convergence is determined from all active P and Q mismatches after a complete sweep. Never interpret an iteration limit or a bad voltage step as a solution. Show intermediate states separately from final operating results.

Use the line impedances from Table 9.2 directly with both shunts. Use the individual rounded load data from Table 9.3. Verify with Figures 9.4–9.6, explicit first steps, finite differences, complex power balances, and an independent quadratic for the two-bus case. Case comparisons use the same inputs and tolerance. The controls describe static teaching circuits, without time-domain dynamics, dispatch, or protection.

## Exercise map and model choices

| Section | Printed pages | PDF pages | Lab and calculation |
| --- | --- | --- | --- |
| 9.1 | 329–335 | 355–361 | Bus Types & Mismatches counts independent rows and unknowns with bus 1 fixed as slack. The nine-bus exercise has no line model. |
| 9.2 | 335–342 | 361–368 | Gauss–Seidel Power Flow updates in order 2, 3, 4. Apply relaxation to PQ buses and restore the specified PV magnitude after computing its net Q from the latest voltages. |
| 9.3 | 342–347 | 368–373 | Two-Bus Newton Method uses direct magnitude corrections in the system of Fig. 9.3 and an independent quadratic to identify both roots. |
| 9.4 | 347–356 | 373–382 | Newton–Raphson Power Flow uses relative magnitude corrections and selectable upper and lower limits on generator Q. |
| 9.5 | 356–361 | 382–387 | Line Flows & Losses solves each outage with the line and both shunts removed. Capacitor output scales with voltage squared. |
| 9.6 | 361–368 | 387–394 | Tap Regulation solves the enlarged five-bus network. Parallel Transformers solves for V₁ with V₂ fixed and a complex tap on the second branch. |
| 9.7 | 368–374 | 394–400 | Decoupled Power Flow alternates the two AC corrections and compares the result to a separate lossless DC calculation. |
| 9.8 | 374–375 | 400–401 | Power-Flow Comparison plots the three iteration histories against a shared tolerance. Supplementary review problems include shunts, dimensions, power mismatch and line loss. |

The source review includes the start of Problems on printed p. 376 / PDF 402. The readings and practice questions are original Thai teaching material. The numerical inputs are traced to the examples and figures above.

## Reproducing a run

Start on #book/9. A preset is a complete alternative input set. Pin the first result to compare final metrics, then switch presets. The step control displays the state after k completed iterations, starting at zero. The working table displays the correction from that state to the next one. At the final state the correction is absent. In #lab/nrflow use the network data tab to inspect loads, regulated bus, series impedances and charging. The MW and Mvar entry mode overrides the common multiplier. The first bus also has a local load, so its generated power is its net injection plus that demand.

The maximum absolute active-equation residual ε is taken over all scheduled P and Q rows at a single voltage vector. For a completed run the default bound is 10⁻⁸ pu. In §9.2 the text also discusses stopping on voltage changes, and Example 9.4 uses a correction threshold. The app uses a common power threshold across methods so comparisons refer to the same test. The log plot floors the displayed ε at 10⁻¹⁴ for drawing only. The numeric checks and CSV use the actual residual. Method codes in CSV are 1 for GS, 2 for NR and 3 for FD, and PV indicators are one for a voltage-controlled non-slack bus. Each step includes voltage magnitudes, angles in degrees and net P and Q in pu. Comparison exports combine the three histories in one file.

The solver uses the existing complex-number and matrix modules. LU uses row pivoting. NR rebuilds its Jacobian of calculated powers at every step. Its right side is scheduled minus calculated. FD factors the two active submatrices of −Im Y once per bus configuration and uses only triangular substitutions at each subsequent step. Slack angle is zero. FD divides ΔP and ΔQ by the corresponding local voltage magnitudes, recomputing Q after the angle step. DC uses the series weights 1/X and solves one reduced real system. Its assumptions exclude charging, resistance, losses, voltage variation, reactive limits and phase shifters. The comparison chart measures iterations, not running time.

The generator limit experiment first settles the single PV generator, checks its generated Q including local demand, and at a binding limit fixes QG, changes bus 4 to PQ, and solves the remaining constraints. The step where the switch occurs displays the new residual on the same voltage vector. It does not count as a second iteration. The final voltage must move in the direction consistent with the active bound. This is a two-stage limit exercise. It omits per-sweep switching, multiple regulators, automatic tap controls, hysteresis and a generator capability curve.

For the π lines the endpoint convention is positive into the branch. If the ideal ratio is 1 to t at the first bus, the leakage current is (tVi − Vj)/(R+jX). The input terminal current through the ideal transformer is its product with conjugate t. Add the half shunts at the actual terminal voltages. Verify the real loss from both terminal powers against R times the squared series current, and the reactive sum against the series X term less charging. A separate bus capacitor contributes −jB|V|² to the network absorption. The five-bus LTC is a fixed real ratio per solve, with slider interval 0.00625 and continuously editable numeric input. In the parallel example the ideal second terminal voltage is 1∠0° pu, so I₂ = −P + jQ, and S delivered by each branch is minus its receiving terminal injection.

## Numerical evidence

All tests run from the input data in the model. Complex entries and state variables retain unrounded values through the solution. The comparison limits below are absolute.

| Reference | Result and check |
| --- | --- |
| Example 9.1 | Slack 1, PV 2,5,7 and five PQ buses imply 8 angle and 5 magnitude variables. The full row and angle lists are checked. |
| Examples 9.2–9.3 | Y₂₂ = 8.98519 − j44.83595 pu within 2×10⁻⁶ per component. V̂₂ = 0.98356427 − j0.03231627. With α = 1.6 the updated PQ values are 0.97370283 − j0.05170603 and 0.95394946 − j0.06670781. Net Q₄ is 1.65414947 pu within 2×10⁻⁶ of the printed calculation. The restored V₄ = 1.01994466 − j0.01062537 pu. Voltage component tolerance is 5×10⁻⁷. |
| Example 9.4 | With u = 1 and PD + jQD = 0.6 + j0.3 pu, Δδ = −0.15 rad and ΔV = −0.075 pu initially. Four corrections give δ = −0.166876 rad and V = 0.903057 pu within 5×10⁻⁷ of the printed result. For V₂ = a + jb the exact b = −PD/(4u), a = (u ± √(u² − 4b² − QD))/2. The two magnitudes 0.903057298 and 0.185708148 were reached independently and checked against the two phasors within 10⁻¹⁰ pu. |
| Example 9.5 | Initial ΔP₃ = −1.93952588 pu. The selected J entries are −15.42089985, 41.26870796 and 40.45896679. Limits are 5×10⁻⁶ for ΔP and 3×10⁻⁶ for J. All first-step angles and PQ magnitudes agree to 5×10⁻⁶ in degrees or pu. Analytic derivatives on non-flat two-, four- and five-bus states, including a complex tap, match central differences with perturbation 10⁻⁶ to within 3×10⁻⁸. |
| Fig. 9.4 | Three NR iterations give V₂ = 0.98242104∠−0.976122°, V₃ = 0.96900480∠−1.872177°, V₄ = 1.02∠1.523055°. Generation at the slack is 186.80908 MW and 114.50084 Mvar. Generator 4 supplies 181.42964 Mvar. Total generation is 504.80908 MW and 295.93048 Mvar. Voltage and angle limits are 0.0005 pu or degrees. All 16 P and Q terminal entries agree within 0.005 MW or Mvar. |
| Example 9.6 | Line 1–3 has 295.56073 A in the series element. Its three-phase heating loss is 1.03144 MW and its series reactive absorption is 5.15719 Mvar. Checked at 0.005 A, 0.005 MW and 0.0005 Mvar. The two charging terms are subtracted when comparing the reactive terminal sum. |
| Fig. 9.10 | With X = 0.02 and t = 1.0375 the bus 3 and 5 magnitudes are 0.966072 and 0.976066 pu. Bus 5 angle is −4.190379°. The ideal plus leakage branch receives 135.56189 Mvar at bus 3 and delivers 123.94 Mvar at bus 5. Magnitude comparison within 0.0005 pu and angle and Q within 0.005° and 0.005 Mvar. |
| Examples 9.7–9.8 | Real ratio 1.05 gives V₁ = 1.00487805 + j0.03902439 pu. Complex ratio 1∠3° gives V₁ = 1.03104744 + j0.01302850 pu. The two phase-shifted outputs are 0.130285 + j0.310474 and 0.669715 + j0.289526 pu. Both cases sum to 0.8 + j0.6 within 10⁻¹⁰ pu. |
| Example 9.9 | First angle corrections −0.02056857, −0.03781013, +0.02609109 rad. After updating angles ΔQ divided by magnitude is −0.80369521 and −1.27684116 pu. The resulting magnitudes are 0.98207476 and 0.96875376 pu. All corrections and Q right sides agree within 5×10⁻⁶. |

### Printed precision in Example 9.9

Printed p. 372 / PDF 398 shows 2.21286 in the last position of the right side. This is the raw ΔP₄. Equation (9.90) on p. 371 / PDF 397 divides that entry by 1.02, giving 2.169468. Multiplying the B̄P matrix by the computed first step reproduces the normalized entry. Substituting the unscaled number instead gives Δδ₄ ≈ 0.02822 rad, inconsistent with 0.02609 rad in the example. The implementation follows (9.90). The separate 0.005 MW/Mvar allowances for displayed flows reflect the print precision. No printed solution vector is fed into the solver.

## Additional checks and scope

- At 10⁻⁸ pu the common starting point takes 47 GS sweeps with α = 1.6, 3 NR corrections and 6 FD cycles. The largest voltage phasor difference against NR is 2.57×10⁻¹⁰ pu or less. GS at α = 1 takes 28 sweeps on this specific case.
- A sweep of 48 scenarios varies demand (55, 90, 110, 130 percent), generator 4 (150 or 318 MW), voltage setpoint (0.99 or 1.03 pu) and line resistance factor (0, 1, 1.6). All 144 solves reached 10⁻⁹ pu with GS α = 1 and a 180-round cap. Maximum phasor difference was 5.70×10⁻¹¹ pu or less. Maximum complex power balance residual was 2.04×10⁻¹⁴ pu or less. Heating differed from generation minus demand by at most 5.01×10⁻¹³ MW.
- At QG₄ limited to 125 Mvar, net Q₄ becomes 75.42 Mvar and V₄ falls to 0.99383585 pu. The test also covers a binding lower limit, a nonbinding limit and local capacitive demand. With 18 Mvar nominal shunt support at bus 3 the actual injection is 17.05072 Mvar. At 230 MW demand on bus 3 with its Q held fixed, V₃ becomes 0.967159 pu and real loss 5.35561 MW.
- Single outages of 1–2, 1–3, 2–4, 3–4 yield losses of 5.90545, 11.33639, 12.72939, 9.72911 MW respectively. The voltage window 0.95–1.05 pu and common line limit of 160 MVA are adjustable teaching thresholds. These studies do not establish safe operating limits.
- The two-bus no-root case, singular initial Jacobian, invalid endpoints and inputs, disconnected slack, opposite cancelling taps, early convergence, iteration cap and inconsistent limits are covered. Trial voltage magnitudes outside 10⁻⁵ to 5 pu stop that run. No operating report is produced on failure. The app neither infers infeasibility solely from failure to converge nor assesses the dynamic stability of a root.
- Run `npm.cmd test -- tests/powerFlow.test.ts` for the numerical suite. See [README](README.md) for build, browser checks and the standalone file.
