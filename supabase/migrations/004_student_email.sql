-- Business Simulation Game: student emails (admin-only; never returned by search_students)
alter table students add column if not exists email text;
create index if not exists students_email_lower on students (lower(email));
