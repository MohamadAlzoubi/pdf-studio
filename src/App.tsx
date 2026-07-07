import { usePdfStore } from '@/store/pdfStore';
import { UploadScreen } from '@/components/upload/UploadScreen';
import { Workspace } from '@/components/layout/Workspace';

export default function App() {
  const status = usePdfStore((s) => s.status);
  const hasDocument = usePdfStore((s) => s.documentJson != null);

  const ready = status === 'ready' && hasDocument;

  return (
    <div className="h-full bg-slate-100">
      {ready ? <Workspace /> : <UploadScreen />}
    </div>
  );
}
