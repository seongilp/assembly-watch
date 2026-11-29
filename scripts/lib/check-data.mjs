/**
 * 베이크 데이터 건전성 검사 (순수 함수).
 *
 * gen-*.mjs 는 API 실패 시 경고만 찍고 exit 0 으로 끝나는 스크립트가 많다.
 * 그대로 커밋·배포하면 "갱신된 척하는 옛 데이터"나 부분 응답이 서빙되므로,
 * 자동 갱신 워크플로는 커밋 전에 이 검사를 통과해야 한다.
 */

/** 스냅샷이 이 시간보다 오래됐으면 이번 실행에서 갱신되지 않은 것으로 본다. */
export const MAX_AGE_MS = 6 * 60 * 60 * 1000;
/** 제22대 국회 정원 300 — 궐위를 감안한 하한/상한. */
export const MIN_MEMBERS = 280;
export const MAX_MEMBERS = 300;
/** 표결 목록은 철회·정정으로 소폭 줄 수 있다. 이 비율 밑으로 떨어지면 부분 응답. */
export const MIN_VOTES_RATIO = 0.98;

/**
 * @typedef {{ stats: { members?: number, votes?: number, updatedAt?: string },
 *   votesCount: number, membersCount: number, billsPendingCount: number }} Snapshot
 * @param {{ prev: Snapshot | null, next: Snapshot, now: number }} input
 * @returns {string[]} 문제 목록 (비어 있으면 통과)
 */
export function checkData({ prev, next, now }) {
  const updatedAt = Date.parse(next.stats?.updatedAt ?? "");
  const freshness = Number.isNaN(updatedAt)
    ? ["stats.updatedAt 이 없거나 날짜가 아님"]
    : now - updatedAt > MAX_AGE_MS
      ? [`stats.updatedAt(${next.stats.updatedAt}) 이 갱신되지 않음 — gen-snapshots 실패 의심`]
      : [];

  const members =
    next.membersCount < MIN_MEMBERS || next.membersCount > MAX_MEMBERS
      ? [`의원 수 ${next.membersCount}명 — 허용 범위 ${MIN_MEMBERS}~${MAX_MEMBERS} 밖`]
      : [];

  const bills = next.billsPendingCount > 0 ? [] : ["계류 의안 목록이 비어 있음"];

  const votesFloor = prev ? Math.floor(prev.votesCount * MIN_VOTES_RATIO) : 1;
  const votesList =
    next.votesCount < votesFloor
      ? [`표결 목록 ${next.votesCount}건 — 하한 ${votesFloor}건 미만(부분 응답 의심)`]
      : [];

  const prevVotes = prev?.stats?.votes ?? 0;
  const nextVotes = next.stats?.votes ?? 0;
  const votesTotal =
    nextVotes < prevVotes ? [`누적 표결 수가 ${prevVotes} → ${nextVotes} 로 감소`] : [];

  return [...freshness, ...members, ...bills, ...votesList, ...votesTotal];
}
