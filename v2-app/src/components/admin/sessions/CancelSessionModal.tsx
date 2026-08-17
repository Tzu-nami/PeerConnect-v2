import { useState } from 'react';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { FaCircleExclamation } from 'react-icons/fa6';
import type { AdminSession } from '@/types/admin';
import { MentorSessionRow } from '@/pages/mentor/sessions';

interface CancelSessionModalProps {
  isOpen: boolean;
  session: AdminSession | null | MentorSessionRow;
  onClose: () => void;
  onSuccess: () => void;
}

export default function CancelSessionModal({ isOpen, session, onClose, onSuccess }: CancelSessionModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCancelExecution = async () => {
    if (!session) return;

    setIsSubmitting(true);
    try {
      const idsToCancel = session.group_ids?.length > 0 ? session.group_ids : [session.id];

      // ANY cancellations
      const wasOpenPool = 'isAny' in session ? session.isAny : false;
      const isMentor = 'isAny' in session;
      const url = isMentor ? '/api/sessions/update-status' : '/api/admin/sessions/cancel';
      const body = isMentor 
        ? { booking_ids: idsToCancel, booking_status: 'cancelled', revert_to_pool: wasOpenPool }
        : { ids: idsToCancel };

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to cancel the session.');
      }

      onSuccess();
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'An error occurred while canceling the session.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!session) return null;

  return (
    <ConfirmModal
      isOpen={isOpen}
      title="Cancel Tutorial Session"
      message={
        <div className="text-left bg-white p-4 rounded-xl border border-white-border text-xs text-text-primary space-y-2 mt-4">
          <p className="text-sm text-center font-medium text-slate-600 mb-2 normal-case">
            Are you sure you want to cancel this session? This action cannot be undone.
            {(session.group_ids?.length ?? 0) > 1 && (
              <span className="block mt-1 text-red-600 font-bold">
                This will cancel the session for all {session.group_ids.length} students in the group.
              </span>
            )}
          </p>
          <div className="flex justify-between">
            <span className="font-bold text-text-white-light uppercase tracking-wider">Student:</span>
            <span className="font-semibold text-slate-700 truncate max-w-[70%]" title={session.studentNames || session.student}>
              {session.student}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="font-bold text-text-white-light uppercase tracking-wider">Mentor:</span>
            <span className="font-semibold text-slate-700">{session.mentor}</span>
          </div>
          <div className="flex justify-between">
            <span className="font-bold text-text-white-light uppercase tracking-wider">Subject:</span>
            <span className="font-semibold text-slate-700">{session.subject}</span>
          </div>
          <div className="flex justify-between">
            <span className="font-bold text-text-white-light uppercase tracking-wider">Schedule:</span>
            <span className="font-semibold text-slate-700 text-right">{session.date}<br/>{session.time}</span>
          </div>
        </div>
      }
      icon={<FaCircleExclamation className="text-4xl text-red-600" />}
      confirmLabel="Cancel Session"
      confirmClassName="bg-red-600 hover:bg-red-700 text-white"
      loading={isSubmitting}
      onCancel={onClose}
      onConfirm={handleCancelExecution}
    />
  );
}