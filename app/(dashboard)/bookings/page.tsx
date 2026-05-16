'use client';

import { useEffect, useState } from 'react';
import { Booking } from '@/types';
import { Plus, Calendar as CalendarIcon, Clock, MapPin } from 'lucide-react';

export default function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/v1/bookings')
      .then((res) => res.json())
      .then((data) => {
        setBookings(data);
        setLoading(false);
      });
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Bookings</h1>
        <button className="flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 font-medium text-white hover:bg-emerald-600 transition-colors">
          <Plus className="h-4 w-4" />
          New Booking
        </button>
      </div>

      <div className="grid gap-4">
        {loading ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-12 text-center text-slate-500">
            Loading bookings...
          </div>
        ) : bookings.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-12 text-center text-slate-500">
            No bookings found.
          </div>
        ) : (
          bookings.map((booking) => (
            <div key={booking.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/50 p-6 hover:bg-slate-800/50 transition-colors">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-500">
                  <CalendarIcon className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-lg font-semibold text-white">{booking.customer?.name}</div>
                  <div className="flex items-center gap-4 mt-1 text-sm text-slate-400">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-4 w-4" />
                      {booking.resource?.name}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-4 w-4" />
                      {new Date(booking.start_time).toLocaleString()} - {new Date(booking.end_time).toLocaleTimeString()}
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-500 capitalize">
                  {booking.status}
                </span>
                <button className="text-sm font-medium text-slate-400 hover:text-white">View</button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
