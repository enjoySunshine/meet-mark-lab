// 复核“四盏灯、两个会合点”的手算结果。
// 运行：node verify/meet-marks.mjs
//
// 灯号与坐标：
//   第一盏 A = (0, 0)
//   第二盏 B = (8, 0)
//   第三盏 C = (8, 8)
//   第四盏 D = (0, 12)
// 外圈顺序：A -> D -> C -> B -> A；共用剖分边：A-C。

import {Delaunay} from "../src/index.js";

const A = [0, 0];
const B = [8, 0];
const C = [8, 8];
const D = [0, 12];
const lamps = [A, B, C, D];
const names = ["第一盏", "第二盏", "第三盏", "第四盏"];
const markOne = [4, 4];
const markTwo = [2, 6];

let failures = 0;
function check(condition, message) {
  console.log(`${condition ? "✓" : "✗"} ${message}`);
  if (!condition) failures += 1;
}

const d2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
const distance = (p, q) => Math.sqrt(d2(p, q));
const midpoint = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];

function crossTerm(p, q) {
  return p[0] * q[1] - p[1] * q[0];
}

function signedDoubleArea(polygon) {
  return polygon.reduce((sum, p, i) => sum + crossTerm(p, polygon[(i + 1) % polygon.length]), 0);
}

function area(polygon) {
  return Math.abs(signedDoubleArea(polygon)) / 2;
}

function printDistanceRow(label, point, lampIndices) {
  const values = lampIndices.map(i => `${names[i]}=${d2(point, lamps[i])}`);
  console.log(`  ${label} (${point.join(",")}): ${values.join("，")}`);
}

console.log("=== 1. 外圈鞋带面积 ===");
const outer = [A, D, C, B];
const outerTerms = outer.map((p, i) => crossTerm(p, outer[(i + 1) % outer.length]));
console.log("  各叉积项:", outerTerms.join(", "));
console.log("  有向双倍面积:", signedDoubleArea(outer), " 面积:", area(outer));
check(outerTerms.join(",") === "0,-96,-64,0", "外圈四个叉积项依次为 0、-96、-64、0");
check(signedDoubleArea(outer) === -160, "叉积和为 -160");
check(area(outer) === 80, "外圈面积为 80");

console.log("\n=== 2. 两块三角形面积 ===");
const firstBlock = [C, B, A];
const secondBlock = [A, D, C];
console.log("  第一块 C-B-A 叉积项:", firstBlock.map((p, i) => crossTerm(p, firstBlock[(i + 1) % 3])).join(", "));
console.log("  第一块面积:", area(firstBlock));
console.log("  第二块 A-D-C 叉积项:", secondBlock.map((p, i) => crossTerm(p, secondBlock[(i + 1) % 3])).join(", "));
console.log("  第二块面积:", area(secondBlock));
check(area(firstBlock) === 32, "第一块面积为 32");
check(area(secondBlock) === 48, "第二块面积为 48");
check(area(firstBlock) + area(secondBlock) === 80, "32 + 48 = 80，两块加回外圈");

console.log("\n=== 3. 用项目自带 Delaunay/Voronoi 交叉核对 ===");
const delaunay = Delaunay.from(lamps);
const voronoi = delaunay.voronoi([0, 0, 12, 12]);
console.log("  Delaunay hull 下标:", [...delaunay.hull].join(", "), "（对应 A,D,C,B）");
console.log("  Delaunay triangles:", [...delaunay.triangles].join(", "));
console.log("  Voronoi circumcenters:", Array.from(voronoi.circumcenters).join(", "));
check([...delaunay.hull].join(",") === "0,3,2,1", "凸包次序正是第一→第四→第三→第二");
check([...delaunay.triangles].join(",") === "2,1,0,0,3,2", "剖分正是 C-B-A 与 A-D-C 两块");
check(Array.from(voronoi.circumcenters).join(",") === "4,4,2,6", "库算出的两个外接圆心是 (4,4)、(2,6)");

console.log("\n=== 4. 第一会合点 (4,4) 的平方距离 ===");
printDistanceRow("到四盏灯", markOne, [0, 1, 2, 3]);
check([0, 1, 2].every(i => d2(markOne, lamps[i]) === 32), "到第一、二、三盏的平方距离都是 32");
check(d2(markOne, D) === 80, "到第四盏的平方距离是 80");
check(d2(markOne, D) - 32 === 48, "80 - 32 = 48");
check(midpoint(A, C).every((v, i) => v === markOne[i]), "(4,4) 是共用边 A-C 的中点");

console.log("\n=== 5. 第二会合点 (2,6) 的平方距离 ===");
printDistanceRow("到四盏灯", markTwo, [0, 1, 2, 3]);
check([0, 2, 3].every(i => d2(markTwo, lamps[i]) === 40), "到第一、三、四盏的平方距离都是 40");
check(d2(markTwo, B) === 72, "到第二盏的平方距离是 72");
check(d2(markTwo, B) - 40 === 32, "72 - 40 = 32");

console.log("\n=== 6. 重心与边中点排除 ===");
const centroidOne = [(C[0] + B[0] + A[0]) / 3, (C[1] + B[1] + A[1]) / 3];
const centroidTwo = [(A[0] + D[0] + C[0]) / 3, (A[1] + D[1] + C[1]) / 3];
console.log("  第一块重心:", centroidOne.map(v => v.toFixed(4)).join(", "), "（四位小数）");
console.log("  第二块重心:", centroidTwo.map(v => v.toFixed(4)).join(", "), "（四位小数）");
check(centroidOne.map(v => Number(v.toFixed(4))).join(",") === "5.3333,2.6667", "第一块重心不是 (4,4)");
check(centroidTwo.map(v => Number(v.toFixed(4))).join(",") === "2.6667,6.6667", "第二块重心不是 (2,6)");
const edgeMidpointsTwo = [midpoint(A, D), midpoint(D, C), midpoint(C, A)];
console.log("  第二块三边中点:", edgeMidpointsTwo.map(p => p.join(",")).join("；"));
check(edgeMidpointsTwo.some(p => p[0] === markTwo[0] && p[1] === markTwo[1]) === false, "(2,6) 不是第二块任一边的中点");
check(edgeMidpointsTwo[2][0] === 4 && edgeMidpointsTwo[2][1] === 4, "(4,4) 是共用边 A-C 的中点");

console.log("\n=== 7. 共用边与两个会合点的几何关系 ===");
console.log("  A-C 平方长度:", d2(A, C));
console.log("  A-(4,4) 平方长度:", d2(A, markOne), "；(4,4)-C 平方长度:", d2(markOne, C));
console.log("  两段长度之和:", distance(A, markOne) + distance(markOne, C), "；整段长度:", distance(A, C));
check(d2(A, C) === 128, "共用边平方长度为 128");
check(d2(A, markOne) + d2(markOne, C) === 64, "两段平方和为 64（平方量本身不可加）");
check(Math.abs(distance(A, markOne) + distance(markOne, C) - distance(A, C)) < 1e-12, "两段实际长度之和等于整段长度");

const delta = [markTwo[0] - markOne[0], markTwo[1] - markOne[1]];
const sharedDirection = [C[0] - A[0], C[1] - A[1]];
console.log("  两会合点差:", delta.join(","), "；平方距离:", d2(markOne, markTwo));
console.log("  共用边方向与会合点连线点积:", sharedDirection[0] * delta[0] + sharedDirection[1] * delta[1]);
check(Math.abs(delta[0]) === 2 && Math.abs(delta[1]) === 2, "横向、纵向差的绝对值都是 2");
check(d2(markOne, markTwo) === 8, "两个会合点的平方距离为 8");
check(sharedDirection[0] * delta[0] + sharedDirection[1] * delta[1] === 0, "会合点连线垂直于共用边");
check(markOne[0] + markOne[1] === 8 && markTwo[0] + markTwo[1] === 8, "两点都在垂直平分线 x+y=8 上");
check(40 - 32 === d2(markOne, markTwo), "外接半径平方差 40-32=8，等于会合点平方距离");

console.log(`\n结果：${failures === 0 ? "全部核对通过" : `${failures} 项核对失败`}`);
if (failures > 0) process.exit(1);
