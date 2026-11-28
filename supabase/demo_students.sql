-- OPTIONAL: fake students for local testing and dry runs. Do not run on the real event database.
insert into students (roll_no, name, batch) values
  ('2024IPM001', 'Aarav Mehta', 2024), ('2024IPM002', 'Diya Sharma', 2024),
  ('2024IPM003', 'Kabir Nair', 2024),  ('2024IPM004', 'Ananya Iyer', 2024),
  ('2024IPM005', 'Vihaan Rao', 2024),  ('2024IPM006', 'Isha Kulkarni', 2024),
  ('2024IPM007', 'Arjun Bose', 2024),  ('2024IPM008', 'Meera Pillai', 2024),
  ('2025IPM045', 'Rohan Das', 2025),   ('2025IPM120', 'Sara Khan', 2025),
  ('2025IPM121', 'Neel Joshi', 2025),  ('2025IPM122', 'Tara Menon', 2025),
  ('2025IPM123', 'Dev Malhotra', 2025),('2025IPM124', 'Riya Ghosh', 2025),
  ('2025IPM125', 'Yash Patel', 2025),  ('2025IPM126', 'Nisha Reddy', 2025),
  ('2025IPM127', 'Kunal Sen', 2025),   ('2025IPM128', 'Pooja Verma', 2025),
  ('2025IPM129', 'Aditya Roy', 2025),  ('2026IPM010', 'Zoya Ali', 2026),
  ('2026IPM011', 'Ishaan Gupta', 2026),('2026IPM012', 'Myra Desai', 2026),
  ('2026IPM013', 'Reyansh Jain', 2026),('2026IPM014', 'Kiara Shah', 2026),
  ('2026IPM015', 'Atharv Singh', 2026),('2026IPM016', 'Avni Chawla', 2026),
  ('2026IPM017', 'Shaurya Kapoor', 2026),('2026IPM018', 'Saanvi Bhat', 2026),
  ('2026IPM019', 'Vivaan Saxena', 2026),('2026IPM020', 'Aadhya Mishra', 2026)
on conflict (roll_no) do nothing;
