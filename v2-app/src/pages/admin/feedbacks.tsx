import type { GetServerSideProps } from "next";
import { useMemo, useState } from "react";

// Components
import FeedbackTable from "@/components/admin/feedbacks/FeedbackTable";
import FeedbackDetailModal from "@/components/admin/feedbacks/FeedbackDetailModal";
import Pagination from "@/components/ui/Pagination";
import StatCard from '@/components/ui/StatCard';

// Utilities
import { createClient } from "@/utils/supabase/server";
import { getServerSideUserRole } from "@/utils/getServerSideUserRole";
import { getRecentSemesters } from '@/utils/services/sessionService';
import {Semester} from "@/types/semester";
import { useRouter } from "next/router";
import { FaChartBar, FaListCheck } from "react-icons/fa6";
import { FaStar } from "react-icons/fa";

export type SortKey =
    | "date"
    | "mentor_name"
    | "subject"
    | "topic"
    | "feedback"
    | "rating"
    | "time";

export type SortDirection = "asc" | "desc";

export type FeedbackRow = {
    id: string;
    mentor_name: string;
    subject: string;
    topic: string;
    date_submitted: string | null;
    date_formatted: string;
    feedback: string;
    has_feedback: boolean;
    avg: number | null;
    avgLabel: string;
    q1: number | null;
    q2: number | null;
    q3: number | null;
    q4: number | null;
    q5: number | null;
    q6: number | null;
    q7: number | null;
    q8: number | null;
    q9: number | null;
    q10: boolean | string | number | null;
};

type CompletedSession = {
    mentor_name: string;
};

type Props = {
    feedbacks: FeedbackRow[];
    completedSessionsWithMentor: CompletedSession[];
    semesters: Semester[];
    selectedSemesterId: string | null;
};

const ITEMS_PER_PAGE = 8;

function formatDate(value: string | null) {
    if (!value) return "-";

    return new Intl.DateTimeFormat("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
    }).format(new Date(value));
}

function getAverage(row: any) {
    const scores = [
        row.q1,
        row.q2,
        row.q3,
        row.q4,
        row.q5,
        row.q6,
        row.q7,
        row.q8,
        row.q9,
    ]
        .map((score) =>
            score === null || score === undefined ? null : Number(score)
        )
        .filter((score): score is number => score !== null && !Number.isNaN(score));

    if (scores.length === 0) return null;

    return (
        Math.round(
            (scores.reduce((sum, score) => sum + score, 0) / scores.length) * 10
        ) / 10
    );
}

function getRatingLabel(avg: number | null) {
    if (avg === null) return "N/A";
    if (avg >= 4.5) return "Excellent";
    if (avg >= 3.5) return "Good";
    if (avg >= 2.5) return "Average";
    return "Poor";
}

function getSortValue(row: FeedbackRow, key: SortKey) {
    if (key === "date") {
        return row.date_submitted ? new Date(row.date_submitted).getTime() : 0;
    }

    if (key === "rating") {
        return row.avg ?? -1;
    }

    if (key === "time") {
        const isOnTime = row.q10 === true || row.q10 === "1" || row.q10 === 1;
        return isOnTime ? 1 : 0;
    }

    return String(row[key] ?? "").toLowerCase();
}

export default function AdminFeedbacksPage({ feedbacks, completedSessionsWithMentor, semesters, selectedSemesterId }: Props) {
    const [searchQuery, setSearchQuery] = useState("");
    const [mentorFilter, setMentorFilter] = useState("all");
    const [ratingFilter, setRatingFilter] = useState("all");
    const [sortCol, setSortCol] = useState<SortKey>("date");
    const [sortDir, setSortDir] = useState<SortDirection>("desc");
    const [currentPage, setCurrentPage] = useState(1);
    const [selectedFeedback, setSelectedFeedback] = useState<FeedbackRow | null>(null);

    const router = useRouter()

    const mentorOptions = useMemo(() => {
        return [...new Set(feedbacks.map((fb) => fb.mentor_name).filter(Boolean))].sort();
    }, [feedbacks]);

    const handleSemesterChange = (semesterId: string) => {
        router.push({ pathname: router.pathname, query: { semester: semesterId } });
    };

    const filteredFeedbacks = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        return feedbacks.filter((fb) => {
            const matchesSearch =
                !query ||
                [
                    fb.date_formatted,
                    fb.mentor_name,
                    fb.subject,
                    fb.topic,
                    fb.feedback,
                    fb.avgLabel,
                ].some((value) => String(value).toLowerCase().includes(query));

            const matchesMentor =
                mentorFilter === "all" || fb.mentor_name === mentorFilter;

            const matchesRating =
                ratingFilter === "all" || fb.avgLabel === ratingFilter;

            return matchesSearch && matchesMentor && matchesRating;
        }).sort((a, b) => {
            const aValue = getSortValue(a, sortCol);
            const bValue = getSortValue(b, sortCol);
            const result = aValue > bValue ? 1 : aValue < bValue ? -1 : 0;

            return sortDir === "asc" ? result : -result;
        });
    }, [feedbacks, mentorFilter, ratingFilter, searchQuery, sortCol, sortDir]);

    const mentorRatingFilteredCards = useMemo(() => {
        const mentorRatingFilteredFeedbacks = feedbacks.filter((fb) => {
            const matchesMentor = mentorFilter === 'all' || fb.mentor_name === mentorFilter
            const matchesRating = ratingFilter === 'all' || fb.avgLabel === ratingFilter
            return matchesMentor && matchesRating
        })

        const validAverages = mentorRatingFilteredFeedbacks
            .map((fb) => fb.avg)
            .filter((avg): avg is number => avg !== null)

        const overallAverage = validAverages.length > 0
            ? validAverages.reduce((sum, avg) => sum + avg, 0) / validAverages.length
            : 0

        return {
            total: mentorRatingFilteredFeedbacks.length,
            avg: overallAverage.toFixed(1)
        }
    }, [feedbacks, mentorFilter, ratingFilter])

    const mentorFilteredSessionsCount = useMemo(() => {
        return completedSessionsWithMentor.filter((session) => {
            return mentorFilter === 'all' || session.mentor_name === mentorFilter
        }).length
    }, [completedSessionsWithMentor, mentorFilter])

    const totalPages = Math.max(
        1,
        Math.ceil(filteredFeedbacks.length / ITEMS_PER_PAGE)
    );

    const paginatedFeedbacks = filteredFeedbacks.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    );

    function handleSort(col: SortKey) {
        if (sortCol === col) {
            setSortDir((direction) => (direction === "asc" ? "desc" : "asc"));
        } else {
            setSortCol(col);
            setSortDir(col === "date" || col === "rating" ? "desc" : "asc");
        }
    }

    function handleSearch(query: string) {
        setSearchQuery(query);
        setCurrentPage(1);
    }

    function handleMentorFilter(value: string) {
        setMentorFilter(value);
        setCurrentPage(1);
    }

    function handleRatingFilter(value: string) {
        setRatingFilter(value);
        setCurrentPage(1);
    }

    function resetFilters() {
        setSearchQuery("");
        setMentorFilter("all");
        setRatingFilter("all");
        setCurrentPage(1);
    }

    return (
        <>
            <div className="border-b border-white-border">
                <h1 className="text-xl md:text-2xl xl:text-3xl font-extrabold tracking-tight text-up-maroon">
                    Student Feedbacks
                </h1>
                <p className="text-xs md:text-sm xl:text-base font-medium text-slate-500 mt-1 mb-3">
                    All student feedbacks collected from completed sessions.
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-5 w-full">
                <StatCard
                    label="Total Responses"
                    value={mentorRatingFilteredCards.total} icon={<FaChartBar />}
                    borderColor="border-l-orange-600" iconColor="text-orange-600" />
                <StatCard
                    label="Total Sessions"
                    value={mentorFilteredSessionsCount} icon={<FaListCheck />}
                    borderColor="border-l-green-600" iconColor="text-green-600" />
                <StatCard
                    label="Average Rating"
                    value={mentorRatingFilteredCards.avg} icon={<FaStar />}
                    borderColor="border-l-purple-600" iconColor="text-purple-600" />
            </div>

            <FeedbackTable
                feedbacks={paginatedFeedbacks}
                totalCount={filteredFeedbacks.length}
                searchQuery={searchQuery}
                onSearch={handleSearch}
                mentorOptions={mentorOptions}
                mentorFilter={mentorFilter}
                onMentorFilter={handleMentorFilter}
                ratingFilter={ratingFilter}
                onRatingFilter={handleRatingFilter}
                onResetFilters={resetFilters}
                sortCol={sortCol}
                sortDir={sortDir}
                onSort={handleSort}
                onView={setSelectedFeedback}
                semesters={semesters}
                selectedSemesterId={selectedSemesterId}
                onSemesterChange={handleSemesterChange}
            />

            <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
            />

            <FeedbackDetailModal
                feedback={selectedFeedback}
                onClose={() => setSelectedFeedback(null)}
            />
        </>
    );
}

export const getServerSideProps: GetServerSideProps<Props> = async (context) => {
    const supabase = createClient(context);
    const userRole = await getServerSideUserRole(context);

    if (userRole !== "admin") {
        return {
            redirect: {
                destination: userRole ? `/${userRole}/dashboard` : "/login",
                permanent: false,
            },
        };
    }

    const semesters = await getRecentSemesters(supabase);
    const currentSemester = semesters.find(s => s.is_current);
    const selectedSemesterId = (context.query.semester as string) ?? currentSemester?.id ?? null;

    const [
        { data: feedbackRows },
        { data: bookingRows },
        { data: mentorRows },
        { data: profileRows },
        { data: completedSessions },
    ] = await Promise.all([
        supabase
            .from("feedback")
            .select("*")
            .order("date_submitted", { ascending: false }),
        supabase
            .from("bookings")
            .select("id, mentor_id, student_id, topic, subjects ( code, name ), date, schedule_start, schedule_end, booking_status")
            .eq("semester_id", selectedSemesterId),
        supabase
            .from("mentor_profiles")
            .select("id, user_id"),
        supabase
            .from("user_profiles")
            .select("id, firstName, lastName"),
        supabase
            .from("bookings")
            .select("id, mentor_id")
            .eq("booking_status", "completed")
            .eq("semester_id", selectedSemesterId),
    ]);

    const bookingsById = new Map(
        (bookingRows ?? []).map((booking: any) => [String(booking.id), booking])
    );

    const mentorsById = new Map(
        (mentorRows ?? []).map((mentor: any) => [String(mentor.id), mentor])
    );

    const profilesById = new Map(
        (profileRows ?? []).map((profile: any) => [String(profile.id), profile])
    );

    const feedbacks: FeedbackRow[] = (feedbackRows ?? [])
        .filter((fb: any) => fb.booking_id && bookingsById.has(String(fb.booking_id)))
        .map((fb: any) => {
            const booking = fb.booking_id
                ? bookingsById.get(String(fb.booking_id))
                : null;

            const mentor = booking?.mentor_id
                ? mentorsById.get(String(booking.mentor_id))
                : fb.mentor_id
                    ? mentorsById.get(String(fb.mentor_id))
                    : null;

            const profile = mentor?.user_id
                ? profilesById.get(String(mentor.user_id))
                : null;

            const mentorName = profile
                ? `${profile.lastName ?? ""}, ${profile.firstName ?? ""}`
                    .replace(/^,\s*/, "")
                    .trim()
                : "-";

            const avg = getAverage(fb);

            return {
                id: String(fb.id),
                mentor_name: mentorName || "N/A",
                subject: booking?.subjects?.code
                    ? `${booking.subjects.code}`
                    : "N/A",
                topic: booking?.topic || "N/A",
                date_submitted: fb.date_submitted ?? null,
                date_formatted: formatDate(fb.date_submitted ?? null),
                feedback: fb.feedback || "N/A",
                has_feedback: !!fb.feedback,
                avg,
                avgLabel: getRatingLabel(avg),
                q1: fb.q1 ?? null,
                q2: fb.q2 ?? null,
                q3: fb.q3 ?? null,
                q4: fb.q4 ?? null,
                q5: fb.q5 ?? null,
                q6: fb.q6 ?? null,
                q7: fb.q7 ?? null,
                q8: fb.q8 ?? null,
                q9: fb.q9 ?? null,
                q10: fb.q10 ?? null,
            };
        });

    const completedSessionsWithMentor: CompletedSession[] = (completedSessions ?? []).map((booking: any) => {
        const mentor = booking.mentor_id ? mentorsById.get(String(booking.mentor_id)) : null;
        const profile = mentor?.user_id ? profilesById.get(String(mentor.user_id)) : null;
        const mentorName = profile
            ? `${profile.lastName ?? ""}, ${profile.firstName ?? ""}`.replace(/^,\s*/, "").trim()
            : "-";
        return { mentor_name: mentorName || "N/A" };
    });

    return {
        props: {
            feedbacks,
            completedSessionsWithMentor,
            semesters,
            selectedSemesterId,
        },
    };
};