import StageProgressIndicator from './workflow/StageProgressIndicator';

export default function WorkflowStepper({ currentStage, progress }) {
  if (!progress) return null;
  return <StageProgressIndicator currentStage={currentStage} progress={progress} />;
}
