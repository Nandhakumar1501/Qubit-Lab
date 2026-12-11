import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { AppearanceModal } from './components/AppearanceModal';
import { BlochSpherePanel } from './components/BlochSpherePanel';
import type { GateTransition } from './components/BlochSphere3D';
import { ChallengesScreen } from './components/ChallengesScreen';
import { CircuitTimeline } from './components/CircuitTimeline';
import { CompareScreen } from './components/CompareScreen';
import { GatePalette } from './components/GatePalette';
import { Header, ScreenId } from './components/Header';
import { InitialStateSelector } from './components/InitialStateSelector';
import { MeasurementLab } from './components/MeasurementLab';
import { ProbabilityBars } from './components/ProbabilityBars';
import { SavedScreen } from './components/SavedScreen';
import { ShareModal } from './components/ShareModal';
import { StateInspector } from './components/StateInspector';
import { useAppearance } from './hooks/useAppearance';
import {
  DecodedExperiment,
  decodeShareFragment,
  serializeCircuit,
  serializeCompare,
} from './persistence/experimentCodec';
import {
  SavedExperimentRecord,
  buildSavedCircuitRecord,
  buildSavedCompareRecord,
  loadDraftCircuit,
  loadSavedExperiments,
  makeUniqueName,
  persistSavedExperiments,
  saveDraftCircuit,
} from './persistence/storage';
import { formatNumber } from './quantum/complex';
import {
  BlochCoords,
  GateOp,
  applyGate,
  formatGateLabel,
  formatPrepLabel,
  getGateRotationSpec,
  rotateBlochVector,
  simulateCircuit,
  stateToBloch,
} from './quantum/engine';
import {
  CircuitModel,
  MAX_CIRCUIT_GATES,
  circuitReducer,
  createDefaultCircuit,
  createInitialHistory,
} from './state/circuitStore';
import {
  compareReducer,
  createCompareFromCircuit,
  createFeaturedCompareModel,
} from './state/compareStore';

interface BootState {
  screen: ScreenId;
  labCircuit: CircuitModel;
  compareModel: ReturnType<typeof createFeaturedCompareModel>;
  viewingShared: boolean;
  shareError: string | null;
  draftWarning: string | null;
}

function computeInitialBoot(): BootState {
  const draftRes = loadDraftCircuit();
  const baseCircuit = draftRes.circuit ?? createDefaultCircuit();
  const hash = typeof window !== 'undefined' ? window.location.hash : '';
  const shared = decodeShareFragment(hash);

  if (shared) {
    if (!shared.ok) {
      return {
        screen: 'lab',
        labCircuit: baseCircuit,
        compareModel: createFeaturedCompareModel('inspect'),
        viewingShared: false,
        shareError: shared.error,
        draftWarning: draftRes.warning ?? null,
      };
    }
    if (shared.kind === 'circuit') {
      return {
        screen: 'lab',
        labCircuit: shared.circuit,
        compareModel: createFeaturedCompareModel('inspect'),
        viewingShared: true,
        shareError: null,
        draftWarning: draftRes.warning ?? null,
      };
    }
    return {
      screen: 'compare',
      labCircuit: baseCircuit,
      compareModel: shared.compare,
      viewingShared: true,
      shareError: null,
      draftWarning: draftRes.warning ?? null,
    };
  }

  return {
    screen: 'lab',
    labCircuit: baseCircuit,
    compareModel: createFeaturedCompareModel('inspect'),
    viewingShared: false,
    shareError: null,
    draftWarning: draftRes.warning ?? null,
  };
}

export const App: React.FC<{ measurementRng?: () => number }> = ({ measurementRng }) => {
  const {
    themeChoice,
    resolvedTheme,
    reducedMotionPref,
    osReducedMotion,
    effectiveReducedMotion,
    storageWarning: prefsStorageWarning,
    setTheme,
    setReducedMotion,
  } = useAppearance();

  const [boot] = useState<BootState>(() => computeInitialBoot());

  const [activeScreen, setActiveScreen] = useState<ScreenId>(boot.screen);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const appearanceBtnRef = useRef<HTMLButtonElement>(null);

  const [viewingShared, setViewingShared] = useState(boot.viewingShared);
  const [shareBannerError, setShareBannerError] = useState<string | null>(boot.shareError);
  const [dataStorageWarning, setDataStorageWarning] = useState<string | null>(boot.draftWarning);

  const [history, dispatch] = useReducer(circuitReducer, boot.labCircuit, (init) =>
    createInitialHistory(init)
  );
  const { present } = history;

  const [compareModel, compareDispatch] = useReducer(
    compareReducer,
    boot.compareModel
  );

  const [savedItems, setSavedItems] = useState<SavedExperimentRecord[]>(() => {
    const loaded = loadSavedExperiments();
    if (loaded.warning) {
      setDataStorageWarning((prev) => prev ?? loaded.warning ?? null);
    }
    return loaded.items;
  });
  const [lastDeleted, setLastDeleted] = useState<SavedExperimentRecord | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [measurementAnnouncement, setMeasurementAnnouncement] = useState('');
  const [previewGate, setPreviewGate] = useState<Pick<GateOp, 'name' | 'angleRad'> | null>(null);

  // Persist local Lab draft unless user is viewing an un-adopted shared experiment
  useEffect(() => {
    if (viewingShared) return;
    const res = saveDraftCircuit(present);
    if (!res.ok) {
      setDataStorageWarning(res.error);
    }
  }, [present, viewingShared]);

  // Listen for hashchange when user pastes/navigates to another shared link
  useEffect(() => {
    const onHashChange = () => {
      const shared = decodeShareFragment(window.location.hash);
      if (!shared) return;
      setIsPlaying(false);
      if (!shared.ok) {
        setShareBannerError(shared.error);
        return;
      }
      setShareBannerError(null);
      setViewingShared(true);
      if (shared.kind === 'circuit') {
        dispatch({ type: 'LOAD_CIRCUIT', circuit: shared.circuit, announcement: 'Loaded shared circuit.' });
        setActiveScreen('lab');
      } else {
        compareDispatch({ type: 'LOAD_STATE', model: shared.compare });
        setActiveScreen('compare');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const steps = useMemo(
    () => simulateCircuit(present.prep, present.gates),
    [present.prep, present.gates]
  );

  const activeStep = steps[Math.min(present.selectedStep, steps.length - 1)] ?? steps[0];
  const trail = useMemo(
    () => steps.slice(0, activeStep.stepIndex + 1).map((s) => s.bloch),
    [steps, activeStep.stepIndex]
  );

  const previewData = useMemo(() => {
    if (!previewGate) {
      return {
        arc: [] as BlochCoords[],
        target: null as BlochCoords | null,
        axis: null as BlochCoords | null,
        label: null as string | null,
      };
    }
    const spec = getGateRotationSpec(previewGate);
    const arc: BlochCoords[] = [activeStep.bloch];
    const subdivisions = 24;
    for (let i = 1; i <= subdivisions; i++) {
      arc.push(rotateBlochVector(activeStep.bloch, spec.axis, (spec.angleRad * i) / subdivisions));
    }
    const nextState = applyGate(activeStep.state, previewGate);
    const target = stateToBloch(nextState);
    return {
      arc,
      target,
      axis: spec.axis,
      label: formatGateLabel(previewGate),
    };
  }, [previewGate, activeStep.bloch, activeStep.state]);

  const stateSignature = useMemo(() => {
    const prepKey = formatPrepLabel(present.prep);
    const gateSeq = present.gates.map((g) => formatGateLabel(g)).join(',');
    return `${prepKey}|${gateSeq}|step=${activeStep.stepIndex}`;
  }, [present.prep, present.gates, activeStep.stepIndex]);

  const prevStepRef = useRef(activeStep);
  const [transition, setTransition] = useState<GateTransition | null>(null);
  useEffect(() => {
    const prev = prevStepRef.current;
    if (
      activeStep.stepIndex === prev.stepIndex + 1 &&
      present.gates[activeStep.stepIndex - 1]
    ) {
      setTransition({
        from: prev.bloch,
        to: activeStep.bloch,
        gate: present.gates[activeStep.stepIndex - 1],
        nonce: Date.now(),
      });
    } else if (activeStep.stepIndex !== prev.stepIndex) {
      setTransition(null);
    }
    prevStepRef.current = activeStep;
  }, [activeStep, present.gates]);

  useEffect(() => {
    if (!isPlaying || activeScreen !== 'lab') return;
    if (present.selectedStep >= present.gates.length) {
      setIsPlaying(false);
      return;
    }
    const intervalMs = effectiveReducedMotion ? 550 : 800;
    const timer = window.setTimeout(() => {
      dispatch({ type: 'SELECT_STEP', step: present.selectedStep + 1 });
    }, intervalMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, activeScreen, present.selectedStep, present.gates.length, effectiveReducedMotion]);

  const stopPlaybackAndDispatch = useCallback((action: Parameters<typeof dispatch>[0]) => {
    setIsPlaying(false);
    setMeasurementAnnouncement('');
    dispatch(action);
  }, []);

  const handleSelectScreen = useCallback((next: ScreenId) => {
    setIsPlaying(false);
    setActiveScreen(next);
  }, []);

  const handleOpenFeaturedDemo = useCallback(() => {
    setIsPlaying(false);
    compareDispatch({ type: 'LOAD_FEATURED', checkpoint: 'inspect' });
    setActiveScreen('compare');
  }, []);

  const handleDuplicateFromLab = useCallback(() => {
    compareDispatch({
      type: 'LOAD_STATE',
      model: createCompareFromCircuit(present.prep, present.gates, present.selectedStep),
    });
  }, [present.prep, present.gates, present.selectedStep]);

  const commitSavedList = useCallback((next: SavedExperimentRecord[]) => {
    setSavedItems(next);
    const res = persistSavedExperiments(next);
    if (!res.ok) {
      setDataStorageWarning(res.error);
    } else {
      setDataStorageWarning(null);
    }
  }, []);

  const handleSaveLab = useCallback(
    (desiredName: string) => {
      const uniqueName = makeUniqueName(
        desiredName,
        savedItems.map((i) => i.name)
      );
      const rec = buildSavedCircuitRecord(uniqueName, present);
      commitSavedList([rec, ...savedItems]);
      setLastDeleted(null);
    },
    [present, savedItems, commitSavedList]
  );

  const handleSaveCompare = useCallback(
    (desiredName: string) => {
      const uniqueName = makeUniqueName(
        desiredName,
        savedItems.map((i) => i.name)
      );
      const rec = buildSavedCompareRecord(uniqueName, compareModel);
      commitSavedList([rec, ...savedItems]);
      setLastDeleted(null);
    },
    [compareModel, savedItems, commitSavedList]
  );

  const handleOpenSaved = useCallback((decoded: Extract<DecodedExperiment, { ok: true }>) => {
    setIsPlaying(false);
    setViewingShared(false);
    if (decoded.kind === 'circuit') {
      dispatch({ type: 'LOAD_CIRCUIT', circuit: decoded.circuit, announcement: `Opened ${decoded.title}.` });
      setActiveScreen('lab');
    } else {
      compareDispatch({ type: 'LOAD_STATE', model: decoded.compare });
      setActiveScreen('compare');
    }
  }, []);

  const handleAdoptSharedAsDraft = () => {
    setViewingShared(false);
    const res = saveDraftCircuit(present);
    if (!res.ok) setDataStorageWarning(res.error);
    if (window.location.hash.startsWith('#q=')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  const handleReturnToMyDraft = () => {
    const draftRes = loadDraftCircuit();
    setViewingShared(false);
    dispatch({
      type: 'LOAD_CIRCUIT',
      circuit: draftRes.circuit ?? createDefaultCircuit(),
      announcement: 'Restored your local draft.',
    });
    setActiveScreen('lab');
    if (window.location.hash.startsWith('#q=')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  const sharePayload = useMemo(
    () =>
      activeScreen === 'compare'
        ? serializeCompare(
            compareModel,
            compareModel.isFeaturedDemo
              ? 'Same probabilities, different states'
              : 'Comparison Experiment'
          )
        : serializeCircuit(present),
    [activeScreen, compareModel, present]
  );

  const liveAnnouncement = useMemo(() => {
    if (measurementAnnouncement) return measurementAnnouncement;
    if (!history.lastActionMessage) return '';
    const p0 = formatNumber(activeStep.prob0 * 100, 0);
    const p1 = formatNumber(activeStep.prob1 * 100, 0);
    return `${history.lastActionMessage} Zero ${p0} percent, one ${p1} percent.`;
  }, [measurementAnnouncement, history.lastActionMessage, activeStep.prob0, activeStep.prob1]);

  return (
    <>
      <a href="#main-workspace" className="skip-link">
        Skip to workspace
      </a>

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      <Header
        activeScreen={activeScreen}
        onSelectScreen={handleSelectScreen}
        availableScreens={['lab', 'compare', 'challenges', 'saved']}
        onOpenAppearance={() => setAppearanceOpen(true)}
        onShare={() => setShareOpen(true)}
        appearanceButtonRef={appearanceBtnRef}
      />

      <main id="main-workspace" className="main-workspace" tabIndex={-1}>
        {shareBannerError && (
          <div className="alert alert-error" role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span>
              <strong>Could not load shared link:</strong> {shareBannerError}
            </span>
            <button type="button" className="btn btn-sm" onClick={() => setShareBannerError(null)}>
              Dismiss
            </button>
          </div>
        )}

        {viewingShared && (
          <div
            className="alert alert-info"
            role="status"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.6rem',
              flexWrap: 'wrap',
            }}
          >
            <span>
              <strong>Viewing shared experiment (unsaved).</strong> Your previous local draft is
              preserved.
            </span>
            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleAdoptSharedAsDraft}>
                Replace my draft with this
              </button>
              <button type="button" className="btn btn-sm" onClick={handleReturnToMyDraft}>
                Return to my draft
              </button>
            </div>
          </div>
        )}

        {activeScreen === 'lab' && (
          <div key="screen-lab" className="screen-enter" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            <div className="lab-grid">
              <BlochSpherePanel
                vector={activeStep.bloch}
                startBloch={steps[0].bloch}
                trail={trail}
                gates={present.gates}
                selectedStep={activeStep.stepIndex}
                totalSteps={present.gates.length}
                stateLabel={activeStep.label}
                transition={transition}
                previewArc={previewData.arc}
                previewTarget={previewData.target}
                previewAxis={previewData.axis}
                previewLabel={previewData.label}
                reducedMotion={effectiveReducedMotion}
                resolvedTheme={resolvedTheme}
              />

              <section className="panel lab-right-col" aria-labelledby="controls-heading">
                <div className="panel-header">
                  <h2 id="controls-heading" className="panel-title">
                    State &amp; Gate Controls
                  </h2>
                </div>

                <div className="controls-stack">
                  <InitialStateSelector
                    prep={present.prep}
                    onChangePrep={(prep, announcement) =>
                      stopPlaybackAndDispatch({ type: 'SET_PREP', prep, announcement })
                    }
                  />

                  <GatePalette
                    gateCount={present.gates.length}
                    maxGates={MAX_CIRCUIT_GATES}
                    insertCue={
                      present.gates.length > 0 && present.selectedStep < present.gates.length
                        ? `Insert after step ${present.selectedStep}`
                        : undefined
                    }
                    onPreviewGate={setPreviewGate}
                    onApplyGate={(name, angleRad) =>
                      stopPlaybackAndDispatch({ type: 'APPLY_GATE', name, angleRad })
                    }
                  />

                  <ProbabilityBars prob0={activeStep.prob0} prob1={activeStep.prob1} />

                  <div className="callout-card">
                    <div>
                      <strong style={{ display: 'block', fontSize: '0.94rem' }}>
                        Same probabilities, different states
                      </strong>
                      <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                        Compare 50/50 states pointing in opposite directions (+x vs −x).
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={handleOpenFeaturedDemo}
                    >
                      Try the comparison demo
                    </button>
                  </div>
                </div>
              </section>
            </div>

            <CircuitTimeline
              prep={present.prep}
              gates={present.gates}
              selectedStep={activeStep.stepIndex}
              canUndo={history.past.length > 0}
              canRedo={history.future.length > 0}
              isPlaying={isPlaying}
              onSelectStep={(step) => {
                setIsPlaying(false);
                dispatch({ type: 'SELECT_STEP', step });
              }}
              onUndo={() => stopPlaybackAndDispatch({ type: 'UNDO' })}
              onRedo={() => stopPlaybackAndDispatch({ type: 'REDO' })}
              onPrev={() => {
                setIsPlaying(false);
                dispatch({ type: 'SELECT_STEP', step: activeStep.stepIndex - 1 });
              }}
              onNext={() => {
                setIsPlaying(false);
                dispatch({ type: 'SELECT_STEP', step: activeStep.stepIndex + 1 });
              }}
              onTogglePlay={() => {
                if (isPlaying) {
                  setIsPlaying(false);
                } else {
                  if (activeStep.stepIndex >= present.gates.length) {
                    dispatch({ type: 'SELECT_STEP', step: 0 });
                  }
                  setIsPlaying(true);
                }
              }}
              onReplayFromStart={() => {
                dispatch({ type: 'SELECT_STEP', step: 0 });
                setIsPlaying(true);
              }}
              onClear={() => stopPlaybackAndDispatch({ type: 'CLEAR_GATES' })}
              onDeleteGate={(index) => stopPlaybackAndDispatch({ type: 'DELETE_GATE', index })}
              onMoveGate={(index, direction) =>
                stopPlaybackAndDispatch({ type: 'MOVE_GATE', index, direction })
              }
              onUpdateGateAngle={(index, angleRad) =>
                stopPlaybackAndDispatch({ type: 'UPDATE_GATE_ANGLE', index, angleRad })
              }
            />

            <StateInspector step={activeStep} totalSteps={present.gates.length} />

            <MeasurementLab
              step={activeStep}
              stateSignature={stateSignature}
              rng={measurementRng}
              onMeasurementComplete={(msg) => setMeasurementAnnouncement(msg)}
            />
          </div>
        )}

        {activeScreen === 'compare' && (
          <div key="screen-compare" className="screen-enter">
            <CompareScreen
              model={compareModel}
              dispatch={compareDispatch}
              onDuplicateFromLab={handleDuplicateFromLab}
            />
          </div>
        )}

        {activeScreen === 'challenges' && (
          <div key="screen-challenges" className="screen-enter">
            <ChallengesScreen />
          </div>
        )}

        {activeScreen === 'saved' && (
          <div key="screen-saved" className="screen-enter">
            <SavedScreen
            savedItems={savedItems}
            storageWarning={dataStorageWarning}
            lastDeleted={lastDeleted}
            currentLab={present}
            currentCompare={compareModel}
            onSaveLab={handleSaveLab}
            onSaveCompare={handleSaveCompare}
            onOpenRecord={handleOpenSaved}
            onRenameRecord={(id, newName) => {
              const trimmed = newName.trim();
              if (!trimmed) return;
              const others = savedItems.filter((i) => i.id !== id).map((i) => i.name);
              const unique = makeUniqueName(trimmed, others);
              commitSavedList(
                savedItems.map((i) =>
                  i.id === id ? { ...i, name: unique, updatedAt: new Date().toISOString() } : i
                )
              );
            }}
            onDuplicateRecord={(id) => {
              const target = savedItems.find((i) => i.id === id);
              if (!target) return;
              const unique = makeUniqueName(
                `${target.name} copy`,
                savedItems.map((i) => i.name)
              );
              const copy: SavedExperimentRecord = {
                ...target,
                id: `${target.id}_copy_${Date.now().toString(36)}`,
                name: unique,
                updatedAt: new Date().toISOString(),
              };
              commitSavedList([copy, ...savedItems]);
            }}
            onDeleteRecord={(id) => {
              const target = savedItems.find((i) => i.id === id) ?? null;
              setLastDeleted(target);
              commitSavedList(savedItems.filter((i) => i.id !== id));
            }}
            onUndoDelete={() => {
              if (!lastDeleted) return;
              commitSavedList([lastDeleted, ...savedItems]);
              setLastDeleted(null);
            }}
            onImportDecoded={(decoded, name) => {
              const unique = makeUniqueName(
                name,
                savedItems.map((i) => i.name)
              );
              const rec =
                decoded.kind === 'circuit'
                  ? buildSavedCircuitRecord(unique, decoded.circuit)
                  : buildSavedCompareRecord(unique, decoded.compare);
              commitSavedList([rec, ...savedItems]);
            }}
          />
          </div>
        )}
      </main>

      <AppearanceModal
        isOpen={appearanceOpen}
        onClose={() => setAppearanceOpen(false)}
        themeChoice={themeChoice}
        resolvedTheme={resolvedTheme}
        onChangeTheme={setTheme}
        reducedMotionPref={reducedMotionPref}
        osReducedMotion={osReducedMotion}
        onChangeReducedMotion={setReducedMotion}
        storageWarning={prefsStorageWarning}
        returnFocusTo={appearanceBtnRef}
      />

      <ShareModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        payload={sharePayload}
        titleLabel={activeScreen === 'compare' ? 'Comparison' : 'Experiment'}
      />
    </>
  );
};

export default App;
