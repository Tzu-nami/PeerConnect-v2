import type { NextApiRequest, NextApiResponse } from 'next';
import { createClient as createClientServer } from '@/utils/supabase/server';

type AllowedStatus = 'pending' | 'accepted' | 'rejected' | 'completed' | 'no_show' | 'cancelled';
const ALLOWED: AllowedStatus[] = ['pending', 'accepted', 'rejected', 'completed', 'no_show', 'cancelled'];

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    // Edit session status
    if (req.method !== 'POST') return res.status(405).end();

    // Check if authenticated
    const supabase = createClientServer({ req, res } as any);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return res.status(401).end();

    const { data: userProfile } = await supabase
        .from('user_profiles').select('role').eq('id', user.id).single();
    const isAdmin = userProfile?.role === 'admin';

    let mentorProfile = null;
    if (!isAdmin) {
        const { data } = await supabase
            .from('mentor_profiles').select('id').eq('user_id', user.id).single();
        if (!data) return res.status(403).end();
        mentorProfile = data;
    }

    const { booking_ids, booking_status, revert_to_pool } = req.body as { 
        booking_ids: string[]; 
        booking_status: AllowedStatus;
        revert_to_pool?: boolean;
    };

    if (!ALLOWED.includes(booking_status))
        return res.status(400).json({ error: 'Invalid status.' });
    if (!booking_ids || booking_ids.length === 0)
        return res.status(400).json({ error: 'No bookings provided.' });

    // Fetch initial bookings (including group_id)
    const { data: initialBookings, error: fetchError } = await supabase
        .from('bookings')
        .select('id, group_id, mentor_id, booking_status')
        .in('id', booking_ids);

    if (fetchError || !initialBookings || initialBookings.length === 0) {
        return res.status(404).json({ error: 'Bookings not found.' });
    }

    // Expand to all members of the group if any booking has a group_id
    const groupIds = Array.from(
        new Set(initialBookings.map(b => b.group_id).filter(Boolean))
    );

    let bookings = initialBookings;
    if (groupIds.length > 0) {
        const { data: groupBookings, error: groupError } = await supabase
            .from('bookings')
            .select('id, group_id, mentor_id, booking_status')
            .in('group_id', groupIds);

        if (!groupError && groupBookings && groupBookings.length > 0) {
            bookings = groupBookings;
        }
    }

    // Role-based validation
    if (!isAdmin) {
        // Mentors cannot directly set status to 'pending'
        if (booking_status === 'pending') {
            return res.status(403).json({ error: 'Only admins can manually revert a session to pending.' });
        }

        for (const b of bookings) {
            // Must belong to this mentor
            if (b.mentor_id !== mentorProfile?.id) {
                return res.status(403).json({ error: 'Unauthorized: Booking belongs to another mentor.' });
            }

            // Mentors cannot modify sessions that are already cancelled, no_show, completed, or rejected
            if (['cancelled', 'no_show', 'completed', 'rejected'].includes(b.booking_status)) {
                return res.status(400).json({ error: `Cannot modify a session that is already ${b.booking_status}.` });
            }

            // Mentors can only accept/reject 'pending' sessions
            if (['accepted', 'rejected'].includes(booking_status) && b.booking_status !== 'pending') {
                return res.status(400).json({ error: 'Only pending sessions can be accepted or rejected.' });
            }

            // Mentors can only complete/no show/cancel 'accepted' sessions
            if (['completed', 'no_show', 'cancelled'].includes(booking_status) && b.booking_status !== 'accepted') {
                return res.status(400).json({ error: 'Only accepted sessions can be marked as completed, no show, or cancelled.' });
            }
        }
    } else {
        // Admin validation for No Show and Cancelled transitions
        for (const b of bookings) {
            if (b.booking_status === 'no_show' && !['pending', 'accepted', 'completed'].includes(booking_status)) {
                return res.status(400).json({ error: 'No Show sessions can only be changed to pending, accepted, or completed.' });
            }
            if (b.booking_status === 'cancelled' && !['pending', 'accepted', 'completed', 'no_show'].includes(booking_status)) {
                return res.status(400).json({ error: 'Cancelled sessions can only be changed to pending, accepted, completed, or no show.' });
            }
        }
    }

    const activeBookingIds = bookings.map(b => b.id);
    const updateData: Record<string, any> = { booking_status };
    
    if (booking_status === 'cancelled' && revert_to_pool) {
        // Return to ANY pool
        updateData.booking_status = 'pending';
        updateData.mentor_id = null; 
    } else if (booking_status === 'completed') {
        updateData.completed_at = new Date().toISOString();
    } else {
        updateData.completed_at = null;
    }

    const { error } = await supabase
        .from('bookings')
        .update(updateData)
        .in('id', activeBookingIds); 

    if (error) return res.status(500).json({ error: error.message });

    return res.status(200).json({ ok: true });
}