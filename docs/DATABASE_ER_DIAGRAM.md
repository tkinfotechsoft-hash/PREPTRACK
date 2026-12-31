# PrepTrack ERP - Database ER Diagram & Schema

## Entity-Relationship Diagram

```mermaid
erDiagram
    AUTH_USER ||--|| PROFILES : has
    AUTH_USER ||--|| USER_SETTINGS : has
    AUTH_USER ||--o{ EXAMINATIONS : owns
    EXAMINATIONS ||--o{ SUBJECTS : contains
    SUBJECTS ||--o{ MAIN_TOPICS : contains
    MAIN_TOPICS ||--o{ SUB_TOPICS : contains
    SUB_TOPICS ||--o| TOPIC_PROGRESS : tracks
    SUB_TOPICS ||--o{ STUDY_SCHEDULES : scheduled_in
    SUB_TOPICS ||--o{ STUDY_LOGS : logged_in
    SUB_TOPICS ||--o{ REVISIONS : revised_in
    TEST_TYPES ||--o{ TESTS : categorizes
    EXAMINATIONS ||--o{ TESTS : has
    TESTS ||--o{ QUESTION_BANK : contains
    TESTS ||--o{ TEST_ATTEMPTS : attempted_in
    TEST_ATTEMPTS ||--o{ TEST_ANSWERS : records
    TESTS ||--o{ TEST_RESULTS : produces
    AUTH_USER ||--o{ CALENDAR_EVENTS : owns
    AUTH_USER ||--o{ DAILY_GOALS : sets
    AUTH_USER ||--o{ NOTES : writes
    AUTH_USER ||--o{ NOTIFICATIONS : receives
```

## Tables (20 Core Tables)

1. `profiles` — User profile and active examination pointer
2. `user_settings` — Study preferences, revision intervals (`[1, 7, 15, 30]`), theme, timezone (`Asia/Kolkata`)
3. `examinations` — Competitive examination profiles (UPSC, TNPSC, SSC, Banking, etc.)
4. `subjects` — Level 1 syllabus subjects
5. `main_topics` — Level 2 syllabus main headings
6. `sub_topics` — Level 3 syllabus subtopics
7. `study_schedules` — Planned study sessions with overlap & overdue tracking
8. `study_logs` — Immutable study session audit logs
9. `topic_progress` — Current subtopic completion percentage & total study minutes
10. `test_types` — Dynamic Test Type Master
11. `tests` — Online MCQ & Manual/Offline tests (`test_type_id` FK)
12. `question_bank` — MCQ questions, options, correct answer, explanation, marks, negative marks
13. `test_attempts` — Online MCQ attempt timer & status
14. `test_answers` — Per-question saved responses & review flags
15. `test_results` — Final scores, accuracy, and manual result modification history
16. `revisions` — Spaced repetition revision records
17. `calendar_events` — Unified calendar linked to source records via `(source_type, source_id)`
18. `daily_goals` — Study-hour, topic, test, and revision targets
19. `notes` — Personal markdown notes linked to syllabus
20. `notifications` — In-app alerts and reminders
