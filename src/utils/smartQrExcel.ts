type ExcelRow = { slot: number; payload: string; title: string; page: number | null };

export const importActions = {
  create: 'New placement',
  add_video: 'Add video',
  replace_draft: 'Replace draft',
  new_version: 'New draft for published video',
  unchanged: 'Unchanged',
} as const;
export type VideoImport = {
  name: string;
  request: { workbook: string; revision: number; book_id?: string; chapter_id?: string };
  preview: {
    snapshot: string;
    drafts: number;
    skipped: number;
    created: number;
    rows: {
      row: number;
      slot: number;
      book_id: string;
      chapter_id: string;
      title: string;
      page: number | null;
      provider: string;
      format: string;
      action: keyof typeof importActions;
    }[];
  };
};

export function parseExcelRows(value: string): { rows: ExcelRow[]; error?: string } {
  const rows: ExcelRow[] = [];
  const bad = (error: string) => ({ rows: [], error });
  const used = new Set<number>();
  for (const line of value.split(/\r\n?|\n/)) {
    if (!line.trim()) continue;
    const fields = line.split('\t');
    if (fields.length > 4) return bad('Use Upload Excel for video links. Paste only columns A to D here.');
    const [number, payload, topic, page] = fields;
    if (number === 'Slot' && payload === 'QR value') continue;
    if (fields.length < 3 || !/^\d+$/.test(number) || !/^SIMS1[PST]-[0-9A-F]{32}$/.test(payload))
      return bad('Copy columns A to D from the Excel file, including the slot and the complete QR value.');
    const slot = Number(number);
    if (!slot || slot > 2147483647) return bad('Check the slot numbers in column A.');
    if (used.has(slot)) return bad(`Slot ${slot} appears twice. Keep one row for this code.`);
    used.add(slot);
    const title = topic.trim();
    if (!title || title.length > 150)
      return bad(`Enter a topic of up to 150 characters in column C for slot ${slot}.`);
    if (page && (!/^[1-9]\d*$/.test(page) || Number(page) > 2147483647))
      return bad(`Enter a whole page number for slot ${slot} or leave it blank.`);
    rows.push({ slot, payload, title, page: page ? Number(page) : null });
  }
  if (rows.length > 500) return bad('Map up to 500 rows at a time.');
  return { rows };
}
