# Chapter 12 · Unsymmetrical Faults

## Model and units

The source is Grainger and Stevenson, *Power System Analysis* (1994), printed pp. 470–527, PDF 496–553 through the start of Problems. The section starts and Table 12.1 are visually checked in SOURCE_MAP.json. The exercises are original.

- Use RMS phasors, abc phase order, current out of the intact system into the fault, 012 ordering and phase-a reference. E is the balanced prefault voltage at the fault. Phase voltages and line differences use the phase voltage base. With three-phase MVA and line kV, base current is S/(√3 V) kA and base impedance is V²/S Ω. All equivalent impedances are pu. The model is a subtransient AC snapshot, without DC offset, nonlinear arcs or protection timing.
- For fault currents I, bus j voltages are Vjq = δq1 E − Zjk,q Iq before transformer angle adjustment. Build each bus matrix by solving nodal unit injections. Use k for the fault and j for observation. In the four-bus example, flat prefault voltage, purely reactive branches, 100 MVA and 20/345/345/20 kV are assumed. The alternative connections are Fig. 12.5 (T1 has grounded Y on the line, T2 has ungrounded Y) and Fig. 12.9 (grounded Y on both sides of both transformers). In the first case include a +30° positive shift going to the high side and −30° for negative, reverse both on descent. Zero sequence does not cross delta. Only the equivalent four physical buses are retained. Internal nodes in Fig. 12.6 are unnecessary for this fixed topology.
- SLG uses a to ground through Zf, with three equal currents E/(Z₁+Z₂+Z₀+3Zf). LL uses b to c through one Zf with I₁ = −I₂ = E/(Z₁+Z₂+Zf), I₀ = 0. LLG joins b and c directly before one shared ground path. Z₁ feeds Z₂ in parallel with Z₀+3Zf. Current division into the return branches gives negative signs for I₂ and I₀. Three-phase comparison uses Zf per phase. Calculate abc residuals independently of the diagram.
- For Example 12.6 the common base is 7.5 MVA and 0.6/4.16 kV. Add balanced prefault load current to the transformer contribution and subtract it from the motor contribution. Hold the prefault bus at 1 pu. For Example 12.7 the distant secondary is open, while its grounded Y winding with a closed delta still gives a return path. Move P by scaling each segment of the line. No shunt admittance is included.
- For Example 12.8 the series break is between buses 2 and 3, with currents positive from 2 to 3. Use the intact Zbus and the two terminal differences. Zp = Zline²/(Zline − Zth,mn). Represent a missing zero-sequence return by an open branch with zero admittance. Solve the limit explicitly for two breaks. One break in a gives equal gap sequence voltages and zero Ia. Two breaks in b,c give equal sequence currents and zero gap voltage in a. Bus-voltage changes use (Zjm−Zjn)Vgap/Zline. The location along this lumped series line cancels.

## Verification criteria

Test the abc boundary equations against a separate phase-domain solution, check unit conversions and current balance, recover the book cases and exercise finite fault impedance, large ground impedance, zero load, open returns and invalid parameters. Use floating-point arithmetic without rounding intermediate matrices. The plotted resistance sweep consists of independent algebraic solutions, with no time integration.

## Results

| Example | Calculation | Result |
| --- | --- | --- |
| 12.1, pp. 479–482 | Remove the two internal transformer nodes and compare the physical submatrix with the printed values | X₃₃,₁ = X₃₃,₂ = 0.16957746, X₄₃,₁ = 0.12112676, X₃₃,₀ = 0.58 and X₄₃,₀ = 0 pu. All 16 positive-sequence entries agree to the precision of four decimal places |
| 12.2, pp. 485–488 | SLG at bus 3, grounded Y–Y, two machines with Xn = 0.05 | X₃₃,₀ = 0.19990385 pu. Ia = −j5.56526 pu, 931.33 A. Va at bus 4 = 0.28963850 pu or 3.34446 kV |
| 12.3, pp. 490–494 | LL at bus 3, transformer phase correction at bus 4 | Ib = −5.10696 and Ic = 5.10696 pu. Each has magnitude 854.64 A. Vbc at bus 3 is zero. Line magnitudes at bus 4 are 20, 11.1575, 11.1575 kV |
| 12.4, pp. 496–498 | LLG at bus 4, bolted | I₀ = j1.909629, I₁ = −j4.435207, I₂ = j2.525578 pu. Earth current 16.53787 kA, largest phase current 19.26664 kA, Vab = 12.56878 kV |
| 12.5, p. 499 | Remote bus 2 during 12.4 | V₀ = 0, V₁ = 0.650181∠30°, V₂ = 0.199200∠−30° pu. Va = 0.735586+j0.225490, Vb = −j0.450980, Vc = −0.735586+j0.225490 pu |
| 12.6, pp. 500–506 | SLG at 600 V, aggregate motor X₁ = 0.30, X₀ = 0.06 and Xn = 0.03 pu on 7.5 MVA | Ia = −j7.69231 pu or 55.51445 kA. The prefault current at 3.73 MW output, 88% efficiency and 0.85 power factor is 0.565152−j0.350249 pu. With load the two phase-a contributions are 0.565152−j3.427173 and −0.565152−j4.265135 pu |
| 12.7, pp. 507–512 | P splits positive reactance 0.2/0.1 and zero reactance 0.5/0.3 pu | X₀ at P = 0.24 pu. T1 and T2 supply −j0.322581 and −j0.483871 pu of zero sequence. Total fault current −j2.419355 pu. Generator line c current zero |
| 12.8, pp. 521–523 | 50 MVA at 0.8 lag, open a, original transformer connections | Zp1 = Zp2 = j0.71, Zp0 open, Uq = 0.1065+j0.1420 pu. Bus 3 phase a = 0.8095−j0.2540 pu, magnitude 0.848414. Breaking b and c instead leaves all line currents zero |
| §12.7, pp. 523–527 | Original comparison at 1 pu prefault with X₁ = X₂ = 0.2 and X₀ = 0.1 pu | Bolted phase maxima for SLG, LL, LLG and three-phase are 6, 4.330127, 5.728220 and 5 pu respectively. LLG earth current magnitude is 7.5 pu |

### Reference differences

- The final machine-current step on printed 487 uses j0.04 instead of the full j0.19 branch in Fig. 12.9(b). Using the full neutral path gives I₀ from machine 2 = −j1.373477 pu, consistent with the independent current (V₄₀−V₃₀)/j0.08 through T2. The reconstructed machine phase c is −j0.249974 pu, so the printed machine current of 15,594 A on p. 488 is not used as a target. The current into the fault and remote bus voltages match the printed precision apart from intermediate rounding.
- On printed 499 the displayed negative-sequence angle changes sign when evaluating phases B and C. The implementation applies −30° once to the entire negative sequence and +30° to the positive sequence, following Eq. (11.88). The three resulting phase voltages sum to zero and transform back to the same two sequence phasors. The A voltage agrees with the text. B and C differ.
- The calculation on printed 522 uses four-decimal Zbus data and yields j0.7120. The unrounded series path gives j(0.28+0.15+0.28) = j0.7100. The limiting zero admittance in this example is evaluated without division by infinity. A second topology with a finite zero return demonstrates why opening two phases does not always force zero current in the remaining phase.
- Example 12.7 has different fractions for positive and zero impedances. Its preset uses 2/3 and 5/8 respectively. The position slider uses one common fraction for the separate uniform-line exercise.

### Numerical and browser checks

Run `npm.cmd test` and `npm.cmd run build`. Run `npm.cmd run test:ui -- --chapter12` for the chapter or remove the flag for the full site. Build the single-file HTML with `npm.cmd run offline` before `npm.cmd run test:offline`.

- The phase-domain checker forms the abc impedance entries with the complex roots of unity and solves the physical contact equations. In 192 cases including unequal complex impedances the phase solutions agreed within 10⁻¹⁰ pu and the maximum contact residual was 1.43×10⁻¹⁵ pu or less. KCL was checked across 32 bus, fault and transformer combinations with a maximum residual below 3.59×10⁻¹⁵ pu. The largest KVL or contact residual for 36 series-break cases was below 1.64×10⁻¹⁵ pu.
- Arithmetic tolerances use absolute complex error 10⁻¹⁰ pu in typical cases. The limiting LLG test uses Rf = 10⁸ pu and checks against a bolted LL within 10⁻⁸ pu. Printed four-decimal data use 5×10⁻⁵ pu. Invalid bus indices, nonfinite values, nonpositive source paths, impossible power factors and out-of-range fractions are rejected. Matrix solutions use the common pivot and condition checks.
- The comparison CSV has 101 independent samples at increments of 0.01 pu. Three curves are compared point by point with scalar formulas. The fourth is checked with the phase-domain LLG solution. The offline browser check verifies the SLG sample at 0.5 pu independently. The experiments use a fixed set of teaching networks and cannot determine actual breaker duties or protection settings.

