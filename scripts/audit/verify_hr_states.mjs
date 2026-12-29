import assert from "node:assert/strict";
import { mkdtemp, readFile, rmdir, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { createPortalStore } from "../../apps/portal/server/portal-store.server.mjs";

const engineer = { userId: "TEST-ENGINEER", role: "ENGINEER" };
const handler = { userId: "TEST-HR", role: "HR_HANDLER" };
const manager = { userId: "TEST-MANAGER", role: "HR_MANAGER" };
const it = { userId: "TEST-IT", role: "SUPER_ADMIN" };
const prior = "Synthetic prior message";
const question = "Synthetic HR question";
const reply = "Synthetic HR reply";

async function withStore(run) {
  const dataDir = await mkdtemp(join(tmpdir(), "ild-hr-state-"));
  const filename = join(dataDir, "portal-state.json");
  try {
    await writeFile(filename, JSON.stringify({
      users: [],
      tickets: [],
      hrLiveSessions: [],
      hrPresence: { online: true },
      systemConfig: { features: { enableLiveHrChat: true } },
      auditLogs: [],
    }));
    const store = createPortalStore({ dataDir });
    await run(store, async () => JSON.parse(await readFile(filename, "utf8")));
  } finally {
    await unlink(filename).catch((error) => {
      if (error.code !== "ENOENT") throw error;
    });
    await rmdir(dataDir);
  }
}

function start(store, anonymous) {
  return store.startHrChat(engineer, {
    anonymous,
    convId: "synthetic-conversation",
    question,
    botReply: "Synthetic Crema answer",
    priorMessages: [{ senderType: "user", text: prior }],
  });
}

function action(store, chat, operation) {
  const hr = chat.anonymous ? manager : handler;
  switch (operation) {
    case "send":
      return store.postHrChatMessage(hr, chat.id, reply);
    case "close":
      return store.transitionHrChat(engineer, chat.id, "closed", { rating: 4 });
    case "bad-rating":
      return store.transitionHrChat(engineer, chat.id, "closed", { rating: 6 });
    case "escalate":
      return store.transitionHrChat(hr, chat.id, "escalated");
    case "reopen":
      return store.transitionHrChat(hr, chat.id, "open");
    default:
      throw new Error("Unknown fixture operation");
  }
}

const operations = ["send", "close", "bad-rating", "escalate", "reopen"];
const words = operations.flatMap((a) => operations.flatMap((b) => operations.map((c) => [a, b, c])));

function expectedError(status, operation) {
  if (operation === "reopen") return [409, "INVALID_TRANSITION"];
  if (status !== "open") {
    return [409, operation === "send" ? "INVALID_STATE" : "INVALID_TRANSITION"];
  }
  if (operation === "bad-rating") return [400, "INVALID_RATING"];
  return null;
}

test("Exhaustive HR transition model: 250 length-3 sequences, 750 actions", async () => {
  await withStore(async (store) => {
    for (const anonymous of [false, true]) {
      for (const sequence of words) {
        const chat = await start(store, anonymous);
        let status = "open";
        let additions = 0;
        for (const operation of sequence) {
          const context = `${anonymous ? "anonymous" : "named"} ${sequence.join(",")} at ${status}/${operation}`;
          const expected = expectedError(status, operation);
          if (expected) {
            await assert.rejects(action(store, chat, operation),
              { status: expected[0], code: expected[1] }, context);
          } else {
            await action(store, chat, operation);
            if (operation === "close") status = "closed";
            if (operation === "escalate") status = "escalated";
            additions += 1;
          }
          const current = await store.getHrChat(engineer, chat.id);
          assert.equal(current.status, status, context);
          assert.equal(current.messages.length, chat.messages.length + additions, context);
          assert.equal(current.rating, status === "closed" ? 4 : null, context);
          assert.equal(Boolean(current.linkedTicketCode), status === "escalated", context);
        }
      }
    }
  });
});

test("Contending actions: six pairs resolve once and persist exactly one terminal change", async () => {
  const cases = [
    ["close", "escalate"],
    ["escalate", "close"],
    ["escalate", "escalate"],
  ];
  await withStore(async (store, readState) => {
    for (const anonymous of [false, true]) {
      for (const [first, second] of cases) {
        const chat = await start(store, anonymous);
        const label = `${anonymous ? "anonymous" : "named"} ${first} / ${second}`;
        const races = await Promise.allSettled([action(store, chat, first), action(store, chat, second)]);
        const winner = races[0];
        const loser = races[1];
        assert.equal(winner.status, "fulfilled", label);
        assert.equal(loser.status, "rejected", label);
        assert.equal(loser.reason.status, 409, label);
        assert.equal(loser.reason.code, "INVALID_TRANSITION", label);

        const disk = await readState();
        const saved = disk.hrLiveSessions.find((entry) => entry.id === chat.id);
        const linked = disk.tickets.filter((entry) => entry.linkedChatId === chat.id);
        const events = disk.auditLogs.filter((entry) =>
          entry.action === "HR_CHAT_ESCALATED" && entry.target.startsWith(`${chat.id} -> `));
        assert.equal(saved.status, first === "close" ? "closed" : "escalated", label);
        assert.equal(saved.messages.length, chat.messages.length + 1, label);
        if (first === "close") {
          assert.equal(saved.linkedTicketCode, null, label);
          assert.equal(saved.rating, 4, label);
          assert.equal(linked.length, 0, label);
          assert.equal(events.length, 0, label);
        } else {
          assert.equal(linked.length, 1, label);
          assert.equal(events.length, 1, label);
          assert.equal(saved.rating, null, label);
          assert.equal(saved.linkedTicketCode, linked[0].code, label);
          assert.equal(winner.value.ticket.linkedChatId, chat.id, label);
          assert.equal(winner.value.ticket.code, linked[0].code, label);
        }
      }
    }
  });
});

test("HR anchor limits transcript, role restricts anonymous access, and ticket keeps allowed transcript", async () => {
  await withStore(async (store) => {
    for (const anonymous of [false, true]) {
      const chat = await start(store, anonymous);
      const reviewer = anonymous ? manager : handler;
      const projected = await store.getHrChat(reviewer, chat.id);
      assert.equal(projected.messages[0].id, chat.hrSeenFromMsgId);
      assert.equal(projected.messages[0].text, question);
      assert.equal(projected.messages[0].senderId, anonymous ? null : engineer.userId);
      assert.equal(projected.userId, anonymous ? null : engineer.userId);
      assert.ok(!projected.messages.some((message) => message.text === prior));
      assert.equal(chat.messages[0].text, prior);
      await assert.rejects(store.getHrChat(it, chat.id), { status: 403, code: "FORBIDDEN" });
      if (anonymous) {
        await assert.rejects(store.getHrChat(handler, chat.id), { status: 403, code: "FORBIDDEN" });
      }
      await assert.rejects(store.transitionHrChat(engineer, chat.id, "escalated"),
        { status: 403, code: "FORBIDDEN" });
      await action(store, chat, "send");
      const { ticket } = await action(store, chat, "escalate");
      assert.equal(ticket.body, `[Nhân sự]: ${question}\n[Crema]: Synthetic Crema answer\n[HR]: ${reply}`);
      assert.equal(ticket.creator, anonymous ? null : engineer.userId);
      assert.equal(ticket.anonymous, anonymous);
      assert.equal(ticket.status, "assigned");
      assert.equal(ticket.linkedChatId, chat.id);
      assert.equal(Object.hasOwn(ticket, "lookupOwnerId"), false);
      if (anonymous) {
        assert.equal(Object.hasOwn(ticket, "lookupKey"), false);
        await assert.rejects(store.getTicket(engineer, ticket.code), { status: 403, code: "FORBIDDEN" });
        await assert.rejects(store.lookupTicket(engineer, ticket.code, ticket.code), { status: 403, code: "FORBIDDEN" });
        await assert.rejects(store.reissueTicketLookupKey(manager, ticket.code), { status: 403, code: "FORBIDDEN" });
        const { lookupKey } = await store.reissueTicketLookupKey(engineer, ticket.code);
        const lookedUp = await store.lookupTicket(engineer, ticket.code, lookupKey);
        assert.equal(lookedUp.code, ticket.code);
        assert.equal(lookedUp.body, ticket.body);
        assert.equal(lookedUp.viewerScope, "owner");
        assert.equal(Object.hasOwn(lookedUp, "lookupOwnerId"), false);
        assert.equal(Object.hasOwn(lookedUp, "linkedChatId"), false);
        await assert.rejects(store.getTicket(handler, ticket.code), { status: 403, code: "FORBIDDEN" });
      }
    }
  });
});

test("Owner-only CSAT rating (403 for HR) and HR_CHAT_CLOSED audit log without transcript leak", async () => {
  await withStore(async (store, readState) => {
    for (const anonymous of [false, true]) {
      const reviewer = anonymous ? manager : handler;
      const mode = anonymous ? "anonymous" : "named";

      // 1) HR cannot submit a non-null CSAT rating when closing; closing without rating works & logs audit event.
      const hrClosedChat = await start(store, anonymous);
      await store.postHrChatMessage(reviewer, hrClosedChat.id, reply);

      await assert.rejects(
        store.transitionHrChat(reviewer, hrClosedChat.id, "closed", { rating: 5 }),
        { status: 403, code: "FORBIDDEN" },
        `${mode}: HR rating must return 403 FORBIDDEN`
      );

      let disk = await readState();
      let saved = disk.hrLiveSessions.find((entry) => entry.id === hrClosedChat.id);
      assert.equal(saved.status, "open", `${mode}: rejected HR rating must not close session`);
      assert.equal(saved.rating, null, `${mode}: rejected HR rating must not store rating`);
      assert.equal(
        disk.auditLogs.filter((entry) => entry.action === "HR_CHAT_CLOSED" && entry.target === hrClosedChat.id).length,
        0,
        `${mode}: rejected HR close must not append HR_CHAT_CLOSED`
      );

      await store.transitionHrChat(reviewer, hrClosedChat.id, "closed");
      disk = await readState();
      saved = disk.hrLiveSessions.find((entry) => entry.id === hrClosedChat.id);
      assert.equal(saved.status, "closed", `${mode}: HR close without rating must succeed`);
      assert.equal(saved.rating, null, `${mode}: HR close without rating keeps rating null`);

      const hrCloseEvents = disk.auditLogs.filter(
        (entry) => entry.action === "HR_CHAT_CLOSED" && entry.target === hrClosedChat.id
      );
      assert.equal(hrCloseEvents.length, 1, `${mode}: HR close must append one HR_CHAT_CLOSED event`);
      assert.equal(hrCloseEvents[0].actorId, reviewer.userId, `${mode}: HR close records reviewer actorId`);
      const hrEventSerialized = JSON.stringify(hrCloseEvents[0]);
      assert.ok(!hrEventSerialized.includes(prior), `${mode}: HR_CHAT_CLOSED must not leak prior transcript`);
      assert.ok(!hrEventSerialized.includes(question), `${mode}: HR_CHAT_CLOSED must not leak user question`);
      assert.ok(!hrEventSerialized.includes(reply), `${mode}: HR_CHAT_CLOSED must not leak HR reply`);

      // 2) Owner closing with CSAT rating succeeds, masks anonymous actorId, and logs HR_CHAT_CLOSED without transcript leak.
      const ownerClosedChat = await start(store, anonymous);
      await store.postHrChatMessage(reviewer, ownerClosedChat.id, reply);
      await store.transitionHrChat(engineer, ownerClosedChat.id, "closed", { rating: 4 });

      disk = await readState();
      saved = disk.hrLiveSessions.find((entry) => entry.id === ownerClosedChat.id);
      assert.equal(saved.status, "closed", `${mode}: owner close must succeed`);
      assert.equal(saved.rating, 4, `${mode}: owner close must store rating`);

      const ownerCloseEvents = disk.auditLogs.filter(
        (entry) => entry.action === "HR_CHAT_CLOSED" && entry.target === ownerClosedChat.id
      );
      assert.equal(ownerCloseEvents.length, 1, `${mode}: owner close must append one HR_CHAT_CLOSED event`);
      assert.equal(
        ownerCloseEvents[0].actorId,
        anonymous ? "ANONYMOUS" : engineer.userId,
        `${mode}: owner close actorId must respect anonymity`
      );
      assert.ok(String(ownerCloseEvents[0].summary || "").includes("4"), `${mode}: summary includes CSAT rating`);
      const ownerEventSerialized = JSON.stringify(ownerCloseEvents[0]);
      assert.ok(!ownerEventSerialized.includes(prior), `${mode}: owner HR_CHAT_CLOSED must not leak prior transcript`);
      assert.ok(!ownerEventSerialized.includes(question), `${mode}: owner HR_CHAT_CLOSED must not leak user question`);
      assert.ok(!ownerEventSerialized.includes(reply), `${mode}: owner HR_CHAT_CLOSED must not leak HR reply`);
      if (anonymous) {
        assert.ok(
          !ownerEventSerialized.includes(engineer.userId),
          `${mode}: anonymous owner HR_CHAT_CLOSED must not leak userId`
        );
      }
    }
  });
});
