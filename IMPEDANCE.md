# Chapter 8 · The Impedance Model and Network Calculations

Grainger and Stevenson, printed pp. 283–324 / PDF 309–350 through the start of Problems. The Thai lessons, SVGs and exercises are teaching adaptations. The original PDF is excluded.

## Model contract

All bus quantities are balanced RMS phasors on a common per-unit base. Bus 0 is the starting reference. Currents enter the network. Z maps I to V in a linear reciprocal model. Keep independent Norton sources fixed when adding an external impedance. The branch current flows from k to j, so the changes of injection are −Ib and +Ib. A zero external impedance imposes equal terminal voltages. Complex arithmetic uses unrounded values internally, degrees at the controls and ordinary transposes for reciprocal matrix updates. Conjugate current when computing complex power.

| Section | Experiment | Task |
| --- | --- | --- |
| 8.1 | Zbus Explorer | เลือกช่อง Zbus แล้วเทียบการทดสอบด้วยกระแสกับแรงดันหนึ่งหน่วย |
| 8.2 | Thévenin Equivalent | เลือกคู่ขั้ว ต่อโหลด และดูผลต่อเฟเซอร์แรงดันทุกบัส |
| 8.3 | Zbus Modification | เพิ่มบัส ต่อสาขา หรือปลดสาย แล้วเทียบกับการสร้าง Ybus ใหม่ |
| 8.4 | Zbus Builder | ประกอบโครงข่ายสี่บัสทีละสาขา พร้อมเมทริกซ์ทุกขั้น |
| 8.5 | Selected Zbus Columns | ฉีดกระแสทดสอบแล้วแทนค่าไปข้างหน้าและย้อนกลับด้วย LU |
| 8.6 | Reference Bus Shift | ย้ายบัสอ้างอิงแล้วตรวจแรงดันระหว่างบัสและกำลังเชิงซ้อน |
| 8.7 | Coupled Zbus | เพิ่มและถอดสาขาคู่ควบ ติดตามบัสชั่วคราวและผลของขั้วจุด |
| 8.8 | Impedance Cross-Check | ตรวจ Z₁₁ ด้วยสามวิธีและแปลงค่าจาก pu เป็นโอห์ม |

The general probe inherits the Chapter 7 editor for 2–6 nonreference buses and up to 12 impedances with one coupled pair. The remaining labs use parameterized benchmark circuits. Cases 1–4 add an independent branch, with a negative parallel copy for removal. Cases 5–8 treat one coupled pair, with the full two-branch primitive block for removal. The teaching order may introduce one new bus at a time. Keep bus labels separate from array order. The reference transformation uses real C. The base calculator takes line-line kV and three-phase MVA for a single voltage level. Each step is algebraic. There is no time integration, nonlinear constant-power load, regulator, transient fault or large-system performance model.

Checks use direct Y assembly and unit solves, constrained nodal equations for a loaded port, voltage and power identities, and a series/parallel reduction. Reject floating nodes, invalid mutual reactances, singular updates and inadmissible inputs before displaying results.

## Calculation paths

- `src/simulations/impedance.ts` contains the incremental changes, two-terminal solve, selected-column solve, reference change and independent reduction. It uses complex arithmetic and matrix operations from Chapter 7. The editor reuses its topology and sign conventions. The independent test vector is separate from the actual injected currents at the buses. Zero phasors have no displayed angle.
- With b = eₖ − eⱼ and e₀ = 0, compute h = Zb, Zth = bᵀh and E = bᵀV⁰. For an added external impedance z, Ib = E/(Zth+z), V = V⁰ − h Ib. Check the result against the augmented linear system with block rows [Y,b] and [bᵀ,−z], and right side [I⁰,0]. This check works for a short without dividing by z. Complex power uses the actual terminal voltage difference and the conjugate of Ib.
- For a new bus attached to k, append column Z[:,k], its transpose and Zkk + z. A reference endpoint contributes zeros. For an existing pair update Z by subtracting hhᵀ/(Zth + z). Swapping the endpoints reverses the column and leaves the outer product unchanged. Uncoupled removal uses a parallel negative impedance. Each run starts from the same four-bus network. The controls allow any existing endpoint in cases 2 and 3, or any ordered pair of distinct existing buses in case 4. Only the active controls are included in the pinned description and CSV. The independent lines d, a, e, f and g are removable individually. Removing a or g opens a shunt while keeping its Norton current injection. Use §8.7 for the coupled removal method. In the builder an independent set of admittance stamps is reassembled after each branch, including the single-bus case.
- For cases 5–7 use α = ZM/Za and F(v) = vp − α(vm − vn). For removal in case 8 let Ya,YM be the first row of the inverse of the coupled primitive impedance block. Use F(v) = vp − ZM[Ya(vm − vn) + YM(vp − vk)]. In each case apply F to each original column to obtain row q, transpose to get the column, and apply F to that column. For the final diagonal add Zb − αZM on insertion or subtract Zb + Ya ZM² on removal. Cases 7 and 8 impose Vq − Vk = 0 using a difference row and column before reduction.
- The five-bus calculation uses triangular solves of Yz = eₘ − eₙ, without constructing the full bus impedance matrix. The current coordinates obey I = C I′ in the reference lab. Replacing row k of the identity by −1 throughout gives a real C, so V′ = CᵀV and Z′ = CᵀZC. The former reference current follows from KCL. The check swaps actual endpoint labels, reconstructs Y and compares the inverse and every branch voltage drop. No arbitrary complex change of coordinates is assumed.
- The denominator cutoff is 10⁻¹¹ times max(1, scale), with scale equal to the sum of terminal and branch impedance magnitudes for the port or the infinity norm of the augmented matrix for a reduction. The matrix and editor guards in [Chapter 7](ADMITTANCE.md) still apply. The LU exercise uses positive bounded reactances and a residual guard of 10⁻⁹ pu. No clipping of a resonant solution is used.
- Network tables, diagrams, comparison and CSV use the same computed state. Construction and LU steps reveal intermediate results. Summary metrics refer to the completed calculation. CSV includes separate real and imaginary columns and, for the direct construction, bus orders at each stage. Step number is independent of physical time.

## Numerical comparisons

Limits for the printed results are absolute per entry. The unrounded cross-checks in `tests/impedance.test.ts` use 10⁻¹¹ by default for complex magnitudes, maximum vector differences or matrix infinity norms.

| Example | Calculation and validation |
| --- | --- |
| 8.1 | With −j5 pu across 4–0, Zth = j0.698897796 pu. Ib = 0.2205644972∠69.253396° pu. Printed comparison limits are 5×10⁻⁶ pu and 5×10⁻⁵°. Q of the capacitor is −0.243243487 pu. |
| 8.2 | Magnitudes of ΔV are 0.14044964, 0.14155467, 0.12155358, 0.15415204 pu at −20.746604°. Resulting magnitudes are 1.10939849, 1.10881667, 1.12072404, 1.10282249 pu. Limits are 5×10⁻⁶ for increments, 2×10⁻⁵ pu and 0.0001° for final phasors. The direct constrained solve differs by at most 5.56×10⁻¹⁷ pu. |
| 8.3 | Temporary diagonal −j4.30110220. Updated Z₁₁ = j0.82555620, Z₄₄ = j0.81246360 pu. The full printed matrix is matched within 10⁻⁵ pu. Direct Y rebuild differs by 2.23×10⁻¹⁵ pu or less. The voltage result agrees with 8.2. |
| 8.4 | Branches 1–6 use cases 1,2,2,3,2,4. Closing pivots are j3.15 and j0.67420635 pu. All stages were compared with direct stamps, maximum matrix difference 2.11×10⁻¹⁵ pu. The final printed matrix agrees within 6×10⁻⁶ pu per entry. Alternate order 4,5,6,3,2,1 gives the same final matrix after reordering both axes. |
| 8.5 | The parallel paths between 2 and 3 have equivalent j0.17931034 pu. Series and parallel reduction gives Z₁₁ = j0.71659800 pu within 5×10⁻⁶ pu of the printed result. At the supplementary 230 kV, 100 MVA base this is j379.08034138 Ω. |
| 8.6 | Injection at 4 and withdrawal at 5 give x₄ = j0.26002445 and x₅ = −j0.1125. Substitution yields z₄ = j0.15, z₅ = −j0.1125, so Zth = j0.2625 pu. Verified against the four series reactances and the difference of two single-column solves. |
| 8.7 | At Xa = Xb = 0.25, Xm = 0.15 pu, Zqq = j0.83090053 and the closing pivot is j0.29370218. Z₁₁ becomes j0.69889780 pu. Temporary row tolerance 10⁻⁵ and final matrix tolerance 6×10⁻⁶ pu. The reference check uses Chapter 7 buses [3,1,4,2] for Chapter 8 buses [1,2,3,4]. |

### Independent branch removal in §8.3

A second check opens the selected branch in the original network and rebuilds Y. Reconnecting the same branch by its positive impedance must also reproduce the original matrix. The current sources remain fixed, so opening one of the two shunts can cause a substantial voltage rise.

| Branch | Buses | Case | Im Z′₄₄ (pu) | Magnitude V′₄ (pu) | Matrix difference from rebuilt Y (pu) |
| --- | --- | ---: | ---: | ---: | ---: |
| d | 2–1 | 4 | 0.699339 | 0.948531 | 1.78×10⁻¹⁵ |
| a | 3–0 | 3 | 1.250000 | 1.946176 | 6.88×10⁻¹⁵ |
| e | 4–2 | 4 | 0.749075 | 0.933397 | 4.33×10⁻¹⁵ |
| f | 4–1 | 4 | 0.714756 | 0.943726 | 5.55×10⁻¹⁶ |
| g | 4–0 | 3 | 1.585227 | 2.151757 | 4.00×10⁻¹⁵ |

**ตรวจกรณีปลด a ด้วยกฎกระแสของเคอร์ชอฟฟ์** เมื่อเหลือ g เพียงเส้นเดียวที่ต่อถึงบัสอ้างอิง กระแสฉีดทุกบัสต้องไหลกลับทาง g ผลรวมจากบัส 3 กับ 4 เท่ากับ 1∠−90° + 0.68∠−135° pu คูณด้วย j1.25 จะได้ V′₄ ≈ 1.946176∠−17.98883° pu หากฉีดกระแสหนึ่งหน่วยที่บัสใดก็ได้เพียงบัสเดียว กระแสที่ g ยังเท่ากับหนึ่งหน่วย ดังนั้นทุกช่องในแถวที่ 4 ของ Z′ ต้องเท่ากับ j1.25 pu เมื่อปลด g แทน a เหตุผลเดียวกันใช้ได้กับแถวที่ 3 แบบทดสอบตรวจทั้งสองแถวและเฟเซอร์จากแหล่งจริง

The largest matrix infinity norm after reinsertion was 5.56×10⁻¹⁶ pu or less. The same test covers all four endpoints for a free bus or shunt and the twelve ordered nonreference pairs with a 0.12 − j0.35 pu branch. The coupled pair and unknown branch IDs are rejected by the independent removal function.

### Printed precision and independent checks

The printed L₅₅ in Example 8.6 on p. 309 / PDF 335 is −j0.195604. The actual branch path from 5 to the reference gives Z₅₅ = j(0.05 + 0.0625 + 5) = j5.1125. With the last column unit right-hand side and U diagonal equal to one, L₅₅ must be 1/Z₅₅ = −j0.1955990220. The discrepancy is 4.98×10⁻⁶, recorded with a separate 5×10⁻⁶ printed tolerance. The independent path calculation, LU reconstruction, final answer and residual are checked at the tighter algebraic limit. No rounded factor from the scan is used as a solver input.

- A supplementary two-node resistive circuit on unit bases has 2 Ω and 3 Ω to reference and a 1 A source at the first bus. The open voltage is 2 V and terminal resistance is 5 Ω. For 0, 1 and 5 Ω between buses the current is 2/(5+R) A. Reversing the port reverses current without changing bus voltages.
- Tests cover both orientations of each nonreference pair, grounded ports, nonzero resistance, positive and negative mutual signs, zero coupling and unequal self reactances. A reference change with R of d = 0.02 pu preserves S = 0.00001600302 + j1.55204512504 pu. All four reference choices pass the same drop and power checks.
- Invalid bus pairs, opening a sole connection to ground, cancellation at resonance, zero branch impedance in matrix updates, perfect coupling, nonfinite data, unknown or repeated branches in the construction sequence, zero bases and invalid branch order are rejected. The probe can display a floating network's Y without giving a spurious voltage solution.
- Run `npm.cmd test -- tests/impedance.test.ts` to reproduce the model checks, then use the build, browser and offline commands in [README](README.md).

### Extended numerical sweep

A deterministic sweep of 1,088 scenarios uses a separate absolute tolerance of 10⁻⁹ to include cancellation for dissimilar impedances, a small denominator near resonance and long paths to the reference. It supplements the tighter default comparisons above.

| Network variation | Cases | Maximum observed deviation |
| --- | ---: | --- |
| Four mutual cases with varying self reactances and signed Xm | 320 | 1.37×10⁻¹¹ pu in matrix infinity norm, largest for case 8 with Xa = 2.95, Xb = 0.03 and Xm ≈ −0.26774 pu |
| Two construction orders and independent series/parallel path | 48 | 1.23×10⁻¹⁵ pu between construction orders and 1.26×10⁻¹³ pu for the path check |
| All ordered ports from each nonreference bus, varying R and X | 320 | 3.66×10⁻¹² pu for voltage/current and 7.39×10⁻¹² pu for power |
| Five-bus single columns and differences with varying series and shunt X | 400 | 5.12×10⁻¹³ pu for maximum current residual |


