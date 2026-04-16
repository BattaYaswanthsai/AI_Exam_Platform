# Exam AI Platform

Full-stack AI-assisted exam workflow platform with **Teacher** and **Student** experiences.

- **Frontend:** React + TypeScript + Vite
- **Backend:** Node.js + Express + TypeScript
- **Database:** PostgreSQL (optional) or local JSON file fallback

---

## Features

### Teacher
- Secure signup/login with validation
- Create exam papers by:
  - Subject
  - Topics
  - Question type (MCQ / Essay / Coding)
  - Difficulty split
- Preview generated paper with questions + answers
- Publish exam to students (**students can access only after publish**)
- View past papers
- Review student subjective answers and override scores
- View analytics, marks, percentages, CGPA, student overview

### Student
- Access published exam paper
- Attempt and submit exam
- View:
  - Answer sheet
  - Marks and percentage
  - CGPA
  - Teacher review (appears after review unlock time)
- Access past papers and analytics

---

## Project Structure

```txt
Exam-AI-Platform/
├─ frontend/   # React app (Vite)
└─ backend/    # Express API + PostgreSQL persistence
```

---

## Prerequisites

- Node.js 18+ (recommended 20+)
- npm 9+
- PostgreSQL running locally or remotely

---

## Environment Setup

### Backend env

Create `backend/.env`:

```env
DATABASE_URL=postgres://username:password@localhost:5432/examdb
PORT=4000
```

> `DATABASE_URL` is optional. If Postgres is unavailable, the backend automatically falls back to a local file database at `backend/data/db.json`.

---

## Installation

From project root:

```bash
cd backend
npm install

cd ../frontend
npm install
```

---

## Run in Development

Use two terminals.

### Terminal 1: Backend

```bash
cd backend
npm run dev
```

Backend default URL: `http://localhost:4000`

### Terminal 2: Frontend

```bash
cd frontend
npm run dev
```

Frontend default URL: usually `http://localhost:4173` or next free port (for example `4174`).

---

## Seed Sample Data

To import sample questions and answers:

```bash
cd backend
npm run seed
```

This initializes question bank and past paper sample dataset.

---

## Authentication Rules (Current)

Implemented in backend (stored in DB):

- Allowed email format:
  - Local part: letters + numbers only
  - Domain must be one of:
    - `@gmail.com`
    - `@email.com`
- Password must include:
  - Uppercase letter
  - Lowercase letter
  - Number
  - Special character
  - Minimum 8 characters
- Duplicate signup prevention:
  - Existing email cannot be registered again
  - Existing password cannot be reused (per current requirement)

---

## Exam Generation Rules (Current)

- Questions are selected from sample/question bank pool (not hardcoded templates)
- Type-based generation:
  - MCQ selection returns MCQ questions
  - Coding selection returns coding questions
  - Essay selection returns essay questions
- Repeat protection:
  - Already used generated questions are excluded from future generated sets
- Generated paper size:
  - Between **5 and 10** questions (based on availability and filters)
- Generated papers are added to past papers and include question + answer visibility
- Students can access exam only after teacher publishes it via `POST /api/exams/publish`

---

## Main API Endpoints (Backend)

### Questions / Generation
- `GET /api/questions`
- `GET /api/questions/latest?role=teacher`
- `POST /api/questions/generate`
- `POST /api/questions/check-duplication`

### Exam publish & active access
- `POST /api/exams/publish`
- `GET /api/exams/active`

### Sessions & evaluation
- `POST /api/exam-sessions`
- `GET /api/exam-sessions/:id`
- `POST /api/evaluate`
- `GET /api/answer-sheets/:sessionId`

### Reviews
- `GET /api/reviews`
- `GET /api/teacher/review-queue`
- `POST /api/reviews`

### Results / analytics / papers
- `GET /api/past-papers`
- `POST /api/papers/compare`
- `GET /api/students/:studentId/completed-exams`
- `GET /api/completed-exams/summary`
- `GET /api/analytics`

---

## Build Commands

### Backend

```bash
cd backend
npm run build
npm run start
```

### Frontend

```bash
cd frontend
npm run build
npm run preview
```

---

## Troubleshooting

### 1) App not opening / blank page
- Hard refresh browser: `Ctrl + F5`
- Ensure frontend URL uses the active Vite port (check terminal output)

### 2) Backend port in use (`EADDRINUSE`)
- Stop old process using port 4000 or change `PORT` in `backend/.env`

### 3) Login/signup validation error
- Check email domain is `@gmail.com` or `@email.com`
- Ensure password matches strong-password policy

### 4) Student cannot see exam
- Teacher should generate/publish exam first
- Verify `GET /api/exams/active` returns a non-null exam

### 5) No more unique questions available
- Change subject/topic/type filters
- Or reseed/extend question bank dataset

---

## Notes

- Auth is backend-driven (hashed passwords stored in DB). For production, add JWT/session auth.
- Teacher review visibility is delayed by review unlock scheduling.
- UI includes enhanced themed styling for better visual experience.

---

## License

This project is currently private/internal use.
