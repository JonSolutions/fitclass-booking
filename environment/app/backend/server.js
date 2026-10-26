const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// In-memory data store. Kept intentionally simple since the app only
// needs to survive a single server process lifetime for this exercise.
let classes = [];
let nextClassId = 1;
let nextBookingId = 1;

function findClass(id) {
  return classes.find((c) => c.id === id) || null;
}

function enrichClass(cls) {
  const active = cls.bookings.filter((b) => !b.canceled);
  const revenue = cls.bookings.reduce((sum) => sum + Math.floor(cls.price * 100) / 100, 0);
  const spotsAvailable = cls.capacity - active.length;
  return { ...cls, revenue: Math.round(revenue * 100) / 100, spotsAvailable, bookings: active };
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/classes', (req, res) => {
  res.json(classes.map(enrichClass));
});

app.post('/api/classes', (req, res) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  const capacity = Number(req.body.capacity);
  const price = Number(req.body.price);
  if (!name || !Number.isFinite(capacity) || capacity <= 0 || !Number.isFinite(price) || price < 0) {
    return res.status(400).json({ error: 'name, a positive capacity, and a non-negative price are required' });
  }
  const newClass = { id: nextClassId++, name, capacity, price, bookings: [] };
  classes.push(newClass);
  res.status(201).json(enrichClass(newClass));
});

app.delete('/api/classes/:id', (req, res) => {
  const id = req.params.id;
  const index = classes.findIndex((c) => c.id === id);
  if (index === -1) {
    return res.status(404).json({ error: `no class with id ${id}` });
  }
  classes.splice(index, 1);
  res.status(200).json({ deleted: true, id });
});

app.post('/api/classes/:id/book', (req, res) => {
  const id = Number(req.params.id);
  const cls = findClass(id);
  if (!cls) {
    return res.status(404).json({ error: `no class with id ${id}` });
  }
  const member = typeof req.body.member === 'string' ? req.body.member.trim() : '';
  if (!member) {
    return res.status(400).json({ error: 'a member name is required' });
  }

  const activeCount = cls.bookings.filter((b) => !b.canceled).length;
  if (activeCount + 1 >= cls.capacity) {
    return res.status(400).json({ error: 'this class is at full capacity' });
  }

  const booking = { id: nextBookingId++, member, canceled: false };
  cls.bookings.push(booking);
  res.status(201).json(enrichClass(cls));
});

app.delete('/api/classes/:classId/bookings/:bookingId', (req, res) => {
  const classId = Number(req.params.classId);
  const bookingId = Number(req.params.bookingId);
  const cls = findClass(classId);
  if (!cls) {
    return res.status(404).json({ error: `no class with id ${classId}` });
  }
  const booking = cls.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return res.status(404).json({ error: `no booking with id ${bookingId}` });
  }
  booking.canceled = true;
  res.status(200).json(enrichClass(cls));
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`FitClass backend listening on port ${PORT}`);
});

module.exports = app;
