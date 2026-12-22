# Engineering models and verification

## Source control and conventions

[Engineering Sandbox](ENGINEERING_SANDBOX.md) describes scenario capture, the common angle reference, load scaling and branch contingencies, the AC network Zbus residual and the six-bus regression case. The same solver is used by the editor, the project view and the exported report.

[Fault and protection simulation](FAULT_PROTECTION.md) extends the Chapter 10–12 models to the current Sandbox project. It initializes a fixed-impedance load equivalent and generator internal voltages from the converged AC state. Relay clocks use local terminal measurements, with a new network solution at each successful breaker operation. The example timings describe idealized educational inputs. No actual relay settings or equipment ratings are inferred.

[Step-by-step AC solver and test systems](STEP_SOLVER.md) documents the trace, admittance contributions, real Jacobian, case conversion, reactive shunts and independent rectangular reference calculation. The reference generator operates on the original numerical data and does not import the learning app. The 3- and 5-bus exercises are teaching examples. The four IEEE datasets retain their MATPOWER case identifiers.

[Grid Sandbox](GRID_SANDBOX.md) describes the editable network format, per-unit bases, transformer tap convention, independent checks of terminal powers and the active-set checks for generator limits. The editor reuses the Chapter 9 AC solver.

[Chapter 16 verification](STABILITY.md) covers the rotor, inertia bases, topology-derived power transfer, independent checks of critical time, two-generator network reduction, step-by-step integration and the discrepancy in Table 16.7. The SMIB benchmark below uses the independent reactances from the project specification.

[Chapter 15 verification](STATE_ESTIMATION.md) covers linear and AC state estimation, measurement covariance, chi-square tails, bad data and observability, Jacobian checks, and differences from the scan on printed pages 676, 677 and 682.

The supplied scan has 815 PDF pages. Printed xi–xv are PDF 13–17. Page 1 is PDF 23. Blank sheets at PDF 192, 216, 262 and 308 shift later chapter offsets. SOURCE_MAP.json records start pages, including the Problems entries. A visual flag identifies inspected material. TOC means the heading and printed page were taken from the contents and the PDF position inferred using the offsets. Some typography, subscripts and damaged letters have been normalized. No assumption of one global offset was made.

The reviewed teaching material spans printed 1–37 (PDF 23–59), §§2.1–2.11 pp. 41–82 (63–104), §§3.1–3.10 pp. 87–136 (109–158), §§4.1–4.13 pp. 141–167 (163–189), §§5.1–5.9 pp. 170–191 (193–214), §§6.1–6.14 pp. 193–233 (217–257), §§7.1–7.10 pp. 238–280 (263–305), §§8.1–8.8 pp. 283–324 (309–350), §§9.1–9.8 pp. 329–376 (355–402), §§10.1–10.6 pp. 380–412 (406–438), §§11.1–11.11 pp. 416–467 (442–493), §§12.1–12.7 pp. 470–527 (496–553), §§13.1–13.9 and Problems pp. 531–590 (557–616), §§14.1–14.7 and Problems pp. 591–640 (617–666), §§15.1–15.6 and Problems pp. 641–694 (667–720), Appendix B.1 pp. 766–771 (792–797), selected conductor and spacing data in Tables A.3–A.4 pp. 750–751 (776–777), and §§16.1–16.12 and Problems pp. 695–747 (721–773). The TOC of the entire book was inspected. A section review does not certify every exercise, figure or calculation in it. For instance, the opening text on printed 712 gives 24.44° but the nearby calculation, Fig. 16.6, and arcsin(1/2.10) give about 28.44°. The solver always computes the equilibrium.

[Chapter 7 verification](ADMITTANCE.md) describes the editable phasor network, mutual branch conventions, pivot and condition limits, comparison with Examples 7.1–7.10, elimination order and conservation checks. Chapter 1 retains the two-bus real conductance exercise.

[Chapter 8 verification](IMPEDANCE.md) covers Zbus probes, a constrained nodal check of the Thévenin solution, branch updates in cases 1–8, the two numbering systems, LU column differences, reference changes and the independent series/parallel calculation. All these models use steady-state phasors.

[Chapter 9 verification](POWER_FLOW.md) covers the load-flow equations, iteration history, the two-bus roots, four-bus network and five-bus regulator, generator Q limits, charging, voltage checks, decoupled and DC methods. Individual generator and demand entries use MW and Mvar. The solver compares unrounded AC mismatch values. Nonconverged runs expose their iteration history without an operating report.

[Chapter 14 verification](CONTINGENCY.md) records the Zbus compensation and Ward models, generation and outage factors, AC and DC checks, island detection, instructional ratings and discrepancies in Examples 14.1, 14.2, 14.5 and 14.8.

[Chapter 13 verification](ECONOMIC_OPERATION.md) covers bounded dispatch, AC-derived loss coefficients, delivered marginal costs, droop and discrete AGC, and the two distinct daily operating schedules obtained from Tables 13.5 and 13.6.

[Chapter 12 verification](UNSYMMETRICAL_FAULTS.md) covers fault boundaries and phase-domain solutions, changes at remote buses, transformer conventions, branch current contributions and series breaks in Examples 12.1–12.8.

[Chapter 11 verification](SEQUENCES.md) covers sequence order, phase and line bases, neutral return signs, floating nodes, transformer connections and shifts, Examples 11.1–11.9, and independent checks on all four network buses.

[Chapter 10 verification](SYMMETRICAL_FAULTS.md) covers RL closing transients and DC offset, machine contributions, three-phase bus and line-end faults, historical breaker examples and independent nodal checks. All phasor fault networks are balanced and use the prefault reference angle of zero.

The interactive examples are educational extensions. Use a common three-phase MVA base, RMS phasors, positive angles counterclockwise, degrees in controls and electrical radians in integrators. Complex power is in the reference direction of current entering the specified port. The sign of P or Q refers to that port. The generator display labels both ends separately. See [The Synchronous Machine](SYNCHRONOUS_MACHINE.md) for the full Chapter 3 assumptions, electrical versus mechanical angle, Park normalization, capability bounds, fault model and validation results.

## Steady state

| Model | Definition and limits | Academic basis |
| --- | --- | --- |
| Phasor and series branch | Vab = Va − Vb, Iab = Vab/(R+jX). Complex arguments of zero are undefined. Reject zero impedance. | §§1.1–1.3, Eqs. 1.1–1.7 |
| Balanced voltage | v = √2 Vph sin(2πft+φ+α). ABC offsets 0, −120°, +120°. Swap B/C for ACB. The animated vector projects onto the vertical axis. Line RMS = √3 Vph. | §1.8, Figs. 1.12, 1.15 and Eqs. 1.28–1.30. Sine reference per brief. |
| Complex power | S = VI*, P = Re S, Q = Im S, absolute PF = abs(P)/abs(S) if S is nonzero. For three phases use √3 times line RMS voltage and current with the **phase** impedance angle. Instantaneous power sums the three equivalent Y phase products. | §§1.4–1.7, 1.9. Eqs. 1.8–1.25, 1.35–1.43 |
| Compensation | For inductive consumption and target PF up to 1, required capacitive supply = Q − P tan(acos target). Negative result means the target is already met. Fixed fundamental voltage only. | Supplement derived from §1.6 |
| Per unit | Zb = kV²/MVA Ω, Ib = 1000 MVA/(√3 kV) A. New pu = old pu × old Zb/new Zb at the same physical side. Apply separately to R and X. | §§1.10–1.11, Eqs. 1.51, 1.54, 1.56 |
| Node equations | Two real conductances a,b to reference and interconnection g. Matrix rows [a+g,−g], [−g,b+g]. Reject determinant ab+g(a+b) = 0 and negative conductance. | §1.12, Eqs. 1.61–1.65. Two-bus example is original. |
| Transformer | Same dotted polarity, I1 entering and I2 leaving. V2 = V1 N2/N1 and I2 = I1 N1/N2. Ideal single-phase only. | §2.1, Eqs. 2.3, 2.7, 2.13 |
| Generator | I = (E∠δ − V)/(jX), P = EV sinδ/X, QR = (EV cosδ − V²)/X, QS = (E² − EV cosδ)/X. QS − QR = X abs(I)². Lossless cylindrical-rotor equivalent. | §3.4, Eqs. 3.36–3.38 plus sending-end VI* |

The wave display samples a 40 ms window at 1/12 ms. At 1× it advances by 5 simulated milliseconds per real second. Animation frames cannot change the solver step. Numerical fields show units and ranges. While editing an invalid number, the previous in-range value remains in use and the UI warns. Nonphysical combinations produce a message. Floating-point roundoff near zero is suppressed in displayed values.

## Transformers

See [TRANSFORMERS.md](TRANSFORMERS.md) for the ten experiments, input and output units, alternative sign conventions for §2.2, exact and approximate tap methods, and numerical evidence. The shorthand Transformer in the table above denotes the ideal turns-ratio tool only.

## Series impedance of transmission lines

See [SERIES_IMPEDANCE.md](SERIES_IMPEDANCE.md) for the thirteen line studies, source pages, conductor data, RMS and instantaneous quantities, internal and external flux checks, transposition, bundle geometry, per-phase impedance, losses and benchmark tolerances. All geometry and line calculations are independent of the SMIB transfer reactances below.

## Capacitance of transmission lines

See [TRANSMISSION.md](TRANSMISSION.md) for the 15 Chapter 6 labs, the Rook data conversion, analytical transient timing, comparisons with Examples 6.1–6.8 and convergence results for distributed parameters and pulse energy.

See [CAPACITANCE.md](CAPACITANCE.md) for the nine Chapter 5 studies. These use outside radii for electrostatics and preserve the distinction between capacitive susceptance per unit length, capacitive reactance times length and total impedance. The record includes the reactive power discrepancy on printed p. 183 and tests against independent calculations.

## Classical SMIB

The three independently adjustable transfer reactances summarize topology stages. The breaker diagram illustrates isolation of one line during a balanced three-phase fault. No line, transformer or terminal voltage is inferred from this sketch. E′ = 1.2 pu and V = 1 pu were chosen so Xpre = 1.2/1.8, Xfault = 8, Xpost = 1.2/1.4 pu yield the brief's three transfer maxima. H is in seconds on the same power base. D is a supplemental damping term in pu power per pu speed deviation. Pm and internal voltage are constant. There are no exciter, governor, protection, electromagnetic transient or multimachine dynamics.

From Eqs. 16.12–16.16 and 16.37, let w = (ω − ωs)/ωs and ωs = 2πf. Then

    dδ/dt = ωs w
    dw/dt = (Pm − K sinδ − D w)/(2H)
    K = E′ V/Xstage
    δ0 = asin(Pm/Kpre), w0 = 0

The initial stable branch requires 0 < Pm < Kpre. H, X, E′, V, f, horizon and step are positive, D and event times nonnegative. Clearing must fit in the horizon. RK4 integrates pre, fault and post intervals separately. A shortened final step lands exactly on each switch. The state is continuous and recorded Pe is right-continuous. RK4 is discussed on printed 742. The implementation and event handling are original. It rejects more than 100,000 nominal steps, step × max(natural frequency bound, damping rate) above 0.25 and steps spanning over 90° of rotor motion. These guards do not prove convergence for arbitrary parameter combinations.

The first outward swing is declared lost if δ reaches δu with positive w, or stable if w changes from positive to nonpositive before that crossing. Unchanged equilibrium is reported separately. An initial reverse swing or a fault-stage reversal is outside this outward criterion. No stable post-fault equilibrium exists for Kpost ≤ Pm. A short horizon without a turn or crossing remains indeterminate. Angles are unwrapped and the reported maximum is the largest sampled angle through the selected horizon, including any post-slip continuation. Long-term synchronism is not inferred.

### Equal area and clearing time

For D = 0, Kfault below both other maxima and a first outward excursion, put δu = π − asin(Pm/Kpost). Integrating as in Eqs. 16.61–16.73 gives signed areas in pu·rad

    Aacc = Pm(δc−δ0) + Kfault(cos δc−cos δ0)
    Adec = Kpost(cos δc−cos δu) − Pm(δu−δc)
    cos CCA = [Pm(δu−δ0) + Kpost cos δu − Kfault cos δ0] / (Kpost−Kfault)

Equal areas indicate the limiting swing. The solver checks the mathematical domain, available margin at inception, outward motion and admissible angle interval. It never clamps a failed cosine. At a margin below 10⁻⁷ in absolute value the undamped outward case is flagged marginal. Areas are hidden when outside the interval or assumptions.

The search integrates the fault trajectory from its equilibrium start. At each hypothetical clearance, the first-swing energy reserve is Adec(δ) − Hωs w². Its derivative with respect to δ on this excursion is (Kfault − Kpost) sinδ, negative on (δ0,δu). This establishes a local bracket criterion for this model. The first sign-changing step is bisected by repeated RK4 substeps to a width of 10⁻¹⁰ s or 40 iterations. The search stops at reversal or horizon. The result is fault duration in seconds, independent of the analytic CCA calculation but based on the same energy principle. Damped trajectories remain available without CCA/CCT. The independent time-domain turn/cross check is tested on both sides of CCT.

## Numerical verification

Run `npm.cmd test -- --reporter verbose --silent=false`. Absolute tolerances below apply to the indicated output and rounded textbook values. Source page pairs are printed / PDF.

| Check | Computed or tested value | Tolerance |
| --- | --- | --- |
| Default 230 V, 50 Hz | peak 325.269 V, line 398.372 V, period 20 ms | 0.0005 V and 10⁻⁹ ms |
| Examples 1.1, 1.2 (13–14 / 35–36, 19 / 41) | P₁ = 1000 W, P₂ = −1000 W, branch ≈536 var, Y phase ≈10 A at −50° | 10⁻⁹ W, 0.5 var, 0.001 A, 10⁻⁹° |
| Example 1.5 (30 / 52) | 0.25 pu on 18 kV 500 MVA → 0.0405 pu on 20 kV 100 MVA | 10⁻⁹ pu |
| Example 2.1 (46 / 68) | 300 V, 20 A, 6000 VA | 10⁻⁹ in each unit |
| Example 3.3 initial state (109 / 131) | P ≈ 0.7200, QR ≈ 0.3487 pu | 0.0001 pu |
| Generator default | P = 0.75, QR ≈ 0.049038 pu | 10⁻⁹ and 10⁻⁶ pu |
| Example 16.7 (723–724 / 749–750) | Xfault = 10¹⁴ pu approximates zero transfer. 81.72230° and 0.22212235 s vs printed 81.697° and 0.222 s | 0.1° and 0.001 s. Analytic zero-transfer time within 10⁻⁹ s |
| Example 16.8 (726 / 752) | 82.77708° vs printed 82.726° using 2.10, 0.808, 1.50 pu maxima | 0.2° with unrounded ratios |
| Default SMIB | δ0 = 26.38780°, CCA = 72.54475°, CCT = 0.23922494 s | area residual < 10⁻¹², angle at numerical CCT within 10⁻⁷ rad of CCA |

At 150 ms the reserve is +0.512414 pu·rad and the first swing turns. At 300 ms it is −0.554301 pu·rad and the trajectory crosses the unstable equilibrium. Tests also bracket the boundary at ±0.1 ms. For unchanged transfer reactance the maximum sum of angle and speed errors remains below 10⁻¹². Non-grid inception at 0.5013 s with 0.1555 s duration is checked at an 8 ms step.

### Step refinement at 5 s

| Δt (ms) | δ (rad) | CCT (s) | Post-fault energy residual (pu·rad) |
| ---: | ---: | ---: | ---: |
| 8 | 1.086587004470 | 0.23922493985 | −4.35e−8 |
| 4 | 1.086586407026 | 0.23922494003 | −1.49e−9 |
| 2 | 1.086586365772 | 0.23922494003 | −5.47e−11 |
| 1 | 1.086586363071 | 0.23922494003 | −2.22e−12 |
| 0.5 | 1.086586362899 | 0.23922494003 | −9.92e−14 |

The 2 ms angle differs by 2.87e−9 rad from the 0.5 ms run, below the 10⁻⁷ rad test threshold. The energy check uses Hωs w² + U(δ) − U(δc) − Aacc with U = −Kpost cosδ − Pmδ, tolerance 10⁻⁸ at 2 ms. Convergence is demonstrated for this scenario only.
