#!/usr/bin/env node
// @ts-check
"use strict";
// Video doctor (EP-27.02, ADR-021): reports whether the machine can edit recorded video. Never installs anything.
//   node tools/video-doctor.js          readable report
//   node tools/video-doctor.js --json   machine-readable report
// Exit code: 0 when every required item is present, 1 otherwise.
const { loadEnv } = require("./lib/env");
const { runChecks, allRequiredOk, formatChecks } = require("./lib/video/doctor");

loadEnv(); // HARNESS_* variables may live in global/.env
const checks = runChecks();
if (process.argv.includes("--json")) console.log(JSON.stringify({ ok: allRequiredOk(checks), checks }, null, 2));
else console.log(formatChecks(checks));
process.exitCode = allRequiredOk(checks) ? 0 : 1;
