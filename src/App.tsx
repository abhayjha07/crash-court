import { useState } from 'react';
import { AppHeader } from './components/AppHeader';
import { CaseBrief } from './components/CaseBrief';
import { CaseDesk } from './components/CaseDesk';
import { Workspace } from './components/Workspace';
import { HANDCRAFTED_CASES, getCaseById } from './data/handcraftedCases';

type Screen =
  | { kind: 'desk' }
  | { kind: 'brief'; caseId: string }
  | { kind: 'workspace'; caseId: string };

export function App() {
  const [screen, setScreen] = useState<Screen>({ kind: 'desk' });

  const activeCase =
    screen.kind === 'desk' ? undefined : getCaseById(screen.caseId);

  return (
    <div className="min-h-screen bg-[#0B0F14] text-[#E5E7EB]">
      <AppHeader />

      {screen.kind === 'desk' || !activeCase ? (
        <CaseDesk
          cases={HANDCRAFTED_CASES}
          onSelectCase={(caseId) => setScreen({ kind: 'brief', caseId })}
        />
      ) : screen.kind === 'brief' ? (
        <CaseBrief
          caseData={activeCase}
          onBackToDesk={() => setScreen({ kind: 'desk' })}
          onEnterWorkspace={() =>
            setScreen({ kind: 'workspace', caseId: activeCase.id })
          }
        />
      ) : (
        <Workspace
          caseData={activeCase}
          onBackToDesk={() => setScreen({ kind: 'desk' })}
          onOpenBrief={() =>
            setScreen({ kind: 'brief', caseId: activeCase.id })
          }
        />
      )}
    </div>
  );
}

export default App;
