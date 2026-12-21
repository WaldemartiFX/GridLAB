const rep = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const path = (d, c = "currentColor", w = 1, f = "none", extra = "") =>
  '<path d="' +
  d +
  '" fill="' +
  f +
  '" stroke="' +
  c +
  '" stroke-width="' +
  w +
  '" stroke-linejoin="round" ' +
  extra +
  "/>";
const line = (x, y, a, b, w = 1, c = "currentColor") =>
  path("M" + x + " " + y + "L" + a + " " + b, c, w);
const circle = (x, y, r, c = "currentColor") =>
  '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>';
const group = (t, s, a = "") =>
  '<g transform="' + t + '" ' + a + ">" + s + "</g>";
const mov = (x, y) => "translate(" + x + " " + y + ")";
const poly = (p, f, w = 1, c = "currentColor") =>
  path("M" + p.join("L") + "Z", c, w, f);
const ellipse = (x, y, rx, ry, f, c = "currentColor", w = 1) =>
  '<ellipse cx="' +
  x +
  '" cy="' +
  y +
  '" rx="' +
  rx +
  '" ry="' +
  ry +
  '" fill="' +
  f +
  '" stroke="' +
  c +
  '" stroke-width="' +
  w +
  '"/>';
function tower() {
  let t = "",
    levels = [
      [0, 2],
      [40, 11],
      [78, 14],
      [116, 17],
      [152, 20],
      [188, 19],
      [225, 28],
      [258, 38],
      [296, 50],
      [350, 69],
    ];
  for (let j = 1; j < levels.length; j++) {
    let [a, u] = levels[j - 1],
      [b, v] = levels[j];
    for (let s of [-1, 1]) {
      t +=
        line(s * u, a, s * v, b, 2.2) +
        line(s * u, a, -s * v, b, 1.25) +
        line(s * u, a, 0, (a + b) / 2, 0.7);
      if (j > 5)
        t += line(s * u, a, s * (v - 16), b, 1.1) + line(s * v, b, 0, a, 0.88);
    }
    if (j < 9) t += line(-v, b, v, b, 1.4);
  }
  for (let s of [-1, 1]) {
    t +=
      path("M0 0L" + s * 38 + " 17L" + s * 7 + " 15", undefined, 1.6) +
      line(s * 36, 16, s * 37, 9, 1.7) +
      circle(s * 37, 9, 2, "#d4ffff");
    t +=
      line(s * 69, 350, s * 37, 307, 1.4) +
      line(s * 37, 307, 0, 296, 1.3) +
      line(s * 37, 307, s * 30, 350, 1.4) +
      line(s * 30, 350, s * 69, 350, 2) +
      line(s * 30, 350, s * 50, 296, 1.5) +
      line(s * 30, 350, 0, 296, 1);
    for (let [i, y] of [57, 110, 163].entries()) {
      let a = s * (79 + i * 12),
        u = s * (12 + i * 4);
      t +=
        path(
          "M" + u + " " + (y - 26) + "L" + a + " " + y + "H" + u + "Z",
          undefined,
          1.9,
        ) +
        line(u, y - 21, a, y, 0.8) +
        line(a, y, a + s * 7, y, 2);
      for (let k = 0; k < 5; k++) {
        let x = u + ((a - u) * k) / 5;
        t +=
          line(x, y - (26 - k * 5.2), x + (a - u) / 5, y, 1) +
          line(x, y, x, y - (26 - k * 5.2), 0.8);
      }
      t +=
        line(a, y, a, y + 24, 1.8) +
        rep(7, (k) =>
          line(a - 4.2, y + 3 + k * 2.65, a + 4.2, y + 3 + k * 2.65, 1.6),
        ) +
        circle(a, y + 24, 3.3, "#cafffc") +
        circle(a, y + 24, 14, "url(#halo)");
    }
  }
  return t;
}
export function drawScene() {
  let defs =
    '<defs><radialGradient id="halo"><stop stop-color="#cfffff"/><stop offset=".22" stop-color="#45ffef" stop-opacity=".85"/><stop offset="1" stop-color="#13e9f6" stop-opacity="0"/></radialGradient><linearGradient id="fade"><stop offset=".3" stop-color="white" stop-opacity="0"/><stop offset=".57" stop-color="white"/></linearGradient><mask id="m"><rect width="1240" height="440" fill="url(#fade)"/></mask><pattern width="44" height="44" patternUnits="userSpaceOnUse" id="sky"><path d="M0 44V0H44" fill="none" stroke="#87dfff" opacity=".16"/></pattern></defs>';
  let t =
    '<rect width="1240" height="440" fill="url(#sky)"/>' +
    rep(55, (i) =>
      circle(
        (i * 137.3) % 1240,
        (i * 91.3) % 400,
        i % 3 ? 0.95 : 1.7,
        "#90ffff88",
      ),
    );
  let terrain = "";
  for (let j = 0; j < 3; j++) {
    let f = (x, k) =>
      298 +
      53 * j +
      k * (3 + j) -
      Math.cos(x * 0.016 + 1.8 * j + k * 0.034) * 24 -
      Math.sin(x * 0.031 + j * 4 + k * 0.05) * 10 -
      Math.cos(x * 0.006) * 21 -
      28 * Math.sin(x * 0.009 + k * 0.054 - j * 2) +
      k * k * 0.06;
    for (let k = 0; k < 22; k++) {
      let d =
        "M0 " +
        f(0, k) +
        rep(156, (i) => "L" + i * 8 + " " + f(i * 8, k).toFixed(1));
      terrain += path(
        d + (k ? "" : "V460H0Z"),
        ["#278694", "#43cbbd", "#46dacc"][j],
        0.7,
        k ? "none" : ["#0b3348", "#0a2f42", "#0b2337"][j],
        'opacity="' + (k ? 0.46 : 0.87) + '"',
      );
    }
    terrain += rep(100, (i) => {
      let x = i * 14;
      return path(
        "M" +
          x +
          " " +
          f(x, 0) +
          rep(22, (k) => {
            let a = x + (x - 880) * k * 0.008;
            return "L" + a.toFixed(1) + " " + f(a, k).toFixed(1);
          }),
        "#51c7ce",
        0.55,
        "none",
        'opacity=".35"',
      );
    });
  }
  t += terrain;
  let towers = [
    [843, 33, 1],
    [1102, 152, 0.48],
    [1214, 205, 0.29],
  ];
  for (let j = 2; j >= 0; j--) {
    let [x, y, r] = towers[j];
    t += group(
      mov(x, y) + " scale(" + r + ")",
      tower(),
      'color="' + ["#8ff7ec", "#63c4cd", "#539bb0"][j] + '"',
    );
  }
  let n = 0;
  for (let s of [-1, 1])
    for (let i of [-1, 0, 1, 2]) {
      let a = i < 0 ? s * 37 : s * (79 + i * 12),
        b = i < 0 ? 9 : 81 + i * 53;
      let pts = [
        [365, -130 + i * 18 + s * 55],
        ...towers.map(([x, y, r]) => [x + a * r, y + b * r]),
        [1300, 228 + b * 0.22],
      ];
      for (let j = 0; j < 4; j++) {
        let [x, y] = pts[j],
          [u, v] = pts[j + 1];
        let d =
          "M" +
          x +
          " " +
          y +
          "Q" +
          (x + u) / 2 +
          " " +
          ((y + v) / 2 + [135, 85, 27, 16][j]) +
          " " +
          u +
          " " +
          v;
        t += path(
          d,
          i < 0 ? "#76b6c7" : "#6beee2",
          j < 2 ? 1.25 : 0.8,
          "none",
          'opacity="' + (i < 0 ? 0.65 : 0.89) + '"',
        );
        if (i >= 0 && j < 3) {
          t +=
            '<g><circle r="12" fill="url(#halo)"/><circle r="2.6" fill="white"/><animateMotion path="' +
            d +
            '" begin="-' +
            ++n * 1.71 +
            's" dur="' +
            [5.3, 3.7, 2.8][j] +
            's" repeatCount="indefinite"/></g>';
        }
      }
    }
  t += rep(12, (i) => {
    let x = 480 + i * 72,
      y = 378 + Math.sin(i * 1.6) * 49;
    return circle(x, y, 10, "url(#halo)") + circle(x, y, 1.8, "white");
  });
  return defs + '<g mask="url(#m)">' + t + "</g>";
}

function wave() {
  let t =
    rep(9, (i) => line(0, 16 + 18 * i, 400, 16 + 18 * i, 0.45, "#55acb433")) +
    line(0, 90, 400, 90, 0.8, "#607c9477");
  for (let i = 0; i < 3; i++) {
    let c = ["#008f88", "#367be0", "#0abca5"][i],
      f = (x) => 90 - 48 * Math.sin(x / 36 + (2 * Math.PI * i) / 3 - 1);
    t += path(
      "M0 " + f(0) + rep(201, (k) => "L" + 2 * k + " " + f(k * 2).toFixed(2)),
      c,
      2.45,
    );
    let x = 93 + i * 76;
    t += circle(x, f(x), 5, c) + circle(x, f(x), 2, "white");
  }
  return t;
}
function transformer() {
  let t = ellipse(196, 140, 97, 20, "#6166bb21", "none");
  function box(
    x,
    y,
    w,
    h,
    d,
    top = "#f3f5ff",
    front = "#b5bef7",
    side = "#8b93e8",
  ) {
    let a = w * 0.24,
      b = d * 0.41;
    return (
      poly(
        [
          [x, y],
          [x + w, y + a],
          [x + w, y + a + h],
          [x, y + h],
        ],
        front,
      ) +
      poly(
        [
          [x + w, y + a],
          [x + w + d, y + a - b],
          [x + w + d, y + a - b + h],
          [x + w, y + a + h],
        ],
        side,
      ) +
      poly(
        [
          [x, y],
          [x + d, y - b],
          [x + d + w, y + a - b],
          [x + w, y + a],
        ],
        top,
      )
    );
  }
  t += box(122, 107, 111, 8, 48) + box(127, 47, 101, 61, 44);
  for (let i = 0; i < 15; i++) t += box(132 + i * 6.3, 57 + i * 1.51, 3, 45, 4);
  for (let i = 0; i < 8; i++) t += box(229 + i * 5, 78 - i * 2.05, 4, 45, 3);
  t += box(120, 44, 113, 6, 50);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 2; j++) {
      let x = 145 + i * 31 + j * 20,
        y = 45 + i * 7 - j * 9;
      t +=
        ellipse(x, y, 9, 3, "#939dde") +
        path("M" + x + " " + y + "v-" + (18 + 9 * j), undefined, 6) +
        rep(j ? 5 : 3, (k) => ellipse(x, y - 4 - k * 4, 6.4, 2, "#e8edff")) +
        ellipse(x, y - 18 - 9 * j, 3, 1.6, "#fff");
    }
  t +=
    poly(
      [
        [212, 111],
        [201, 126],
        [222, 131],
      ],
      "#fff3aa",
    ) + path("M213 117l-4 5h5l-3 5", undefined, 1.6);
  return group(mov(1, 16), t);
}
function machine() {
  let t = ellipse(194, 151, 94, 12, "#c7612330", "none");
  function cyl(x, y, w, r, f, b) {
    return (
      path(
        "M" + x + " " + (y - r) + "h" + w + "v" + r * 2 + "h-" + w + "Z",
        "currentColor",
        1.3,
        b,
      ) + ellipse(x, y, r * 0.52, r, f, undefined, 1.3)
    );
  }
  t += poly(
    [
      [139, 112],
      [244, 112],
      [263, 147],
      [134, 147],
    ],
    "#e59a60",
  );
  t +=
    ellipse(252, 88, 28, 54, "#fdba7e") +
    cyl(178, 88, 74, 54, "#ffe0b5", "#fbac6b");
  for (let i = 0; i < 14; i++) {
    let z = 34 + i * 8,
      x = 178 + Math.sqrt(Math.max(0, 54 * 54 - (z - 88) ** 2)) * 0.52;
    t +=
      line(x, z, x + 68, z, 2.1) +
      line(x, z + 2, x + 68, z + 2, 1.5, "#ffe1be");
  }
  t +=
    cyl(158, 88, 22, 56, "#fff2dd", "#ffce99") +
    ellipse(158, 88, 25, 48, "#984b2c");
  for (let i = 0; i < 20; i++) {
    let a = (i * Math.PI) / 10;
    t += line(
      158 + Math.cos(a) * 22,
      88 + Math.sin(a) * 43,
      158 + Math.cos(a) * 16,
      88 + Math.sin(a) * 31,
      4.6,
      "#ffad62",
    );
  }
  t +=
    ellipse(158, 88, 15, 29, "#ffdaa3") +
    cyl(104, 88, 53, 11, "#fff2d7", "#f9bb80") +
    line(105, 82, 156, 82, 3, "#fff4d4");
  t += path(
    "M184 34v-14h36v14M184 20l7-6h37v17l-8 3V20l8-6",
    undefined,
    1.5,
    "#ffd19c",
  );
  return group("rotate(-10 200 90)", t);
}
function other(id) {
  let t = "";
  if (id === 5)
    return rep(
      2,
      (i) =>
        rep(5, (j) =>
          ellipse(
            150 + 100 * i,
            94,
            14 + j * 8,
            14 + j * 8,
            "none",
            undefined,
            1.5 - j * 0.2,
          ),
        ) +
        circle(150 + 100 * i, 94, 11) +
        path(
          "M" + (144 + 100 * i) + " 94h12" + (i ? "" : "m-6 -6v12"),
          "white",
          2,
        ),
    );
  if (id === 6)
    return (
      rep(3, (j) =>
        path(
          "M0 " +
            (64 + j * 24) +
            " Q120 " +
            (132 + j * 26) +
            " 200 " +
            (64 + j * 24) +
            " T400 " +
            (64 + j * 24),
          undefined,
          1.8,
        ),
      ) + rep(2, (i) => line(75 + i * 250, 48, 75 + i * 250, 152, 4))
    );
  if (id === 7 || id === 8) {
    let n = id === 7 ? 4 : 3;
    return group(
      mov(132, 38),
      path("M6 0H0V112H6 M130 0H136V112H130", undefined, 2.5) +
        rep(n * n, (j) => {
          let x = j % n,
            y = Math.floor(j / n);
          return (
            '<rect x="' +
            (10 + (x * 120) / n) +
            '" y="' +
            (6 + (y * 104) / n) +
            '" width="' +
            (120 / n - 4) +
            '" height="' +
            (104 / n - 4) +
            '" rx="3" fill="currentColor" opacity="' +
            (x === y ? 0.85 : 0.18 + 0.14 * ((x + y) % 3)) +
            '"/>'
          );
        }),
    );
  }
  if (id === 10 || id === 12)
    return (
      rep(
        3,
        (i) =>
          line(53, 55 + 31 * i, 347, 55 + 31 * i, 2) +
          circle(53, 55 + 31 * i, 4) +
          circle(347, 55 + 31 * i, 4),
      ) +
      (id === 10
        ? line(223, 55, 223, 117, 3)
        : path("M223 117V142m-13 0h26m-21 6h16m-12 6h8", undefined, 2)) +
      path("M211 33L163 96H193L174 148L238 74H205Z", undefined, 2, "#ffdb74")
    );
  if (id === 13 || id === 15 || id === 16) {
    let curve =
      id === 13
        ? (x) => 135 - 94 * x * x
        : id === 15
          ? (x) => 139 - 95 * x
          : (x) => 97 + 43 * Math.cos(14 * x) * Math.exp(-x);
    return (
      path("M95 39V145H315", undefined, 1.5) +
      path(
        rep(
          101,
          (j) => (j ? "L" : "M") + (100 + j * 2.1) + " " + curve(j / 100),
        ),
        undefined,
        3,
      ) +
      (id === 15
        ? rep(18, (k) =>
            circle(100 + k * 12, curve(k / 17) + 14 * Math.sin(39 * k), 3.6),
          )
        : id === 13
          ? path("M100 115Q256 114 310 21", undefined, 1.5)
          : line(95, 97, 315, 97, 1))
    );
  }
  if (id === 4)
    return (
      group("translate(201 19) scale(.4)", tower()) +
      rep(3, (i) =>
        path(
          "M0 " +
            i * 23 +
            "Q100 " +
            (80 + i * 20) +
            " 170 " +
            (51 + i * 21) +
            "M230 " +
            (51 + i * 21) +
            "Q300 " +
            (103 + i * 14) +
            " 400 " +
            i * 23,
        ),
      )
    );
  if ([10, 11, 12].includes(id))
    return (
      rep(3, (i) =>
        group(
          "rotate(" + i * (id === 11 ? 120 : 98) + " 200 90)",
          line(200, 90, 200, 24, 2.5) + circle(200, 24, 5),
        ),
      ) +
      ellipse(200, 90, 66, 66, "none") +
      ellipse(200, 90, 48, 48, "none", undefined, 0.5)
    );
  let pts = [
    [109, 110],
    [161, 46],
    [240, 59],
    [285, 121],
    [202, 137],
    [200, 88],
  ];
  return (
    rep(6, (i) => {
      let a = pts[i],
        b = pts[(i + 1) % 6],
        d = pts[(i + id) % 6];
      return line(...a, ...b, 1.8) + line(...a, ...d, 1.2);
    }) + pts.map((p) => circle(...p, 9) + circle(...p, 5, "white")).join("")
  );
}
export function art(id) {
  let [shade, pen] = [
    ["#d5f6f3", "#00786f"],
    ["#e8e9ff", "#414698"],
    ["#ffead5", "#914525"],
    ["#dceeff", "#22649a"],
  ][(id - 1) % 4];
  return (
    '<div class="art" style="--shade:' +
    shade +
    ";--pen:" +
    pen +
    ';background-image:linear-gradient(#456b8d0d 1px,transparent 1px),linear-gradient(90deg,#456b8d0d 1px,transparent 1px);background-size:22px 22px"><svg viewBox="0 0 400 180" aria-hidden="true">' +
    (id === 1
      ? wave()
      : id === 2
        ? transformer()
        : id === 3
          ? machine()
          : other(id)) +
    "</svg></div>"
  );
}
