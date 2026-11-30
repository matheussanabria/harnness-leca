// @ts-check
"use strict";
/**
 * Human approval of one finished video (EP-27.09, ADR-021 decision 7). An approval is bound to the SHA-256 of the file
 * that was checked: a new render or a changed file is not approved. Nothing in the video module publishes anything.
 */
const fs = require("fs");
const { reportNames, hashFile } = require("./video-check.service");
const { resolveInside } = require("../../../tools/lib/video/paths");

class ApprovalError extends Error {
  /** @param {string} code @param {string} message */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/** @param {string} output e.g. "saida/final-2.mp4" */
const approvalName = (output) => {
  const json = reportNames(output).json;
  const cut = json.lastIndexOf("/") + 1; // only the file name: a folder of a batch clip may contain the word
  return json.slice(0, cut) + json.slice(cut).replace("conferencia", "aprovacao");
};

/**
 * The checked output a person can look at before approving. Refuses what was not checked, failed or changed since.
 * @param {string} dir @param {string} output
 */
function readyForApproval(dir, output) {
  const names = reportNames(output);
  const file = resolveInside(dir, output);
  if (!fs.existsSync(file)) throw new ApprovalError("file_not_found", "Video de saida nao encontrado.");
  const reportFile = resolveInside(dir, names.json);
  if (!fs.existsSync(reportFile)) throw new ApprovalError("not_checked", "Este video ainda nao foi conferido. Rode: node tools/video-check.js");
  const report = JSON.parse(fs.readFileSync(reportFile, "utf8"));
  if (report.output !== output || report.sha256 !== hashFile(file)) throw new ApprovalError("changed_after_check", "O video mudou depois da conferencia. Confira de novo.");
  if (report.status === "failed") throw new ApprovalError("check_failed", "O video foi reprovado na conferencia e nao pode ser aprovado.");
  return { file, report: names.markdown, sheet: names.sheet, status: /** @type {string} */ (report.status), sha256: /** @type {string} */ (report.sha256) };
}

/** @param {string} dir @param {string} output @param {{ by: string, now?: () => Date }} who */
function approve(dir, output, { by, now = () => new Date() }) {
  const ready = readyForApproval(dir, output);
  if (!by.trim()) throw new ApprovalError("approver_required", "Informe quem aprova.");
  const doc = { schema: "video-approval@1", output, sha256: ready.sha256, checkStatus: ready.status, approvedBy: by.trim().slice(0, 80), approvedAt: now().toISOString() };
  fs.writeFileSync(resolveInside(dir, approvalName(output)), `${JSON.stringify(doc, null, 2)}\n`);
  return doc;
}

/** True only when the file on disk is exactly the approved one. @param {string} dir @param {string} output */
function isApproved(dir, output) {
  const record = resolveInside(dir, approvalName(output));
  const file = resolveInside(dir, output);
  if (!fs.existsSync(record) || !fs.existsSync(file)) return false;
  try {
    const doc = JSON.parse(fs.readFileSync(record, "utf8"));
    return doc.schema === "video-approval@1" && doc.output === output && doc.sha256 === hashFile(file);
  } catch {
    return false;
  }
}

module.exports = { approve, isApproved, readyForApproval, approvalName, ApprovalError };
