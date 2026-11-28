-- Business Simulation Game: optional student email.
-- Stored for admins only. Not indexed and not searched: students are looked up by name and roll number.
alter table students add column if not exists email text;
drop index if exists students_email_lower;
create index if not exists students_roll_upper on students (upper(roll_no) text_pattern_ops);
comment on column students.email is 'Optional contact email. Admin-only, not searched or indexed.';
