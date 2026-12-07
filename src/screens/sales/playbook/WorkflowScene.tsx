import type { SalesTrackId, WorkflowVariant } from '../../../content/schoolSalesPlaybook';

export type WorkflowSceneProps = { track: SalesTrackId; variant: WorkflowVariant; reducedMotion: boolean };

// The shared artwork remains visible on native and when motion is reduced.
export default function WorkflowScene(_props: WorkflowSceneProps) {
  return null;
}
