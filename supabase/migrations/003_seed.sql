-- Business Simulation Game: reference data

insert into genres (code, name, sort_order) values
  ('CRIME',   'Crime Drama', 1),
  ('REALITY', 'Reality',     2),
  ('NEWS',    'News',        3),
  ('COMEDY',  'Comedy',      4),
  ('SPORTS',  'Sports',      5),
  ('DOCU',    'Documentary', 6)
on conflict (code) do update set name = excluded.name, sort_order = excluded.sort_order;

insert into slots (code, sort_order, default_viewers, default_cost) values
  ('7PM',  1, 120, 8),
  ('8PM',  2, 240, 30),
  ('9PM',  3, 180, 20),
  ('10PM', 4,  60, 3)
on conflict (code) do update set sort_order = excluded.sort_order,
  default_viewers = excluded.default_viewers, default_cost = excluded.default_cost;

insert into app_settings (id, registration_open, default_rules) values (1, true, '{
  "start_cash": 200,
  "marketing_cap": 40,
  "attack_cost": 12,
  "min_real_shows": 2,
  "decide_seconds": 480,
  "slot_config": {
    "7PM":  {"viewers": 120, "cost": 8},
    "8PM":  {"viewers": 240, "cost": 30},
    "9PM":  {"viewers": 180, "cost": 20},
    "10PM": {"viewers": 60,  "cost": 3}
  }
}'::jsonb)
on conflict (id) do nothing;
