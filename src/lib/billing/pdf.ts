function escapePdfText(input: string): string {
  // Replace non-Latin1 characters such as ₹ with ASCII equivalents so standard Type1 Helvetica renders cleanly
  const normalized = input
    .replace(/₹/g, "INR ")
    .replace(/—/g, "-")
    .replace(/·/g, "|")
    .replace(/[^\x20-\x7E]/g, " ");
  return normalized
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

interface PdfLineSpec {
  text: string;
  x?: number;
  y: number;
  size?: number;
  bold?: boolean;
  gray?: number;
}

function buildSinglePagePdfBlob(lines: PdfLineSpec[]): Blob {
  const ops: string[] = [];
  for (const item of lines) {
    const x = item.x ?? 48;
    const size = item.size ?? 10;
    const font = item.bold ? "/F2" : "/F1";
    const g = item.gray ?? 0.1;
    ops.push(
      `BT ${font} ${size} Tf ${g.toFixed(2)} g 1 0 0 1 ${x} ${item.y} Tm (${escapePdfText(item.text)}) Tj ET`
    );
  }
  // Divider lines
  ops.push("0.85 w 0.85 G 48 730 m 547 730 l S");

  const streamContent = ops.join("\n");

  const objects: string[] = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
    `6 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  let body = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(body.length);
    body += obj;
  }

  const xrefStart = body.length;
  body += `xref\n0 ${objects.length + 1}\n`;
  body += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i += 1) {
    body += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return new Blob([body], { type: "application/pdf" });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadInvoicePdf(params: {
  invoiceId: string;
  agencyName: string;
  billingDate: string;
  planName: string;
  amountLabel: string;
  status: string;
  gstin?: string;
  billingEmail?: string;
}): void {
  const lines: PdfLineSpec[] = [
    { text: "AdPilot(e) SaaS Platform", y: 785, size: 18, bold: true, gray: 0.08 },
    { text: "GST-Compliant Tax Invoice", y: 764, size: 11, bold: false, gray: 0.35 },
    { text: `Invoice #: ${params.invoiceId}`, x: 380, y: 785, size: 11, bold: true, gray: 0.1 },
    { text: `Date: ${params.billingDate}`, x: 380, y: 768, size: 10, bold: false, gray: 0.35 },
    { text: `Status: ${params.status.toUpperCase()}`, x: 380, y: 752, size: 10, bold: true, gray: 0.1 },

    { text: "BILLED TO", y: 704, size: 9, bold: true, gray: 0.45 },
    { text: params.agencyName || "AdPilot Workspace", y: 688, size: 12, bold: true, gray: 0.1 },
    ...(params.billingEmail
      ? [{ text: `Billing Email: ${params.billingEmail}`, y: 672, size: 10, gray: 0.3 }]
      : []),
    ...(params.gstin
      ? [{ text: `Customer GSTIN: ${params.gstin}`, y: 656, size: 10, gray: 0.3 }]
      : []),

    { text: "LINE ITEMS", y: 622, size: 9, bold: true, gray: 0.45 },
    { text: "Description", x: 48, y: 604, size: 10, bold: true, gray: 0.2 },
    { text: "Amount (incl. 18% GST)", x: 380, y: 604, size: 10, bold: true, gray: 0.2 },
    { text: `${params.planName} Monthly Subscription`, x: 48, y: 584, size: 10, gray: 0.15 },
    { text: params.amountLabel, x: 380, y: 584, size: 10, bold: true, gray: 0.1 },

    { text: `Total Paid: ${params.amountLabel}`, x: 380, y: 544, size: 12, bold: true, gray: 0.08 },
    {
      text: "Computer-generated GST invoice issued by AdPilot(e). No signature required.",
      y: 80,
      size: 8.5,
      gray: 0.45,
    },
  ];

  const blob = buildSinglePagePdfBlob(lines);
  triggerBlobDownload(blob, `${params.invoiceId}.pdf`);
}

export function downloadWhiteLabelReportPdf(params: {
  title: string;
  agencyName: string;
  clientName: string;
  periodLabel: string;
  adSpendLabel: string;
  leadsLabel: string;
  cplLabel: string;
  roasLabel: string;
  campaigns: Array<{
    name: string;
    status: string;
    spentLabel: string;
    results: number;
    cplLabel: string;
  }>;
}): void {
  const lines: PdfLineSpec[] = [
    { text: params.agencyName || "AdPilot(e)", y: 785, size: 18, bold: true, gray: 0.08 },
    { text: params.title, y: 763, size: 11, bold: true, gray: 0.25 },
    { text: `Client: ${params.clientName}  |  Period: ${params.periodLabel}`, y: 745, size: 9.5, gray: 0.4 },

    { text: "EXECUTIVE KPI SUMMARY", y: 704, size: 9, bold: true, gray: 0.45 },
    { text: `Ad Spend: ${params.adSpendLabel}`, x: 48, y: 684, size: 11, bold: true, gray: 0.1 },
    { text: `Leads / Results: ${params.leadsLabel}`, x: 220, y: 684, size: 11, bold: true, gray: 0.1 },
    { text: `Avg CPL: ${params.cplLabel}`, x: 365, y: 684, size: 11, bold: true, gray: 0.1 },
    { text: `ROAS: ${params.roasLabel}`, x: 475, y: 684, size: 11, bold: true, gray: 0.1 },

    { text: "CAMPAIGN PERFORMANCE", y: 646, size: 9, bold: true, gray: 0.45 },
    { text: "Campaign", x: 48, y: 628, size: 9.5, bold: true, gray: 0.2 },
    { text: "Status", x: 280, y: 628, size: 9.5, bold: true, gray: 0.2 },
    { text: "Spend", x: 350, y: 628, size: 9.5, bold: true, gray: 0.2 },
    { text: "Results", x: 435, y: 628, size: 9.5, bold: true, gray: 0.2 },
    { text: "CPL", x: 495, y: 628, size: 9.5, bold: true, gray: 0.2 },
  ];

  let y = 608;
  for (const camp of params.campaigns.slice(0, 22)) {
    lines.push(
      { text: camp.name.slice(0, 38), x: 48, y, size: 9, gray: 0.15 },
      { text: camp.status, x: 280, y, size: 9, gray: 0.3 },
      { text: camp.spentLabel, x: 350, y, size: 9, gray: 0.15 },
      { text: String(camp.results), x: 435, y, size: 9, gray: 0.15 },
      { text: camp.cplLabel, x: 495, y, size: 9, gray: 0.15 }
    );
    y -= 20;
  }

  lines.push({
    text: `Generated by ${params.agencyName} via AdPilot(e) on ${new Date().toISOString().slice(0, 10)}`,
    y: 65,
    size: 8.5,
    gray: 0.45,
  });

  const blob = buildSinglePagePdfBlob(lines);
  const safeName = params.clientName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "client";
  triggerBlobDownload(blob, `adpilote-${safeName}-report.pdf`);
}
