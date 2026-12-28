export interface VisitChecklistRecord {
  checklist?: string[] | null;
  checklist_version?: number | null;
  checklist_confirmed_by?: string | null;
  checklist_confirmed_at?: string | null;
}

export interface VisitChecklistPage {
  rows: Array<VisitChecklistRecord & {
    id: string;
    school_name: string;
    checkout_at: string | null;
    outcome: string | null;
    visit_outcome: string | null;
  }>;
  next: number | null;
}
