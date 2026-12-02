import assert from "node:assert";
import {it} from "vitest";
import {Delaunay} from "../src/index.js";

// 四盏灯按题目编号排列：
// 第一盏 A=(0,0)，第二盏 B=(8,0)，第三盏 C=(8,8)，第四盏 D=(0,12)。
const A = [0, 0];
const B = [8, 0];
const C = [8, 8];
const D = [0, 12];
const lamps = [A, B, C, D];

// 两个会合点是共用边 A-C 两侧 Delaunay 三角形的外接圆心。
const markOne = [4, 4]; // 第一块 C-B-A
const markTwo = [2, 6]; // 第二块 A-D-C

const d2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
const distance = (p, q) => Math.sqrt(d2(p, q));
const midpoint = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
const pointEqual = (p, q, epsilon = 1e-10) =>
  Math.abs(p[0] - q[0]) <= epsilon && Math.abs(p[1] - q[1]) <= epsilon;
const assertPoint = (actual, expected) => {
  assert.strictEqual(actual.length, expected.length);
  for (let i = 0; i < expected.length; ++i) {
    assert.ok(
      Math.abs(actual[i] - expected[i]) <= 1e-10,
      `expected coordinate ${expected[i]}, got ${actual[i]}`
    );
  }
};

function signedTwiceArea(polygon) {
  let sum = 0;
  for (let i = 0; i < polygon.length; ++i) {
    const [x1, y1] = polygon[i];
    const [x2, y2] = polygon[(i + 1) % polygon.length];
    sum += x1 * y2 - y1 * x2;
  }
  return sum;
}

const area = polygon => Math.abs(signedTwiceArea(polygon)) / 2;

// 独立于 d3-delaunay 的三角形外接圆心公式，用于交叉核对库结果。
function circumcenter(p1, p2, p3) {
  const [x1, y1] = p1;
  const [x2, y2] = p2;
  const [x3, y3] = p3;
  const denominator =
    2 * (x1 * (y2 - y3) + x2 * (y3 - y1) + x3 * (y1 - y2));
  const s1 = x1 * x1 + y1 * y1;
  const s2 = x2 * x2 + y2 * y2;
  const s3 = x3 * x3 + y3 * y3;
  return [
    (s1 * (y2 - y3) + s2 * (y3 - y1) + s3 * (y1 - y2)) / denominator,
    (s1 * (x3 - x2) + s2 * (x1 - x3) + s3 * (x2 - x1)) / denominator
  ];
}

const delaunay = Delaunay.from(lamps);
const voronoi = delaunay.voronoi([0, 0, 12, 12]);

it("外圈按第一→第四→第三→第二闭合，鞋带面积是 80", () => {
  const outer = [A, D, C, B];

  assert.deepStrictEqual(
    outer.map((p, i) => {
      const q = outer[(i + 1) % outer.length];
      return p[0] * q[1] - p[1] * q[0];
    }),
    [0, -96, -64, 0]
  );
  assert.strictEqual(signedTwiceArea(outer), -160);
  assert.strictEqual(area(outer), 80);

  // 四个顶点按同一顺时针次序排列，所有相邻边的叉积都为负。
  const turns = outer.map((p, i) => {
    const q = outer[(i + 1) % outer.length];
    const r = outer[(i + 2) % outer.length];
    return (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]);
  });
  assert.deepStrictEqual(turns, [-96, -64, -64, -96]);

  assert.deepStrictEqual([...delaunay.hull], [0, 3, 2, 1]);
});

it("沿共用边 A-C 分出的两块面积是 32 和 48，且重新铺满外圈", () => {
  const firstBlock = [C, B, A];
  const secondBlock = [A, D, C];

  assert.strictEqual(signedTwiceArea(firstBlock), -64);
  assert.strictEqual(area(firstBlock), 32);
  assert.strictEqual(signedTwiceArea(secondBlock), -96);
  assert.strictEqual(area(secondBlock), 48);
  assert.strictEqual(area(firstBlock) + area(secondBlock), 80);

  assert.deepStrictEqual([...delaunay.triangles], [2, 1, 0, 0, 3, 2]);
  const libraryAreas = [0, 1].map(triangle => {
    const indices = [0, 1, 2].map(k => delaunay.triangles[triangle * 3 + k]);
    return area(indices.map(i => lamps[i]));
  });
  assert.deepStrictEqual(libraryAreas, [32, 48]);
});

it("两个会合点就是两块 Delaunay 三角形的外接圆心", () => {
  assertPoint(circumcenter(C, B, A), markOne);
  assertPoint(circumcenter(A, D, C), markTwo);
  assert.deepStrictEqual(Array.from(voronoi.circumcenters), [4, 4, 2, 6]);

  // 三角形顺序与 circumcenters 的两组坐标一一对应。
  assertPoint(
    [voronoi.circumcenters[0], voronoi.circumcenters[1]],
    markOne
  );
  assertPoint(
    [voronoi.circumcenters[2], voronoi.circumcenters[3]],
    markTwo
  );
});

it("第一会合点 (4,4) 到第一、二、三盏的平方距离都是 32", () => {
  assert.deepStrictEqual(
    [A, B, C, D].map(lamp => d2(markOne, lamp)),
    [32, 32, 32, 80]
  );
  assert.strictEqual(d2(markOne, D) - 32, 48);

  // 它是共用边 A-C 的中点，也是直角三角形 C-B-A 的斜边中点。
  assert.ok(pointEqual(midpoint(A, C), markOne));
  assert.strictEqual(d2(A, markOne), 32);
  assert.strictEqual(d2(markOne, C), 32);
  assert.strictEqual(d2(A, C), 128);
});

it("第二会合点 (2,6) 到第一、三、四盏的平方距离都是 40", () => {
  assert.deepStrictEqual(
    [A, B, C, D].map(lamp => d2(markTwo, lamp)),
    [40, 72, 40, 40]
  );
  assert.strictEqual(d2(markTwo, B) - 40, 32);

  // 由到 A、D 等距可得 y=6；再由到 A、C 等距可得 x+y=8，所以 x=2。
  assert.strictEqual(markTwo[1], 6);
  assert.strictEqual(
    (markTwo[1] - A[1]) ** 2,
    (markTwo[1] - D[1]) ** 2
  );
  assert.strictEqual(d2(markTwo, A) - d2(markTwo, D), 0);
  assert.strictEqual(d2(markTwo, A) - d2(markTwo, C), 0);
});

it("两个会合点都不是题目所排除的重心或第二块边中点", () => {
  const centroidOne = [
    (C[0] + B[0] + A[0]) / 3,
    (C[1] + B[1] + A[1]) / 3
  ];
  const centroidTwo = [
    (A[0] + D[0] + C[0]) / 3,
    (A[1] + D[1] + C[1]) / 3
  ];

  assert.deepStrictEqual(centroidOne.map(value => Number(value.toFixed(4))), [5.3333, 2.6667]);
  assert.deepStrictEqual(centroidTwo.map(value => Number(value.toFixed(4))), [2.6667, 6.6667]);

  assert.ok(!pointEqual(markOne, centroidOne));
  assert.ok(!pointEqual(markTwo, centroidTwo));
  assert.ok(Math.abs((centroidOne[0] - markOne[0]) - 4 / 3) < 1e-12);
  assert.ok(Math.abs((markOne[1] - centroidOne[1]) - 4 / 3) < 1e-12);
  assert.ok(Math.abs((centroidTwo[0] - markTwo[0]) - 2 / 3) < 1e-12);
  assert.ok(Math.abs((centroidTwo[1] - markTwo[1]) - 2 / 3) < 1e-12);

  const midpointAD = midpoint(A, D);
  const midpointDC = midpoint(D, C);
  const midpointCA = midpoint(C, A);
  assert.deepStrictEqual([midpointAD, midpointDC, midpointCA], [[0, 6], [4, 10], [4, 4]]);
  assert.ok(pointEqual(midpointCA, markOne));
  for (const edgeMidpoint of [midpointAD, midpointDC, midpointCA]) {
    assert.ok(!pointEqual(markTwo, edgeMidpoint));
  }
});

it("两个会合点位于共用边的垂直平分线上，且间距平方为 8", () => {
  const sharedEdge = [C[0] - A[0], C[1] - A[1]];
  const centersDelta = [markTwo[0] - markOne[0], markTwo[1] - markOne[1]];

  assert.strictEqual(
    sharedEdge[0] * centersDelta[0] + sharedEdge[1] * centersDelta[1],
    0
  );
  assert.strictEqual(markOne[0] + markOne[1], 8);
  assert.strictEqual(markTwo[0] + markTwo[1], 8);
  assert.deepStrictEqual(
    [Math.abs(markTwo[0] - markOne[0]), Math.abs(markTwo[1] - markOne[1])],
    [2, 2]
  );
  assert.strictEqual(d2(markOne, markTwo), 8);
  assert.strictEqual(40 - 32, 8);
});

it("分段平方和不等于整段平方是正常的：可加的是长度而不是平方", () => {
  assert.strictEqual(d2(A, markOne) + d2(markOne, C), 64);
  assert.strictEqual(d2(A, C), 128);
  assert.ok(
    Math.abs(distance(A, markOne) + distance(markOne, C) - distance(A, C)) < 1e-12
  );
});
