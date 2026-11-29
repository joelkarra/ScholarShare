import fs from 'fs';
import path from 'path';

/**
 * Generates a valid, clean multi-line PDF document on disk without external dependencies
 * so seeded academic resources can be genuinely previewed and downloaded.
 */
function escapePdfText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if ((current + ' ' + word).trim().length > maxChars) {
      if (current) lines.push(current.trim());
      current = word;
    } else {
      current = (current + ' ' + word).trim();
    }
  }
  if (current) lines.push(current.trim());
  return lines;
}

export function createAcademicPdfBuffer(params: {
  title: string;
  author: string;
  category: string;
  subject: string;
  license: string;
  abstract: string;
  sections: { heading: string; body: string }[];
}): Buffer {
  const ops: string[] = [];
  let y = 745;

  const addLine = (text: string, size: number, bold = false, gap = 16) => {
    if (y < 70) return;
    const font = bold ? '/F2' : '/F1';
    ops.push(`BT ${font} ${size} Tf 56 ${y} Td (${escapePdfText(text)}) Tj ET`);
    y -= gap;
  };

  addLine('SCHOLARSHARE ACADEMIC REPOSITORY', 9, true, 22);
  for (const line of wrapText(params.title, 62)) {
    addLine(line, 16, true, 20);
  }
  y -= 4;
  addLine(`Author(s): ${params.author}`, 10, false, 15);
  addLine(`Category: ${params.category}  |  Subject: ${params.subject}`, 10, false, 15);
  addLine(`License: ${params.license}`, 9, false, 20);

  ops.push('0.82 0.85 0.90 RG 1 w 56 ' + (y + 8) + ' m 556 ' + (y + 8) + ' l S');
  y -= 10;

  addLine('Abstract', 12, true, 16);
  for (const line of wrapText(params.abstract, 84)) {
    addLine(line, 10, false, 14);
  }
  y -= 10;

  for (const sec of params.sections) {
    if (y < 110) break;
    addLine(sec.heading, 12, true, 16);
    for (const line of wrapText(sec.body, 84)) {
      addLine(line, 10, false, 14);
    }
    y -= 8;
  }

  addLine('Archived on ScholarShare for academic study, citation, and peer collaboration.', 8, false, 12);

  const streamContent = ops.join('\n');
  const objects: string[] = [];
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objects.push('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  objects.push(
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n'
  );
  objects.push(
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}\nendstream\nendobj\n`
  );
  objects.push(
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n'
  );
  objects.push(
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n'
  );

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefPos = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

export function ensureSeedPdf(filePath: string, params: Parameters<typeof createAcademicPdfBuffer>[0]) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(filePath)) {
    const buf = createAcademicPdfBuffer(params);
    fs.writeFileSync(filePath, buf);
  }
  return fs.statSync(filePath).size;
}
