import { useState, useMemo, useEffect  } from 'react';
import { useRouter } from 'next/router';
import type { GetServerSideProps, GetServerSidePropsContext } from 'next';
import { createClient as createServerClient } from '@/utils/supabase/server';

// UI
import StatCard from '@/components/ui/StatCard';
import Pagination from '@/components/ui/Pagination';
import SessionTable from '@/components/admin/sessions/SessionTable';
import { FaListCheck, FaCircleCheck, FaHourglassHalf, FaStopwatch } from 'react-icons/fa6';
import { toast } from 'sonner';

// Modals
import SessionDetailModal from '@/components/admin/sessions/ViewSessionModal';
import EditSessionModal from '@/components/admin/sessions/EditSessionModal';
import CancelSessionModal from '@/components/admin/sessions/CancelSessionModal';
import AssignRoomModal from '@/components/admin/sessions/AssignRoomModal';
import ConfirmModal from '@/components/ui/ConfirmModal';

// Data fetch
import { getRecentSemesters, getAdminSessionsData } from '@/utils/services/sessionService';
import type { AdminSession } from '@/types/admin';
import {Semester} from "@/types/semester";

const PAGE_SIZE = 10;

interface SessionProps {
    initialSessions: AdminSession[];
    semesters: Semester[]
    selectedSemesterId: string | null;
}

export default function AdminSessionsPage({ initialSessions, semesters, selectedSemesterId }: SessionProps) {
  const router = useRouter();

    const handleSemesterChange = (semesterId: string) => {
        router.push({ pathname: router.pathname, query: { semester: semesterId } });
    };

    // Open session modal from URL query
    useEffect(() => {
        const sessionId = router.query.sessionId

        if (sessionId && typeof sessionId === 'string' && initialSessions.length > 0) {
            const found = initialSessions.find((session) => session.id === sessionId)

            if (found) {
                setViewSession(found)
            }
        }
    }, [router.query, initialSessions])

    // Table
    const [search, setSearch] = useState('');
    const [statusFilters, setStatusFilters] = useState<string[]>([]);
    const [sortCol, setSortCol] = useState('date');
    const [sortDir, setSortDir] = useState<'asc'|'desc'>('desc');
    const [currentPage, setCurrentPage] = useState(1);
    const [mentorFilter, setMentorFilter] = useState('all');

    // Modal
    const [viewSession, setViewSession] = useState<AdminSession | null>(null);
    const [editSession, setEditSession] = useState<AdminSession | null>(null);
    const [cancelSession, setCancelSession] = useState<AdminSession | null>(null);
    const [assignRoomSession, setAssignRoomSession] = useState<AdminSession | null>(null);

    const [statusModalSession, setStatusModalSession] = useState<AdminSession | null>(null);
    const [newStatus, setNewStatus] = useState<string>('pending');
    const [statusLoading, setStatusLoading] = useState(false);

    const openChangeStatusModal = (session: AdminSession) => {
        setStatusModalSession(session);
        setNewStatus('pending');
    };

    const handleConfirmStatusChange = async () => {
        if (!statusModalSession) return;
        setStatusLoading(true);
        try {
            const idsToUpdate = statusModalSession.group_ids?.length > 0 
                ? statusModalSession.group_ids 
                : [statusModalSession.id];

            const res = await fetch('/api/sessions/update-status', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    booking_ids: idsToUpdate,
                    booking_status: newStatus,
                }),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || 'Failed to update status.');
            }

            toast.success('Session status updated successfully.');
            setStatusModalSession(null);
            handleRefresh();
        } catch (err: any) {
            toast.error(err.message || 'Error updating status.');
        } finally {
            setStatusLoading(false);
        }
    };

    // Filters
    const availableStatuses = useMemo(() => {
        return Array.from(new Set(initialSessions.map(s => s.status)));
    }, [initialSessions]);

    const availableMentors = useMemo(() => {
        const mentors = initialSessions.map(s => s.mentor).filter(m => m && m !== '—');
        return Array.from(new Set(mentors)).sort();
    }, [initialSessions]);

    // Filters and sort
    const filtered = useMemo(() => {
        const q = search.toLowerCase();
        
        return initialSessions.filter((s) => {
                const matchesSearch = !q || [s.student, s.mentor, s.subject, s.topic, s.date].join(' ').toLowerCase().includes(q);
                const matchesStatus = statusFilters.length === 0 || statusFilters.includes(s.status);
                const matchesMentor = mentorFilter === 'all' || s.mentor === mentorFilter;

                return matchesSearch && matchesStatus && matchesMentor;
            }).sort((a, b) => {
                let valA = a[sortCol as keyof AdminSession] ?? '';
                let valB = b[sortCol as keyof AdminSession] ?? '';

                // Convert dates
                if (sortCol === 'date') {
                    valA = new Date(a.date).getTime();
                    valB = new Date(b.date).getTime();
                }
                if (typeof valA === 'string') valA = valA.toLowerCase();
                if (typeof valB === 'string') valB = valB.toLowerCase();
                if (valA < valB) return sortDir === 'asc' ? -1 : 1;
                if (valA > valB) return sortDir === 'asc' ? 1 : -1;

                return 0;
            })
    }, [initialSessions, search, statusFilters, mentorFilter, sortCol, sortDir]);

    const mentorFilteredCards = useMemo(() => {
        const mentorFilteredSessions = initialSessions.filter((session) => {
            return mentorFilter === 'all' || session.mentor === mentorFilter
        })

        // Stat card data
        const completedSessions = mentorFilteredSessions.filter((session) => (session.status === 'completed'))
        const acceptedSessions = mentorFilteredSessions.filter((session) => (session.status === 'accepted'))
        const pendingSessions = mentorFilteredSessions.filter((session) => (session.status === 'pending'))
        const totalRawHours = completedSessions.reduce((sum, session) => sum + (session.durationHours || 0), 0)
        const totalMins = Math.round(totalRawHours * 60);
        const hrs = Math.floor(totalMins / 60);
        const mins = totalMins % 60

        return {
            total: mentorFilteredSessions.length,
            accepted: acceptedSessions.length,
            pending: pendingSessions.length,
            totalHours: `${hrs}h ${mins}m`
        }
    }, [initialSessions, mentorFilter])

    function resetFilters() {
        setSearch("");
        setMentorFilter("all");
        setStatusFilters([]);
        setCurrentPage(1);
    }

    // Pagination
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const paginated  = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

    const handleSort = (col: string) => {
        if (sortCol === col) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
        else { setSortCol(col); setSortDir('asc'); }
        setCurrentPage(1);
    };

    const handleRefresh = () => {
        router.replace(router.asPath);
    };

    function handleStatusChange(statuses: string[]) {
        setStatusFilters(statuses);
        setCurrentPage(1);
    }

    return (
        <div>
            {/* Header */}
            <div className="border-white-border">
                <div>
                    <h1 className="text-xl md:text-2xl xl:text-3xl font-extrabold tracking-tight text-up-maroon">
                        Session Management
                    </h1>
                    <p className="text-xs md:text-sm xl:text-base font-medium text-slate-500 mt-1 mb-3">
                        LRC Registry of all tutorial sessions across all mentors
                    </p>
                </div>
            </div>

            {/* Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 w-full mt-5 mb-6">
                <StatCard
                    onClick={() => handleStatusChange([])}
                    label="All Sessions"
                    value={mentorFilteredCards.total} icon={<FaListCheck />}
                    borderColor="border-l-green-600" iconColor="text-green-600" />
                <StatCard
                    onClick={() => handleStatusChange(["accepted"])}
                    label="Accepted"
                    value={mentorFilteredCards.accepted} icon={<FaCircleCheck />}
                    borderColor="border-l-blue-600" iconColor="text-blue-600" />
                <StatCard
                    onClick={() => handleStatusChange(["pending"])}
                    label="Pending"
                    value={mentorFilteredCards.pending} icon={<FaHourglassHalf />}
                    borderColor="border-l-yellow-500" iconColor="text-yellow-500"  />
                <StatCard
                    onClick={() => handleStatusChange(["completed"])}
                    label="Total Hours"
                    value={mentorFilteredCards.totalHours} icon={<FaStopwatch />}
                    borderColor="border-l-red-600" iconColor="text-red-600" />
            </div>

            {/* Table */}
            <>
                <SessionTable
                    sessions={paginated}
                    totalCount={filtered.length}
                    searchQuery={search}
                    onSearch={(q) => { setSearch(q); setCurrentPage(1); }}
                    statusFilters={statusFilters}
                    onStatusChange={(newStatuses) => { setStatusFilters(newStatuses); setCurrentPage(1); }}
                    availableStatuses={availableStatuses}
                    sortCol={sortCol}
                    sortDir={sortDir}
                    onSort={handleSort}
                    onView={(session) => setViewSession(session)}
                    onEdit={(session) => setEditSession(session)}
                    onCancel={(session) => setCancelSession(session)}
                    onAssignRoom={(session) => setAssignRoomSession(session)}
                    semesters={semesters}
                    selectedSemesterId={selectedSemesterId}
                    onSemesterChange={handleSemesterChange}
                    mentorFilter={mentorFilter}
                    onMentorChange={(m) => { setMentorFilter(m); setCurrentPage(1); }}
                    availableMentors={availableMentors}
                    onResetFilters={resetFilters}
                    onChangeStatus={openChangeStatusModal}
                />

                <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />

                {/* Modals */}
                <SessionDetailModal
                    isOpen={!!viewSession}
                    session={viewSession}
                    onClose={() => setViewSession(null)}
                />

                <EditSessionModal
                    isOpen={!!editSession}
                    session={editSession}
                    onClose={() => setEditSession(null)}
                    onSuccess={() => { handleRefresh(); setEditSession(null); toast.success("Hours updated successfully."); }}
                />

                <CancelSessionModal
                    isOpen={!!cancelSession}
                    session={cancelSession}
                    onClose={() => setCancelSession(null)}
                    onSuccess={() => { handleRefresh(); setCancelSession(null); toast.success("Session has been cancelled."); }}
                />

                <AssignRoomModal
                    isOpen={!!assignRoomSession}
                    session={assignRoomSession}
                    onClose={() => setAssignRoomSession(null)}
                    onSuccess={() => { handleRefresh(); setAssignRoomSession(null); toast.success("Room assigned successfully."); }}
                />

                <ConfirmModal
                    isOpen={!!statusModalSession}
                    title="Change Session Status"
                    message={
                        <div className="text-left space-y-3 mt-3 w-full">
                            <p className="text-sm text-slate-600 text-center">
                                Select a new status for <strong>{statusModalSession?.student}</strong> ({statusModalSession?.subject}).
                            </p>
                            <div>
                                <label className="block text-xs font-bold text-text-primary uppercase tracking-wider mb-1">
                                    New Status
                                </label>
                                <select
                                    value={newStatus}
                                    onChange={(e) => setNewStatus(e.target.value)}
                                    className="w-full px-3 py-2 text-sm font-semibold text-text-primary border border-white-border rounded-lg bg-white outline-none focus:ring-2 focus:ring-up-maroon/30"
                                >
                                    <option value="pending">Pending</option>
                                    {!statusModalSession?.is_open && (
                                        <>
                                            <option value="accepted">Accepted</option>
                                            <option value="completed">Completed</option>
                                            {statusModalSession?.status === 'cancelled' && (
                                                <option value="no_show">No Show</option>
                                            )}
                                        </>
                                    )}
                                </select>
                            </div>
                        </div>
                    }
                    confirmLabel="Update Status"
                    confirmClassName="bg-up-maroon hover:bg-up-maroon-dark text-white"
                    loading={statusLoading}
                    onCancel={() => setStatusModalSession(null)}
                    onConfirm={handleConfirmStatusChange}
                />
            </>
        </div>
    );
}

export const getServerSideProps: GetServerSideProps = async (context: GetServerSidePropsContext) => {
    const supabase = createServerClient(context);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { redirect: { destination: '/', permanent: false } };

    const { data: profile } = await supabase.from('user_profiles').select('role').eq('id', user.id).single();
    if (profile?.role !== 'admin') return { redirect: { destination: '/', permanent: false } };

    const semesters = await getRecentSemesters(supabase);
    const currentSemester = semesters.find(s => s.is_current);
    const selectedSemesterId = (context.query.semester as string) ?? currentSemester?.id ?? null;

    const { sessions } = await getAdminSessionsData(supabase, selectedSemesterId);

    return {
        props: {
            initialSessions: sessions, semesters, selectedSemesterId
        }
    }
};