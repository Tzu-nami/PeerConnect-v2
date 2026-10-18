import { MdCancel, MdEdit, MdOutlineAddLocationAlt, MdRestore } from 'react-icons/md';
import type { AdminSession } from '@/types/admin';
import StatusBadge from '@/components/ui/StatusBadge';

interface RowProps {
  session: AdminSession;
  onView: (s: AdminSession) => void;
  onEdit: (s: AdminSession) => void;
  onCancel: (s: AdminSession) => void;
  onAssignRoom: (s: AdminSession) => void;
  onChangeStatus: (s: AdminSession) => void;
}

export default function SessionTableRow({ session, onView, onEdit, onCancel, onAssignRoom, onChangeStatus }: RowProps) {
  return (
    <tr onClick={() => onView(session)} className="border-t border-white-border hover:bg-white-hover transition cursor-pointer group">
      {/* Info */}
      <td className="px-5 py-4 align-middle">
        <p className="font-bold text-sm text-text-primary truncate">{session.date}</p>
        <p className="text-text-white-light text-xs truncate mt-0.5">
          {session.status === 'completed' ? session.durationText : session.time}
        </p>
      </td>
      <td className="px-5 py-4 align-middle">
        <p className="font-bold text-text-primary text-sm truncate" title={session.studentNames || session.student}>
          {session.student}
        </p>
        <p className="text-text-white-light text-xs truncate mt-0.5" title={session.emails || session.email}>
          {session.email}
        </p>
      </td>
      <td className="px-5 py-4 align-middle">
        <p className="font-bold text-sm text-text-primary truncate" title={`${session.mentor}`}>
          {session.mentor}
        </p>
        <p className="text-text-white-light text-xs truncate mt-0.5" title={session.room}>
          Room: {session.room}
        </p>
      </td>
      <td className="px-5 py-4 align-middle">
        <p className="font-bold text-sm text-text-primary truncate" title={`${session.subject}`}>
          {session.subject}
        </p>
        <p className="text-text-white-light text-xs truncate mt-0.5" title={session.topic}>
          {session.topic}
        </p>
      </td>
      <td className="px-5 py-4 align-middle">
        <StatusBadge status={session.status} />
      </td>

      {/* Actions */}
      <td className="px-5 py-4 align-middle text-sm text-center relative">
        {/* CHANGED: Only hide the dot for 'rejected' since 'cancelled' and 'no_show' now have actions */}
        {session.status !== 'rejected' && (
          <span className="w-2 h-2 rounded-full bg-text-brown-light inline-block group-hover:opacity-0 transition-all duration-150 ease-in-out" />
        )}
        <div className="absolute inset-0 flex items-center justify-center gap-2 text-lg opacity-0 group-hover:opacity-100 transition-all duration-200 ease-in-out">
          {/* Edit completed sessions */}
          {session.status === 'completed' && (
            <button 
              onClick={(e) => { e.stopPropagation(); onEdit(session); }}
              className="p-1.5 rounded-lg text-blue-600 hover:text-blue-700 bg-blue-100 hover:bg-blue-200 hover:scale-110 transition cursor-pointer" 
              title="Edit Logged Hours"
            >
              <MdEdit />
            </button>
          )}

          {session.status === 'accepted' && (
            <button 
              onClick={(e) => { e.stopPropagation(); onAssignRoom(session); }}
              className="p-1.5 rounded-lg text-emerald-600 hover:text-emerald-700 bg-emerald-100 hover:bg-emerald-200 hover:scale-110 transition cursor-pointer" 
              title="Assign Room"
            >
              <MdOutlineAddLocationAlt />
            </button>
          )}

          {/* Cancel sessions */}
          {(session.status === 'pending' || session.status === 'accepted') && (
            <button 
              onClick={(e) => { e.stopPropagation(); onCancel(session); }}
              className="p-1.5 rounded-lg text-red-600 hover:text-red-700 bg-red-100 hover:bg-red-200 hover:scale-110 transition cursor-pointer" 
              title="Cancel Session"
            >
              <MdCancel />
            </button>
          )}

          {/* Change status for No Show or Cancelled */}
          {(session.status === 'no_show' || session.status === 'cancelled') && (
            <button 
              onClick={(e) => { e.stopPropagation(); onChangeStatus(session); }}
              className="p-1.5 rounded-lg text-amber-600 hover:text-amber-700 bg-amber-100 hover:bg-amber-200 hover:scale-110 transition cursor-pointer" 
              title="Change Status"
            >
              <MdRestore />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}