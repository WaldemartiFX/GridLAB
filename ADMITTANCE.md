# Chapter 7 · The Admittance Model and Network Calculations

## Model and units

Source: Grainger and Stevenson, printed pp. 238–280 (PDF 263–305) through the start of Problems. The ordering lab also draws on Appendix B.1, pp. 766–771 (PDF 792–797). Thai lessons and exercises are original. The source PDF and rendered scans are excluded.

The linear model uses balanced RMS phasors on one consistent per-unit base. Node 0 is the voltage reference. Positive external currents enter the network. Each oriented passive branch has voltage Vfrom − Vto, current in that direction, Z = R + jX and no ideal voltage constraint. A separate branch to 0 represents each shunt. Norton sources have independent external injections and passive shunts. Opening a shunt alone leaves the injection unchanged. Constant-power loads, tap ratios and phase shifters are outside these exercises.

| Section | Interactive study |
| --- | --- |
| 7.1 | Ybus Builder · แก้บัสและสาขา แล้วตรวจผลที่แต่ละช่องของ Ybus |
| 7.2 | Mutual Coupling · ปรับรีแอกแตนซ์ร่วมและสลับขั้วจุดของขดลวด |
| 7.3 | Equivalent Admittance · เทียบกระแสที่ขั้ววงจรจริงกับวงจรสมมูล |
| 7.4 | Ybus Modification · ติดตามการเปลี่ยนเมทริกซ์เมื่อปลดหรือต่อสาขา |
| 7.5 | Incidence Matrix · ตามเส้นทางจากกราฟของสาขาไปถึง AᵀYprA |
| 7.6 | Gaussian Elimination · กำจัดตัวแปรและแทนกลับทีละขั้น |
| 7.7 | Kron Reduction · เลือกบัสที่ต้องการลดรูปแล้วตรวจแรงดันที่เก็บไว้ |
| 7.8 | Triangular Factorization · ใช้ตัวประกอบชุดเดียวแก้โจทย์กระแสฉีดสองชุด |
| 7.9 | Sparse Ordering · เทียบลำดับกำจัดบัสและนับช่องใหม่ในเมทริกซ์ |
| 7.10 | Network Balance · ตรวจสมดุลกระแสและกำลังเชิงซ้อนรายสาขา |

The network editor covers 2–6 nonreference buses and up to 12 passive branches, including parallel branches. It supports one pair with purely reactive mutual impedance jXm, positive self reactances and |Xm| < √(XaXb). Dotted ends correspond to the declared branch directions for positive Xm. Opening either member removes coupling and recomputes the surviving branch. Local studies can show ungrounded component matrices without solving for absolute bus voltages.

Compute the reduced incidence matrix A, primitive admittance Ypr and Ybus = AᵀYprA. Check connectivity to the reference and matrix conditioning before reporting voltages. Use complex partial pivoting for the general solve. Teaching steps retain bus order, use a unit diagonal in U and flag unsafe pivots. Kron reduction retains original bus numbers and distinguishes zero injection from general elimination with redistributed sources. Use the same triangular factors for repeated injections. Ordering counts symbolic fill, with no numerical cancellation. Display steps represent algebraic operations, with no time integration.

## Numerical contract

- The grid model and the terminal-equivalent calculation live in `src/simulations/admittance.ts`. Complex matrix operations and elimination are in `src/math/matrix.ts`. Controls supply branch IDs, endpoints, status, R and X in pu, signed Xm in pu, and one injected current magnitude in pu and angle in degrees per bus. Outputs include branch phasors, node phasors, complex power, matrix entries, residuals and conditioning. CSV uses separate real and imaginary fields for complex network quantities. A zero phasor has no defined angle.
- With branch current i = Ypr AV, the residual is max |Aᵀi − I|. Divide it by ‖Y‖∞ max |V| + max |I| for the relative test, using 1 when both terms vanish. Complex power compares ΣVₖIₖ* and Σ(AV)ₐiₐ* including reference branches. In per unit on the common three-phase base no additional factor of three applies. Individual members of a coupled pair can exchange real power.
- Reject a closed branch below 10⁻⁹ pu in impedance magnitude, self loops, negative R, invalid mutual pairs and nonfinite inputs. Disconnected islands have no absolute voltage solution. Connectivity alone is insufficient, as inductive and capacitive terms can cancel. Reject pivots of magnitude at most 10⁻¹² times the input matrix infinity norm, κ∞ above 10¹⁰ and relative current residuals above 10⁻¹⁰. For these small dense matrices, unit-vector solves supply the inverse for diagnostics. A failed teaching step can leave the independently pivoted full solution available.
- For each eliminated bus p, apply the Schur complement to Y **and** update Iᵢ by subtracting Yᵢₚ Iₚ / Yₚₚ. Store the pre-elimination row and reconstruct removed voltages in reverse order. Equivalent links have yᵢⱼ = −Y′ᵢⱼ, with shunts equal to row sums. Equivalent values need not be passive individually. The graph and branch list omit magnitudes at or below 10⁻¹² pu. No such cutoff is applied to the reduced solve.
- The factorization lab uses the textbook convention of unit diagonal U and L = UᵀD for symmetric Y without row interchange. Transpose is ordinary transpose. Conjugation belongs in the power calculation. The sparse lab counts potential nonzeros on a graph, without storing a sparse numerical factorization. Its minimum-degree heuristic recomputes degrees and breaks ties by least new fill, then bus number.

## Textbook benchmarks

The default network has branches a–g from 3→0, 3→2, 3→1, 2→1, 4→2, 4→1, 4→0 with respective X of 1.25, 0.25, 0.25, 0.125, 0.2, 0.4 and 1.25 pu. R is zero unless stated. The Norton injections are I₃ = 1∠−90° and I₄ = 0.68∠−135° pu. The coupled case uses Xm = 0.15 pu for b and c. Angles are counterclockwise. The default numerical limit for algebraic comparisons is 10⁻¹¹ in absolute value, using maximum vector magnitude or maximum absolute row sum for matrices.

| Example | Observed result and comparison |
| --- | --- |
| 7.1 | Seven stamps give diagonal −j[14.5, 17, 8.8, 8.3] and Y₁₂ = j8 pu. Both Norton source transformations and the full matrix agree. |
| 7.2 | Inverting the b,c impedance block gives −j6.25 on both diagonals and +j3.75 off diagonal. The common bus contribution is −j5. Reversing one dot changes it to −j20. |
| 7.3 | With mutual coupling the diagonal is −j[16.75, 19.25, 5.8, 8.3], with Y₁₂ = j11.75 pu. Both group stamping and primitive assembly reproduce the full target. |
| 7.4 | Removing mutual coupling changes nine entries. Subsequently opening d changes four. Opening only one member of a coupled pair recovers the isolated admittance of the survivor. |
| 7.5 | Checked each row of A and AᵀYpr against the printed assembly. Reversing any single branch direction along with its mutual sign preserves Y and V. |
| 7.6 | The rounded inverse agrees within 2×10⁻⁵ in matrix infinity norm. The voltage comparison is below. |
| 7.7 | Pivots are −j times [16.75, 11.00746269, 3.78305085, 1.43082437]. Y₃₄ becomes j0.37313433 then j2.98305085. Limit 6×10⁻⁶ pu for rounded coefficients. Each transformed system accepts the final solution. |
| 7.8 | Removing bus 2 yields Y′₁₁ = −j9.57792208 and Y′₃₄ = j0.64935065 pu. The printed expression and matrix differ in the final digit of Y′₁₁. Matrix tolerance is 1.5×10⁻⁵. Eliminating 2 then 1 or 1 then 2 yields the same matrix. |
| 7.9–7.10 | Changing only I₄ to 0.60∠−120° pu gives V₃ = 0.99903420∠−9.525729° and V₄ = 0.93799406∠−12.916422° pu. V″₄ = 1.34210476∠−102.916422° pu agrees within 5×10⁻⁶ pu and 5×10⁻⁵°. Both factorization paths agree with a fresh solve. |
| Appendix B.1, examples B.1 and B.2 | Five buses start with 17 of 25 structural positions. Eliminating 1 first adds four links or eight positions. Order 3,2,1,4,5 adds zero. The ten-bus case adds one link. |

### Coupled four-bus voltage comparison

| Bus | Printed magnitude (pu) | Calculated (pu) | Printed angle (°) | Calculated (°) |
| --- | ---: | ---: | ---: | ---: |
| 1 | 0.96903 | 0.96905008 | −18.4189 | −18.418804 |
| 2 | 0.96734 | 0.96734842 | −18.6028 | −18.602855 |
| 3 | 0.99964 | 0.99964706 | −15.3718 | −15.371794 |
| 4 | 0.94866 | 0.94867045 | −20.7466 | −20.746604 |

Rounding differs between the printed intermediate steps and the full-precision solve. Limits for the printed final voltages are 3×10⁻⁵ pu and 0.00025°. The computed κ∞ is 102.89839. Maximum current residual is 1.52×10⁻¹⁵ pu, relative residual 3.84×10⁻¹⁷, and complex power imbalance 4.45×10⁻¹⁶ pu. Total absorbed power is approximately j1.55204396 pu. After eliminating buses 2 then 1 the largest voltage reconstruction error is 1.57×10⁻¹⁶ pu.

## Supplementary exercises and checks

- With 2 Ω to ground and two parallel 1 Ω resistors between nodes, a 1 A injection into the remote node yields 2 V and 2.5 V on unit bases. Total power is 2.5 W and reduced admittance 0.4 S.
- With R of branch d set to 0.02 pu, its current magnitude is 0.02828694 pu. Total real absorption 0.00001600301990 pu equals R|i|². At 0.12 pu and the same injections, absorption rises to 0.00008106600249 pu. The second network preset changes one study parameter at a time from the default.
- The three- and four-terminal lattice checks sum independent equivalent-branch currents for both mutual signs and zero coupling. Eliminating bus 3 redistributes −j0.43103448 pu to each of buses 1 and 2. Tests reconstruct the reduced matrix from equivalent links for four elimination orders, with and without resistance.
- Run `npm.cmd test` for the algebraic and source-integrity checks including `tests/admittance.test.ts`. Run `npm.cmd run build` before `npm.cmd run test:ui`. Regenerate with `npm.cmd run offline` and check the file using `npm.cmd run test:offline`. Browser tests need Edge or BROWSER_PATH. These are instructional examples on small networks. There is no time-step convergence criterion for the static model.

