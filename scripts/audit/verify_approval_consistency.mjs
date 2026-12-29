import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, unlink, rmdir } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createPortalStore } from "../../apps/portal/server/portal-store.server.mjs";

const it = { userId: "ILD-008", role: "SUPER_ADMIN" };
const reviewer = { userId: "ILD-004", role: "GENERAL_DIRECTOR" };
const target = "ILD-003";

test("a pending email change cannot roll back a newer department", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "ild-approval-"));
  try {
    const store = createPortalStore({ dataDir });
    const before = await store.getUserByIdentifier(target);
    const next = {email:"fixture-hr@example.invalid"};
    const old = (await store.adminUpdateUser(it, target, next)).approval;
    const department = "New test department";
    await store.adminUpdateUser(it, target, {department});
    assert.equal((await store.getUserByIdentifier(target)).department, department);
    const result = await Promise.allSettled([store.adminDecideApproval(reviewer,old.id,"approve")]);
    const current = await store.getUserByIdentifier(target);
    assert.equal(current.department, department, "new department lost on approval");
    assert.equal(result[0].status,"rejected");
    assert.equal(result[0].reason.status,409);
    assert.equal(result[0].reason.code,"STALE_APPROVAL");
    assert.equal(current.email,before.email);
    const unresolved = (await store.listApprovals(reviewer)).find(a => a.id === old.id);
    assert.equal(unresolved.status,"PENDING_DUAL_APPROVAL");
    assert.ok(!unresolved.decidedAt);
    await store.adminDecideApproval(reviewer,old.id,"reject");
    const fresh = (await store.adminUpdateUser(it, target, next)).approval;
    const decisions = await Promise.allSettled([reviewer,reviewer].map(actor =>
      store.adminDecideApproval(actor,fresh.id,"approve")));
    assert.equal(decisions.filter(d=>d.status==="fulfilled").length,1);
    assert.equal(decisions.find(d=>d.status==="rejected").reason.code,"ALREADY_DECIDED");
    const saved = await createPortalStore({ dataDir }).getUserByIdentifier(target);
    assert.equal(saved.department,department);
    assert.equal(saved.email,next.email);
  } finally {
    await unlink(join(dataDir,"portal-state.json"));
    await rmdir(dataDir);
  }
});
