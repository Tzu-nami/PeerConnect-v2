import { useState } from 'react';
import SearchBar from '@/components/ui/SearchBar';
import SessionTableRow from './SessionTableRow';
import {Semester} from "@/types/semester";
import SemesterFilter from "@/components/admin/SemesterFilter";


// Icons
import { MdArrowUpward, MdArrowDownward, MdUnfoldMore, MdKeyboardArrowDown } from "react-icons/md";

import type { AdminSession } from '@/types/admin';
import EmptyState from "@/components/ui/charts/EmptyState";

interface SessionTableProps {
  sessions: AdminSession[];
  totalCount: number;
  searchQuery: string;
  onSearch: (q: string) => void;
  statusFilters: string[];
  onStatusChange: (statuses: string[]) => void;
  availableStatuses: string[];
  sortCol: string;
  sortDir: 'asc' | 'desc';
  onSort: (col: string) => void;
  onView: (s: AdminSession) => void;
  onEdit: (s: AdminSession) => void;
  onCancel: (s: AdminSession) => void;
  onAssignRoom: (s: AdminSession) => void;
  semesters: Semester[];
  selectedSemesterId: string | null;
  onSemesterChange: (id: string) => void;
  mentorFilter: string;
  onMentorChange: (mentor: string) => void;
  availableMentors: string[];
  onResetFilters: () => void;
  onChangeStatus: (s: AdminSession) => void;
}

function SortIcon({ col, sortCol, sortDir }: { col: string, sortCol: string, sortDir: 'asc' | 'desc' }) {
  if (sortCol !== col) return <MdUnfoldMore className="text-text-white-light" />;
  return sortDir === 'asc' ? <MdArrowUpward className="text-text-primary" /> : <MdArrowDownward className="text-text-primary" />;
}


export default function SessionTable({ 
  sessions, totalCount, searchQuery, onSearch, statusFilters, onStatusChange, availableStatuses, sortCol, sortDir, onSort, onView, onEdit, onCancel, semesters, selectedSemesterId, onSemesterChange, mentorFilter, onMentorChange, availableMentors, onResetFilters, onAssignRoom, onChangeStatus
}: SessionTableProps) {
  
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  // Status filters
  const toggleStatus = (status: string) => {
    if (statusFilters.includes(status)) {
      onStatusChange(statusFilters.filter(s => s !== status));
    } else {
      onStatusChange([...statusFilters, status]);
    }
  };

  const getFilterLabel = (status: string) => {
    if (status === 'no_show') return 'No Show';
    if (status === 'rejected') return 'Unavailable';
    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  return (
    <div className="rounded-xl shadow-md border border-white-border mt-5 bg-white">
      {/* Header, search, filters */}
      <div className="flex flex-wrap gap-4 justify-between items-center p-5">
        <div>
          <h2 className="font-bold text-lg text-text-primary">Session List</h2>
          <p className="text-sm text-text-white-light font-medium">{totalCount} Result{totalCount !==1 ? 's' : ''} found</p>
        </div>
        <div className="flex gap-3 items-center flex-wrap">
          <SearchBar 
            value={searchQuery} 
            onChange={onSearch} 
            placeholder="Search sessions..." 
            className="w-56" 
          />

            <SemesterFilter
                semesters={semesters}
                selected={selectedSemesterId}
                onChange={onSemesterChange}
            />
            <select
              value={mentorFilter}
              onChange={(e) => onMentorChange(e.target.value)}
              className="px-4 py-2 text-xs font-medium text-text-primary border border-white-border rounded-lg bg-white outline-none focus:ring-1 focus:border-text-brown-light focus:ring-text-brown-light/30 transition-shadow h-[36px] w-[220px] shadow-sm cursor-pointer"
            >
              <option value="all">All Mentors</option>
              {availableMentors.map((mentor) => (
                <option key={mentor} value={mentor}>
                  {mentor}
                </option>
              ))}
            </select>

          <div className="relative">
            {/* Status filters */}
            <button 
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className="px-4 py-2 text-xs font-medium text-text-primary border border-white-border rounded-lg bg-white outline-none focus:ring-1 focus:border-text-brown-light focus:ring-text-brown-light/30 transition-shadow h-[36px] w-[140px] flex items-center justify-between gap-3 shadow-sm cursor-pointer"
            >
              <span>
                {statusFilters.length === 0 
                  ? 'All Statuses' 
                  : statusFilters.length === 1
                    ? getFilterLabel(statusFilters[0])
                    : `${statusFilters.length} Selected`}
              </span>
              <MdKeyboardArrowDown className={`text-xl text-slate-400 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
            </button>
            {isDropdownOpen && (
              <>
                <div 
                  className="fixed inset-0 z-40" 
                  onClick={() => setIsDropdownOpen(false)} 
                />
                
                <div className="absolute right-0 mt-2 w-48 bg-white border border-white-border rounded-xl shadow-xl z-50 py-2 overflow-hidden">
                  {availableStatuses.map(status => (
                    <label 
                      key={status} 
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-white-hover hover:rounded-lg cursor-pointer transition"
                    >
                      <input 
                        type="checkbox"
                        checked={statusFilters.includes(status)}
                        onChange={() => toggleStatus(status)}
                        className="w-4 h-4 text-up-maroon border-white-border rounded focus:ring-up-maroon/30 cursor-pointer"
                      />
                      <span className="text-sm font-bold text-slate-700">
                        {getFilterLabel(status)}
                      </span>
                    </label>
                  ))}
                </div>
              </>
            )}
          </div>
          <button
              onClick={onResetFilters}
              className="h-[36px] px-3 rounded-lg border border-white-border text-xs font-bold text-text-white-light hover:bg-white-dark transition-colors cursor-pointer"
            >
              Reset
            </button>
        </div>
      </div>

      {/* Table */}
      <div className="border-t border-white-border overflow-x-auto">
        <table className="w-full text-left text-sm table-fixed min-w-[800px]">
          <thead className="border-b border-white-border bg-white-dark">
            <tr>
              <th className="px-5 py-3 w-[20%]">
                <button onClick={() => onSort('date')} className={`flex items-center gap-1 text-xs uppercase tracking-wider hover:text-text-primary transition cursor-pointer ${sortCol === 'date' ? 'font-extrabold text-text-primary' : 'font-bold text-text-white-light'}`}>
                  Date & Time <SortIcon col="date" sortCol={sortCol} sortDir={sortDir} />
                </button>
              </th>
              <th className="px-5 py-3 w-[18%]">
                <button onClick={() => onSort('student')} className={`flex items-center gap-1 text-xs uppercase tracking-wider hover:text-text-primary transition cursor-pointer ${sortCol === 'student' ? 'font-extrabold text-text-primary' : 'font-bold text-text-white-light'}`}>
                  Student <SortIcon col="student" sortCol={sortCol} sortDir={sortDir} />
                </button>
              </th>
              <th className="px-5 py-3 w-[15%]">
                <button onClick={() => onSort('mentor')} className={`flex items-center gap-1 text-xs uppercase tracking-wider hover:text-text-primary transition cursor-pointer ${sortCol === 'mentor' ? 'font-extrabold text-text-primary' : 'font-bold text-text-white-light'}`}>
                  Mentor <SortIcon col="mentor" sortCol={sortCol} sortDir={sortDir} />
                </button>
              </th>
              <th className="px-5 py-3 w-[15%]">
                <button onClick={() => onSort('subject')} className={`flex items-center gap-1 text-xs uppercase tracking-wider hover:text-text-primary transition cursor-pointer ${sortCol === 'subject' ? 'font-extrabold text-text-primary' : 'font-bold text-text-white-light'}`}>
                  Course <SortIcon col="subject" sortCol={sortCol} sortDir={sortDir} />
                </button>
              </th>
              <th className="px-5 py-3 w-[12%] text-center">
                <button onClick={() => onSort('status')} className={`flex items-center gap-1 text-xs uppercase tracking-wider hover:text-text-primary transition cursor-pointer ${sortCol === 'status' ? 'font-extrabold text-text-primary' : 'font-bold text-text-white-light'}`}>
                  Status <SortIcon col="status" sortCol={sortCol} sortDir={sortDir} />
                </button>
              </th>
              <th className="px-5 py-3 w-[10%] text-xs font-bold text-text-white-light uppercase tracking-wider text-center">
                Actions
              </th>
            </tr>
          </thead>
            <tbody>
            {!selectedSemesterId ? (
                <tr>
                    <td colSpan={6}>
                        <EmptyState />
                    </td>
                </tr>
            ) : sessions.length > 0 ? (
                sessions.map(s => (
                    <SessionTableRow
                        key={s.id}
                        session={s}
                        onView={onView}
                        onEdit={onEdit}
                        onCancel={onCancel}
                        onAssignRoom={onAssignRoom}
                        onChangeStatus={onChangeStatus}
                    />
                ))
            ) : (
                <tr>
                    <td colSpan={6} className="text-center py-12 text-sm text-text-white-light italic">
                        <p className="text-sm font-semibold text-slate-500">
                            No sessions match your filters.
                        </p>
                    </td>
                </tr>
            )}
            </tbody>
        </table>
      </div>
    </div>
  );
}