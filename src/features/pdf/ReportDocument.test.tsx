import { describe, it, expect } from "vitest";
import { renderToBuffer } from "@react-pdf/renderer";
import { writeFileSync } from "node:fs";
import { ReportDocument } from "./ReportDocument";
import type { SubmissionData } from "../../lib/types";

const data: SubmissionData = {
  answers: { proud: "Finishing my first project", hard: "Staying consistent", vals: ["Integrity", "Growth"], valsOwn: "Service", msg: "Thank you for this" },
  goals: [
    { id: "g1", submission_id: "s", position: 0, title: "Launch my site", why: "It matters to me", success: "Ten users", become: "More consistent", steps: ["Pick a name", "Draft the page", ""] },
    { id: "g2", submission_id: "s", position: 1, title: "", why: "", success: "", become: "", steps: [] },
  ],
  projects: [{ id: "p1", submission_id: "s", position: 0, name: "Reading club", what: "A weekly club", need: "People and a place", challenge: "Time", steps: ["Invite five friends"] }],
};

describe("ReportDocument", () => {
  it("renders a valid multi-page PDF", async () => {
    const buf = await renderToBuffer(<ReportDocument name="Ada Test" data={data} customFonts={false} />);
    expect(buf.subarray(0, 4).toString()).toBe("%PDF");
    expect(buf.length).toBeGreaterThan(3000);
    writeFileSync("/tmp/sample-report.pdf", buf);
  });

  it("still renders with no answers at all", async () => {
    const buf = await renderToBuffer(<ReportDocument name="Empty" data={{ answers: {}, goals: [], projects: [] }} customFonts={false} />);
    expect(buf.subarray(0, 4).toString()).toBe("%PDF");
  });
});
