import { describe, it, expect } from "vitest";
import { checkData } from "../../scripts/lib/check-data.mjs";

const NOW = Date.parse("2026-11-29T21:00:00Z");

const prev = {
  stats: { members: 299, votes: 1735, updatedAt: "2026-09-04T00:20:56.036Z" },
  votesCount: 20000,
  membersCount: 299,
  billsPendingCount: 300,
};

const fresh = {
  stats: { members: 299, votes: 1887, updatedAt: "2026-11-29T20:55:00.000Z" },
  votesCount: 20900,
  membersCount: 299,
  billsPendingCount: 300,
};

describe("checkData", () => {
  it("정상 갱신이면 문제 없음", () => {
    expect(checkData({ prev, next: fresh, now: NOW })).toEqual([]);
  });

  it("updatedAt 이 오래됐으면 실패 — 스냅샷 스크립트가 조용히 실패한 경우", () => {
    const next = { ...fresh, stats: { ...fresh.stats, updatedAt: prev.stats.updatedAt } };
    expect(checkData({ prev, next, now: NOW })).toHaveLength(1);
  });

  it("updatedAt 이 없거나 깨졌으면 실패", () => {
    const next = { ...fresh, stats: { ...fresh.stats, updatedAt: "" } };
    expect(checkData({ prev, next, now: NOW })).toHaveLength(1);
  });

  it("의원 수가 비정상적으로 적으면 실패", () => {
    const next = { ...fresh, membersCount: 12 };
    expect(checkData({ prev, next, now: NOW })).toHaveLength(1);
  });

  it("표결 목록이 이전보다 크게 줄면 실패 — 부분 응답으로 덮어쓴 경우", () => {
    const next = { ...fresh, votesCount: 5000 };
    expect(checkData({ prev, next, now: NOW })).toHaveLength(1);
  });

  it("표결 목록이 소폭 줄어든 건 허용(철회·정정)", () => {
    const next = { ...fresh, votesCount: 19990 };
    expect(checkData({ prev, next, now: NOW })).toEqual([]);
  });

  it("누적 표결 수가 줄면 실패", () => {
    const next = { ...fresh, stats: { ...fresh.stats, votes: 1700 } };
    expect(checkData({ prev, next, now: NOW })).toHaveLength(1);
  });

  it("계류 의안이 비면 실패", () => {
    const next = { ...fresh, billsPendingCount: 0 };
    expect(checkData({ prev, next, now: NOW })).toHaveLength(1);
  });

  it("이전 스냅샷이 없어도(첫 실행) 절대 기준만으로 검사", () => {
    expect(checkData({ prev: null, next: fresh, now: NOW })).toEqual([]);
  });
});
