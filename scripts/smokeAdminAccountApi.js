import assert from "node:assert/strict";

/**
 * Strict end-to-end smoke test for the account, super-admin and admin APIs.
 *
 *   npm run smoke:api
 *
 * Drives the real Express app over HTTP against the real MySQL database.
 * Everything it creates (users, a temporary super admin, templates, job
 * circulars, a test domain) is removed again at the end, even on failure.
 *
 * Requires development mode without SMTP_HOST, so reset / email-change tokens
 * are returned as `dev_token` instead of being mailed.
 */

process.env.MAIL_LOG = "silent";

const { createApp } = await import("../app.js");
const { closePool, query } = await import("../db/pool.js");
const { runMigrations } = await import("../db/migrate.js");
const { ensureSuperAdmin } = await import("./createSuperAdmin.js");
const { seedDefaultDomainSkills } = await import("../modules/career/career.repository.js");
const { shouldExposeDevToken } = await import("../shared/mailer.js");

let passed = 0;
let failed = 0;
const check = async (label, fn) => {
  try {
    await fn();
    passed += 1;
    console.log(`  PASS  ${label}`);
  } catch (error) {
    failed += 1;
    process.exitCode = 1;
    console.error(`  FAIL  ${label}\n        ${String(error.message).split("\n").join("\n        ")}`);
  }
};
const section = (title) => console.log(`\n${title}`);

const RUN = Date.now();
const mail = (tag) => `smoke_${tag}_${RUN}@example.com`;
const TEST_DOMAIN = `Smoke Test Domain ${RUN}`;
const RENAMED_DOMAIN = `Smoke Renamed Domain ${RUN}`;
const TEMPLATE_SLUG = `smoke-template-${RUN}`;
const futureDate = (days = 30) => new Date(Date.now() + days * 86400_000).toISOString().slice(0, 10);

const created = { userEmails: [], jobIds: [], templateSlugs: [], domains: [TEST_DOMAIN, RENAMED_DOMAIN] };

const main = async () => {
  await runMigrations();
  assert.ok(shouldExposeDevToken(), "Run in development without SMTP_HOST so dev tokens are returned");

  const server = createApp().listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;

  const call = async (method, path, { body, token } = {}) => {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    return { status: response.status, data };
  };
  const expectStatus = (res, status) =>
    assert.equal(res.status, status, `expected ${status}, got ${res.status}: ${JSON.stringify(res.data)}`);

  const register = async (tag, password = "secret123") => {
    const email = mail(tag);
    created.userEmails.push(email);
    const res = await call("POST", "/api/auth/register", { body: { name: `Smoke ${tag}`, email, password } });
    expectStatus(res, 201);
    return { email, password, token: res.data.token, id: res.data.user._id };
  };
  const login = (email, password) => call("POST", "/api/auth/login", { body: { email, password } });

  try {
    /* ------------------------------------------------------------------ */
    section("Super admin script (scripts/createSuperAdmin.js)");
    const superEmail = mail("super");
    const superPassword = "SuperSecret123";
    created.userEmails.push(superEmail);

    await check("rejects invalid SUPER_ADMIN_EMAIL", async () => {
      await assert.rejects(ensureSuperAdmin({ email: "not-an-email", password: superPassword }), /valid email/);
    });
    await check("rejects missing password for a new account", async () => {
      await assert.rejects(ensureSuperAdmin({ email: superEmail, password: "" }), /SUPER_ADMIN_PASSWORD/);
    });
    await check("rejects password shorter than 8 chars", async () => {
      await assert.rejects(ensureSuperAdmin({ email: superEmail, password: "short" }), /at least 8/);
    });
    await check("creates the super admin (email normalised to lower case)", async () => {
      const { user, action } = await ensureSuperAdmin({
        email: `  ${superEmail.toUpperCase()} `,
        password: superPassword,
        name: "Smoke Super",
      });
      assert.equal(action, "created");
      assert.equal(user.email, superEmail);
      assert.equal(user.role, "super_admin");
    });
    await check("re-running is idempotent", async () => {
      const { action } = await ensureSuperAdmin({ email: superEmail, password: superPassword });
      assert.match(action, /no changes/);
    });
    const promoteMe = await register("promote_me");
    await check("promotes an existing user to super admin", async () => {
      const { action, user } = await ensureSuperAdmin({ email: promoteMe.email, password: "" });
      assert.match(action, /promoted from user/);
      assert.equal(user.role, "super_admin");
      // put it back so the rest of the run has one super admin under test
      await query(`UPDATE users SET role = 'user' WHERE id = ?`, [promoteMe.id]);
    });

    const superLogin = await login(superEmail, superPassword);
    const superToken = superLogin.data.token;
    await check("super admin can log in and /me reports role super_admin", async () => {
      expectStatus(superLogin, 201);
      const me = await call("GET", "/api/auth/me", { token: superToken });
      expectStatus(me, 200);
      assert.equal(me.data.user.role, "super_admin");
    });

    /* ------------------------------------------------------------------ */
    section("Account: profile");
    const alice = await register("alice");

    await check("GET /api/users/me without token -> 401", async () => {
      expectStatus(await call("GET", "/api/users/me"), 401);
    });
    await check("GET /api/users/me -> own profile, role user, no password hash", async () => {
      const res = await call("GET", "/api/users/me", { token: alice.token });
      expectStatus(res, 200);
      assert.equal(res.data.user.email, alice.email);
      assert.equal(res.data.user.role, "user");
      assert.ok(!("password" in res.data.user));
      assert.ok(!("passwordChangedAt" in res.data.user));
    });
    await check("PUT /api/users/me updates name/phone/location/bio", async () => {
      const res = await call("PUT", "/api/users/me", {
        token: alice.token,
        body: { name: "  Alice Smoke ", phone: "+8801700000000", location: "Dhaka", bio: "Backend dev" },
      });
      expectStatus(res, 200);
      assert.equal(res.data.user.name, "Alice Smoke");
      assert.equal(res.data.user.phone, "+8801700000000");
      assert.equal(res.data.user.location, "Dhaka");
      assert.equal(res.data.user.bio, "Backend dev");
      const again = await call("GET", "/api/users/me", { token: alice.token });
      assert.equal(again.data.user.bio, "Backend dev", "profile change not persisted");
    });
    await check("PUT /api/users/me updates and clears avatar_url, rejects invalid scheme", async () => {
      const dataUrl = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
      const res = await call("PUT", "/api/users/me", {
        token: alice.token,
        body: { avatar_url: dataUrl },
      });
      expectStatus(res, 200);
      assert.equal(res.data.user.avatarUrl, dataUrl);
      const cleared = await call("PUT", "/api/users/me", {
        token: alice.token,
        body: { avatar_url: "" },
      });
      expectStatus(cleared, 200);
      assert.equal(cleared.data.user.avatarUrl, "");
      expectStatus(await call("PUT", "/api/users/me", { token: alice.token, body: { avatar_url: "javascript:alert(1)" } }), 400);
    });
    await check("PUT /api/users/me with empty body -> 400", async () => {
      expectStatus(await call("PUT", "/api/users/me", { token: alice.token, body: {} }), 400);
    });
    await check("PUT /api/users/me cannot set role (privilege escalation) -> 400", async () => {
      const res = await call("PUT", "/api/users/me", { token: alice.token, body: { name: "x", role: "super_admin" } });
      expectStatus(res, 400);
      const me = await call("GET", "/api/users/me", { token: alice.token });
      assert.equal(me.data.user.role, "user");
    });
    await check("PUT /api/users/me cannot set email directly -> 400", async () => {
      expectStatus(await call("PUT", "/api/users/me", { token: alice.token, body: { email: mail("x") } }), 400);
    });
    await check("PUT /api/users/me rejects empty name and oversized bio -> 400", async () => {
      expectStatus(await call("PUT", "/api/users/me", { token: alice.token, body: { name: "   " } }), 400);
      expectStatus(await call("PUT", "/api/users/me", { token: alice.token, body: { bio: "x".repeat(2001) } }), 400);
    });

    /* ------------------------------------------------------------------ */
    section("Account: password change");
    await check("wrong current password -> 400", async () => {
      const res = await call("PUT", "/api/users/me/password", {
        token: alice.token,
        body: { current_password: "nope-nope", new_password: "newsecret1" },
      });
      expectStatus(res, 400);
      assert.equal(res.data.message, "Current password is incorrect");
    });
    await check("too-short new password -> 400", async () => {
      expectStatus(await call("PUT", "/api/users/me/password", {
        token: alice.token, body: { current_password: alice.password, new_password: "123" },
      }), 400);
    });
    await check("new password equal to current -> 400", async () => {
      expectStatus(await call("PUT", "/api/users/me/password", {
        token: alice.token, body: { current_password: alice.password, new_password: alice.password },
      }), 400);
    });
    const oldAliceToken = alice.token;
    await check("change succeeds, returns a new token, old token is revoked", async () => {
      const res = await call("PUT", "/api/users/me/password", {
        token: alice.token, body: { current_password: alice.password, new_password: "newsecret1" },
      });
      expectStatus(res, 200);
      assert.equal(typeof res.data.token, "string");
      alice.password = "newsecret1";
      alice.token = res.data.token;
      expectStatus(await call("GET", "/api/users/me", { token: oldAliceToken }), 401);
      expectStatus(await call("GET", "/api/users/me", { token: alice.token }), 200);
    });
    await check("login: old password fails, new password works", async () => {
      expectStatus(await login(alice.email, "secret123"), 400);
      const res = await login(alice.email, "newsecret1");
      expectStatus(res, 201);
      expectStatus(await call("GET", "/api/users/me", { token: res.data.token }), 200);
    });

    /* ------------------------------------------------------------------ */
    section("Account: password reset (forgot / reset)");
    await check("forgot with malformed email -> 400", async () => {
      expectStatus(await call("POST", "/api/auth/password/forgot", { body: { email: "nope" } }), 400);
    });
    await check("forgot for unknown email -> 200 with same message, no token (no enumeration)", async () => {
      const res = await call("POST", "/api/auth/password/forgot", { body: { email: mail("ghost") } });
      expectStatus(res, 200);
      assert.equal(res.data.dev_token, undefined);
      assert.match(res.data.message, /If an account exists/);
    });
    const firstReset = await call("POST", "/api/auth/password/forgot", { body: { email: alice.email.toUpperCase() } });
    const secondReset = await call("POST", "/api/auth/password/forgot", { body: { email: alice.email } });
    await check("forgot for known email -> 200 with dev_token (development only)", async () => {
      expectStatus(firstReset, 200);
      expectStatus(secondReset, 200);
      assert.match(secondReset.data.dev_token, /^[a-f0-9]{64}$/);
    });
    await check("token is stored hashed, never in plain text", async () => {
      const rows = await query(`SELECT token_hash FROM user_tokens WHERE token_hash = ?`, [secondReset.data.dev_token]);
      assert.equal(rows.length, 0);
    });
    await check("a newer reset request invalidates the older token", async () => {
      const res = await call("POST", "/api/auth/password/reset", {
        body: { token: firstReset.data.dev_token, new_password: "resetpass1" },
      });
      expectStatus(res, 400);
    });
    await check("reset with garbage token -> 400, short password -> 400", async () => {
      expectStatus(await call("POST", "/api/auth/password/reset", { body: { token: "a".repeat(64), new_password: "resetpass1" } }), 400);
      expectStatus(await call("POST", "/api/auth/password/reset", { body: { token: secondReset.data.dev_token, new_password: "123" } }), 400);
    });
    const preResetToken = alice.token;
    await check("reset succeeds and signs out existing sessions", async () => {
      const res = await call("POST", "/api/auth/password/reset", {
        body: { token: secondReset.data.dev_token, new_password: "resetpass1" },
      });
      expectStatus(res, 200);
      expectStatus(await call("GET", "/api/users/me", { token: preResetToken }), 401);
      alice.password = "resetpass1";
    });
    await check("reset token is single-use", async () => {
      expectStatus(await call("POST", "/api/auth/password/reset", {
        body: { token: secondReset.data.dev_token, new_password: "another123" },
      }), 400);
    });
    await check("login with the reset password works", async () => {
      const res = await login(alice.email, "resetpass1");
      expectStatus(res, 201);
      alice.token = res.data.token;
    });
    await check("expired reset token is rejected", async () => {
      const res = await call("POST", "/api/auth/password/forgot", { body: { email: alice.email } });
      await query(
        `UPDATE user_tokens SET expires_at = DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 1 MINUTE)
          WHERE user_id = ? AND type = 'password_reset' AND used_at IS NULL`,
        [alice.id],
      );
      expectStatus(await call("POST", "/api/auth/password/reset", {
        body: { token: res.data.dev_token, new_password: "expired123" },
      }), 400);
    });

    /* ------------------------------------------------------------------ */
    section("Account: email change");
    const bob = await register("bob");
    await check("wrong password -> 400", async () => {
      expectStatus(await call("POST", "/api/users/me/email", {
        token: alice.token, body: { new_email: mail("alice2"), password: "wrong-pass" },
      }), 400);
    });
    await check("same email -> 400, invalid email -> 400", async () => {
      expectStatus(await call("POST", "/api/users/me/email", {
        token: alice.token, body: { new_email: alice.email, password: alice.password },
      }), 400);
      expectStatus(await call("POST", "/api/users/me/email", {
        token: alice.token, body: { new_email: "bad", password: alice.password },
      }), 400);
    });
    await check("email already used by another account -> 409", async () => {
      expectStatus(await call("POST", "/api/users/me/email", {
        token: alice.token, body: { new_email: bob.email, password: alice.password },
      }), 409);
    });
    await check("without token -> 401", async () => {
      expectStatus(await call("POST", "/api/users/me/email", { body: { new_email: mail("z"), password: "x" } }), 401);
    });
    const aliceNewEmail = mail("alice_new");
    created.userEmails.push(aliceNewEmail);
    const emailReq = await call("POST", "/api/users/me/email", {
      token: alice.token, body: { new_email: aliceNewEmail.toUpperCase(), password: alice.password },
    });
    await check("request accepted (202) with pending email and dev_token; email not changed yet", async () => {
      expectStatus(emailReq, 202);
      assert.equal(emailReq.data.pending_email, aliceNewEmail);
      assert.match(emailReq.data.dev_token, /^[a-f0-9]{64}$/);
      const me = await call("GET", "/api/users/me", { token: alice.token });
      assert.equal(me.data.user.email, alice.email);
    });
    await check("confirm with bad token -> 400", async () => {
      expectStatus(await call("POST", "/api/users/email/confirm", { body: { token: "b".repeat(64) } }), 400);
    });
    await check("confirm changes the email; login works with new email only", async () => {
      const res = await call("POST", "/api/users/email/confirm", { body: { token: emailReq.data.dev_token } });
      expectStatus(res, 200);
      assert.equal(res.data.user.email, aliceNewEmail);
      expectStatus(await login(alice.email, alice.password), 400);
      expectStatus(await login(aliceNewEmail, alice.password), 201);
      alice.email = aliceNewEmail;
    });
    await check("confirm token is single-use", async () => {
      expectStatus(await call("POST", "/api/users/email/confirm", { body: { token: emailReq.data.dev_token } }), 400);
    });
    await check("confirm fails with 409 if the address was taken in the meantime", async () => {
      const target = mail("race");
      created.userEmails.push(target);
      const req = await call("POST", "/api/users/me/email", {
        token: bob.token, body: { new_email: target, password: bob.password },
      });
      expectStatus(req, 202);
      await register("race_dummy"); // unrelated user
      await query(`UPDATE users SET email = ? WHERE email = ?`, [target, mail("race_dummy")]);
      expectStatus(await call("POST", "/api/users/email/confirm", { body: { token: req.data.dev_token } }), 409);
    });

    /* ------------------------------------------------------------------ */
    section("RBAC: normal users and anonymous callers are locked out");
    const adminOnly = [
      ["GET", "/api/admin/templates"],
      ["POST", "/api/admin/templates", {}],
      ["GET", "/api/admin/jobs"],
      ["POST", "/api/admin/jobs", {}],
      ["GET", "/api/admin/domains"],
      ["POST", "/api/admin/domains", {}],
      ["PUT", "/api/admin/domain-skills/00000000-0000-4000-8000-000000000000", {}],
      ["POST", "/api/career/jobs", {}],
      ["DELETE", "/api/career/jobs/expired"],
      ["POST", "/api/career/domain-skills", {}],
      ["POST", "/api/templates/seed", {}],
    ];
    const superOnly = [
      ["GET", "/api/admin/users"],
      ["DELETE", `/api/admin/users/${bob.id}`],
      ["PATCH", `/api/admin/users/${bob.id}/role`, { role: "admin" }],
    ];
    await check("anonymous -> 401 on every admin/super-admin route", async () => {
      for (const [method, path, body] of [...adminOnly, ...superOnly]) {
        const res = await call(method, path, { body });
        assert.equal(res.status, 401, `${method} ${path} -> ${res.status}`);
      }
    });
    await check("normal user -> 403 on every admin/super-admin route", async () => {
      for (const [method, path, body] of [...adminOnly, ...superOnly]) {
        const res = await call(method, path, { token: bob.token, body });
        assert.equal(res.status, 403, `${method} ${path} -> ${res.status}`);
      }
    });
    await check("public read routes still work anonymously", async () => {
      expectStatus(await call("GET", "/api/templates"), 200);
      expectStatus(await call("GET", "/api/career/jobs"), 200);
      expectStatus(await call("GET", "/api/career/domain-skills"), 200);
    });

    /* ------------------------------------------------------------------ */
    section("Super admin: user management");
    const carol = await register("carol");
    await check("list users with total, role filter and search", async () => {
      const all = await call("GET", "/api/admin/users?limit=5", { token: superToken });
      expectStatus(all, 200);
      assert.ok(all.data.total >= 5);
      assert.equal(all.data.users.length, 5);
      assert.ok(all.data.users.every((u) => !("password" in u)));
      const supers = await call("GET", "/api/admin/users?role=super_admin", { token: superToken });
      assert.ok(supers.data.users.some((u) => u.email === superEmail));
      assert.ok(supers.data.users.every((u) => u.role === "super_admin"));
      const search = await call("GET", `/api/admin/users?search=${encodeURIComponent(mail("carol"))}`, { token: superToken });
      assert.equal(search.data.total, 1);
      assert.equal(search.data.users[0]._id, carol.id);
    });
    await check("search treats % and _ literally (no wildcard injection)", async () => {
      const res = await call("GET", "/api/admin/users?search=%25", { token: superToken });
      expectStatus(res, 200);
      assert.equal(res.data.total, 0);
    });
    await check("invalid query/id -> 400, unknown id -> 404", async () => {
      expectStatus(await call("GET", "/api/admin/users?limit=0", { token: superToken }), 400);
      expectStatus(await call("GET", "/api/admin/users?role=god", { token: superToken }), 400);
      expectStatus(await call("GET", "/api/admin/users/not-a-uuid", { token: superToken }), 400);
      expectStatus(await call("GET", "/api/admin/users/00000000-0000-4000-8000-000000000000", { token: superToken }), 404);
      expectStatus(await call("DELETE", "/api/admin/users/00000000-0000-4000-8000-000000000000", { token: superToken }), 404);
    });
    await check("promote user -> admin; repeat is a no-op", async () => {
      const res = await call("PATCH", `/api/admin/users/${carol.id}/role`, { token: superToken, body: { role: "admin" } });
      expectStatus(res, 200);
      assert.equal(res.data.user.role, "admin");
      assert.equal(res.data.changed, true);
      const again = await call("PATCH", `/api/admin/users/${carol.id}/role`, { token: superToken, body: { role: "admin" } });
      assert.equal(again.data.changed, false);
    });
    await check("promoted admin gains admin access immediately with the SAME token", async () => {
      expectStatus(await call("GET", "/api/admin/templates", { token: carol.token }), 200);
    });
    await check("admin (not super) still cannot manage users -> 403", async () => {
      expectStatus(await call("GET", "/api/admin/users", { token: carol.token }), 403);
      expectStatus(await call("DELETE", `/api/admin/users/${bob.id}`, { token: carol.token }), 403);
      expectStatus(await call("PATCH", `/api/admin/users/${bob.id}/role`, { token: carol.token, body: { role: "admin" } }), 403);
    });
    await check("super_admin role can never be granted via API -> 400", async () => {
      expectStatus(await call("PATCH", `/api/admin/users/${bob.id}/role`, { token: superToken, body: { role: "super_admin" } }), 400);
    });
    const superId = (await call("GET", "/api/users/me", { token: superToken })).data.user._id;
    await check("super admin cannot be deleted or demoted -> 403", async () => {
      expectStatus(await call("DELETE", `/api/admin/users/${superId}`, { token: superToken }), 403);
      expectStatus(await call("PATCH", `/api/admin/users/${superId}/role`, { token: superToken, body: { role: "user" } }), 403);
      const still = await call("GET", "/api/users/me", { token: superToken });
      assert.equal(still.data.user.role, "super_admin");
    });
    await check("ANOTHER super admin cannot be deleted or demoted either -> 403", async () => {
      await ensureSuperAdmin({ email: promoteMe.email, password: "" });
      try {
        expectStatus(await call("DELETE", `/api/admin/users/${promoteMe.id}`, { token: superToken }), 403);
        expectStatus(await call("PATCH", `/api/admin/users/${promoteMe.id}/role`, { token: superToken, body: { role: "admin" } }), 403);
        const rows = await query(`SELECT role FROM users WHERE id = ?`, [promoteMe.id]);
        assert.equal(rows[0]?.role, "super_admin");
      } finally {
        await query(`UPDATE users SET role = 'user' WHERE id = ?`, [promoteMe.id]);
      }
    });
    await check("demote admin -> user removes admin access with the same token", async () => {
      const res = await call("PATCH", `/api/admin/users/${carol.id}/role`, { token: superToken, body: { role: "user" } });
      expectStatus(res, 200);
      expectStatus(await call("GET", "/api/admin/templates", { token: carol.token }), 403);
      // promote again for the admin-content section
      await call("PATCH", `/api/admin/users/${carol.id}/role`, { token: superToken, body: { role: "admin" } });
    });
    await check("delete user: 200, their token dies, their resumes are cascaded", async () => {
      const resume = await call("POST", "/api/resumes", { token: bob.token, body: { title: "Bob CV" } });
      expectStatus(resume, 201);
      const res = await call("DELETE", `/api/admin/users/${bob.id}`, { token: superToken });
      expectStatus(res, 200);
      assert.equal(res.data.deleted_user_id, bob.id);
      expectStatus(await call("GET", "/api/users/me", { token: bob.token }), 401);
      const left = await query(`SELECT COUNT(*) AS n FROM resumes WHERE user_id = ?`, [bob.id]);
      assert.equal(Number(left[0].n), 0);
      expectStatus(await call("DELETE", `/api/admin/users/${bob.id}`, { token: superToken }), 404);
    });
    await check("an admin can be deleted by the super admin", async () => {
      const dave = await register("dave");
      await call("PATCH", `/api/admin/users/${dave.id}/role`, { token: superToken, body: { role: "admin" } });
      expectStatus(await call("DELETE", `/api/admin/users/${dave.id}`, { token: superToken }), 200);
    });

    /* ------------------------------------------------------------------ */
    section("Admin: templates (saved directly to DB)");
    const adminToken = carol.token;
    const templateBody = {
      id: TEMPLATE_SLUG,
      name: "Smoke Template",
      category: "Tech",
      layoutStyle: "modern",
      description: "Created by the smoke test",
      tags: ["smoke", "tech"],
      styling: { canvas: "bg-white", header: "p-8" },
      previewImage: "/templates/china-tech-002.png",
    };
    await check("create template -> 201 and persisted (public GET by slug)", async () => {
      const res = await call("POST", "/api/admin/templates", { token: adminToken, body: templateBody });
      expectStatus(res, 201);
      created.templateSlugs.push(TEMPLATE_SLUG);
      assert.equal(res.data.template.id, TEMPLATE_SLUG);
      assert.deepEqual(res.data.template.tags, ["smoke", "tech"]);
      assert.equal(res.data.template.isActive, true);
      const pub = await call("GET", `/api/templates/${TEMPLATE_SLUG}`);
      expectStatus(pub, 200);
      assert.equal(pub.data.template.name, "Smoke Template");
      const rows = await query(`SELECT name FROM templates WHERE slug = ?`, [TEMPLATE_SLUG]);
      assert.equal(rows.length, 1);
    });
    await check("duplicate template id -> 409", async () => {
      expectStatus(await call("POST", "/api/admin/templates", { token: adminToken, body: templateBody }), 409);
    });
    await check("validation: bad category / bad slug / unknown field / non-string styling -> 400", async () => {
      expectStatus(await call("POST", "/api/admin/templates", { token: adminToken, body: { ...templateBody, id: `x-${RUN}`, category: "Funky" } }), 400);
      expectStatus(await call("POST", "/api/admin/templates", { token: adminToken, body: { ...templateBody, id: "Bad Slug!" } }), 400);
      expectStatus(await call("POST", "/api/admin/templates", { token: adminToken, body: { ...templateBody, id: `y-${RUN}`, hacker: 1 } }), 400);
      expectStatus(await call("POST", "/api/admin/templates", { token: adminToken, body: { ...templateBody, id: `z-${RUN}`, styling: { a: 1 } } }), 400);
      expectStatus(await call("POST", "/api/admin/templates", { token: adminToken, body: { id: `w-${RUN}` } }), 400);
    });
    await check("update template (partial) -> 200, deactivated template hidden publicly", async () => {
      const res = await call("PUT", `/api/admin/templates/${TEMPLATE_SLUG}`, {
        token: adminToken, body: { name: "Smoke Template v2", popularity: 7, isActive: false },
      });
      expectStatus(res, 200);
      assert.equal(res.data.template.name, "Smoke Template v2");
      assert.equal(res.data.template.popularity, 7);
      assert.equal(res.data.template.category, "Tech", "untouched field changed");
      expectStatus(await call("GET", `/api/templates/${TEMPLATE_SLUG}`), 404);
      const list = await call("GET", "/api/admin/templates", { token: adminToken });
      assert.ok(list.data.templates.some((t) => t.id === TEMPLATE_SLUG && t.isActive === false));
      const back = await call("PUT", `/api/admin/templates/${res.data.template._id}`, { token: adminToken, body: { isActive: true } });
      expectStatus(back, 200);
      expectStatus(await call("GET", `/api/templates/${TEMPLATE_SLUG}`), 200);
    });
    await check("update: unknown template -> 404, empty body / slug change -> 400", async () => {
      expectStatus(await call("PUT", "/api/admin/templates/nope-nope", { token: adminToken, body: { name: "x" } }), 404);
      expectStatus(await call("PUT", `/api/admin/templates/${TEMPLATE_SLUG}`, { token: adminToken, body: {} }), 400);
      expectStatus(await call("PUT", `/api/admin/templates/${TEMPLATE_SLUG}`, { token: adminToken, body: { id: "other" } }), 400);
    });
    await check("super admin has all privileges (can update templates too)", async () => {
      expectStatus(await call("PUT", `/api/admin/templates/${TEMPLATE_SLUG}`, { token: superToken, body: { version: 2 } }), 200);
    });

    /* ------------------------------------------------------------------ */
    section("Admin: domains with skills");
    const domainBody = {
      domain_name: TEST_DOMAIN,
      skills: [
        { skill_name: "Smoke Skill A", proficiency_level: "High" },
        { skill_name: "Smoke Skill B", proficiency_level: "Medium", is_core: true },
        { skill_name: "Smoke Skill C", proficiency_level: "Low", weight: 5 },
        { skill_name: "Smoke Skill D" },
      ],
    };
    let skillA;
    await check("create domain with skills -> 201 (weights/is_core defaults applied)", async () => {
      const res = await call("POST", "/api/admin/domains", { token: adminToken, body: domainBody });
      expectStatus(res, 201);
      assert.equal(res.data.domain_name, TEST_DOMAIN);
      assert.equal(res.data.skills.length, 4);
      const byName = Object.fromEntries(res.data.skills.map((s) => [s.skill_name, s]));
      assert.equal(byName["Smoke Skill A"].weight, 3);
      assert.equal(byName["Smoke Skill A"].is_core, true);
      assert.equal(byName["Smoke Skill B"].is_core, true);
      assert.equal(byName["Smoke Skill C"].weight, 5);
      assert.equal(byName["Smoke Skill D"].proficiency_level, "Medium");
      assert.equal(byName["Smoke Skill D"].is_core, false);
      skillA = byName["Smoke Skill A"];
    });
    await check("duplicate domain (case-insensitive) -> 409", async () => {
      expectStatus(await call("POST", "/api/admin/domains", {
        token: adminToken, body: { ...domainBody, domain_name: TEST_DOMAIN.toUpperCase() },
      }), 409);
    });
    await check("validation: empty skills / bad level / duplicate skills in body -> 400", async () => {
      expectStatus(await call("POST", "/api/admin/domains", { token: adminToken, body: { domain_name: `E${RUN}`, skills: [] } }), 400);
      expectStatus(await call("POST", "/api/admin/domains", {
        token: adminToken, body: { domain_name: `E${RUN}`, skills: [{ skill_name: "x", proficiency_level: "Expert" }] },
      }), 400);
      expectStatus(await call("POST", "/api/admin/domains", {
        token: adminToken, body: { domain_name: `E${RUN}`, skills: [{ skill_name: "Dup" }, { skill_name: "dup" }] },
      }), 400);
      const leaked = await query(`SELECT COUNT(*) AS n FROM domain_skill WHERE domain_name = ?`, [`E${RUN}`]);
      assert.equal(Number(leaked[0].n), 0, "failed request left rows behind");
    });
    await check("new domain visible in admin list, admin get and public career API", async () => {
      const list = await call("GET", "/api/admin/domains", { token: adminToken });
      expectStatus(list, 200);
      const summary = list.data.domains.find((d) => d.domain_name === TEST_DOMAIN);
      assert.deepEqual(
        [summary.skill_count, summary.high_count, summary.medium_count, summary.low_count],
        [4, 1, 2, 1],
      );
      const one = await call("GET", `/api/admin/domains/${encodeURIComponent(TEST_DOMAIN)}`, { token: adminToken });
      expectStatus(one, 200);
      assert.equal(one.data.skills.length, 4);
      const pub = await call("GET", `/api/career/domain-skills?domain=${encodeURIComponent(TEST_DOMAIN)}`);
      assert.equal(pub.data.domain_skills.length, 4);
      assert.ok(pub.data.domains.includes(TEST_DOMAIN));
      expectStatus(await call("GET", "/api/admin/domains/No%20Such%20Domain", { token: adminToken }), 404);
    });
    await check("add skills to existing domain -> 201; duplicate -> 409; unknown domain -> 404", async () => {
      const res = await call("POST", `/api/admin/domains/${encodeURIComponent(TEST_DOMAIN)}/skills`, {
        token: adminToken, body: { skills: [{ skill_name: "Smoke Skill E", proficiency_level: "High" }] },
      });
      expectStatus(res, 201);
      assert.equal(res.data.skills.length, 5);
      expectStatus(await call("POST", `/api/admin/domains/${encodeURIComponent(TEST_DOMAIN)}/skills`, {
        token: adminToken, body: { skills: [{ skill_name: "smoke skill a" }] },
      }), 409);
      expectStatus(await call("POST", "/api/admin/domains/No%20Such%20Domain/skills", {
        token: adminToken, body: { skills: [{ skill_name: "x" }] },
      }), 404);
    });
    await check("update domain skill: level change re-weights; explicit fields respected", async () => {
      const res = await call("PUT", `/api/admin/domain-skills/${skillA.id}`, {
        token: adminToken, body: { proficiency_level: "Low", is_core: false },
      });
      expectStatus(res, 200);
      assert.equal(res.data.domain_skill.proficiency_level, "Low");
      assert.equal(res.data.domain_skill.weight, 1);
      assert.equal(res.data.domain_skill.is_core, false);
      const renamed = await call("PUT", `/api/admin/domain-skills/${skillA.id}`, {
        token: adminToken, body: { skill_name: "Smoke Skill A2", weight: 4 },
      });
      expectStatus(renamed, 200);
      assert.equal(renamed.data.domain_skill.skill_name, "Smoke Skill A2");
      assert.equal(renamed.data.domain_skill.weight, 4);
      assert.equal(renamed.data.domain_skill.proficiency_level, "Low");
    });
    await check("update domain skill: name clash -> 409, unknown id -> 404, bad input -> 400", async () => {
      expectStatus(await call("PUT", `/api/admin/domain-skills/${skillA.id}`, { token: adminToken, body: { skill_name: "Smoke Skill B" } }), 409);
      expectStatus(await call("PUT", "/api/admin/domain-skills/00000000-0000-4000-8000-000000000000", { token: adminToken, body: { weight: 2 } }), 404);
      expectStatus(await call("PUT", `/api/admin/domain-skills/${skillA.id}`, { token: adminToken, body: {} }), 400);
      expectStatus(await call("PUT", `/api/admin/domain-skills/${skillA.id}`, { token: adminToken, body: { weight: 99 } }), 400);
      expectStatus(await call("PUT", `/api/admin/domain-skills/${skillA.id}`, { token: adminToken, body: { domain_name: "x" } }), 400);
    });
    await check("admin edits to default domain skills survive boot-time seeding", async () => {
      const [row] = await query(
        `SELECT id, proficiency_level FROM domain_skill WHERE domain_name = 'Software Engineering' AND skill_name = 'Git'`,
      );
      const original = row.proficiency_level;
      const target = original === "High" ? "Medium" : "High";
      try {
        expectStatus(await call("PUT", `/api/admin/domain-skills/${row.id}`, { token: adminToken, body: { proficiency_level: target } }), 200);
        await runMigrations();
        await seedDefaultDomainSkills();
        const [after] = await query(`SELECT proficiency_level FROM domain_skill WHERE id = ?`, [row.id]);
        assert.equal(after.proficiency_level, target, "seeding overwrote the admin edit");
      } finally {
        await call("PUT", `/api/admin/domain-skills/${row.id}`, { token: adminToken, body: { proficiency_level: original } });
      }
    });

    /* ------------------------------------------------------------------ */
    section("Admin: job circulars");
    const jobBody = {
      company_name: "Smoke Corp",
      domain: TEST_DOMAIN.toLowerCase(),
      job_title: `Smoke Engineer ${RUN}`,
      description: "Smoke test circular",
      required_skills: ["Smoke Skill A2", "Smoke Skill B", "Smoke Skill B"],
      location: "Dhaka",
      work_mode: "Hybrid",
      application_deadline: futureDate(),
    };
    let jobId;
    await check("create job -> 201 (domain resolved to stored spelling, skills de-duplicated)", async () => {
      const res = await call("POST", "/api/admin/jobs", { token: adminToken, body: jobBody });
      expectStatus(res, 201);
      jobId = res.data.job.id;
      created.jobIds.push(jobId);
      assert.equal(res.data.job.domain, TEST_DOMAIN);
      assert.equal(res.data.job.work_mode, "Hybrid");
    });
    await check("create job: unknown domain -> 400, bad work_mode / no skills / bad date / unknown field -> 400", async () => {
      expectStatus(await call("POST", "/api/admin/jobs", { token: adminToken, body: { ...jobBody, domain: "Atlantis" } }), 400);
      expectStatus(await call("POST", "/api/admin/jobs", { token: adminToken, body: { ...jobBody, work_mode: "Moon" } }), 400);
      expectStatus(await call("POST", "/api/admin/jobs", { token: adminToken, body: { ...jobBody, required_skills: [] } }), 400);
      expectStatus(await call("POST", "/api/admin/jobs", { token: adminToken, body: { ...jobBody, application_deadline: "soon" } }), 400);
      expectStatus(await call("POST", "/api/admin/jobs", { token: adminToken, body: { ...jobBody, id: "x" } }), 400);
    });
    await check("get job -> 200; unknown -> 404; bad id -> 400", async () => {
      const res = await call("GET", `/api/admin/jobs/${jobId}`, { token: adminToken });
      expectStatus(res, 200);
      assert.equal(res.data.job.company_name, "Smoke Corp");
      expectStatus(await call("GET", "/api/admin/jobs/00000000-0000-4000-8000-000000000000", { token: adminToken }), 404);
      expectStatus(await call("GET", "/api/admin/jobs/nope", { token: adminToken }), 400);
    });
    await check("update job (partial) -> 200, untouched fields kept, visible in public list", async () => {
      const res = await call("PUT", `/api/admin/jobs/${jobId}`, {
        token: adminToken,
        body: { job_title: `Senior Smoke Engineer ${RUN}`, required_skills: ["Smoke Skill E"], work_mode: "Remote" },
      });
      expectStatus(res, 200);
      assert.equal(res.data.job.job_title, `Senior Smoke Engineer ${RUN}`);
      assert.deepEqual(res.data.job.required_skills, ["Smoke Skill E"]);
      assert.equal(res.data.job.company_name, "Smoke Corp");
      const pub = await call("GET", `/api/career/jobs?domain=${encodeURIComponent(TEST_DOMAIN)}`);
      assert.ok(pub.data.jobs.some((j) => j.id === jobId && j.work_mode === "Remote"));
    });
    await check("update job: expired deadline hides it publicly but admin list still has it", async () => {
      const res = await call("PUT", `/api/admin/jobs/${jobId}`, {
        token: adminToken, body: { application_deadline: new Date(Date.now() - 3 * 86400_000).toISOString() },
      });
      expectStatus(res, 200);
      const adminList = await call("GET", `/api/admin/jobs?domain=${encodeURIComponent(TEST_DOMAIN)}`, { token: adminToken });
      assert.ok(adminList.data.jobs.some((j) => j.id === jobId));
      const activeOnly = await call("GET", `/api/admin/jobs?domain=${encodeURIComponent(TEST_DOMAIN)}&include_expired=false`, { token: adminToken });
      assert.ok(!activeOnly.data.jobs.some((j) => j.id === jobId));
      expectStatus(await call("PUT", `/api/admin/jobs/${jobId}`, { token: adminToken, body: { application_deadline: futureDate(10) } }), 200);
    });
    await check("update job: unknown domain -> 400, empty body -> 400, unknown id -> 404", async () => {
      expectStatus(await call("PUT", `/api/admin/jobs/${jobId}`, { token: adminToken, body: { domain: "Atlantis" } }), 400);
      expectStatus(await call("PUT", `/api/admin/jobs/${jobId}`, { token: adminToken, body: {} }), 400);
      expectStatus(await call("PUT", "/api/admin/jobs/00000000-0000-4000-8000-000000000000", { token: adminToken, body: { job_title: "x" } }), 404);
    });
    await check("legacy POST /api/career/jobs works for admins", async () => {
      const res = await call("POST", "/api/career/jobs", { token: adminToken, body: { ...jobBody, domain: TEST_DOMAIN } });
      expectStatus(res, 201);
      created.jobIds.push(res.data.job.id);
    });
    await check("rename domain -> skills and job circulars follow", async () => {
      const res = await call("PUT", `/api/admin/domains/${encodeURIComponent(TEST_DOMAIN)}`, {
        token: adminToken, body: { domain_name: RENAMED_DOMAIN },
      });
      expectStatus(res, 200);
      assert.equal(res.data.domain_name, RENAMED_DOMAIN);
      assert.equal(res.data.skills.length, 5);
      const job = await call("GET", `/api/admin/jobs/${jobId}`, { token: adminToken });
      assert.equal(job.data.job.domain, RENAMED_DOMAIN);
      expectStatus(await call("GET", `/api/admin/domains/${encodeURIComponent(TEST_DOMAIN)}`, { token: adminToken }), 404);
      expectStatus(await call("PUT", `/api/admin/domains/${encodeURIComponent(RENAMED_DOMAIN)}`, {
        token: adminToken, body: { domain_name: "Software Engineering" },
      }), 409);
    });
    await check("CV analysis can target the admin-created domain", async () => {
      const res = await call("POST", "/api/career/analyse", {
        body: { resume: { summary: "Experienced with Smoke Skill E and Smoke Skill B." }, domain: RENAMED_DOMAIN },
      });
      expectStatus(res, 200);
      assert.equal(res.data.selected_domain, RENAMED_DOMAIN);
      assert.ok(res.data.extracted_skills.includes("Smoke Skill E"));
      assert.ok(res.data.domain_skill_analysis.total_required_skills === 5);
    });

    server.close();
  } finally {
    await cleanup();
  }
};

const cleanup = async () => {
  try {
    if (created.jobIds.length) {
      await query(`DELETE FROM job_circular WHERE id IN (${created.jobIds.map(() => "?").join(",")})`, created.jobIds);
    }
    await query(`DELETE FROM job_circular WHERE company_name = 'Smoke Corp'`);
    for (const slug of created.templateSlugs) {
      await query(`DELETE FROM templates WHERE slug = ?`, [slug]);
    }
    for (const domain of created.domains) {
      await query(`DELETE FROM domain_skill WHERE domain_name = ?`, [domain]);
    }
    await query(`DELETE FROM domain_skill WHERE domain_name = ?`, [`E${RUN}`]);
    await query(`DELETE FROM users WHERE email LIKE ?`, [`smoke\\_%\\_${RUN}@example.com`]);
  } catch (error) {
    console.error("cleanup failed:", error.message);
    process.exitCode = 1;
  }
};

try {
  await main();
} catch (error) {
  failed += 1;
  process.exitCode = 1;
  console.error(`\n  FAIL  smoke run crashed: ${error.stack}`);
} finally {
  await closePool();
}
console.log(`\n${passed} passed, ${failed} failed`);
