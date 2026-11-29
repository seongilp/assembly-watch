/**
 * 베이크 데이터 건전성 검사 CLI — 작업 트리(방금 생성) vs git HEAD(직전 스냅샷).
 * 문제가 있으면 exit 1 → 자동 갱신 워크플로가 커밋·배포를 멈춘다.
 *
 *   node scripts/check-data.mjs
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkData } from "./lib/check-data.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS = "server/assets";

const fromDisk = (name) => readFileSync(join(root, ASSETS, name), "utf8");
const fromHead = (name) =>
  execFileSync("git", ["show", `HEAD:${ASSETS}/${name}`], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });

function snapshot(read) {
  const stats = JSON.parse(read("stats.json"));
  const votes = JSON.parse(read("votes-list.json"));
  const members = JSON.parse(read("members.json"));
  const bills = JSON.parse(read("bills-recent.json"));
  return {
    stats,
    votesCount: votes.length,
    membersCount: members.length,
    billsPendingCount: bills.pending?.length ?? 0,
  };
}

function previousSnapshot() {
  try {
    return snapshot(fromHead);
  } catch (e) {
    console.warn(`[check-data] 직전 스냅샷을 읽지 못함 — 절대 기준만 검사: ${e.message}`);
    return null;
  }
}

function main() {
  const next = snapshot(fromDisk);
  const problems = checkData({ prev: previousSnapshot(), next, now: Date.now() });
  if (problems.length > 0) {
    for (const p of problems) console.error(`[check-data] ✗ ${p}`);
    process.exit(1);
  }
  console.log(
    `[check-data] ✓ 의원 ${next.membersCount}명 · 표결 목록 ${next.votesCount}건 · 누적 표결 ${next.stats.votes} · ${next.stats.updatedAt}`,
  );
}

main();
