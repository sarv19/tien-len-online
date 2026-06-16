import assert from "node:assert/strict";
import test from "node:test";

import { handPlacements, ordinalLabel, passTurn, playCards, resolveExpiredTurn } from "../src/lib/tien-len.ts";

const now = "2026-06-16T12:00:00.000Z";
const deadline = "2026-06-16T12:01:00.000Z";

function player(id, seat, hand, finishedAt = null) {
  return {
    id,
    name: id,
    seat,
    hand,
    finishedAt,
  };
}

function room(overrides = {}) {
  return {
    code: "TEST",
    createdAt: now,
    updatedAt: now,
    status: "active",
    hostPlayerId: "A",
    players: [player("A", 0, ["4S", "5S"]), player("B", 1, ["6S", "7S"])],
    turnPlayerId: "A",
    currentTrick: null,
    passedPlayerIds: [],
    winnerOrder: [],
    previousWinnerPlayerId: null,
    handNumber: 2,
    log: [],
    settings: {
      showCardCounts: true,
      showPlayedCards: false,
      turnSeconds: 20,
    },
    lastEffect: null,
    playedHistory: [],
    turnStartedAt: now,
    turnDeadlineAt: deadline,
    ...overrides,
  };
}

test("clears a 2-player pile after the only responder passes", () => {
  let game = playCards(room(), "A", ["4S"]);

  assert.equal(game.turnPlayerId, "B");
  assert.equal(game.currentTrick?.byPlayerId, "A");

  game = passTurn(game, "B");

  assert.equal(game.currentTrick, null);
  assert.deepEqual(game.passedPlayerIds, []);
  assert.equal(game.turnPlayerId, "A");
});

test("clears a 3-player pile when the final challenger passes", () => {
  let game = playCards(
    room({
      players: [player("A", 0, ["4S", "5S"]), player("B", 1, ["6S"]), player("C", 2, ["7S"])],
    }),
    "A",
    ["4S"],
  );

  game = passTurn(game, "B");

  assert.equal(game.turnPlayerId, "C");
  assert.deepEqual(game.passedPlayerIds, ["B"]);

  game = passTurn(game, "C");

  assert.equal(game.currentTrick, null);
  assert.deepEqual(game.passedPlayerIds, []);
  assert.equal(game.turnPlayerId, "A");
});

test("moves the next active player into the lead when the pile owner is out", () => {
  let game = playCards(
    room({
      players: [player("A", 0, ["4S"]), player("B", 1, ["6S"]), player("C", 2, ["7S"])],
    }),
    "A",
    ["4S"],
  );

  assert.deepEqual(game.winnerOrder, ["A"]);
  assert.equal(game.turnPlayerId, "B");

  game = passTurn(game, "B");
  game = passTurn(game, "C");

  assert.equal(game.currentTrick, null);
  assert.equal(game.turnPlayerId, "B");
});

test("does not let a stale self-turn beat its own pile", () => {
  const staleGame = room({
    turnPlayerId: "A",
    currentTrick: {
      byPlayerId: "A",
      cards: ["4S"],
      combo: {
        type: "single",
        cards: ["4S"],
        highCard: { id: "4S", rank: 4, suit: "S" },
        length: 1,
        isBomb: false,
      },
    },
    passedPlayerIds: ["B"],
  });

  assert.throws(() => playCards(staleGame, "A", ["5S"]), /already control this pile/);

  const healedGame = resolveExpiredTurn(staleGame, Date.parse(now));
  assert.equal(healedGame.currentTrick, null);
  assert.equal(healedGame.turnPlayerId, "A");
  assert.deepEqual(healedGame.passedPlayerIds, []);
});

test("derives final placements including the last player standing", () => {
  const players = [
    player("A", 0, [], "2026-06-16T12:00:10.000Z"),
    player("B", 1, [], "2026-06-16T12:00:20.000Z"),
    player("C", 2, ["7S"], null),
  ];

  assert.deepEqual(
    handPlacements(players, ["A", "B"]).map((entry) => entry.id),
    ["A", "B", "C"],
  );
  assert.equal(ordinalLabel(1), "1st");
  assert.equal(ordinalLabel(2), "2nd");
  assert.equal(ordinalLabel(3), "3rd");
  assert.equal(ordinalLabel(4), "4th");
});
