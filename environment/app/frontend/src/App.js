import React, { useCallback, useEffect, useState } from 'react';
import * as api from './api';
import './App.css';

function ClassCard({ cls, memberValue, onMemberChange, onDelete, onBook, onCancel }) {
  async function handleBookSubmit(e) {
    e.preventDefault();
    await onBook(cls.id);
  }

  return (
    <div className="class-card" data-testid={`class-${cls.id}`}>
      <div className="header-row">
        <h2>{cls.name}</h2>
        <div>
          <span data-testid={`spots-${cls.id}`} style={{ marginRight: '20px', fontWeight: 'bold' }}>
            Spots Available: {cls.spotsAvailable} / {cls.capacity}
          </span>
          <span data-testid={`rev-${cls.id}`} style={{ marginRight: '20px' }}>
            Revenue: ${cls.revenue.toFixed(2)}
          </span>
          <button className="danger btn-small" onClick={() => onDelete(cls.id)} data-testid={`del-class-${cls.id}`}>
            Delete
          </button>
        </div>
      </div>

      <form onSubmit={handleBookSubmit} style={{ marginTop: '15px' }}>
        <input
          value={memberValue || ''}
          onChange={(e) => onMemberChange(cls.id, e.target.value)}
          placeholder="Member Name"
          required
        />
        <button type="submit" data-testid={`book-btn-${cls.id}`}>
          Book Class
        </button>
      </form>

      {cls.bookings.length > 0 && (
        <div className="attendees-container" data-testid={`attendees-${cls.id}`}>
          {cls.bookings.map((b) => (
            <div key={b.id} className="attendee-pill" data-testid={`booking-${b.id}`}>
              {b.member}
              <button className="text-danger" onClick={() => onCancel(cls.id, b.id)} data-testid={`cancel-${b.id}`}>
                x
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [classes, setClasses] = useState([]);
  const [form, setForm] = useState({ name: '', capacity: '', price: '' });
  const [memberInputs, setMemberInputs] = useState({});
  const [error, setError] = useState('');

  const fetchClasses = useCallback(async () => {
    setClasses(await api.getClasses());
  }, []);

  useEffect(() => {
    fetchClasses().catch((e) => setError(e.message));
  }, [fetchClasses]);

  async function handleCreateClass(e) {
    e.preventDefault();
    setError('');
    try {
      await api.createClass(form.name, form.capacity, form.price);
      setForm({ name: '', capacity: '', price: '' });
      await fetchClasses();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteClass(id) {
    setError('');
    try {
      await api.deleteClass(id);
      await fetchClasses();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleBookClass(id) {
    setError('');
    try {
      const member = memberInputs[id];
      await api.bookClass(id, member);
      setMemberInputs((prev) => ({ ...prev, [id]: '' }));
      await fetchClasses();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCancelBooking(classId, bookingId) {
    setError('');
    try {
      await api.cancelBooking(classId, bookingId);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="container">
      <h1>FitClass Schedule</h1>

      {error && (
        <div className="banner banner--error" data-testid="error-banner">
          {error}
        </div>
      )}

      <form className="admin-card" onSubmit={handleCreateClass}>
        <input
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="Class Name"
          required
        />
        <input
          value={form.capacity}
          onChange={(e) => setForm({ ...form, capacity: e.target.value })}
          type="number"
          placeholder="Capacity"
          required
          style={{ width: '90px' }}
        />
        <input
          value={form.price}
          onChange={(e) => setForm({ ...form, price: e.target.value })}
          type="number"
          step="0.01"
          placeholder="Price ($)"
          required
          style={{ width: '90px' }}
        />
        <button type="submit" data-testid="create-btn">
          Create Class
        </button>
      </form>

      {classes.map((cls) => (
        <ClassCard
          key={cls.id}
          cls={cls}
          memberValue={memberInputs[cls.id]}
          onMemberChange={(id, value) => setMemberInputs((prev) => ({ ...prev, [id]: value }))}
          onDelete={handleDeleteClass}
          onBook={handleBookClass}
          onCancel={handleCancelBooking}
        />
      ))}
    </div>
  );
}
