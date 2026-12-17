import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { Cloud, FilePlus2, LogIn, LogOut, UploadCloud } from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  deleteInvoiceFromCloud,
  fetchBusinessProfile,
  fetchInvoiceItems,
  fetchInvoices,
  loadLocalInvoices,
  loadLocalProfile,
  saveBusinessProfile,
  saveInvoiceWithItems,
  saveLocalInvoices,
  saveLocalProfile,
  transitionInvoiceStatus,
} from './lib/invoiceService';
import { exportInvoiceToPdf } from './lib/pdfExport';
import {
  addDaysIso,
  BusinessProfile,
  createDefaultBusinessProfile,
  createEmptyInvoice,
  generateId,
  getTodayIso,
  InvoiceData,
  InvoiceStatus,
} from './types/invoice';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InvoiceTracker } from './components/InvoiceTracker';
import { InvoiceEditor } from './components/InvoiceEditor';
import { BusinessProfileView } from './components/BusinessProfileView';

type ActiveView = 'tracker' | 'editor' | 'profile';

function WorkspaceApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [view, setView] = useState<ActiveView>('editor');
  const [invoices, setInvoices] = useState<InvoiceData[]>(() => loadLocalInvoices());
  const [profile, setProfile] = useState<BusinessProfile>(() => loadLocalProfile());
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [busyInvoiceId, setBusyInvoiceId] = useState<string | null>(null);

  // Active editor session state
  const [editingInvoice, setEditingInvoice] = useState<InvoiceData | null>(() => {
    const initial = loadLocalInvoices();
    return initial[0] ?? createEmptyInvoice(loadLocalProfile(), 1);
  });
  const [editingIsNew, setEditingIsNew] = useState<boolean>(() => {
    const initial = loadLocalInvoices();
    return initial.length === 0;
  });
  const [editingOriginalStatus, setEditingOriginalStatus] = useState<InvoiceStatus>('draft');
  const [editingOriginalItemIds, setEditingOriginalItemIds] = useState<string[]>([]);
  const editingInvoiceIdRef = useRef<string | null>(editingInvoice?.id ?? null);
  editingInvoiceIdRef.current = editingInvoice?.id ?? null;

  // Local-to-cloud migration prompt
  const [pendingLocalImportCount, setPendingLocalImportCount] = useState(0);
  const [isImportingLocal, setIsImportingLocal] = useState(false);

  // Subscribe to Firebase Auth readiness
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Load cloud data only when auth is ready and user is authenticated
  const loadCloudData = useCallback(async (uid: string) => {
    setIsLoadingData(true);
    try {
      const [cloudInvoices, cloudProfile] = await Promise.all([
        fetchInvoices(uid),
        fetchBusinessProfile(uid),
      ]);

      setInvoices(cloudInvoices);
      if (cloudProfile) {
        setProfile(cloudProfile);
      } else {
        setProfile(loadLocalProfile());
      }

      if (cloudInvoices.length === 0) {
        const localSaved = loadLocalInvoices();
        if (localSaved.length > 0) {
          setPendingLocalImportCount(localSaved.length);
        }
      } else {
        setPendingLocalImportCount(0);
      }

      setEditingIsNew((prevIsNew) => {
        if (prevIsNew) return true;
        const activeId = editingInvoiceIdRef.current;
        if (!activeId) return true;
        const existsInCloud = cloudInvoices.some((inv) => inv.id === activeId);
        if (!existsInCloud) {
          setEditingOriginalItemIds([]);
          return true;
        }
        return false;
      });
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (user) {
      loadCloudData(user.uid);
    } else {
      const localList = loadLocalInvoices();
      const localProf = loadLocalProfile();
      setInvoices(localList);
      setProfile(localProf);
      setPendingLocalImportCount(0);
    }
  }, [authReady, user, loadCloudData]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setView('tracker');
  };

  const handleImportLocalToCloud = async () => {
    if (!user) return;
    setIsImportingLocal(true);
    try {
      const localList = loadLocalInvoices();
      const localProf = loadLocalProfile();
      await saveBusinessProfile(user.uid, localProf);
      for (const localInv of localList) {
        const newId = generateId('inv');
        await saveInvoiceWithItems(
          user.uid,
          { ...localInv, id: newId },
          true,
          []
        );
      }
      setPendingLocalImportCount(0);
      await loadCloudData(user.uid);
    } finally {
      setIsImportingLocal(false);
    }
  };

  const nextInvoiceSequence = useMemo(() => {
    return invoices.length + 1;
  }, [invoices.length]);

  const handleCreateNew = () => {
    const fresh = createEmptyInvoice(profile, nextInvoiceSequence);
    setEditingInvoice(fresh);
    setEditingIsNew(true);
    setEditingOriginalStatus('draft');
    setEditingOriginalItemIds([]);
    setView('editor');
  };

  const handleOpenInvoice = async (invoice: InvoiceData) => {
    let hydrated = invoice;
    if (user && invoice.items.length === 0) {
      setBusyInvoiceId(invoice.id);
      try {
        const items = await fetchInvoiceItems(user.uid, invoice.id);
        hydrated = { ...invoice, items };
      } finally {
        setBusyInvoiceId(null);
      }
    }
    setEditingInvoice(hydrated);
    setEditingIsNew(false);
    setEditingOriginalStatus(hydrated.status);
    setEditingOriginalItemIds(hydrated.items.map((i) => i.id));
    setView('editor');
  };

  const handleSaveInvoice = async (updated: InvoiceData) => {
    setIsSaving(true);
    try {
      if (user) {
        const saved = await saveInvoiceWithItems(
          user.uid,
          updated,
          editingIsNew,
          editingOriginalItemIds,
          editingOriginalStatus
        );
        setInvoices((prev) => {
          const exists = prev.some((i) => i.id === saved.id);
          return exists ? prev.map((i) => (i.id === saved.id ? saved : i)) : [saved, ...prev];
        });
        setEditingInvoice(saved);
        setEditingIsNew(false);
        setEditingOriginalStatus(saved.status);
        setEditingOriginalItemIds(saved.items.map((i) => i.id));
      } else {
        const nowIso = new Date().toISOString();
        const savedLocal: InvoiceData = {
          ...updated,
          createdAt: updated.createdAt ?? nowIso,
          updatedAt: nowIso,
        };
        setInvoices((prev) => {
          const exists = prev.some((i) => i.id === savedLocal.id);
          const next = exists
            ? prev.map((i) => (i.id === savedLocal.id ? savedLocal : i))
            : [savedLocal, ...prev];
          saveLocalInvoices(next);
          return next;
        });
        setEditingInvoice(savedLocal);
        setEditingIsNew(false);
        setEditingOriginalStatus(savedLocal.status);
        setEditingOriginalItemIds(savedLocal.items.map((i) => i.id));
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleTransitionStatus = async (invoice: InvoiceData, nextStatus: InvoiceStatus) => {
    if (invoice.status === nextStatus || invoice.status === 'paid') return;
    setBusyInvoiceId(invoice.id);
    try {
      if (user) {
        await transitionInvoiceStatus(user.uid, invoice.id, invoice.status, nextStatus);
      }
      setInvoices((prev) => {
        const next = prev.map((item) =>
          item.id === invoice.id
            ? { ...item, status: nextStatus, updatedAt: new Date().toISOString() }
            : item
        );
        if (!user) saveLocalInvoices(next);
        return next;
      });
    } finally {
      setBusyInvoiceId(null);
    }
  };

  const handleExportPdfFromTracker = async (invoice: InvoiceData) => {
    let full = invoice;
    if (user && invoice.items.length === 0) {
      setBusyInvoiceId(invoice.id);
      try {
        const items = await fetchInvoiceItems(user.uid, invoice.id);
        full = { ...invoice, items };
      } finally {
        setBusyInvoiceId(null);
      }
    }
    exportInvoiceToPdf(full);
  };

  const handleDuplicateAsDraft = async (invoice: InvoiceData) => {
    let source = invoice;
    if (user && invoice.items.length === 0) {
      setBusyInvoiceId(invoice.id);
      try {
        const items = await fetchInvoiceItems(user.uid, invoice.id);
        source = { ...invoice, items };
      } finally {
        setBusyInvoiceId(null);
      }
    }

    const today = getTodayIso();
    const duplicated: InvoiceData = {
      ...source,
      id: generateId('inv'),
      invoiceNumber: `${source.invoiceNumber}-COPY`.slice(0, 40),
      status: 'draft',
      issueDate: today,
      dueDate: addDaysIso(today, 30),
      items: source.items.map((item, idx) => ({
        ...item,
        id: generateId('item'),
        sortOrder: idx,
      })),
      createdAt: undefined,
      updatedAt: undefined,
    };

    setEditingInvoice(duplicated);
    setEditingIsNew(true);
    setEditingOriginalStatus('draft');
    setEditingOriginalItemIds([]);
    setView('editor');
  };

  const handleDeleteInvoice = async (invoice: InvoiceData) => {
    setBusyInvoiceId(invoice.id);
    try {
      if (user) {
        await deleteInvoiceFromCloud(user.uid, invoice.id);
      }
      setInvoices((prev) => {
        const next = prev.filter((i) => i.id !== invoice.id);
        if (!user) saveLocalInvoices(next);
        return next;
      });
    } finally {
      setBusyInvoiceId(null);
    }
  };

  const handleSaveProfile = async (nextProfile: BusinessProfile) => {
    setIsSaving(true);
    try {
      if (user) {
        const saved = await saveBusinessProfile(user.uid, nextProfile);
        setProfile(saved);
      } else {
        saveLocalProfile(nextProfile);
        setProfile(nextProfile);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const editorIsCloudLockedPaid = Boolean(
    user && !editingIsNew && editingOriginalStatus === 'paid'
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: [Brand title] — [Concise nav links] — [1 primary action] */}
      <header className="no-print bg-white border-b border-slate-200 px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => setView('tracker')}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Draftmark
        </button>

        <nav className="flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => setView('tracker')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              view === 'tracker'
                ? 'text-slate-900 underline underline-offset-8 decoration-2 decoration-blue-700'
                : 'hover:text-slate-900'
            }`}
          >
            Invoices
          </button>
          <button
            type="button"
            onClick={() => {
              if (!editingInvoice) {
                handleCreateNew();
              } else {
                setView('editor');
              }
            }}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              view === 'editor'
                ? 'text-slate-900 underline underline-offset-8 decoration-2 decoration-blue-700'
                : 'hover:text-slate-900'
            }`}
          >
            Editor
          </button>
          <button
            type="button"
            onClick={() => setView('profile')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              view === 'profile'
                ? 'text-slate-900 underline underline-offset-8 decoration-2 decoration-blue-700'
                : 'hover:text-slate-900'
            }`}
          >
            Profile
          </button>
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={handleCreateNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>New Invoice</span>
          </button>
        </div>
      </header>

      {/* Account & Cloud Sync Strip (below header to preserve strict 3-zone header contract) */}
      <div className="no-print bg-slate-50 border-b border-slate-200 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        {!authReady ? (
          <span>Checking account session...</span>
        ) : user ? (
          <div className="flex flex-wrap items-center justify-between gap-3 w-full">
            <div className="flex items-center gap-2 min-w-0">
              <Cloud className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span className="truncate">
                Synced to cloud · <span className="font-medium text-slate-800">{user.email}</span>
              </span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {pendingLocalImportCount > 0 && (
                <button
                  type="button"
                  disabled={isImportingLocal}
                  onClick={handleImportLocalToCloud}
                  className="inline-flex items-center gap-1.5 font-medium text-blue-700 hover:text-blue-800 hover:underline underline-offset-2 cursor-pointer"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>
                    {isImportingLocal
                      ? 'Importing...'
                      : `Import ${pendingLocalImportCount} local invoices`}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 font-medium cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 w-full">
            <span>
              Local browser workspace · Sign in with Google to sync invoices across devices.
            </span>
            <div className="flex items-center gap-3 shrink-0">
              {authError && <span className="text-red-700">{authError}</span>}
              <button
                type="button"
                onClick={handleSignIn}
                className="inline-flex items-center gap-1.5 font-medium text-blue-700 hover:text-blue-800 hover:underline underline-offset-2 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign in with Google</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Content Viewport */}
      <main className="flex-1">
        {view === 'tracker' && (
          <InvoiceTracker
            invoices={invoices}
            isLoading={isLoadingData}
            defaultCurrency={profile.defaultCurrency}
            busyInvoiceId={busyInvoiceId}
            onCreateNew={handleCreateNew}
            onOpenInvoice={handleOpenInvoice}
            onTransitionStatus={handleTransitionStatus}
            onExportPdf={handleExportPdfFromTracker}
            onDuplicate={handleDuplicateAsDraft}
            onDelete={handleDeleteInvoice}
          />
        )}

        {view === 'editor' && editingInvoice && (
          <InvoiceEditor
            key={editingInvoice.id}
            invoice={editingInvoice}
            isNew={editingIsNew}
            isCloudLockedPaid={editorIsCloudLockedPaid}
            profile={profile ?? createDefaultBusinessProfile()}
            isSaving={isSaving}
            onBack={() => setView('tracker')}
            onSave={handleSaveInvoice}
            onDuplicateAsDraft={handleDuplicateAsDraft}
          />
        )}

        {view === 'profile' && (
          <BusinessProfileView
            key={user?.uid ?? 'local'}
            profile={profile}
            isSaving={isSaving}
            onSave={handleSaveProfile}
          />
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
